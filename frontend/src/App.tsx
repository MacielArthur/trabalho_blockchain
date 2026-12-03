import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Award,
  ExternalLink,
  Moon,
  Search,
  Settings,
  Sun,
  Wallet,
} from "lucide-react";
import { AdminOrganizerTab } from "./components/AdminOrganizerTab";
import { EventsFeedTab } from "./components/EventsFeedTab";
import { ToastContainer } from "./components/ToastContainer";
import { ValidateTab } from "./components/ValidateTab";
import {
  activityId,
  etherscanAddressUrl,
  extractErrorMessage,
  FACTORY_ADDRESS,
  fetchAllEvents,
  getBrowserProvider,
  getReadOnlyEventContract,
  getReadOnlyFactory,
  isFactoryConfigured,
  SEPOLIA_CHAIN_ID,
  shortenAddress,
  switchToSepolia,
} from "./lib/web3";
import type { ActivityItem, EventSummary, ToastMessage } from "./types/contracts";

type TabKey = "validate" | "events" | "panel";
type ThemeMode = "dark" | "light";

function getInitialTheme(): ThemeMode {
  const saved = localStorage.getItem("ufesproof-theme");
  return saved === "light" ? "light" : "dark";
}

export function App() {
  const [activeTab, setActiveTab] = useState<TabKey>("validate");
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);

  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<bigint | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [events, setEvents] = useState<EventSummary[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [preselectedEvent, setPreselectedEvent] = useState<string>("");
  const [initialParticipant, setInitialParticipant] = useState<string>("");
  const [autoValidateTrigger, setAutoValidateTrigger] = useState(0);

  const seenActivityKeysRef = useRef<Set<string>>(new Set());

  const isSepolia = chainId === SEPOLIA_CHAIN_ID;

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    localStorage.setItem("ufesproof-theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const isOrganizer = useMemo(() => {
    if (!account) return false;
    return events.some((ev) => ev.organizer.toLowerCase() === account.toLowerCase());
  }, [account, events]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, description: string | undefined, variant: ToastMessage["variant"]) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5500);
    },
    []
  );

  // Retorna false quando o item já está no feed (mesmo id), para não repetir avisos.
  const recordActivity = useCallback((item: ActivityItem): boolean => {
    if (seenActivityKeysRef.current.has(item.id)) return false;
    seenActivityKeysRef.current.add(item.id);
    setActivities((prev) => [item, ...prev].slice(0, 50));
    return true;
  }, []);

  const loadEvents = useCallback(async () => {
    if (!isFactoryConfigured()) return;
    setLoadingEvents(true);
    try {
      const list = await fetchAllEvents();
      setEvents(list);
    } catch (err) {
      notify("Erro ao carregar eventos", extractErrorMessage(err), "error");
    } finally {
      setLoadingEvents(false);
    }
  }, [notify]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const eventParam = params.get("event")?.trim() || "";
    const participantParam = params.get("participant")?.trim() || "";

    if (eventParam) {
      setPreselectedEvent(eventParam);
      setActiveTab("validate");
    }
    if (participantParam) {
      setInitialParticipant(participantParam);
    }
    if (eventParam && participantParam) {
      setAutoValidateTrigger((n) => n + 1);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    let cancelled = false;

    async function loadRoles() {
      if (!account || !isFactoryConfigured()) {
        setIsOwner(false);
        setIsAdmin(false);
        return;
      }

      try {
        const factory = getReadOnlyFactory();
        const [ownerAddr, adminFlag] = await Promise.all([
          factory.owner() as Promise<string>,
          factory.isAdmin(account) as Promise<boolean>,
        ]);
        if (!cancelled) {
          const ownerMatch = ownerAddr.toLowerCase() === account.toLowerCase();
          setIsOwner(ownerMatch);
          setIsAdmin(Boolean(adminFlag) || ownerMatch);
        }
      } catch {
        if (!cancelled) {
          setIsOwner(false);
          setIsAdmin(false);
        }
      }
    }

    void loadRoles();
    return () => {
      cancelled = true;
    };
  }, [account]);

  useEffect(() => {
    if (!window.ethereum) return;

    const syncWallet = async () => {
      try {
        const provider = getBrowserProvider();
        const accounts = (await window.ethereum?.request({ method: "eth_accounts" })) as
          | string[]
          | undefined;
        const network = await provider.getNetwork();
        setChainId(network.chainId);
        setAccount(accounts && accounts.length > 0 ? accounts[0] : null);
      } catch {
        // ignora se a carteira não estiver pronta
      }
    };

    void syncWallet();

    const handleAccountsChanged = (accounts: unknown) => {
      const list = Array.isArray(accounts) ? (accounts as string[]) : [];
      setAccount(list.length > 0 ? list[0] : null);
    };

    const handleChainChanged = (hexChainId: unknown) => {
      if (typeof hexChainId === "string") {
        setChainId(BigInt(hexChainId));
      }
    };

    window.ethereum.on?.("accountsChanged", handleAccountsChanged);
    window.ethereum.on?.("chainChanged", handleChainChanged);

    return () => {
      window.ethereum?.removeListener?.("accountsChanged", handleAccountsChanged);
      window.ethereum?.removeListener?.("chainChanged", handleChainChanged);
    };
  }, []);

  const eventAddressesKey = useMemo(
    () => events.map((ev) => ev.address.toLowerCase()).sort().join(","),
    [events]
  );

  useEffect(() => {
    if (!isFactoryConfigured()) return;

    const factory = getReadOnlyFactory();

    const onEventCreated = (
      eventAddress: string,
      organizer: string,
      name: string,
      _eventDate: string,
      workloadHours: bigint,
      createdAt: bigint,
      eventPayload: { log?: { transactionHash?: string } }
    ) => {
      const txHash = eventPayload?.log?.transactionHash;
      const isNew = recordActivity({
        id: activityId(txHash, "EventCreated"),
        type: "EventCreated",
        title: `Novo evento: ${name}`,
        description: `Organizador: ${shortenAddress(organizer)} • ${Number(workloadHours)}h`,
        eventAddress,
        txHash,
        timestamp: Number(createdAt) || Math.floor(Date.now() / 1000),
      });
      if (isNew) {
        notify("Novo evento na blockchain", `${name} foi registrado na Factory.`, "info");
      }
      void loadEvents();
    };

    factory.on("EventCreated", onEventCreated);

    const childCleanups: Array<() => void> = [];
    const addresses = eventAddressesKey ? eventAddressesKey.split(",") : [];

    for (const addr of addresses) {
      const child = getReadOnlyEventContract(addr);

      const onIssued = (
        eventAddress: string,
        recipient: string,
        recipientName: string,
        issuedAt: bigint,
        eventPayload: { log?: { transactionHash?: string } }
      ) => {
        const txHash = eventPayload?.log?.transactionHash;
        const isNew = recordActivity({
          id: activityId(txHash, "CertificateIssued", recipient),
          type: "CertificateIssued",
          title: `Certificado emitido para ${recipientName}`,
          description: `Participante: ${shortenAddress(recipient)}`,
          eventAddress,
          txHash,
          timestamp: Number(issuedAt) || Math.floor(Date.now() / 1000),
        });
        if (isNew) {
          notify(
            "Certificado emitido",
            `${recipientName} (${shortenAddress(recipient)})`,
            "success"
          );
        }
        void loadEvents();
      };

      const onRevoked = (
        eventAddress: string,
        recipient: string,
        reason: string,
        revokedAt: bigint,
        eventPayload: { log?: { transactionHash?: string } }
      ) => {
        const txHash = eventPayload?.log?.transactionHash;
        const isNew = recordActivity({
          id: activityId(txHash, "CertificateRevoked", recipient),
          type: "CertificateRevoked",
          title: `Certificado revogado (${shortenAddress(recipient)})`,
          description: reason ? `Motivo: ${reason}` : "Revogado pelo organizador",
          eventAddress,
          txHash,
          timestamp: Number(revokedAt) || Math.floor(Date.now() / 1000),
        });
        if (isNew) {
          notify("Certificado revogado", `Carteira ${shortenAddress(recipient)}`, "warning");
        }
        void loadEvents();
      };

      const onClosed = (
        eventAddress: string,
        closedAt: bigint,
        eventPayload: { log?: { transactionHash?: string } }
      ) => {
        const txHash = eventPayload?.log?.transactionHash;
        const isNew = recordActivity({
          id: activityId(txHash, "EventClosed"),
          type: "EventClosed",
          title: `Evento encerrado (${shortenAddress(eventAddress)})`,
          description: "Certificados ativos passaram a ser irrevogáveis.",
          eventAddress,
          txHash,
          timestamp: Number(closedAt) || Math.floor(Date.now() / 1000),
        });
        if (isNew) {
          notify("Evento encerrado", `Contrato ${shortenAddress(eventAddress)}`, "info");
        }
        void loadEvents();
      };

      child.on("CertificateIssued", onIssued);
      child.on("CertificateRevoked", onRevoked);
      child.on("EventClosed", onClosed);

      childCleanups.push(() => {
        child.off("CertificateIssued", onIssued);
        child.off("CertificateRevoked", onRevoked);
        child.off("EventClosed", onClosed);
      });
    }

    return () => {
      factory.off("EventCreated", onEventCreated);
      childCleanups.forEach((cleanup) => cleanup());
    };
  }, [eventAddressesKey, loadEvents, notify, recordActivity]);

  const handleConnectWallet = async () => {
    setConnecting(true);
    try {
      const provider = getBrowserProvider();
      const accounts = (await provider.send("eth_requestAccounts", [])) as string[];
      const network = await provider.getNetwork();
      setAccount(accounts[0] ?? null);
      setChainId(network.chainId);
      notify("Carteira conectada", shortenAddress(accounts[0] ?? ""), "success");
    } catch (err) {
      notify("Falha ao conectar MetaMask", extractErrorMessage(err), "error");
    } finally {
      setConnecting(false);
    }
  };

  const handleSwitchToSepolia = async () => {
    try {
      await switchToSepolia();
      const provider = getBrowserProvider();
      const network = await provider.getNetwork();
      setChainId(network.chainId);
      notify("Rede alterada", "Você agora está conectado à Ethereum Sepolia.", "success");
    } catch (err) {
      notify("Erro ao trocar de rede", extractErrorMessage(err), "error");
    }
  };

  const handleSelectEventToValidate = (eventAddress: string) => {
    setPreselectedEvent(eventAddress);
    setActiveTab("validate");
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 transition-colors duration-200 dark:bg-slate-950">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/85">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-ufes-500 to-ufes-700 text-white shadow-md shadow-ufes-600/20">
              <Award className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  UfesProof
                </h1>
                <span className="rounded-full bg-ufes-50 px-2 py-0.5 text-[11px] font-semibold text-ufes-700 dark:bg-ufes-500/15 dark:text-ufes-400">
                  Sepolia
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Emissão e validação descentralizada de certificados acadêmicos
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"}
              title={theme === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-amber-300"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {account && !isSepolia && (
              <button
                type="button"
                onClick={() => void handleSwitchToSepolia()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-600"
              >
                <AlertTriangle className="h-4 w-4" />
                Trocar para Sepolia
              </button>
            )}

            {account ? (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-700/80 dark:bg-slate-800/70">
                {isAdmin && (
                  <span className="rounded-full bg-ufes-100 px-2 py-0.5 text-[11px] font-semibold text-ufes-800 dark:bg-ufes-500/20 dark:text-ufes-400">
                    {isOwner ? "Owner / Admin" : "Admin"}
                  </span>
                )}
                {isOrganizer && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                    Organizador
                  </span>
                )}
                <span
                  className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200"
                  title={account}
                >
                  {shortenAddress(account)}
                </span>
              </div>
            ) : (
              <button
                type="button"
                disabled={connecting}
                onClick={() => void handleConnectWallet()}
                className="inline-flex items-center gap-2 rounded-xl bg-ufes-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-ufes-700 disabled:opacity-50 dark:bg-ufes-500 dark:hover:bg-ufes-600"
              >
                <Wallet className="h-4 w-4" />
                {connecting ? "Conectando..." : "Conectar MetaMask"}
              </button>
            )}
          </div>
        </div>

        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab("validate")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold whitespace-nowrap transition ${
              activeTab === "validate"
                ? "border-ufes-600 text-ufes-700 dark:border-ufes-400 dark:text-ufes-400"
                : "border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            <Search className="h-4 w-4" />
            Validar Certificado
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("events")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold whitespace-nowrap transition ${
              activeTab === "events"
                ? "border-ufes-600 text-ufes-700 dark:border-ufes-400 dark:text-ufes-400"
                : "border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            <Activity className="h-4 w-4" />
            Eventos & Feed ao Vivo
            {activities.length > 0 && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                {activities.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("panel")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold whitespace-nowrap transition ${
              activeTab === "panel"
                ? "border-ufes-600 text-ufes-700 dark:border-ufes-400 dark:text-ufes-400"
                : "border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            <Settings className="h-4 w-4" />
            Painel Admin & Organizador
          </button>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {!isFactoryConfigured() && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-semibold">Endereço da Factory não configurado</p>
              <p className="mt-0.5 text-xs text-amber-900 dark:text-amber-300/90">
                Copie{" "}
                <code className="rounded bg-amber-100 px-1 dark:bg-amber-500/20">
                  frontend/.env.example
                </code>{" "}
                para{" "}
                <code className="rounded bg-amber-100 px-1 dark:bg-amber-500/20">frontend/.env</code>{" "}
                e preencha{" "}
                <code className="rounded bg-amber-100 px-1 dark:bg-amber-500/20">
                  VITE_FACTORY_ADDRESS
                </code>{" "}
                com o endereço implantado na Sepolia.
              </p>
            </div>
          </div>
        )}

        {activeTab === "validate" && (
          <ValidateTab
            events={events}
            loadingEvents={loadingEvents}
            preselectedEvent={preselectedEvent}
            initialParticipant={initialParticipant}
            autoValidateTrigger={autoValidateTrigger}
            onNotify={notify}
          />
        )}

        {activeTab === "events" && (
          <EventsFeedTab
            events={events}
            loadingEvents={loadingEvents}
            activities={activities}
            onRefresh={() => void loadEvents()}
            onSelectEventToValidate={handleSelectEventToValidate}
          />
        )}

        {activeTab === "panel" && (
          <AdminOrganizerTab
            account={account}
            isSepolia={isSepolia}
            isOwner={isOwner}
            isAdmin={isAdmin}
            events={events}
            onConnectWallet={() => void handleConnectWallet()}
            onSwitchNetwork={() => void handleSwitchToSepolia()}
            onRefreshEvents={loadEvents}
            onRecordActivity={recordActivity}
            onNotify={notify}
          />
        )}
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white py-5 text-xs text-slate-500 dark:border-slate-800/80 dark:bg-slate-900/60 dark:text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span>UfesProof: Certificados Acadêmicos Descentralizados (Ethereum Sepolia)</span>
          {isFactoryConfigured() && (
            <a
              href={etherscanAddressUrl(FACTORY_ADDRESS)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-mono text-ufes-700 hover:underline dark:text-ufes-400"
            >
              Factory: {shortenAddress(FACTORY_ADDRESS)}
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </footer>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
