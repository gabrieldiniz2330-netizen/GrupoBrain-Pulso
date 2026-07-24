import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Sparkles,
  Copy,
  Check,
  Loader2,
  Plus,
  Trash2,
  FileText,
  Save,
  History,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { type Client } from "@/lib/pulso-queries";
import { generateManagerOpinion } from "@/lib/report.functions";
import { PulsoSelect, PulsoDatePicker } from "@/components/pulso-inputs";
import { BTN_MONO, BTN_ICON_DANGER, BTN_PRIMARY, BTN_PRIMARY_STYLE } from "@/components/pulso-buttons";


export const Route = createFileRoute("/_app/relatorios/$id")({
  head: () => ({
    meta: [
      { title: "Relatórios do cliente — PULSO CRM" },
      { name: "description", content: "Relatórios semanais do cliente com histórico e opinião do gestor por IA." },
      { property: "og:title", content: "Relatórios do cliente — PULSO CRM" },
      { property: "og:description", content: "Relatórios semanais do cliente com histórico e opinião do gestor por IA." },
    ],
  }),
  component: ClientReportsPage,
});

type MetricRow = { label: string; value: string };
type ReportRow = {
  id: string;
  client_id: string;
  period_start: string;
  period_end: string;
  metrics: MetricRow[];
  done: string;
  next_steps: string;
  opinion: string;
  created_at: string;
};

const PRESET_METRICS = [
  "Conversas",
  "Custo por conversa",
  "Visitas ao perfil",
  "Custo por visita ao perfil",
  "Alcance",
  "Impressões",
  "Cliques no link",
  "CTR",
  "CPC",
  "CPM",
  "Frequência",
  "Leads",
  "Custo por lead",
  "Engajamento",
  "Custo por engajamento",
  "Investimento total",
];

function formatDateBR(d: Date) {
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}
function defaultRange() {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - 6);
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

function ClientReportsPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();

  const { data: client } = useQuery({
    queryKey: ["client", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("clients").select("*").eq("id", id).single();
      if (error) throw error;
      return data as Client;
    },
  });

  const { data: reports = [] } = useQuery({
    queryKey: ["client-reports", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_reports")
        .select("*")
        .eq("client_id", id)
        .order("period_end", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((r) => ({
        ...r,
        metrics: Array.isArray(r.metrics) ? (r.metrics as MetricRow[]) : [],
      })) as ReportRow[];
    },
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = useMemo(() => reports.find((r) => r.id === editingId) ?? null, [reports, editingId]);
  const previous = useMemo(() => {
    if (!editing) return reports[0] ?? null;
    return reports.find((r) => r.id !== editing.id && r.period_end <= editing.period_end) ?? null;
  }, [reports, editing]);

  if (!client) {
    return <div className="text-xs font-mono tracking-widest text-muted-foreground">CARREGANDO...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            to="/relatorios"
            className="inline-flex items-center gap-1.5 text-[10px] font-mono tracking-widest text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3 w-3" /> RELATÓRIOS
          </Link>
        </div>
      </div>

      <header className="glass-panel p-5 flex items-center justify-between gap-4">
        <div>
          <div className="text-[10px] font-mono tracking-widest text-muted-foreground">RELATÓRIOS</div>
          <h1 className="text-2xl font-bold tracking-tight">{client.name}</h1>
          <p className="text-xs text-muted-foreground mt-1">
            {reports.length} relatório{reports.length === 1 ? "" : "s"} salvo{reports.length === 1 ? "" : "s"}
            {previous ? ` · Última base: ${formatDateBR(new Date(previous.period_end))}` : ""}
          </p>
        </div>
        <button
          onClick={() => setEditingId(null)}
          className={BTN_PRIMARY}
          style={BTN_PRIMARY_STYLE}
        >
          <Plus className="h-3 w-3" /> NOVO RELATÓRIO
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4">
        <ReportBuilder
          client={client}
          editing={editing}
          previous={editing ? previous : reports[0] ?? null}
          onSaved={(id) => {
            qc.invalidateQueries({ queryKey: ["client-reports", client.id] });
            qc.invalidateQueries({ queryKey: ["report-counts"] });
            setEditingId(id);
          }}
        />
        <HistoryPanel
          reports={reports}
          activeId={editingId}
          onSelect={setEditingId}
          onDelete={async (rid) => {
            if (!confirm("Excluir este relatório?")) return;
            await supabase.from("client_reports").delete().eq("id", rid);
            qc.invalidateQueries({ queryKey: ["client-reports", client.id] });
            qc.invalidateQueries({ queryKey: ["report-counts"] });
            if (editingId === rid) setEditingId(null);
          }}
        />
      </div>
    </div>
  );
}

function ReportBuilder({
  client,
  editing,
  previous,
  onSaved,
}: {
  client: Client;
  editing: ReportRow | null;
  previous: ReportRow | null;
  onSaved: (id: string) => void;
}) {
  const range = defaultRange();
  const [startDate, setStartDate] = useState(editing?.period_start ?? range.start);
  const [endDate, setEndDate] = useState(editing?.period_end ?? range.end);
  const [metrics, setMetrics] = useState<MetricRow[]>(
    editing?.metrics.length
      ? editing.metrics
      : [
          { label: "Conversas", value: "" },
          { label: "Custo por visita ao perfil", value: "" },
          { label: "Visitas ao perfil", value: "" },
          { label: "Alcance", value: "" },
          { label: "Investimento total", value: "" },
        ],
  );
  const [done, setDone] = useState(
    editing?.done ??
      "Nesta semana, realizamos otimizações nas campanhas com foco em aumentar o volume de leads e trazer mais oportunidades de conversão.",
  );
  const [nextSteps, setNextSteps] = useState(
    editing?.next_steps ??
      "▶ Continuar monitorando e otimizando as campanhas.\n▶ Acompanhar o atendimento, follow-ups e evolução dos leads.\n▶ Enviar feedbacks sobre os clientes.\n▶ Fazer roteiro para gravação da próxima semana.",
  );
  const [opinion, setOpinion] = useState(editing?.opinion ?? "");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const runGenerate = useServerFn(generateManagerOpinion);
  const period = `${formatDateBR(new Date(startDate))} a ${formatDateBR(new Date(endDate))}`;

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    try {
      const filled = metrics.filter((m) => m.label.trim() && m.value.trim());
      const res = await runGenerate({
        data: {
          client_name: client.name,
          period,
          metrics: filled,
          done,
          next_steps: nextSteps,
          previous: previous
            ? {
                period: `${formatDateBR(new Date(previous.period_start))} a ${formatDateBR(new Date(previous.period_end))}`,
                metrics: previous.metrics,
                done: previous.done,
                next_steps: previous.next_steps,
                opinion: previous.opinion,
              }
            : null,
        },
      });
      setOpinion(res.opinion);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao gerar opinião");
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData.user?.id;
      if (!uid) throw new Error("Sessão expirada");
      const payload = {
        owner_id: uid,
        client_id: client.id,
        period_start: startDate,
        period_end: endDate,
        metrics: metrics.filter((m) => m.label.trim()),
        done,
        next_steps: nextSteps,
        opinion,
      };
      const { data, error } = await supabase.from("client_reports").insert(payload).select("id").single();
      if (error) throw error;
      onSaved(data.id);

    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  }

  const filledMetrics = metrics.filter((m) => m.label.trim() && m.value.trim());
  const report = buildReport({
    clientName: (client.company ?? client.name).toUpperCase(),
    period,
    metrics: filledMetrics,
    done,
    nextSteps,
    opinion,
  });

  async function handleCopy() {
    await navigator.clipboard.writeText(report);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <div className="glass-panel p-5 space-y-4">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" />
          <div className="text-[10px] font-mono tracking-widest text-muted-foreground">
            {editing ? "EDITANDO RELATÓRIO" : "NOVO RELATÓRIO"}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Início do período">
            <PulsoDatePicker value={startDate} onChange={setStartDate} />
          </Field>
          <Field label="Fim do período">
            <PulsoDatePicker value={endDate} onChange={setEndDate} />
          </Field>
        </div>


        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-mono tracking-widest text-muted-foreground">MÉTRICAS DA SEMANA</div>
            <button
              onClick={() => setMetrics((m) => [...m, { label: "", value: "" }])}
              className={BTN_MONO}
            >
              <Plus className="h-3 w-3" /> ADICIONAR
            </button>
          </div>
          <div className="space-y-2">
            {metrics.map((m, i) => {
              const isPreset = PRESET_METRICS.includes(m.label);
              return (
                <div
                  key={i}
                  className={`grid gap-2 items-center ${isPreset ? "grid-cols-[1fr_1fr_auto]" : "grid-cols-[1fr_1fr_1fr_auto]"}`}
                >
                  <PulsoSelect
                    value={isPreset ? m.label : "__custom"}
                    onValueChange={(v) =>
                      setMetrics((rows) =>
                        rows.map((r, ix) => (ix === i ? { ...r, label: v === "__custom" ? "" : v } : r)),
                      )
                    }
                    placeholder="Métrica"
                    options={[
                      ...PRESET_METRICS.map((p) => ({ value: p, label: p })),
                      { value: "__custom", label: "— Personalizado —" },
                    ]}
                  />
                  {!isPreset && (
                    <input
                      value={m.label}
                      onChange={(e) =>
                        setMetrics((rows) => rows.map((r, ix) => (ix === i ? { ...r, label: e.target.value } : r)))
                      }
                      placeholder="Nome da métrica"
                      className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-2 text-xs outline-none focus:border-primary/40"
                    />
                  )}
                  <input
                    value={m.value}
                    onChange={(e) =>
                      setMetrics((rows) => rows.map((r, ix) => (ix === i ? { ...r, value: e.target.value } : r)))
                    }
                    placeholder="Valor"
                    className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-2 text-xs outline-none focus:border-primary/40"
                  />
                  <button
                    onClick={() => setMetrics((rows) => rows.filter((_, ix) => ix !== i))}
                    className={BTN_ICON_DANGER}
                    aria-label="Remover métrica"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}


          </div>
        </div>

        <Field label="O que foi feito">
          <textarea
            value={done}
            onChange={(e) => setDone(e.target.value)}
            rows={4}
            className="w-full rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-sm outline-none focus:border-primary/40 resize-none"
          />
        </Field>

        <Field label="Próximos passos">
          <textarea
            value={nextSteps}
            onChange={(e) => setNextSteps(e.target.value)}
            rows={4}
            className="w-full rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-sm outline-none focus:border-primary/40 resize-none"
          />
        </Field>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-mono tracking-widest text-muted-foreground">
              OPINIÃO DO GESTOR
              {previous && (
                <span className="ml-2 text-primary/70">
                  · usando base de {formatDateBR(new Date(previous.period_end))}
                </span>
              )}
            </div>
            <button
              onClick={handleGenerate}
              disabled={loading}
              className={BTN_MONO}
            >
              {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
              {loading ? "GERANDO..." : "GERAR COM IA"}
            </button>
          </div>
          <textarea
            value={opinion}
            onChange={(e) => setOpinion(e.target.value)}
            rows={6}
            placeholder="Clique em 'Gerar com IA' ou escreva manualmente..."
            className="w-full rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-sm outline-none focus:border-primary/40 resize-none"
          />
          {error && <div className="text-xs text-destructive">{error}</div>}
        </div>

        <div className="flex justify-end">
          <button
            onClick={handleSave}
            disabled={saving}
            className={BTN_PRIMARY}
            style={BTN_PRIMARY_STYLE}
          >
            {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
            {editing ? "SALVAR COMO NOVO" : "SALVAR RELATÓRIO"}
          </button>
        </div>
      </div>

      <div className="glass-panel p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            <div className="text-[10px] font-mono tracking-widest text-muted-foreground">PRÉVIA DO RELATÓRIO</div>
          </div>
          <button
            onClick={handleCopy}
            className={BTN_MONO}
          >
            {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
            {copied ? "COPIADO" : "COPIAR"}
          </button>
        </div>
        <pre className="whitespace-pre-wrap break-words text-sm font-mono leading-relaxed text-foreground/90">
          {report}
        </pre>
      </div>
    </div>
  );
}

function HistoryPanel({
  reports,
  activeId,
  onSelect,
  onDelete,
}: {
  reports: ReportRow[];
  activeId: string | null;
  onSelect: (id: string | null) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="glass-panel p-4 space-y-3 h-fit">
      <div className="flex items-center gap-2">
        <History className="h-4 w-4 text-primary" />
        <div className="text-[10px] font-mono tracking-widest text-muted-foreground">HISTÓRICO</div>
      </div>
      {reports.length === 0 && (
        <p className="text-xs text-muted-foreground">Nenhum relatório salvo ainda.</p>
      )}
      <ul className="space-y-1.5">
        {reports.map((r) => {
          const active = r.id === activeId;
          return (
            <li key={r.id}>
              <div
                className={`group flex items-center gap-2 rounded-md border px-3 py-2 text-xs transition-colors ${
                  active
                    ? "border-primary/40 bg-primary/10"
                    : "border-white/10 bg-white/[0.02] hover:border-white/20"
                }`}
              >
                <button onClick={() => onSelect(r.id)} className="flex-1 text-left min-w-0">
                  <div className="font-semibold truncate">
                    {formatDateBR(new Date(r.period_start))} → {formatDateBR(new Date(r.period_end))}
                  </div>
                  <div className="text-[10px] text-muted-foreground truncate">
                    {r.metrics.length} métrica{r.metrics.length === 1 ? "" : "s"}
                  </div>
                </button>
                <button
                  onClick={() => onDelete(r.id)}
                  className="opacity-0 group-hover:opacity-100 rounded-full h-6 w-6 inline-flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                  aria-label="Excluir"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-[10px] font-mono tracking-widest text-muted-foreground uppercase">{label}</span>
      {children}
    </label>
  );
}

function buildReport(r: {
  clientName: string;
  period: string;
  metrics: MetricRow[];
  done: string;
  nextSteps: string;
  opinion: string;
}) {
  const div = "━━━━━━━━━━━━━━━━━━━";
  const metricsBlock = r.metrics.length
    ? r.metrics.map((m) => `${m.label}: ${m.value}`).join("\n")
    : "(preencha as métricas)";
  return `📊 RELATÓRIO SEMANAL – ${r.clientName}
Segue relatório semanal:
Período: ${r.period}
${div}
📈 MÉTRICAS DA SEMANA
${metricsBlock}
${div}
🛠️ O QUE FOI FEITO
${r.done || "(descreva as ações da semana)"}
${div}
🚀 PRÓXIMOS PASSOS
${r.nextSteps || "(liste os próximos passos)"}
${div}
💬 OPINIÃO DO GESTOR
${r.opinion || "(gere com IA ou escreva manualmente)"}
${div}
Tenham um ótimo final de semana!`;
}
