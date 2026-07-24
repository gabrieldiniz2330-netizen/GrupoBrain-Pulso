import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, CheckSquare, Square, Trash2, AlertTriangle, User } from "lucide-react";
import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fetchAgenda, fetchClients, URGENCY_LABELS, type AgendaItem, type Urgency } from "@/lib/pulso-queries";
import { toast } from "sonner";
import { PulsoSelect, PulsoDatePicker } from "@/components/pulso-inputs";
import { BTN_MONO, BTN_MONO_ACTIVE, BTN_ICON_DANGER, BTN_PRIMARY, BTN_PRIMARY_STYLE } from "@/components/pulso-buttons";


export const Route = createFileRoute("/_app/tarefas")({
  head: () => ({
    meta: [
      { title: "Tarefas — PULSO CRM" },
      { name: "description", content: "Gerencie tarefas pessoais e por cliente com grau de urgência." },
      { property: "og:title", content: "Tarefas — PULSO CRM" },
      { property: "og:description", content: "Gerencie tarefas pessoais e por cliente com grau de urgência." },
    ],
  }),
  component: Tarefas,
});

const URGENCY_STYLE: Record<Urgency, string> = {
  urgente: "border-destructive/40 bg-destructive/10 text-destructive",
  moderada: "border-warning/40 bg-warning/10 text-warning",
  tranquila: "border-success/40 bg-success/10 text-success",
};

function Tarefas() {
  const qc = useQueryClient();
  const { data: all = [], isLoading } = useQuery({ queryKey: ["agenda"], queryFn: fetchAgenda });
  const { data: clients = [] } = useQuery({ queryKey: ["clients"], queryFn: fetchClients });
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState<"todas" | "abertas" | "concluidas">("abertas");

  const tarefas = useMemo(() => {
    const list = all.filter((i) => i.kind === "tarefa");
    if (filter === "abertas") return list.filter((i) => !i.completed);
    if (filter === "concluidas") return list.filter((i) => i.completed);
    return list;
  }, [all, filter]);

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

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Tarefas</h2>
          <p className="text-sm text-muted-foreground mt-1">{tarefas.length} tarefa(s) exibida(s).</p>
        </div>
        <button
          onClick={() => setShowForm((s) => !s)}
          className={BTN_PRIMARY}
          style={BTN_PRIMARY_STYLE}
        >
          <Plus className="h-3 w-3" /> NOVA TAREFA
        </button>
      </div>

      <div className="flex gap-2">
        {(["abertas", "concluidas", "todas"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={filter === f ? BTN_MONO_ACTIVE : BTN_MONO}
          >
            {f}
          </button>
        ))}
      </div>

      {showForm && <NewTaskForm clients={clients} onDone={() => setShowForm(false)} />}

      <div className="glass-panel overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Carregando...</div>
        ) : tarefas.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">
            Nenhuma tarefa. Clique em NOVA TAREFA.
          </div>
        ) : (
          tarefas.map((t) => {
            const client = clients.find((c) => c.id === t.client_id);
            const created = new Date(t.created_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
            const due = t.due_at ? new Date(t.due_at) : null;
            const dueStr = due ? due.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "2-digit" }) : "Sem prazo";
            const overdue = due && !t.completed && due.getTime() < Date.now();
            const u = (t.urgency ?? "moderada") as Urgency;
            return (
              <div key={t.id} className="flex items-start gap-4 px-5 py-4 border-b border-white/5 last:border-0 hover:bg-white/[0.03] transition-colors">
                <button onClick={() => toggle.mutate(t)} className="mt-0.5 text-muted-foreground hover:text-primary transition-colors">
                  {t.completed ? <CheckSquare className="h-5 w-5 text-success" /> : <Square className="h-5 w-5" />}
                </button>
                <div className="flex-1 min-w-0">
                  <div className={`text-sm font-medium ${t.completed ? "line-through text-muted-foreground" : ""}`}>
                    {t.title}
                  </div>
                  {t.description && <div className="text-xs text-muted-foreground mt-0.5">{t.description}</div>}
                  <div className="flex flex-wrap items-center gap-3 mt-2 text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                    <span className="flex items-center gap-1"><User className="h-3 w-3" />{client?.name ?? "Pessoal"}</span>
                    <span>Criada: {created}</span>
                    <span className={overdue ? "text-destructive" : ""}>Prazo: {dueStr}</span>
                  </div>
                </div>
                <span className={`shrink-0 text-[10px] font-semibold uppercase tracking-widest px-2.5 py-1 rounded-full border flex items-center gap-1 ${URGENCY_STYLE[u]}`}>
                  {u === "urgente" && <AlertTriangle className="h-3 w-3" />}
                  {URGENCY_LABELS[u]}
                </span>
                <button onClick={() => del.mutate(t.id)} className={BTN_ICON_DANGER} aria-label="Excluir tarefa">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

function NewTaskForm({ clients, onDone }: { clients: { id: string; name: string }[]; onDone: () => void }) {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [clientId, setClientId] = useState(""); // "" = pessoal
  const [dueAt, setDueAt] = useState("");
  const [urgency, setUrgency] = useState<Urgency>("moderada");

  const create = useMutation({
    mutationFn: async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Sem sessão");
      const { error } = await supabase.from("agenda_items").insert({
        owner_id: userData.user.id,
        kind: "tarefa",
        title,
        description: description || null,
        client_id: clientId || null,
        due_at: dueAt ? new Date(dueAt).toISOString() : null,
        urgency,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agenda"] });
      toast.success("Tarefa criada");
      onDone();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  return (
    <form onSubmit={(e) => { e.preventDefault(); create.mutate(); }} className="glass-panel p-5 space-y-4">
      <div>
        <label className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Para quem?</label>
        <div className="mt-1">
          <PulsoSelect
            value={clientId || "__pessoal"}
            onValueChange={(v) => setClientId(v === "__pessoal" ? "" : v)}
            placeholder="Selecione"
            options={[
              { value: "__pessoal", label: "Tarefa pessoal" },
              ...clients.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </div>
      </div>
      <div>
        <label className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">O que precisa ser feito? *</label>
        <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex: Enviar relatório mensal" className="mt-1 w-full rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-sm outline-none hover:border-white/20 focus:border-primary/50" />
      </div>
      <div>
        <label className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Detalhes</label>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="mt-1 w-full rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-sm outline-none hover:border-white/20 focus:border-primary/50" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Data limite</label>
          <div className="mt-1">
            <PulsoDatePicker value={dueAt} onChange={setDueAt} placeholder="Selecionar data" />
          </div>
        </div>
        <div>
          <label className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Grau de urgência</label>
          <div className="mt-1 flex gap-2">
            {(["urgente", "moderada", "tranquila"] as const).map((u) => {
              const dot = u === "urgente" ? "bg-destructive" : u === "moderada" ? "bg-warning" : "bg-success";
              const selected = urgency === u;
              return (
                <button
                  type="button" key={u} onClick={() => setUrgency(u)}
                  className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-[11px] font-bold tracking-widest uppercase border transition-all ${
                    selected ? URGENCY_STYLE[u] : "border-white/10 text-muted-foreground hover:text-foreground hover:border-white/20"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${dot} ${selected ? "animate-pulse" : "opacity-70"}`} />
                  {URGENCY_LABELS[u]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onDone} className={BTN_MONO}>Cancelar</button>
        <button type="submit" disabled={create.isPending} className={BTN_PRIMARY} style={BTN_PRIMARY_STYLE}>
          {create.isPending ? "..." : "Criar tarefa"}
        </button>
      </div>
    </form>
  );
}
