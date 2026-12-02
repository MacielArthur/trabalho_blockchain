import { useCallback, useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";
import {
  AlertTriangle,
  Award,
  Ban,
  ExternalLink,
  Lock,
  PlusCircle,
  RefreshCw,
  Shield,
  UserMinus,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import {
  etherscanAddressUrl,
  extractErrorMessage,
  fetchEventCertificates,
  formatTimestamp,
  getBrowserProvider,
  getWritableEventContract,
  getWritableFactory,
  isFactoryConfigured,
  shortenAddress,
} from "../lib/web3";
import type {
  ActivityItem,
  EventSummary,
  IssuedCertificateItem,
  ToastMessage,
} from "../types/contracts";

interface AdminOrganizerTabProps {
  account: string | null;
  isSepolia: boolean;
  isOwner: boolean;
  isAdmin: boolean;
  events: EventSummary[];
  onConnectWallet: () => void;
  onSwitchNetwork: () => void;
  onRefreshEvents: () => Promise<void>;
  onRecordActivity: (item: ActivityItem) => void;
  onNotify: (
    title: string,
    description: string | undefined,
    variant: ToastMessage["variant"]
  ) => void;
}

export function AdminOrganizerTab({
  account,
  isSepolia,
  isOwner,
  isAdmin,
  events,
  onConnectWallet,
  onSwitchNetwork,
  onRefreshEvents,
  onRecordActivity,
  onNotify,
}: AdminOrganizerTabProps) {
  // Formulário de criação de evento (Admin)
  const [eventName, setEventName] = useState("");
  const [eventDescription, setEventDescription] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [workloadHours, setWorkloadHours] = useState("4");
  const [organizerAddress, setOrganizerAddress] = useState("");
  const [creatingEvent, setCreatingEvent] = useState(false);

  // Gerenciamento de admins (Owner)
  const [adminInput, setAdminInput] = useState("");
  const [updatingAdmin, setUpdatingAdmin] = useState(false);

  // Gestão de eventos do Organizador
  const myEvents = useMemo(() => {
    if (!account) return [];
    return events.filter((ev) => ev.organizer.toLowerCase() === account.toLowerCase());
  }, [events, account]);

  const [selectedEventAddress, setSelectedEventAddress] = useState("");
  const selectedEvent = useMemo(
    () => myEvents.find((ev) => ev.address === selectedEventAddress) ?? null,
    [myEvents, selectedEventAddress]
  );

  // Emissão individual
  const [recipientAddr, setRecipientAddr] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [issuingSingle, setIssuingSingle] = useState(false);

  // Emissão em lote
  const [batchText, setBatchText] = useState("");
  const [issuingBatch, setIssuingBatch] = useState(false);

  // Lista de certificados emitidos no evento selecionado
  const [certificates, setCertificates] = useState<IssuedCertificateItem[]>([]);
  const [loadingCerts, setLoadingCerts] = useState(false);

  // Revogação
  const [revokingRecipient, setRevokingRecipient] = useState<string | null>(null);
  const [revocationReason, setRevocationReason] = useState("");
  const [submittingRevoke, setSubmittingRevoke] = useState(false);

  // Encerramento do evento
  const [confirmingClose, setConfirmingClose] = useState(false);
  const [closingEvent, setClosingEvent] = useState(false);

  useEffect(() => {
    if (myEvents.length === 0) {
      setSelectedEventAddress("");
      return;
    }
    const stillExists = myEvents.some((ev) => ev.address === selectedEventAddress);
    if (!stillExists) {
      setSelectedEventAddress(myEvents[0].address);
    }
  }, [myEvents, selectedEventAddress]);

  const loadSelectedEventCertificates = useCallback(async () => {
    if (!selectedEventAddress) {
      setCertificates([]);
      return;
    }
    setLoadingCerts(true);
    try {
      const list = await fetchEventCertificates(selectedEventAddress);
      setCertificates(list);
    } catch (err) {
      onNotify("Erro ao carregar certificados", extractErrorMessage(err), "error");
    } finally {
      setLoadingCerts(false);
    }
  }, [selectedEventAddress, onNotify]);

  useEffect(() => {
    void loadSelectedEventCertificates();
  }, [loadSelectedEventCertificates, selectedEvent?.totalIssued, selectedEvent?.isActive]);

  if (!account) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <Wallet className="mx-auto h-10 w-10 text-ufes-600" />
        <h2 className="mt-3 text-lg font-semibold text-slate-900">
          Conecte sua carteira MetaMask
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
          O painel administrativo e de organização exige assinatura de transações na rede de teste
          Ethereum Sepolia.
        </p>
        <button
          type="button"
          onClick={onConnectWallet}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-ufes-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-ufes-700"
        >
          <Wallet className="h-4 w-4" />
          Conectar MetaMask
        </button>
      </div>
    );
  }

  if (!isSepolia) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center shadow-sm">
        <AlertTriangle className="mx-auto h-10 w-10 text-amber-600" />
        <h2 className="mt-3 text-lg font-semibold text-amber-950">Rede incorreta na MetaMask</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-amber-800">
          Para criar eventos ou gerenciar certificados, altere sua carteira para a rede{" "}
          <strong>Ethereum Sepolia</strong>.
        </p>
        <button
          type="button"
          onClick={onSwitchNetwork}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700"
        >
          Trocar para Sepolia
        </button>
      </div>
    );
  }

  if (!isFactoryConfigured()) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Configure <code className="font-mono font-semibold">VITE_FACTORY_ADDRESS</code> em{" "}
        <code className="font-mono">frontend/.env</code> para habilitar as ações administrativas.
      </div>
    );
  }

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!eventName.trim()) {
      onNotify("Nome obrigatório", "Informe o nome do evento acadêmico.", "warning");
      return;
    }
    const targetOrganizer = organizerAddress.trim() || account;
    if (!ethers.isAddress(targetOrganizer)) {
      onNotify("Endereço inválido", "Informe uma carteira válida para o organizador.", "warning");
      return;
    }
    const hours = Number(workloadHours);
    if (!Number.isInteger(hours) || hours <= 0) {
      onNotify("Carga horária inválida", "Informe um número inteiro maior que zero.", "warning");
      return;
    }

    setCreatingEvent(true);
    try {
      const provider = getBrowserProvider();
      const signer = await provider.getSigner();
      const factory = getWritableFactory(signer);

      const tx = await factory.createEvent(
        eventName.trim(),
        eventDescription.trim(),
        eventDate.trim() || new Date().toISOString().slice(0, 10),
        BigInt(hours),
        targetOrganizer
      );
      onNotify("Transação enviada", "Aguardando confirmação da criação do evento na Sepolia...", "info");
      const receipt = await tx.wait();

      let createdEventAddress = "";
      for (const log of receipt?.logs ?? []) {
        try {
          const parsed = factory.interface.parseLog(log);
          if (parsed?.name === "EventCreated") {
            createdEventAddress = String(parsed.args.eventAddress);
            break;
          }
        } catch {
          // ignora logs de outros contratos
        }
      }

      await onRefreshEvents();
      onRecordActivity({
        id: `${receipt?.hash ?? Date.now()}-EventCreated`,
        type: "EventCreated",
        title: `Evento criado: ${eventName.trim()}`,
        description: `Organizador: ${shortenAddress(targetOrganizer)} • ${hours}h`,
        eventAddress: createdEventAddress || targetOrganizer,
        txHash: receipt?.hash,
        timestamp: Math.floor(Date.now() / 1000),
      });

      setEventName("");
      setEventDescription("");
      setEventDate("");
      setWorkloadHours("4");
      setOrganizerAddress("");
      onNotify("Evento criado com sucesso", "O contrato filho já está ativo na Sepolia.", "success");
    } catch (err) {
      onNotify("Falha ao criar evento", extractErrorMessage(err), "error");
    } finally {
      setCreatingEvent(false);
    }
  };

  const handleUpdateAdmin = async (action: "add" | "remove") => {
    if (!ethers.isAddress(adminInput.trim())) {
      onNotify("Endereço inválido", "Informe uma carteira válida para o administrador.", "warning");
      return;
    }

    setUpdatingAdmin(true);
    try {
      const provider = getBrowserProvider();
      const signer = await provider.getSigner();
      const factory = getWritableFactory(signer);

      const tx =
        action === "add"
          ? await factory.addAdmin(adminInput.trim())
          : await factory.removeAdmin(adminInput.trim());
      onNotify("Transação enviada", "Aguardando confirmação na Sepolia...", "info");
      await tx.wait();

      setAdminInput("");
      onNotify(
        action === "add" ? "Administrador adicionado" : "Administrador removido",
        `Carteira ${shortenAddress(adminInput.trim())} atualizada na Factory.`,
        "success"
      );
    } catch (err) {
      onNotify("Erro ao atualizar administrador", extractErrorMessage(err), "error");
    } finally {
      setUpdatingAdmin(false);
    }
  };

  const handleIssueSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;

    if (!ethers.isAddress(recipientAddr.trim())) {
      onNotify("Endereço inválido", "Informe uma carteira Ethereum válida.", "warning");
      return;
    }
    if (!recipientName.trim()) {
      onNotify("Nome obrigatório", "Informe o nome completo do participante.", "warning");
      return;
    }

    setIssuingSingle(true);
    try {
      const provider = getBrowserProvider();
      const signer = await provider.getSigner();
      const eventContract = getWritableEventContract(selectedEvent.address, signer);

      const tx = await eventContract.issueCertificate(recipientAddr.trim(), recipientName.trim());
      onNotify("Transação enviada", "Emitindo certificado na Sepolia...", "info");
      const receipt = await tx.wait();

      await Promise.all([onRefreshEvents(), loadSelectedEventCertificates()]);
      onRecordActivity({
        id: `${receipt?.hash ?? Date.now()}-CertificateIssued`,
        type: "CertificateIssued",
        title: `Certificado emitido para ${recipientName.trim()}`,
        description: `${selectedEvent.name} • ${shortenAddress(recipientAddr.trim())}`,
        eventAddress: selectedEvent.address,
        txHash: receipt?.hash,
        timestamp: Math.floor(Date.now() / 1000),
      });

      setRecipientAddr("");
      setRecipientName("");
      onNotify("Certificado emitido", "Registro salvo com sucesso na blockchain.", "success");
    } catch (err) {
      onNotify("Erro ao emitir certificado", extractErrorMessage(err), "error");
    } finally {
      setIssuingSingle(false);
    }
  };

  const handleIssueBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;

    const lines = batchText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (lines.length === 0) {
      onNotify("Lista vazia", "Informe ao menos uma linha no formato: 0xEndereco, Nome Completo", "warning");
      return;
    }

    const recipients: string[] = [];
    const names: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const parts = lines[i].split(",");
      if (parts.length < 2) {
        onNotify(
          `Formato inválido na linha ${i + 1}`,
          "Use o formato: 0xEndereco, Nome Completo",
          "warning"
        );
        return;
      }
      const addr = parts[0].trim();
      const name = parts.slice(1).join(",").trim();

      if (!ethers.isAddress(addr)) {
        onNotify(`Endereço inválido na linha ${i + 1}`, addr, "warning");
        return;
      }
      if (!name) {
        onNotify(`Nome vazio na linha ${i + 1}`, "Informe o nome completo após a vírgula.", "warning");
        return;
      }

      recipients.push(addr);
      names.push(name);
    }

    setIssuingBatch(true);
    try {
      const provider = getBrowserProvider();
      const signer = await provider.getSigner();
      const eventContract = getWritableEventContract(selectedEvent.address, signer);

      const tx = await eventContract.issueBatchCertificates(recipients, names);
      onNotify(
        "Transação em lote enviada",
        `Emitindo ${recipients.length} certificados na Sepolia...`,
        "info"
      );
      const receipt = await tx.wait();

      await Promise.all([onRefreshEvents(), loadSelectedEventCertificates()]);
      onRecordActivity({
        id: `${receipt?.hash ?? Date.now()}-CertificateIssuedBatch`,
        type: "CertificateIssued",
        title: `Emissão em lote (${recipients.length} certificados)`,
        description: `Evento: ${selectedEvent.name}`,
        eventAddress: selectedEvent.address,
        txHash: receipt?.hash,
        timestamp: Math.floor(Date.now() / 1000),
      });

      setBatchText("");
      onNotify(
        "Lote emitido com sucesso",
        `${recipients.length} certificados registrados on-chain.`,
        "success"
      );
    } catch (err) {
      onNotify("Erro na emissão em lote", extractErrorMessage(err), "error");
    } finally {
      setIssuingBatch(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!selectedEvent || !revokingRecipient) return;

    setSubmittingRevoke(true);
    try {
      const provider = getBrowserProvider();
      const signer = await provider.getSigner();
      const eventContract = getWritableEventContract(selectedEvent.address, signer);

      const reason = revocationReason.trim() || "Revogado pelo organizador";
      const tx = await eventContract.revokeCertificate(revokingRecipient, reason);
      onNotify("Transação enviada", "Revogando certificado na Sepolia...", "info");
      const receipt = await tx.wait();

      await Promise.all([onRefreshEvents(), loadSelectedEventCertificates()]);
      onRecordActivity({
        id: `${receipt?.hash ?? Date.now()}-CertificateRevoked`,
        type: "CertificateRevoked",
        title: `Certificado revogado (${shortenAddress(revokingRecipient)})`,
        description: `${selectedEvent.name} • Motivo: ${reason}`,
        eventAddress: selectedEvent.address,
        txHash: receipt?.hash,
        timestamp: Math.floor(Date.now() / 1000),
      });

      setRevokingRecipient(null);
      setRevocationReason("");
      onNotify("Certificado revogado", "Status atualizado na blockchain.", "warning");
    } catch (err) {
      onNotify("Erro ao revogar certificado", extractErrorMessage(err), "error");
    } finally {
      setSubmittingRevoke(false);
    }
  };

  const handleCloseEvent = async () => {
    if (!selectedEvent) return;

    setClosingEvent(true);
    try {
      const provider = getBrowserProvider();
      const signer = await provider.getSigner();
      const eventContract = getWritableEventContract(selectedEvent.address, signer);

      const tx = await eventContract.closeEvent();
      onNotify("Transação enviada", "Encerrando evento na Sepolia...", "info");
      const receipt = await tx.wait();

      await Promise.all([onRefreshEvents(), loadSelectedEventCertificates()]);
      onRecordActivity({
        id: `${receipt?.hash ?? Date.now()}-EventClosed`,
        type: "EventClosed",
        title: `Evento encerrado: ${selectedEvent.name}`,
        description: "Os certificados emitidos agora são permanentes e irrevogáveis.",
        eventAddress: selectedEvent.address,
        txHash: receipt?.hash,
        timestamp: Math.floor(Date.now() / 1000),
      });

      setConfirmingClose(false);
      onNotify("Evento encerrado", "Novas emissões e revogações foram bloqueadas.", "info");
    } catch (err) {
      onNotify("Erro ao encerrar evento", extractErrorMessage(err), "error");
    } finally {
      setClosingEvent(false);
    }
  };

  return (
    <div className="space-y-8">
      {!isAdmin && myEvents.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <Shield className="mx-auto h-9 w-9 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            Nenhum papel administrativo ou de organizador encontrado
          </h2>
          <p className="mx-auto mt-1 max-w-lg text-sm text-slate-600">
            A carteira conectada (<code className="font-mono text-xs">{shortenAddress(account)}</code>)
            não é administradora da Factory nem organizadora de nenhum evento cadastrado. Você ainda
            pode validar qualquer certificado na primeira aba.
          </p>
        </div>
      )}

      {isAdmin && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2">
              <PlusCircle className="h-5 w-5 text-ufes-600" />
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Criar Novo Evento Acadêmico
                </h2>
                <p className="text-xs text-slate-600">
                  Instancia um novo contrato filho{" "}
                  <code className="rounded bg-slate-100 px-1">EventCertificate</code> via Factory.
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateEvent} className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Nome do Evento
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex.: Semana da Computação UFES 2026"
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-ufes-500 focus:outline-none focus:ring-2 focus:ring-ufes-500/20"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium text-slate-700">Descrição</label>
                <textarea
                  rows={2}
                  placeholder="Resumo do evento, departamento ou conteúdo programático"
                  value={eventDescription}
                  onChange={(e) => setEventDescription(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-ufes-500 focus:outline-none focus:ring-2 focus:ring-ufes-500/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Data do Evento
                </label>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-ufes-500 focus:outline-none focus:ring-2 focus:ring-ufes-500/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Carga Horária (horas)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={workloadHours}
                  onChange={(e) => setWorkloadHours(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-ufes-500 focus:outline-none focus:ring-2 focus:ring-ufes-500/20"
                />
              </div>

              <div className="md:col-span-2">
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-700">
                    Carteira do Organizador
                  </label>
                  <button
                    type="button"
                    onClick={() => setOrganizerAddress(account)}
                    className="text-xs font-medium text-ufes-700 hover:underline"
                  >
                    Usar minha carteira
                  </button>
                </div>
                <input
                  type="text"
                  placeholder={account}
                  value={organizerAddress}
                  onChange={(e) => setOrganizerAddress(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm focus:border-ufes-500 focus:outline-none focus:ring-2 focus:ring-ufes-500/20"
                />
              </div>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={creatingEvent}
                  className="inline-flex items-center gap-2 rounded-xl bg-ufes-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-ufes-700 disabled:opacity-50"
                >
                  <PlusCircle className="h-4 w-4" />
                  {creatingEvent ? "Criando evento..." : "Criar Evento na Sepolia"}
                </button>
              </div>
            </form>
          </div>

          {isOwner && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <Shield className="h-5 w-5 text-ufes-600" />
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Gerenciar Administradores (Proprietário)
                  </h3>
                  <p className="text-xs text-slate-600">
                    Autorize ou remova carteiras com permissão para criar novos eventos na Factory.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="text"
                  placeholder="0x... carteira do administrador"
                  value={adminInput}
                  onChange={(e) => setAdminInput(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm focus:border-ufes-500 focus:outline-none focus:ring-2 focus:ring-ufes-500/20"
                />
                <button
                  type="button"
                  disabled={updatingAdmin}
                  onClick={() => void handleUpdateAdmin("add")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  <UserPlus className="h-4 w-4" />
                  Adicionar Admin
                </button>
                <button
                  type="button"
                  disabled={updatingAdmin}
                  onClick={() => void handleUpdateAdmin("remove")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                >
                  <UserMinus className="h-4 w-4" />
                  Remover Admin
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {myEvents.length > 0 && (
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-ufes-600" />
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Meus Eventos como Organizador ({myEvents.length})
                </h2>
                <p className="text-xs text-slate-600">
                  Emita certificados individualmente ou em lote, revogue enquanto ativo ou encerre o
                  evento.
                </p>
              </div>
            </div>

            <div className="w-full sm:w-80">
              <select
                value={selectedEventAddress}
                onChange={(e) => {
                  setSelectedEventAddress(e.target.value);
                  setConfirmingClose(false);
                  setRevokingRecipient(null);
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-ufes-500 focus:outline-none focus:ring-2 focus:ring-ufes-500/20"
              >
                {myEvents.map((ev) => (
                  <option key={ev.address} value={ev.address}>
                    {ev.name} [{ev.isActive ? "Ativo" : "Encerrado"}]
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedEvent && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-slate-900">{selectedEvent.name}</h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        selectedEvent.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {selectedEvent.isActive ? "Ativo" : "Encerrado (Irrevogável)"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {selectedEvent.eventDate} • {selectedEvent.workloadHours}h •{" "}
                    {selectedEvent.totalIssued} certificado(s) emitido(s)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={etherscanAddressUrl(selectedEvent.address)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Contrato na Sepolia
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  {selectedEvent.isActive && !confirmingClose && (
                    <button
                      type="button"
                      onClick={() => setConfirmingClose(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Encerrar Evento
                    </button>
                  )}
                </div>
              </div>

              {confirmingClose && selectedEvent.isActive && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 p-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-rose-950">
                        Atenção: ação irreversível
                      </p>
                      <p className="mt-1 text-xs text-rose-800">
                        Ao encerrar este evento, não será mais possível emitir novos certificados nem
                        revogar certificados já emitidos — todos os certificados ativos se tornarão
                        permanentemente irrevogáveis.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={closingEvent}
                          onClick={() => void handleCloseEvent()}
                          className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                        >
                          {closingEvent ? "Encerrando..." : "Confirmar Encerramento"}
                        </button>
                        <button
                          type="button"
                          disabled={closingEvent}
                          onClick={() => setConfirmingClose(false)}
                          className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {selectedEvent.isActive && (
                <div className="grid gap-6 lg:grid-cols-2">
                  <form
                    onSubmit={handleIssueSingle}
                    className="space-y-3 rounded-xl border border-slate-200 p-4"
                  >
                    <h4 className="text-sm font-semibold text-slate-900">Emissão Individual</h4>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Carteira do Participante
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="0x..."
                        value={recipientAddr}
                        onChange={(e) => setRecipientAddr(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-ufes-500 focus:outline-none focus:ring-2 focus:ring-ufes-500/20"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Nome Completo
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Ex.: Maria Clara Oliveira"
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-ufes-500 focus:outline-none focus:ring-2 focus:ring-ufes-500/20"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={issuingSingle}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-ufes-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-ufes-700 disabled:opacity-50"
                    >
                      <Award className="h-3.5 w-3.5" />
                      {issuingSingle ? "Emitindo..." : "Emitir Certificado"}
                    </button>
                  </form>

                  <form
                    onSubmit={handleIssueBatch}
                    className="space-y-3 rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-slate-900">Emissão em Lote</h4>
                      <span className="text-[11px] text-slate-500">
                        1 por linha: <code>0xEndereco, Nome Completo</code>
                      </span>
                    </div>
                    <textarea
                      rows={4}
                      placeholder={"0x1111...aaaa, Ana Paula Silva\n0x2222...bbbb, Carlos Eduardo Lima"}
                      value={batchText}
                      onChange={(e) => setBatchText(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-ufes-500 focus:outline-none focus:ring-2 focus:ring-ufes-500/20"
                    />
                    <button
                      type="submit"
                      disabled={issuingBatch}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-ufes-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-ufes-700 disabled:opacity-50"
                    >
                      <Users className="h-3.5 w-3.5" />
                      {issuingBatch ? "Emitindo lote..." : "Emitir em Lote"}
                    </button>
                  </form>
                </div>
              )}

              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Participantes Certificados ({certificates.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => void loadSelectedEventCertificates()}
                    disabled={loadingCerts}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingCerts ? "animate-spin" : ""}`} />
                    Atualizar lista
                  </button>
                </div>

                {loadingCerts && certificates.length === 0 ? (
                  <p className="rounded-xl border border-slate-200 p-4 text-center text-xs text-slate-500">
                    Carregando certificados emitidos...
                  </p>
                ) : certificates.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
                    Nenhum certificado emitido ainda para este evento.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-4 py-2.5 font-semibold">Participante</th>
                          <th className="px-4 py-2.5 font-semibold">Carteira</th>
                          <th className="px-4 py-2.5 font-semibold">Emissão</th>
                          <th className="px-4 py-2.5 font-semibold">Status</th>
                          <th className="px-4 py-2.5 text-right font-semibold">Ação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {certificates.map((cert) => (
                          <tr key={cert.recipient} className="bg-white">
                            <td className="px-4 py-3 font-medium text-slate-900">
                              {cert.recipientName}
                              {!cert.isValid && cert.revocationReason && (
                                <p className="mt-0.5 text-[11px] font-normal text-amber-700">
                                  Motivo: {cert.revocationReason}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-600" title={cert.recipient}>
                              {shortenAddress(cert.recipient)}
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              {formatTimestamp(cert.issuedAt)}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  cert.isValid
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-amber-100 text-amber-800"
                                }`}
                              >
                                {cert.isValid ? "Válido" : "Revogado"}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              {cert.isValid && selectedEvent.isActive ? (
                                revokingRecipient === cert.recipient ? (
                                  <div className="flex flex-col items-end gap-1.5 sm:flex-row sm:justify-end">
                                    <input
                                      type="text"
                                      placeholder="Motivo da revogação"
                                      value={revocationReason}
                                      onChange={(e) => setRevocationReason(e.target.value)}
                                      className="w-44 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                                    />
                                    <button
                                      type="button"
                                      disabled={submittingRevoke}
                                      onClick={() => void handleConfirmRevoke()}
                                      className="rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                                    >
                                      Confirmar
                                    </button>
                                    <button
                                      type="button"
                                      disabled={submittingRevoke}
                                      onClick={() => {
                                        setRevokingRecipient(null);
                                        setRevocationReason("");
                                      }}
                                      className="rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-600"
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRevokingRecipient(cert.recipient);
                                      setRevocationReason("");
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                                  >
                                    <Ban className="h-3.5 w-3.5" />
                                    Revogar
                                  </button>
                                )
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
