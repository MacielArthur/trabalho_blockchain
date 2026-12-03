import {
  Activity,
  Award,
  Calendar,
  Clock,
  ExternalLink,
  Radio,
  RefreshCw,
  Search,
} from "lucide-react";
import {
  etherscanAddressUrl,
  etherscanTxUrl,
  formatTimestamp,
  shortenAddress,
} from "../lib/web3";
import type { ActivityItem, EventSummary } from "../types/contracts";

interface EventsFeedTabProps {
  events: EventSummary[];
  loadingEvents: boolean;
  activities: ActivityItem[];
  onRefresh: () => void;
  onSelectEventToValidate: (eventAddress: string) => void;
}

const BADGE_STYLE: Record<ActivityItem["type"], string> = {
  EventCreated: "bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300",
  CertificateIssued:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300",
  CertificateRevoked: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  EventClosed: "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200",
};

const BADGE_LABEL: Record<ActivityItem["type"], string> = {
  EventCreated: "Evento Criado",
  CertificateIssued: "Certificado Emitido",
  CertificateRevoked: "Revogado",
  EventClosed: "Evento Encerrado",
};

export function EventsFeedTab({
  events,
  loadingEvents,
  activities,
  onRefresh,
  onSelectEventToValidate,
}: EventsFeedTabProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Eventos Registrados ({events.length})
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Contratos{" "}
              <code className="rounded bg-slate-100 px-1 text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                EventCertificate
              </code>{" "}
              criados pela Factory na Sepolia.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loadingEvents}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingEvents ? "animate-spin" : ""}`} />
            Atualizar
          </button>
        </div>

        {loadingEvents && events.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400">
            Carregando eventos da blockchain...
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-400">
            Nenhum evento acadêmico foi criado ainda nesta Factory.
          </div>
        ) : (
          <div className="space-y-3">
            {events.map((ev) => (
              <div
                key={ev.address}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-ufes-200 dark:border-slate-800 dark:bg-slate-900/90 dark:shadow-none dark:hover:border-slate-700"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {ev.name}
                    </h3>
                    {ev.description && (
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                        {ev.description}
                      </p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      ev.isActive
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {ev.isActive ? "Ativo" : "Encerrado"}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                    {ev.eventDate || "Data não informada"}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                    {ev.workloadHours}h
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                    <Award className="h-3.5 w-3.5 text-ufes-600 dark:text-ufes-400" />
                    {ev.totalIssued} certificado{ev.totalIssued === 1 ? "" : "s"}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="space-y-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                    <p>Contrato: {shortenAddress(ev.address)}</p>
                    <p>Organizador: {shortenAddress(ev.organizer)}</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectEventToValidate(ev.address)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-ufes-50 px-3 py-1.5 text-xs font-semibold text-ufes-700 transition hover:bg-ufes-100 dark:bg-ufes-500/15 dark:text-ufes-400 dark:hover:bg-ufes-500/25"
                    >
                      <Search className="h-3.5 w-3.5" />
                      Validar Certificado
                    </button>
                    <a
                      href={etherscanAddressUrl(ev.address)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      Etherscan
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="lg:col-span-5">
        <div className="sticky top-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 dark:shadow-none">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-ufes-600 dark:text-ufes-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Feed de Atividades em Tempo Real
              </h2>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              Escutando
            </span>
          </div>

          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Reage automaticamente aos eventos on-chain{" "}
            <code className="text-[11px] text-slate-700 dark:text-slate-300">EventCreated</code>,{" "}
            <code className="text-[11px] text-slate-700 dark:text-slate-300">CertificateIssued</code>,{" "}
            <code className="text-[11px] text-slate-700 dark:text-slate-300">CertificateRevoked</code>{" "}
            e <code className="text-[11px] text-slate-700 dark:text-slate-300">EventClosed</code>{" "}
            sem recarregar a página.
          </p>

          {activities.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-400">
              Aguardando eventos on-chain nesta sessão. Crie um evento, emita ou revogue um
              certificado para ver a atualização ao vivo.
            </div>
          ) : (
            <ul className="max-h-[32rem] space-y-3 overflow-y-auto pr-1">
              {activities.map((item) => (
                <li
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/70"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${BADGE_STYLE[item.type]}`}
                    >
                      {BADGE_LABEL[item.type]}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {formatTimestamp(item.timestamp)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {item.description}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-mono">Contrato: {shortenAddress(item.eventAddress)}</span>
                    {item.txHash && (
                      <a
                        href={etherscanTxUrl(item.txHash)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-ufes-700 hover:underline dark:text-ufes-400"
                      >
                        Tx
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
