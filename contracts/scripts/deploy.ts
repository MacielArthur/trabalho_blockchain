import { ethers, network } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  const balance = await ethers.provider.getBalance(deployer.address);

  console.log(`Rede: ${network.name}`);
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Saldo: ${ethers.formatEther(balance)} ETH\n`);

  const Factory = await ethers.getContractFactory("CertificateFactory");
  const factory = await Factory.deploy();
  await factory.waitForDeployment();

  const factoryAddress = await factory.getAddress();
  console.log(`CertificateFactory implantada em: ${factoryAddress}`);

  if (process.env.SEED_DEMO_EVENT === "true") {
    console.log("\nCriando evento academico de demonstracao...");
    const tx = await factory.createEvent(
      "Seminario de Blockchain e Web3 - UFES",
      "Evento demonstrativo de emissao e validacao de certificados academicos na blockchain.",
      "2026-11-20",
      8n,
      deployer.address
    );
    await tx.wait();

    const events = await factory.getAllEvents();
    const demoEventAddress = events[events.length - 1];
    console.log(`Evento de demonstracao criado em: ${demoEventAddress}`);
  }

  console.log("\nProximos passos para o frontend:");
  console.log(`1. Configure VITE_FACTORY_ADDRESS=${factoryAddress} em frontend/.env`);
  console.log("2. Execute 'npm run export-abis' em contracts/ caso tenha alterado os contratos.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
