import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-toolbox/network-helpers";
import { anyValue } from "@nomicfoundation/hardhat-chai-matchers/withArgs";
import { CertificateFactory, EventCertificate } from "../typechain-types";

describe("Sistema UfesProof (CertificateFactory e EventCertificate)", function () {
  const SAMPLE_EVENT = {
    name: "Semana de Computacao UFES 2026",
    description: "Ciclo de palestras e minicursos sobre sistemas distribuidos e blockchain.",
    eventDate: "2026-10-15",
    workloadHours: 20n,
  };

  async function deployFactoryFixture() {
    const [owner, admin, organizer, participant1, participant2, participant3, outsider] =
      await ethers.getSigners();

    const Factory = await ethers.getContractFactory("CertificateFactory");
    const factory = (await Factory.deploy()) as CertificateFactory;
    await factory.waitForDeployment();

    return {
      factory,
      owner,
      admin,
      organizer,
      participant1,
      participant2,
      participant3,
      outsider,
    };
  }

  async function deployFactoryWithEventFixture() {
    const base = await deployFactoryFixture();
    const { factory, organizer } = base;

    const tx = await factory.createEvent(
      SAMPLE_EVENT.name,
      SAMPLE_EVENT.description,
      SAMPLE_EVENT.eventDate,
      SAMPLE_EVENT.workloadHours,
      organizer.address
    );
    await tx.wait();

    const eventAddress = (await factory.getAllEvents())[0];
    const eventContract = (await ethers.getContractAt(
      "EventCertificate",
      eventAddress
    )) as EventCertificate;

    return { ...base, eventAddress, eventContract };
  }

  describe("1. Deploy e Controle de Administradores", function () {
    it("define o deployer como owner e admin inicial", async function () {
      const { factory, owner, outsider } = await loadFixture(deployFactoryFixture);

      expect(await factory.owner()).to.equal(owner.address);
      expect(await factory.isAdmin(owner.address)).to.be.true;
      expect(await factory.isAdmin(outsider.address)).to.be.false;
      expect(await factory.getEventCount()).to.equal(0n);
    });

    it("permite ao owner adicionar e remover administradores emitindo AdminUpdated", async function () {
      const { factory, admin } = await loadFixture(deployFactoryFixture);

      await expect(factory.addAdmin(admin.address))
        .to.emit(factory, "AdminUpdated")
        .withArgs(admin.address, true);

      expect(await factory.isAdmin(admin.address)).to.be.true;

      await expect(factory.removeAdmin(admin.address))
        .to.emit(factory, "AdminUpdated")
        .withArgs(admin.address, false);

      expect(await factory.isAdmin(admin.address)).to.be.false;
    });

    it("impede remocao do proprio owner ou uso de endereco zero", async function () {
      const { factory, owner } = await loadFixture(deployFactoryFixture);

      await expect(factory.addAdmin(ethers.ZeroAddress)).to.be.revertedWith("Endereco invalido");
      await expect(factory.removeAdmin(ethers.ZeroAddress)).to.be.revertedWith("Endereco invalido");
      await expect(factory.removeAdmin(owner.address)).to.be.revertedWith(
        "Nao e possivel remover o proprietario"
      );
    });

    it("bloqueia nao-owner ao gerenciar administradores (onlyOwner)", async function () {
      const { factory, admin, outsider } = await loadFixture(deployFactoryFixture);
      await factory.addAdmin(admin.address);

      await expect(factory.connect(admin).addAdmin(outsider.address)).to.be.revertedWith(
        "Apenas o proprietario pode executar esta acao"
      );
      await expect(factory.connect(outsider).removeAdmin(admin.address)).to.be.revertedWith(
        "Apenas o proprietario pode executar esta acao"
      );
    });

    it("bloqueia nao-admin ao tentar criar eventos (onlyAdmin)", async function () {
      const { factory, organizer, outsider } = await loadFixture(deployFactoryFixture);

      await expect(
        factory
          .connect(outsider)
          .createEvent(
            SAMPLE_EVENT.name,
            SAMPLE_EVENT.description,
            SAMPLE_EVENT.eventDate,
            SAMPLE_EVENT.workloadHours,
            organizer.address
          )
      ).to.be.revertedWith("Apenas administradores podem executar esta acao");
    });
  });

  describe("2. Contract Factory (Criacao de Eventos)", function () {
    it("cria EventCertificate, registra na Factory e emite EventCreated", async function () {
      const { factory, admin, organizer } = await loadFixture(deployFactoryFixture);
      await factory.addAdmin(admin.address);

      const tx = factory
        .connect(admin)
        .createEvent(
          SAMPLE_EVENT.name,
          SAMPLE_EVENT.description,
          SAMPLE_EVENT.eventDate,
          SAMPLE_EVENT.workloadHours,
          organizer.address
        );

      await expect(tx)
        .to.emit(factory, "EventCreated")
        .withArgs(
          anyValue,
          organizer.address,
          SAMPLE_EVENT.name,
          SAMPLE_EVENT.eventDate,
          SAMPLE_EVENT.workloadHours,
          anyValue
        );

      const events = await factory.getAllEvents();
      expect(events.length).to.equal(1);
      expect(await factory.getEventCount()).to.equal(1n);
      expect(await factory.deployedEvents(0)).to.equal(events[0]);
      expect(await factory.isRegisteredEvent(events[0])).to.be.true;

      const eventContract = (await ethers.getContractAt(
        "EventCertificate",
        events[0]
      )) as EventCertificate;

      expect(await eventContract.name()).to.equal(SAMPLE_EVENT.name);
      expect(await eventContract.description()).to.equal(SAMPLE_EVENT.description);
      expect(await eventContract.eventDate()).to.equal(SAMPLE_EVENT.eventDate);
      expect(await eventContract.workloadHours()).to.equal(SAMPLE_EVENT.workloadHours);
      expect(await eventContract.organizer()).to.equal(organizer.address);
      expect(await eventContract.factory()).to.equal(await factory.getAddress());
      expect(await eventContract.isActive()).to.be.true;
    });

    it("falha ao criar evento com nome vazio (validString) ou organizador zero (validAddress)", async function () {
      const { factory, organizer } = await loadFixture(deployFactoryFixture);

      await expect(
        factory.createEvent(
          "",
          SAMPLE_EVENT.description,
          SAMPLE_EVENT.eventDate,
          SAMPLE_EVENT.workloadHours,
          organizer.address
        )
      ).to.be.revertedWith("Texto obrigatorio");

      await expect(
        factory.createEvent(
          SAMPLE_EVENT.name,
          SAMPLE_EVENT.description,
          SAMPLE_EVENT.eventDate,
          SAMPLE_EVENT.workloadHours,
          ethers.ZeroAddress
        )
      ).to.be.revertedWith("Endereco invalido");
    });
  });

  describe("3. Emissao de Certificados e Modifiers do Contrato Filho", function () {
    it("permite emissao individual pelo organizador e emite CertificateIssued", async function () {
      const { eventAddress, eventContract, organizer, participant1 } = await loadFixture(
        deployFactoryWithEventFixture
      );

      await expect(
        eventContract.connect(organizer).issueCertificate(participant1.address, "Ana Paula Silva")
      )
        .to.emit(eventContract, "CertificateIssued")
        .withArgs(eventAddress, participant1.address, "Ana Paula Silva", anyValue);

      const cert = await eventContract.verifyCertificate(participant1.address);
      expect(cert.isValid).to.be.true;
      expect(cert.exists).to.be.true;
      expect(cert.recipientName).to.equal("Ana Paula Silva");
      expect(cert.issuedAt).to.be.greaterThan(0n);
      expect(cert.revokedAt).to.equal(0n);
      expect(cert.revocationReason).to.equal("");

      const issued = await eventContract.getIssuedAddresses();
      expect(issued).to.deep.equal([participant1.address]);
    });

    it("bloqueia emissao por nao-organizador (onlyOrganizer)", async function () {
      const { eventContract, owner, participant1, outsider } = await loadFixture(
        deployFactoryWithEventFixture
      );

      await expect(
        eventContract.connect(outsider).issueCertificate(participant1.address, "Joao")
      ).to.be.revertedWith("Apenas o organizador pode executar esta acao");

      await expect(
        eventContract.connect(owner).issueCertificate(participant1.address, "Joao")
      ).to.be.revertedWith("Apenas o organizador pode executar esta acao");
    });

    it("rejeita endereco zero (validAddress) e nome vazio na emissao", async function () {
      const { eventContract, organizer, participant1 } = await loadFixture(
        deployFactoryWithEventFixture
      );

      await expect(
        eventContract.connect(organizer).issueCertificate(ethers.ZeroAddress, "Sem Carteira")
      ).to.be.revertedWith("Endereco invalido");

      await expect(
        eventContract.connect(organizer).issueCertificate(participant1.address, "")
      ).to.be.revertedWith("Nome do participante obrigatorio");
    });

    it("bloqueia emissao duplicada enquanto certificado estiver ativo (notAlreadyIssued)", async function () {
      const { eventContract, organizer, participant1 } = await loadFixture(
        deployFactoryWithEventFixture
      );

      await eventContract.connect(organizer).issueCertificate(participant1.address, "Ana Paula");

      await expect(
        eventContract.connect(organizer).issueCertificate(participant1.address, "Ana Paula")
      ).to.be.revertedWith("Participante ja possui certificado ativo");
    });

    it("emite certificados em lote com issueBatchCertificates e valida entradas", async function () {
      const { eventAddress, eventContract, organizer, participant1, participant2, participant3 } =
        await loadFixture(deployFactoryWithEventFixture);

      const recipients = [participant1.address, participant2.address, participant3.address];
      const names = ["Participante Um", "Participante Dois", "Participante Tres"];

      const tx = eventContract.connect(organizer).issueBatchCertificates(recipients, names);

      await expect(tx)
        .to.emit(eventContract, "CertificateIssued")
        .withArgs(eventAddress, participant1.address, "Participante Um", anyValue);
      await expect(tx)
        .to.emit(eventContract, "CertificateIssued")
        .withArgs(eventAddress, participant2.address, "Participante Dois", anyValue);
      await expect(tx)
        .to.emit(eventContract, "CertificateIssued")
        .withArgs(eventAddress, participant3.address, "Participante Tres", anyValue);

      expect(await eventContract.getIssuedAddresses()).to.deep.equal(recipients);

      await expect(
        eventContract.connect(organizer).issueBatchCertificates([], [])
      ).to.be.revertedWith("Lista de participantes vazia");

      await expect(
        eventContract
          .connect(organizer)
          .issueBatchCertificates([participant1.address, participant2.address], ["Apenas Um"])
      ).to.be.revertedWith("Listas de enderecos e nomes devem ter o mesmo tamanho");
    });
  });

  describe("4. Revogacao, Reemissao e Encerramento do Evento", function () {
    it("revoga certificado ativo emitindo CertificateRevoked e rejeita revogacao invalida", async function () {
      const { eventAddress, eventContract, organizer, participant1, participant2, outsider } =
        await loadFixture(deployFactoryWithEventFixture);

      await eventContract.connect(organizer).issueCertificate(participant1.address, "Carlos Lima");

      await expect(
        eventContract.connect(outsider).revokeCertificate(participant1.address, "Nao autorizado")
      ).to.be.revertedWith("Apenas o organizador pode executar esta acao");

      await expect(
        eventContract.connect(organizer).revokeCertificate(ethers.ZeroAddress, "Invalido")
      ).to.be.revertedWith("Endereco invalido");

      await expect(
        eventContract.connect(organizer).revokeCertificate(participant2.address, "Nao existe")
      ).to.be.revertedWith("Participante nao possui certificado ativo");

      await expect(
        eventContract
          .connect(organizer)
          .revokeCertificate(participant1.address, "Erro na grafia do nome")
      )
        .to.emit(eventContract, "CertificateRevoked")
        .withArgs(eventAddress, participant1.address, "Erro na grafia do nome", anyValue);

      const cert = await eventContract.verifyCertificate(participant1.address);
      expect(cert.isValid).to.be.false;
      expect(cert.exists).to.be.true;
      expect(cert.revokedAt).to.be.greaterThan(0n);
      expect(cert.revocationReason).to.equal("Erro na grafia do nome");
    });

    it("permite reemissao apos revogacao restaurando validade sem duplicar lista de enderecos", async function () {
      const { eventContract, organizer, participant1 } = await loadFixture(
        deployFactoryWithEventFixture
      );

      await eventContract.connect(organizer).issueCertificate(participant1.address, "Carlos L.");
      await eventContract
        .connect(organizer)
        .revokeCertificate(participant1.address, "Nome incompleto");

      await eventContract
        .connect(organizer)
        .issueCertificate(participant1.address, "Carlos Eduardo Lima");

      const cert = await eventContract.verifyCertificate(participant1.address);
      expect(cert.isValid).to.be.true;
      expect(cert.exists).to.be.true;
      expect(cert.recipientName).to.equal("Carlos Eduardo Lima");
      expect(cert.revokedAt).to.equal(0n);
      expect(cert.revocationReason).to.equal("");

      const issued = await eventContract.getIssuedAddresses();
      expect(issued).to.deep.equal([participant1.address]);
    });

    it("encerra o evento com closeEvent e bloqueia novas emissoes e revogacoes (eventIsActive)", async function () {
      const { eventAddress, eventContract, organizer, participant1, participant2, outsider } =
        await loadFixture(deployFactoryWithEventFixture);

      await eventContract.connect(organizer).issueCertificate(participant1.address, "Marina Souza");

      await expect(eventContract.connect(outsider).closeEvent()).to.be.revertedWith(
        "Apenas o organizador pode executar esta acao"
      );

      await expect(eventContract.connect(organizer).closeEvent())
        .to.emit(eventContract, "EventClosed")
        .withArgs(eventAddress, anyValue);

      expect(await eventContract.isActive()).to.be.false;

      await expect(eventContract.connect(organizer).closeEvent()).to.be.revertedWith(
        "O evento ja foi encerrado"
      );

      await expect(
        eventContract.connect(organizer).issueCertificate(participant2.address, "Novo Participante")
      ).to.be.revertedWith("O evento ja foi encerrado");

      await expect(
        eventContract
          .connect(organizer)
          .issueBatchCertificates([participant2.address], ["Novo Participante"])
      ).to.be.revertedWith("O evento ja foi encerrado");

      await expect(
        eventContract
          .connect(organizer)
          .revokeCertificate(participant1.address, "Tentativa pos-encerramento")
      ).to.be.revertedWith("O evento ja foi encerrado");
    });
  });

  describe("5. Interacao Factory -> Contrato Filho", function () {
    it("validateCertificate retorna dados completos para certificado valido, revogado e inexistente", async function () {
      const {
        factory,
        eventAddress,
        eventContract,
        organizer,
        participant1,
        participant2,
        participant3,
      } = await loadFixture(deployFactoryWithEventFixture);

      await eventContract.connect(organizer).issueCertificate(participant1.address, "Bruno Costa");
      await eventContract.connect(organizer).issueCertificate(participant2.address, "Julia Mendes");
      await eventContract
        .connect(organizer)
        .revokeCertificate(participant2.address, "Presenca nao confirmada");

      const validRes = await factory.validateCertificate(eventAddress, participant1.address);
      expect(validRes.isValid).to.be.true;
      expect(validRes.exists).to.be.true;
      expect(validRes.recipientName).to.equal("Bruno Costa");
      expect(validRes.issuedAt).to.be.greaterThan(0n);
      expect(validRes.revokedAt).to.equal(0n);
      expect(validRes.revocationReason).to.equal("");
      expect(validRes.eventName).to.equal(SAMPLE_EVENT.name);
      expect(validRes.eventDescription).to.equal(SAMPLE_EVENT.description);
      expect(validRes.eventDate).to.equal(SAMPLE_EVENT.eventDate);
      expect(validRes.workloadHours).to.equal(SAMPLE_EVENT.workloadHours);
      expect(validRes.organizer).to.equal(organizer.address);
      expect(validRes.eventIsActive).to.be.true;
      expect(validRes.totalIssued).to.equal(2n);

      const revokedRes = await factory.validateCertificate(eventAddress, participant2.address);
      expect(revokedRes.isValid).to.be.false;
      expect(revokedRes.exists).to.be.true;
      expect(revokedRes.recipientName).to.equal("Julia Mendes");
      expect(revokedRes.revokedAt).to.be.greaterThan(0n);
      expect(revokedRes.revocationReason).to.equal("Presenca nao confirmada");

      const missingRes = await factory.validateCertificate(eventAddress, participant3.address);
      expect(missingRes.isValid).to.be.false;
      expect(missingRes.exists).to.be.false;
      expect(missingRes.recipientName).to.equal("");
      expect(missingRes.issuedAt).to.equal(0n);
      expect(missingRes.eventName).to.equal(SAMPLE_EVENT.name);
    });

    it("getEventSummary consulta o contrato filho e retorna metadados atualizados", async function () {
      const { factory, eventAddress, eventContract, organizer, participant1 } = await loadFixture(
        deployFactoryWithEventFixture
      );

      await eventContract.connect(organizer).issueCertificate(participant1.address, "Rafael Alves");

      const summary = await factory.getEventSummary(eventAddress);
      expect(summary.eventName).to.equal(SAMPLE_EVENT.name);
      expect(summary.eventDescription).to.equal(SAMPLE_EVENT.description);
      expect(summary.eventDate).to.equal(SAMPLE_EVENT.eventDate);
      expect(summary.workloadHours).to.equal(SAMPLE_EVENT.workloadHours);
      expect(summary.organizer).to.equal(organizer.address);
      expect(summary.isActive).to.be.true;
      expect(summary.totalIssued).to.equal(1n);
    });

    it("bloqueia enderecos nao registrados na Factory (onlyRegisteredEvent) e participante zero", async function () {
      const { factory, eventAddress, organizer, participant1, outsider } = await loadFixture(
        deployFactoryWithEventFixture
      );

      const StandaloneEvent = await ethers.getContractFactory("EventCertificate");
      const rogueEvent = await StandaloneEvent.deploy(
        "Evento Externo",
        "Criado fora da Factory",
        "2026-11-01",
        4n,
        organizer.address,
        await factory.getAddress()
      );
      await rogueEvent.waitForDeployment();
      const rogueAddress = await rogueEvent.getAddress();

      await expect(
        factory.validateCertificate(rogueAddress, participant1.address)
      ).to.be.revertedWith("Evento nao registrado nesta factory");

      await expect(
        factory.validateCertificate(outsider.address, participant1.address)
      ).to.be.revertedWith("Evento nao registrado nesta factory");

      await expect(factory.getEventSummary(rogueAddress)).to.be.revertedWith(
        "Evento nao registrado nesta factory"
      );

      await expect(
        factory.validateCertificate(eventAddress, ethers.ZeroAddress)
      ).to.be.revertedWith("Endereco invalido");
    });
  });
});
