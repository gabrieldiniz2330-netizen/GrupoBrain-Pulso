import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Calendar as CalendarIcon, Clock, Video, CheckSquare, Square, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fetchAgenda, fetchClients, type AgendaItem } from "@/lib/pulso-queries";
import { toast } from "sonner";
import { PulsoSelect, PulsoDatePicker } from "@/components/pulso-inputs";
import { BTN_MONO, BTN_ICON, BTN_PRIMARY, BTN_PRIMARY_STYLE } from "@/components/pulso-buttons";

export const Route = createFileRoute("/_app/agenda")({
  head: () => ({
    meta: [
      { title: "Agenda — PULSO CRM" },
      { name: "description", content: "Tarefas e reuniões com seus clientes." },
      { property: "og:title", content: "Agenda — PULSO CRM" },
      { property: "og:description", content: "Tarefas e reuniões com seus clientes." },
    ],
  }),
  component: Agenda,
});

const WEEKDAYS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
const MONTHS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function Agenda() {
  const qc = useQueryClient();
  const { data: items = [], isLoading } = useQuery({ queryKey: ["agenda"], queryFn: fetchAgenda });
  const { data: clients = [] } = useQuery({ queryKey: ["clients"], queryFn: fetchClients });
  const [showForm, setShowForm] = useState(false);
  const today = new Date();
  const [cursor, setCursor] = useState<Date>(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState<Date>(today);

  const monthDays = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const startWeekday = first.getDay();
    const start = new Date(first);
    start.setDate(first.getDate() - startWeekday);
    const days: Date[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      days.push(d);
    }
    return days;
  }, [cursor]);

  const itemsByDay = useMemo(() => {
    const map = new Map<string, AgendaItem[]>();
    for (const i of items) {
      const iso = i.scheduled_at ?? i.due_at;
      if (!iso) continue;
      const d = new Date(iso);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const arr = map.get(key) ?? [];
      arr.push(i);
      map.set(key, arr);
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => {
        const ai = a.scheduled_at ?? a.due_at ?? "";
        const bi = b.scheduled_at ?? b.due_at ?? "";
        return ai.localeCompare(bi);
      });
    }
    return map;
  }, [items]);

  const dayItems = itemsByDay.get(`${selected.getFullYear()}-${selected.getMonth()}-${selected.getDate()}`) ?? [];

  const toggle = useMutation({
    mutationFn: async (i: AgendaItem) => {
      const { error } = await supabase.from("agenda_items").update({ completed: !i.completed }).eq("id", i.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agenda"] }),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("agenda_items").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agenda"] }),
  });

  const goPrev = () => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1));
  const goNext = () => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1));
  const goToday = () => { const t = new Date(); setCursor(new Date(t.getFullYear(), t.getMonth(), 1)); setSelected(t); };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Agenda</h2>
          <p className="text-sm text-muted-foreground mt-1">{items.length} item(ns) na agenda.</p>
        </div>
        <button
          onClick={() => setShowForm((s) => !s)}
          className={BTN_PRIMARY}
          style={{ background: "var(--gradient-primary)" }}
        >
          <Plus className="h-3 w-3" /> NOVO
        </button>
      </div>

      {showForm && <NewItemForm clients={clients} onDone={() => setShowForm(false)} />}

      {/* Calendar toolbar */}
      <div className="glass-panel">
        <div className="flex items-center justify-between px-5 py-3 border-b border-white/10">
          <div className="flex items-center gap-3">
            <button onClick={goToday} className={BTN_MONO}>Hoje</button>
            <div className="flex items-center gap-1">
              <button onClick={goPrev} className={BTN_ICON} aria-label="Mês anterior">
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button onClick={goNext} className={BTN_ICON} aria-label="Próximo mês">
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <h3 className="text-lg font-bold">
              {MONTHS[cursor.getMonth()]} <span className="text-muted-foreground font-normal">{cursor.getFullYear()}</span>
            </h3>
          </div>
          <div className="flex items-center gap-4 text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-primary" /> Reunião</span>
            <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-warning" /> Tarefa</span>
          </div>
        </div>

        {/* Weekday header */}
        <div className="grid grid-cols-7 border-b border-white/10 bg-black/20">
          {WEEKDAYS.map((w) => (
            <div key={w} className="px-2 py-2 text-center text-[10px] font-mono font-semibold tracking-widest text-muted-foreground">
              {w}
            </div>
          ))}
        </div>

        {/* Month grid */}
        <div className="grid grid-cols-7 grid-rows-6">
          {monthDays.map((d, idx) => {
            const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
            const dayEvents = itemsByDay.get(key) ?? [];
            const outside = d.getMonth() !== cursor.getMonth();
            const isToday = sameDay(d, today);
            const isSelected = sameDay(d, selected);
            const rowLast = idx >= 35;
            const colLast = (idx % 7) === 6;
            return (
              <button
                key={idx}
                onClick={() => setSelected(new Date(d))}
                className={`group relative min-h-[92px] text-left p-1.5 transition-colors ${
                  colLast ? "" : "border-r border-white/5"
                } ${rowLast ? "" : "border-b border-white/5"} ${
                  outside ? "bg-black/10" : "bg-transparent"
                } ${isSelected ? "ring-1 ring-inset ring-primary/60 bg-primary/[0.04]" : "hover:bg-white/[0.02]"}`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs tabular-nums ${
                      isToday
                        ? "bg-primary text-primary-foreground font-bold"
                        : outside
                        ? "text-muted-foreground/40"
                        : "text-foreground/80"
                    }`}
                  >
                    {d.getDate()}
                  </span>
                  {dayEvents.length > 0 && (
                    <span className="text-[9px] font-mono text-muted-foreground">{dayEvents.length}</span>
                  )}
                </div>
                <div className="mt-1 space-y-1">
                  {dayEvents.slice(0, 3).map((ev) => {
                    const iso = ev.scheduled_at ?? ev.due_at;
                    const time = ev.kind === "reuniao" && iso
                      ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
                      : "";
                    const isReuniao = ev.kind === "reuniao";
                    return (
                      <div
                        key={ev.id}
                        className={`truncate rounded px-1.5 py-0.5 text-[10px] leading-tight ${
                          isReuniao
                            ? "bg-primary/15 text-primary border border-primary/25"
                            : "bg-warning/15 text-warning border border-warning/25"
                        } ${ev.completed ? "line-through opacity-60" : ""}`}
                      >
                        {time && <span className="mr-1 font-mono">{time}</span>}
                        {ev.title}
                      </div>
                    );
                  })}
                  {dayEvents.length > 3 && (
                    <div className="text-[9px] text-muted-foreground pl-1">+ {dayEvents.length - 3} mais</div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected day panel */}
      <div className="glass-panel overflow-hidden">
        <div className="px-6 py-3 border-b border-white/10 text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
          {selected.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })} · {dayItems.length} item(ns)
        </div>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Carregando...</div>
        ) : dayItems.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Nada agendado para este dia.</div>
        ) : (
          dayItems.map((i) => {
            const client = clients.find((c) => c.id === i.client_id);
            const iso = i.scheduled_at ?? i.due_at;
            const when = iso
              ? i.kind === "reuniao"
                ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
                : new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })
              : "—";
            return (
              <div key={i.id} className="flex items-center gap-4 px-6 py-4 border-b border-white/5 last:border-0 hover:bg-white/[0.02]">
                {i.kind === "tarefa" ? (
                  <button onClick={() => toggle.mutate(i)} className="text-muted-foreground hover:text-primary">
                    {i.completed ? <CheckSquare className="h-5 w-5 text-success" /> : <Square className="h-5 w-5" />}
                  </button>
                ) : (
                  <div className="grid h-10 w-10 place-items-center rounded-lg" style={{ background: "var(--gradient-primary)" }}>
                    <Video className="h-4 w-4 text-primary-foreground" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className={`text-sm font-medium truncate ${i.completed ? "line-through text-muted-foreground" : ""}`}>{i.title}</div>
                  <div className="text-xs text-muted-foreground truncate">{client?.name ?? "Pessoal"}{i.description ? ` · ${i.description}` : ""}</div>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground shrink-0">
                  {i.kind === "reuniao" ? <Clock className="h-3 w-3" /> : <CalendarIcon className="h-3 w-3" />}
                  {when}
                </div>
                <span className={`text-[10px] font-mono font-semibold uppercase tracking-widest px-2.5 py-1 rounded-full border ${
                  i.kind === "reuniao" ? "border-primary/30 bg-primary/10 text-primary" : "border-warning/30 bg-warning/10 text-warning"
                }`}>
                  {i.kind === "reuniao" ? "Reunião" : "Tarefa"}
                </span>
                <button onClick={() => del.mutate(i.id)} className="p-1.5 text-muted-foreground hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

function NewItemForm({ clients, onDone }: { clients: { id: string; name: string }[]; onDone: () => void }) {
  const qc = useQueryClient();
  const [kind, setKind] = useState<"tarefa" | "reuniao">("reuniao");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [clientId, setClientId] = useState("__none__");
  const [date, setDate] = useState<string>(""); // YYYY-MM-DD
  const [time, setTime] = useState<string>("09:00"); // HH:MM

  const create = useMutation({
    mutationFn: async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Sem sessão");
      let iso: string | null = null;
      if (date) {
        const [y, m, d] = date.split("-").map(Number);
        if (kind === "reuniao") {
          const [hh, mm] = (time || "09:00").split(":").map(Number);
          iso = new Date(y, (m ?? 1) - 1, d ?? 1, hh ?? 9, mm ?? 0).toISOString();
        } else {
          iso = new Date(y, (m ?? 1) - 1, d ?? 1, 12, 0).toISOString();
        }
      }
      const { error } = await supabase.from("agenda_items").insert({
        owner_id: userData.user.id,
        kind,
        title,
        description: description || null,
        client_id: clientId && clientId !== "__none__" ? clientId : null,
        scheduled_at: kind === "reuniao" ? iso : null,
        due_at: kind === "tarefa" ? iso : null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agenda"] });
      toast.success("Adicionado");
      onDone();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  const clientOptions = [
    { value: "__none__", label: "— Sem cliente (pessoal) —" },
    ...clients.map((c) => ({ value: c.id, label: c.name })),
  ];

  return (
    <form onSubmit={(e) => { e.preventDefault(); create.mutate(); }} className="glass-panel p-5 space-y-3">
      <div className="flex gap-2">
        {(["reuniao", "tarefa"] as const).map((t) => (
          <button
            type="button" key={t} onClick={() => setKind(t)}
            className={`px-3 py-1 rounded-full text-[10px] font-mono tracking-widest uppercase transition-all ${
              kind === t ? "text-primary-foreground" : "border border-white/10 text-muted-foreground hover:text-foreground"
            }`}
            style={kind === t ? { background: "var(--gradient-primary)" } : undefined}
          >
            {t === "tarefa" ? "Tarefa" : "Reunião"}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Título *"
          className="rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-sm outline-none hover:border-white/20 focus:border-primary/50"
        />
        <PulsoSelect
          value={clientId}
          onValueChange={setClientId}
          placeholder="Selecionar cliente"
          options={clientOptions}
        />
        <PulsoDatePicker value={date} onChange={setDate} placeholder={kind === "reuniao" ? "Data da reunião" : "Data da tarefa"} />
        {kind === "reuniao" ? (
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-sm outline-none hover:border-white/20 focus:border-primary/50 [color-scheme:dark]"
          />
        ) : (
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Observação"
            className="rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-sm outline-none hover:border-white/20 focus:border-primary/50"
          />
        )}
        {kind === "reuniao" && (
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Observação"
            className="md:col-span-2 rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-sm outline-none hover:border-white/20 focus:border-primary/50"
          />
        )}
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onDone} className={BTN_MONO}>Cancelar</button>
        <button
          type="submit"
          disabled={create.isPending}
          className={BTN_PRIMARY + " disabled:opacity-50"}
          style={{ background: "var(--gradient-primary)" }}
        >
          {create.isPending ? "..." : "Adicionar"}
        </button>
      </div>
    </form>
  );
}
