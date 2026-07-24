import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  CreditCard,
  LayoutDashboard,
  RefreshCw,
  Activity,
  TrendingUp,
  Eye,
  MousePointerClick,
  Users2,
  Target,
  AlertCircle,
  Mail,
  Phone,
  Building2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  formatBRL,
  verbaLiquida,
  verbaDiaria,
  healthBucket,
  PAYMENT_LABELS,
  type Client,
} from "@/lib/pulso-queries";
import { fetchAccountInsights, type MetaInsights } from "@/lib/meta.functions";

export const Route = createFileRoute("/_app/clientes/$id")({
  head: () => ({
    meta: [
      { title: "Cliente — PULSO CRM" },
      { name: "description", content: "Dashboard individual do cliente." },
      { property: "og:title", content: "Cliente — PULSO CRM" },
      { property: "og:description", content: "Dashboard individual do cliente." },
    ],
  }),
  component: ClientDetail,
});

type Tab = "overview" | "meta" | "payment";

function ClientDetail() {
  const { id } = Route.useParams();
  const [tab, setTab] = useState<Tab>("overview");

  const { data: client, isLoading } = useQuery({
    queryKey: ["client", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("clients").select("*").eq("id", id).single();
      if (error) throw error;
      return data as Client;
    },
  });

  if (isLoading) {
    return <div className="text-xs font-mono tracking-widest text-muted-foreground">CARREGANDO...</div>;
  }
  if (!client) {
    return (
      <div className="glass-panel p-8 text-center">
        <p className="text-sm text-muted-foreground">Cliente não encontrado.</p>
        <Link to="/clientes" className="mt-3 inline-block text-xs font-mono tracking-widest text-primary">
          ← VOLTAR
        </Link>
      </div>
    );
  }

  const bucket = healthBucket(client.health_score);
  const healthColor =
    bucket === "saudavel" ? "text-success" : bucket === "atencao" ? "text-warning" : "text-primary";

  const tabs: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "overview", label: "Visão Geral", icon: LayoutDashboard },
    { id: "meta", label: "Meta Ads", icon: BarChart3 },
    { id: "payment", label: "Pagamento", icon: CreditCard },
  ];

  return (
    <div className="space-y-6">
      <Link
        to="/clientes"
        className="inline-flex items-center gap-1.5 text-[10px] font-mono tracking-widest text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3 w-3" /> CLIENTES
      </Link>

      <header className="glass-panel p-6 flex items-center gap-5">
        <ClientLogo path={client.logo_url} name={client.name} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-[10px] font-mono tracking-widest text-muted-foreground">
            <Building2 className="h-3 w-3" /> {client.company ?? client.segment ?? "CLIENTE"}
          </div>
          <h1 className="text-2xl font-bold tracking-tight">{client.name}</h1>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {client.email && (
              <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" /> {client.email}</span>
            )}
            {client.phone && (
              <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" /> {client.phone}</span>
            )}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] font-mono tracking-widest text-muted-foreground">HEALTH</div>
          <div className={`text-3xl font-bold tabular-nums ${healthColor} flex items-center gap-2 justify-end`}>
            <Activity className={`h-6 w-6 ${healthColor}`} />
            {client.health_score}
          </div>
        </div>
      </header>

      <div className="flex gap-1 border-b border-white/10">
        {tabs.map(({ id: tid, label, icon: Icon }) => (
          <button
            key={tid}
            onClick={() => setTab(tid)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === tid
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === "overview" && <OverviewTab client={client} />}
      {tab === "meta" && <MetaTab client={client} />}
      {tab === "payment" && <PaymentTab client={client} />}
    </div>
  );
}

function OverviewTab({ client }: { client: Client }) {
  const mensal = Number(client.monthly_investment);
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      <MetricCard label="VERBA MENSAL" value={formatBRL(mensal)} />
      <MetricCard label="VERBA -13%" value={formatBRL(verbaLiquida(mensal))} sub="Após imposto Meta" />
      <MetricCard label="VERBA DIÁRIA" value={formatBRL(verbaDiaria(mensal))} sub="Baseado no mês atual" />
      <div className="glass-panel p-5 md:col-span-3">
        <div className="text-[10px] font-mono tracking-widest text-muted-foreground mb-2">OBSERVAÇÕES</div>
        <p className="text-sm whitespace-pre-wrap">{client.notes || "Sem observações."}</p>
      </div>
    </div>
  );
}

type Preset = "today" | "yesterday" | "last_7d" | "last_30d" | "this_month" | "last_month";
const PRESETS: { value: Preset; label: string }[] = [
  { value: "today", label: "HOJE" },
  { value: "yesterday", label: "ONTEM" },
  { value: "last_7d", label: "7 DIAS" },
  { value: "last_30d", label: "30 DIAS" },
  { value: "this_month", label: "MÊS ATUAL" },
  { value: "last_month", label: "MÊS ANTERIOR" },
];

function MetaTab({ client }: { client: Client }) {
  const [preset, setPreset] = useState<Preset>("last_30d");
  const runFetch = useServerFn(fetchAccountInsights);
  const hasAccount = !!client.meta_ad_account_id?.trim();

  const { data, isFetching, refetch, error } = useQuery({
    queryKey: ["meta-insights", client.id, preset],
    queryFn: () => runFetch({ data: { ad_account_id: client.meta_ad_account_id!, date_preset: preset } }),
    enabled: hasAccount,
  });

  if (!hasAccount) {
    return (
      <div className="glass-panel p-6 flex items-center gap-3 text-sm text-muted-foreground">
        <AlertCircle className="h-4 w-4 text-warning" />
        Este cliente não tem Meta Ad Account ID configurada. Edite o cliente e adicione o ID (act_...).
      </div>
    );
  }

  const insights: MetaInsights | undefined = data;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.value}
              onClick={() => setPreset(p.value)}
              className={`rounded-md px-3 py-1.5 text-[10px] font-mono tracking-widest border transition-colors ${
                preset === p.value
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-white/10 bg-white/[0.03] text-muted-foreground hover:text-foreground"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-mono tracking-widest hover:bg-white/10 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} /> ATUALIZAR
        </button>
      </div>

      {error && (
        <div className="glass-panel p-4 text-sm text-destructive">Erro: {(error as Error).message}</div>
      )}
      {insights?.error && (
        <div className="glass-panel p-4 text-sm text-destructive">Meta: {insights.error}</div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <MetricCard icon={<TrendingUp className="h-4 w-4" />} label="INVESTIMENTO" value={fmtMoney(insights?.spend ?? 0, insights?.currency)} />
        <MetricCard icon={<Eye className="h-4 w-4" />} label="IMPRESSÕES" value={fmtInt(insights?.impressions ?? 0)} />
        <MetricCard icon={<MousePointerClick className="h-4 w-4" />} label="CLIQUES" value={fmtInt(insights?.clicks ?? 0)} sub={`CTR ${(insights?.ctr ?? 0).toFixed(2)}%`} />
        <MetricCard icon={<Users2 className="h-4 w-4" />} label="LEADS" value={fmtInt(insights?.leads ?? 0)} />
        <MetricCard icon={<Target className="h-4 w-4" />} label="CPA" value={insights?.cpa != null ? fmtMoney(insights.cpa, insights.currency) : "—"} sub={`CPM ${fmtMoney(insights?.cpm ?? 0, insights?.currency)}`} />
      </div>

      <div className="glass-panel p-4 flex items-center justify-between text-xs">
        <span className="font-mono tracking-widest text-muted-foreground">CAMPANHAS ATIVAS</span>
        <span className="text-lg font-bold tabular-nums">{insights?.campaigns_active ?? 0}</span>
      </div>
    </div>
  );
}

function PaymentTab({ client }: { client: Client }) {
  const mensal = Number(client.monthly_investment);
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div className="glass-panel p-5">
        <div className="text-[10px] font-mono tracking-widest text-muted-foreground">MÉTODO DE PAGAMENTO</div>
        <div className="mt-2 flex items-center gap-2 text-2xl font-bold">
          <CreditCard className="h-6 w-6 text-primary" />
          {PAYMENT_LABELS[client.payment_method]}
        </div>
      </div>
      <MetricCard label="VERBA MENSAL" value={formatBRL(mensal)} />
      <MetricCard label="VERBA LÍQUIDA (-13%)" value={formatBRL(verbaLiquida(mensal))} sub="Após imposto da Meta" />
      <MetricCard label="VERBA DIÁRIA" value={formatBRL(verbaDiaria(mensal))} sub="Distribuída no mês atual" />
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
  sub,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="glass-panel p-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        {icon}
        <span className="text-[10px] font-mono tracking-widest">{label}</span>
      </div>
      <div className="mt-2 text-xl font-bold tabular-nums">{value}</div>
      {sub && <div className="text-[10px] text-muted-foreground mt-0.5">{sub}</div>}
    </div>
  );
}

function ClientLogo({ path, name }: { path: string | null; name: string }) {
  const { data: url } = useQuery({
    queryKey: ["logo", path],
    queryFn: async () => {
      if (!path) return null;
      const { data } = await supabase.storage.from("client-logos").createSignedUrl(path, 3600);
      return data?.signedUrl ?? null;
    },
    enabled: !!path,
  });
  if (url) {
    return <img src={url} alt={name} className="h-16 w-16 rounded-lg object-cover border border-white/10" />;
  }
  return (
    <div className="h-16 w-16 rounded-lg border border-white/10 bg-white/[0.03] flex items-center justify-center text-lg font-bold text-muted-foreground">
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

function fmtMoney(v: number, currency?: string | null) {
  const c = currency || "BRL";
  try {
    return v.toLocaleString("pt-BR", { style: "currency", currency: c });
  } catch {
    return `${c} ${v.toFixed(2)}`;
  }
}
function fmtInt(v: number) {
  return v.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
}
