import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Zap, ChevronLeft, ChevronRight, ListTodo, ArrowRight, Check, CalendarClock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchClients, fetchAgenda, healthBucket, type AgendaItem, type Urgency } from "@/lib/pulso-queries";
import { getCachedLogoUrl, loadLogoUrl, prefetchLogos } from "@/lib/logo-cache";

export const Route = createFileRoute("/_app/")({
  head: () => ({
    meta: [
      { title: "Dashboard — PULSO CRM" },
      { name: "description", content: "Health da carteira e visão geral dos clientes ativos." },
      { property: "og:title", content: "Dashboard — PULSO CRM" },
      { property: "og:description", content: "Health da carteira em tempo real." },
    ],
  }),
  component: Dashboard,
});

function EkgLine({ color = "currentColor", variant = "fast" }: { color?: string; variant?: "fast" | "slow" }) {
  const uid = variant + "-" + color.replace(/[^a-z]/gi, "");
  const dur = variant === "fast" ? "1.6s" : "2.8s";
  return (
    <svg viewBox="0 0 240 48" className="h-10 w-full overflow-visible" preserveAspectRatio="none">
      <defs>
        <linearGradient id={`grad-${uid}`} x1="0" x2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0" />
          <stop offset="35%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="1" />
        </linearGradient>
        <filter id={`glow-${uid}`}>
          <feGaussianBlur stdDeviation="2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <path
        d="M0 24 L60 24 L72 24 L80 10 L88 38 L96 24 L140 24 L150 24 L158 4 L166 44 L174 24 L240 24"
        fill="none"
        stroke={`url(#grad-${uid})`}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter={`url(#glow-${uid})`}
        pathLength={100}
        strokeDasharray="18 82"
        className={variant === "fast" ? "ekg-line" : "ekg-sweep"}
      />
      <circle r="2.5" fill={color} filter={`url(#glow-${uid})`}>
        <animateMotion
          dur={dur}
          repeatCount="indefinite"
          path="M0 24 L60 24 L72 24 L80 10 L88 38 L96 24 L140 24 L150 24 L158 4 L166 44 L174 24 L240 24"
        />
      </circle>
    </svg>
  );
}


function ClientLogo({ path, name, size = "md" }: { path: string | null; name: string; size?: "md" | "lg" }) {
  const [url, setUrl] = useState<string | null>(() => getCachedLogoUrl(path));
  useEffect(() => {
    const cached = getCachedLogoUrl(path);
    if (cached) {
      setUrl(cached);
      return;
    }
    let alive = true;
    loadLogoUrl(path).then((u) => {
      if (alive) setUrl(u);
    });
    return () => {
      alive = false;
    };
  }, [path]);
  const dim = size === "lg" ? "h-14 w-14 text-base" : "h-12 w-12 text-sm";
  if (!path || !url) {
    return (
      <div className={`grid ${dim} shrink-0 place-items-center rounded-lg bg-white/5 border border-white/10 font-bold`}>
        {name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
      </div>
    );
  }
  return <img src={url} alt={name} className={`${dim} shrink-0 rounded-lg object-cover border border-white/10 bg-white/5`} loading="eager" />;
}

function Dashboard() {
  const { data: clients = [] } = useQuery({ queryKey: ["clients"], queryFn: fetchClients });
  const { data: agenda = [] } = useQuery({ queryKey: ["agenda"], queryFn: fetchAgenda });

  useEffect(() => {
    prefetchLogos(clients.map((c) => c.logo_url));
  }, [clients]);

  const [idx, setIdx] = useState(0);
  useEffect(() => {
    if (clients.length <= 1) return;
    const id = setInterval(() => setIdx((i) => (i + 1) % clients.length), 6000);
    return () => clearInterval(id);
  }, [clients.length]);
  useEffect(() => {
    if (idx >= clients.length) setIdx(0);
  }, [clients.length, idx]);

  const total = clients.length;
  const totalInvest = clients.reduce((s, c) => s + Number(c.monthly_investment || 0), 0);
  const avg = total ? totalInvest / total : 0;
  const perDay = totalInvest / 30;
  const buckets = { saudavel: 0, atencao: 0, critico: 0 };
  clients.forEach((c) => { buckets[healthBucket(c.health_score)]++; });
  const healthAvg = total ? Math.round(clients.reduce((s, c) => s + c.health_score, 0) / total) : 0;
  const maior = clients.slice().sort((a, b) => Number(b.monthly_investment) - Number(a.monthly_investment))[0];
  const thisMonthMeetings = agenda.filter((a) => a.kind === "reuniao" && a.scheduled_at && new Date(a.scheduled_at).getMonth() === new Date().getMonth()).length;

  const fmt = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const stats = [
    { label: "CLIENTES ATIVOS", value: String(total) },
    { label: "VERBA DE TRÁFEGO/MÊS", value: `R$ ${fmt(totalInvest)}` },
    { label: "VERBA MÉDIA/CLIENTE", value: `R$ ${fmt(avg)}` },
    { label: "INVESTIMENTO/DIA", value: `R$ ${fmt(perDay)}` },
    { label: "REUNIÕES ESTE MÊS", value: String(thisMonthMeetings) },
    { label: "MAIOR CONTA", value: maior?.name.toUpperCase() ?? "—", sub: maior ? `R$ ${fmt(Number(maior.monthly_investment))}` : undefined },
  ];

  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);

  const current = clients[idx];
  const currentBucket = current ? healthBucket(current.health_score) : "saudavel";
  const currentColor =
    currentBucket === "saudavel" ? "text-success" : currentBucket === "atencao" ? "text-warning" : "text-destructive";
  const healthAvgBucket = healthBucket(healthAvg);
  const healthAvgColor =
    healthAvgBucket === "saudavel" ? "text-success" : healthAvgBucket === "atencao" ? "text-warning" : "text-destructive";
  const prev = () => setIdx((i) => (i - 1 + clients.length) % Math.max(clients.length, 1));
  const next = () => setIdx((i) => (i + 1) % Math.max(clients.length, 1));

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-block rounded-full px-4 py-1.5 text-[10px] font-bold tracking-[0.3em] text-primary-foreground" style={{ background: "var(--gradient-primary)" }}>
          VISÃO GERAL
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="glass-panel p-4">
            <div className="text-[10px] font-mono tracking-[0.15em] text-muted-foreground">{s.label}</div>
            <div className="mt-3 text-xl font-bold tabular-nums leading-tight">{s.value}</div>
            {s.sub && <div className="text-xs text-muted-foreground mt-1">{s.sub}</div>}
          </div>
        ))}
      </div>

      {/* Tarefas & reuniões do dia — visualização rápida */}
      <TasksPanel />

      {/* Saúde dos clientes — rotativa a cada 6s */}
      <div className="glass-panel p-5">
        <div className="flex items-center justify-between mb-4 gap-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
            <span className="text-[11px] font-mono font-semibold tracking-[0.2em] text-muted-foreground">SAÚDE DOS CLIENTES</span>
          </div>
          {total > 1 && (
            <div className="flex items-center gap-2">
              <button
                onClick={prev}
                aria-label="Cliente anterior"
                className="grid h-6 w-6 place-items-center rounded-md border border-white/10 bg-white/[0.02] text-muted-foreground hover:text-foreground hover:border-primary/40 hover:bg-primary/10 transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <div className="flex items-center gap-1.5">
                {clients.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setIdx(i)}
                    aria-label={`Ir para cliente ${i + 1}`}
                    className={`h-1.5 rounded-full transition-all ${i === idx ? "w-6 bg-primary" : "w-1.5 bg-white/15 hover:bg-white/30"}`}
                  />
                ))}
              </div>
              <button
                onClick={next}
                aria-label="Próximo cliente"
                className="grid h-6 w-6 place-items-center rounded-md border border-white/10 bg-white/[0.02] text-muted-foreground hover:text-foreground hover:border-primary/40 hover:bg-primary/10 transition-colors"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {!current ? (
          <div className="py-8 text-center">
            <p className="text-sm text-muted-foreground">Nenhum cliente cadastrado ainda.</p>
            <p className="text-xs text-muted-foreground/70 mt-1">Cadastre clientes na aba Clientes para ver a saúde da sua carteira aqui.</p>
          </div>
        ) : (
          <div key={current.id} className="card-swap flex items-center justify-between gap-4 px-1 py-2 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <ClientLogo path={current.logo_url} name={current.name} size="lg" />
              <div className="min-w-0">
                <div className="text-base font-bold truncate">{current.name}</div>
                <div className="text-xs text-muted-foreground truncate">{current.segment ?? current.company ?? "—"}</div>
              </div>
            </div>
            <div className="flex items-center gap-4 shrink-0">
              <div className={`w-40 ${currentColor}`}>
                <EkgLine color="currentColor" variant="fast" />
              </div>
              <div className="text-right">
                <div className={`text-3xl font-bold tabular-nums ${currentColor}`}>{current.health_score}</div>
                <div className={`text-[10px] tracking-widest uppercase ${currentColor}`}>{currentBucket}</div>
              </div>
            </div>
          </div>
        )}
      </div>



      {/* Health da carteira */}
      <div className="glass-panel p-6">
        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-primary fill-primary" />
              <h3 className="text-base font-bold tracking-wide">HEALTH DA CARTEIRA</h3>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Score médio · {total} cliente(s) em tempo real</p>
          </div>
          <div className="flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-2.5 py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse" />
            <span className="text-[10px] font-mono font-semibold tracking-widest text-success">AO VIVO</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr_auto] gap-6 items-center">
          <div className="text-center">
            <div className={`text-6xl font-bold tabular-nums leading-none ${healthAvgColor}`}>{healthAvg}</div>
            <div className="text-xs text-muted-foreground mt-1">/100</div>
            <div className="text-[10px] tracking-[0.2em] text-muted-foreground mt-2">HEALTH MÉDIO</div>
            <div className={`mx-auto mt-3 w-32 ${healthAvgColor}`}>
              <EkgLine color="currentColor" variant="slow" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "SAUDÁVEIS", count: buckets.saudavel, pct: pct(buckets.saudavel), dot: "bg-success", bar: "bg-success" },
              { label: "ATENÇÃO", count: buckets.atencao, pct: pct(buckets.atencao), dot: "bg-warning", bar: "bg-warning" },
              { label: "CRÍTICO", count: buckets.critico, pct: pct(buckets.critico), dot: "bg-destructive", bar: "bg-destructive" },
            ].map((b) => (
              <div key={b.label} className="glass-panel p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-1.5">
                    <span className={`h-1.5 w-1.5 rounded-full ${b.dot}`} />
                    <span className="text-[10px] font-mono tracking-widest text-muted-foreground">{b.label}</span>
                  </div>
                  <span className="text-[10px] font-bold text-muted-foreground">{b.pct}%</span>
                </div>
                <div>
                  <span className="text-2xl font-bold tabular-nums">{b.count}</span>
                  <span className="text-xs text-muted-foreground ml-1">de {total}</span>
                </div>
                <div className="mt-2 h-0.5 rounded-full bg-white/5 overflow-hidden">
                  <div className={`h-full ${b.bar}`} style={{ width: `${b.pct}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3 text-right min-w-[140px]">
            <div>
              <div className="text-[10px] tracking-[0.2em] text-muted-foreground">FATURAMENTO</div>
              <div className="text-lg font-bold text-primary tabular-nums">R$ {fmt(totalInvest)}</div>
            </div>
            <div>
              <div className="text-[10px] tracking-[0.2em] text-muted-foreground">TICKET MÉDIO</div>
              <div className="text-lg font-bold tabular-nums">R$ {fmt(avg)}</div>
            </div>
            <div>
              <div className="text-[10px] tracking-[0.2em] text-muted-foreground">MAIOR CONTA</div>
              <div className="text-lg font-bold">{maior?.name ?? "—"}</div>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}

function TasksPanel() {
  const qc = useQueryClient();
  const { data: agenda = [] } = useQuery({ queryKey: ["agenda"], queryFn: fetchAgenda });
  const { data: clients = [] } = useQuery({ queryKey: ["clients"], queryFn: fetchClients });
  const clientName = (id: string | null) => (id ? clients.find((c) => c.id === id)?.name ?? "Cliente" : "Pessoal");

  const toggle = useMutation({
    mutationFn: async ({ id, completed }: { id: string; completed: boolean }) => {
      const { error } = await supabase.from("agenda_items").update({ completed }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agenda"] }),
  });

  const urgencyDot: Record<Urgency, string> = {
    urgente: "bg-destructive",
    moderada: "bg-warning",
    tranquila: "bg-success",
  };

  const now = Date.now();
  const items = agenda
    .filter((a) => !a.completed && (a.kind === "tarefa" || a.kind === "reuniao"))
    .slice()
    .sort((a, b) => {
      const av = timeOf(a);
      const bv = timeOf(b);
      return av - bv;
    });

  function timeOf(a: AgendaItem) {
    const iso = a.kind === "reuniao" ? a.scheduled_at : a.due_at;
    return iso ? new Date(iso).getTime() : Infinity;
  }

  const fmt = (a: AgendaItem) => {
    const iso = a.kind === "reuniao" ? a.scheduled_at : a.due_at;
    if (!iso) return "Sem data";
    const d = new Date(iso);
    if (a.kind === "reuniao") {
      return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    }
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  };

  return (
    <div className="glass-panel p-5">
      <div className="flex items-start justify-between mb-4 gap-3">
        <div className="flex items-center gap-2">
          <ListTodo className="h-4 w-4 text-primary" />
          <div>
            <div className="text-[11px] font-mono font-semibold tracking-[0.2em] text-muted-foreground">TAREFAS & REUNIÕES</div>
            <div className="text-xs text-muted-foreground/70 mt-0.5">Marque como feito · crie/edite em Tarefas ou Agenda</div>
          </div>
        </div>
        <Link
          to="/tarefas"
          className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.02] px-2.5 py-1 text-[10px] font-mono tracking-widest text-muted-foreground hover:text-foreground hover:border-primary/40 hover:bg-primary/10 transition-colors"
        >
          IR PARA TAREFAS <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="py-6 text-center text-sm text-muted-foreground">Nada pendente. 🎯</div>
      ) : (
        <ul className="divide-y divide-white/5">
          {items.map((a) => {
            const iso = a.kind === "reuniao" ? a.scheduled_at : a.due_at;
            const isOverdue = iso && new Date(iso).getTime() < now;
            const isMeeting = a.kind === "reuniao";
            return (
              <li key={a.id} className="flex items-center gap-3 py-2.5">
                <button
                  onClick={() => toggle.mutate({ id: a.id, completed: true })}
                  aria-label="Marcar como feito"
                  disabled={toggle.isPending}
                  className="grid h-5 w-5 shrink-0 place-items-center rounded border border-white/20 bg-white/[0.02] text-transparent hover:text-success hover:border-success/50 hover:bg-success/10 transition-colors"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                {isMeeting ? (
                  <CalendarClock className="h-4 w-4 shrink-0 text-primary" />
                ) : (
                  <span className={`h-2 w-2 shrink-0 rounded-full ${urgencyDot[a.urgency]}`} />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium truncate">{a.title}</div>
                  <div className="text-[11px] text-muted-foreground truncate">
                    {isMeeting ? "Reunião · " : ""}{clientName(a.client_id)}
                  </div>
                </div>
                <div className={`text-[11px] font-mono tabular-nums shrink-0 ${isOverdue ? "text-destructive" : "text-muted-foreground"}`}>
                  {fmt(a)}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
