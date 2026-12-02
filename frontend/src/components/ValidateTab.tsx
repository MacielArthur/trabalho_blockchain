import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
} from "lucide-react";
import {
  etherscanAddressUrl,
  extractErrorMessage,
  formatTimestamp,
  isFactoryConfigured,
  shortenAddress,
  validateCertificateViaFactory,
} from "../lib/web3";
import type { CertificateValidation, EventSummary } from "../types/contracts";

interface ValidateTabProps {
  events: EventSummary[];
  loadingEvents: boolean;
  preselectedEvent?: string;
  initialParticipant?: string;
  autoValidateTrigger?: number;
  onNotify: (
    title: string,
    description: string | undefined,
    variant: "success" | "info" | "warning" | "error"
  ) => void;
}

export function ValidateTab({
  events,
  loadingEvents,
  preselectedEvent,
  initialParticipant,
  autoValidateTrigger,
  onNotify,
}: ValidateTabProps) {
  const [selectedEvent, setSelectedEvent] = useState(preselectedEvent || "");
  const [participantAddress, setParticipantAddress] = useState(initialParticipant || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CertificateValidation | null>(null);
  const [copied, setCopied] = useState(false);

  const lastAutoRunRef = useRef<string>("");

  const runValidation = useCallback(async (eventAddr: string, participantAddr: string) => {
    setError(null);
    setResult(null);

    if (!eventAddr) {
      setError("Selecione um evento para consultar.");
      return;
    }
    if (!participantAddr.trim()) {
      setError("Informe o endereço da carteira do participante.");
      return;
    }

    setLoading(true);
    try {
      const data = await validateCertificateViaFactory(eventAddr, participantAddr.trim());
      setResult(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (preselectedEvent) {
      setSelectedEvent(preselectedEvent);
    } else if (!selectedEvent && events.length > 0) {
      setSelectedEvent(events[0].address);
    }
  }, [preselectedEvent, events, selectedEvent]);

  useEffect(() => {
    if (initialParticipant) {
      setParticipantAddress(initialParticipant);
    }
  }, [initialParticipant]);

  useEffect(() => {
    if (!preselectedEvent || !initialParticipant || !isFactoryConfigured()) return;
    const key = `${preselectedEvent}|${initialParticipant}|${autoValidateTrigger ?? 0}`;
    if (lastAutoRunRef.current === key) return;
    lastAutoRunRef.current = key;
    void runValidation(preselectedEvent, initialParticipant);
  }, [preselectedEvent, initialParticipant, autoValidateTrigger, runValidation]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runValidation(selectedEvent, participantAddress);
  };

  const handleCopyValidationLink = async () => {
    if (!result) return;
    const url = new URL(window.location.href);
    url.searchParams.set("event", result.eventAddress);
    url.searchParams.set("participant", result.participantAddress);

    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      onNotify("Link copiado", "Compartilhe para validação direta deste certificado.", "success");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onNotify(
        "Não foi possível copiar",
        "Copie o endereço manualmente pela barra do navegador.",
        "warning"
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 dark:shadow-none">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Validar Certificado Acadêmico
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Consulta pública diretamente na blockchain Ethereum Sepolia via contrato{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200">
              CertificateFactory
            </code>{" "}
            — não é necessário conectar carteira.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-12">
          <div className="md:col-span-6">
            <label
              htmlFor="event-select"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Evento Acadêmico
            </label>
            <select
              id="event-select"
              value={selectedEvent}
              onChange={(e) => setSelectedEvent(e.target.value)}
              disabled={loadingEvents || events.length === 0}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-ufes-500 focus:outline-none focus:ring-2 focus:ring-ufes-500/20 disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-ufes-400 dark:disabled:bg-slate-900"
            >
              {loadingEvents && <option value="">Carregando eventos...</option>}
              {!loadingEvents && events.length === 0 && (
                <option value="">Nenhum evento cadastrado na Factory</option>
              )}
              {events.map((ev) => (
                <option key={ev.address} value={ev.address}>
                  {ev.name} — {ev.eventDate} ({ev.workloadHours}h) [
                  {ev.isActive ? "Ativo" : "Encerrado"}]
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="participant-address"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Carteira do Participante
            </label>
            <input
              id="participant-address"
              type="text"
              placeholder="0x..."
              value={participantAddress}
              onChange={(e) => setParticipantAddress(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-ufes-500 focus:outline-none focus:ring-2 focus:ring-ufes-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-ufes-400"
            />
          </div>

          <div className="flex items-end md:col-span-2">
            <button
              type="submit"
              disabled={loading || !isFactoryConfigured()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ufes-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-ufes-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-ufes-500 dark:hover:bg-ufes-600"
            >
              <Search className="h-4 w-4" />
              {loading ? "Consultando..." : "Validar"}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
            {error}
          </div>
        )}
      </div>

      {result && (
        <div
          className={`rounded-2xl border p-6 shadow-sm dark:shadow-none ${
            result.isValid
              ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/30 dark:bg-emerald-500/10"
              : result.exists
                ? "border-amber-200 bg-amber-50/70 dark:border-amber-500/30 dark:bg-amber-500/10"
                : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/90"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              {result.isValid ? (
                <ShieldCheck className="mt-0.5 h-8 w-8 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : result.exists ? (
                <ShieldAlert className="mt-0.5 h-8 w-8 shrink-0 text-amber-600 dark:text-amber-400" />
              ) : (
                <ShieldX className="mt-0.5 h-8 w-8 shrink-0 text-slate-400 dark:text-slate-500" />
              )}

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {result.isValid
                      ? "Certificado Válido"
                      : result.exists
                        ? "Certificado Revogado"
                        : "Certificado Não Encontrado"}
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      result.isValid
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : result.exists
                          ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                          : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {result.isValid
                      ? "Autenticado on-chain"
                      : result.exists
                        ? "Revogado"
                        : "Sem registro"}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {result.isValid
                    ? "Este certificado foi emitido por um contrato oficial registrado na CertificateFactory."
                    : result.exists
                      ? "Este certificado já foi emitido anteriormente, mas foi revogado pelo organizador."
                      : "Não existe certificado emitido para esta carteira neste evento."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopyValidationLink}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                {copied ? "Link copiado!" : "Copiar Link de Validação"}
              </button>
              <a
                href={etherscanAddressUrl(result.eventAddress)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-ufes-700 transition hover:bg-ufes-50 dark:border-slate-700 dark:bg-slate-900 dark:text-ufes-400 dark:hover:bg-slate-800"
              >
                Ver contrato na Sepolia
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className="mt-6 grid gap-4 rounded-xl border border-slate-200/80 bg-white p-4 sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-800 dark:bg-slate-950/70">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Evento
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {result.eventName}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {result.eventDate} • {result.workloadHours}h •{" "}
                {result.eventIsActive ? "Evento Ativo" : "Evento Encerrado"}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Participante
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {result.exists ? result.recipientName : "—"}
              </p>
              <p
                className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400"
                title={result.participantAddress}
              >
                {shortenAddress(result.participantAddress)}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Registro na Blockchain
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                {result.exists ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    Emitido em {formatTimestamp(result.issuedAt)}
                  </>
                ) : (
                  <>
                    <Clock className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                    Sem data de emissão
                  </>
                )}
              </p>
              <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                Organizador: {shortenAddress(result.organizer)}
              </p>
            </div>
          </div>

          {result.exists && !result.isValid && (
            <div className="mt-4 rounded-xl border border-amber-300 bg-amber-100/70 p-4 text-sm text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
              <p className="font-semibold">Detalhes da Revogação</p>
              <p className="mt-1">
                <span className="font-medium">Data:</span> {formatTimestamp(result.revokedAt)}
              </p>
              <p className="mt-0.5">
                <span className="font-medium">Motivo:</span>{" "}
                {result.revocationReason || "Não informado pelo organizador"}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
