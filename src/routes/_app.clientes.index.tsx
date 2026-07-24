import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Plus, Search, Trash2, Activity, Upload, Image as ImageIcon, Pencil, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchClients,
  healthBucket,
  verbaLiquida,
  verbaDiaria,
  daysInCurrentMonth,
  formatBRL,
  PAYMENT_LABELS,
  type Client,
} from "@/lib/pulso-queries";
import { getCachedLogoUrl, loadLogoUrl, prefetchLogos } from "@/lib/logo-cache";
import { toast } from "sonner";
import { PulsoSelect } from "@/components/pulso-inputs";
import { BTN_MONO, BTN_ICON, BTN_ICON_DANGER, BTN_PRIMARY, BTN_PRIMARY_STYLE } from "@/components/pulso-buttons";

export const Route = createFileRoute("/_app/clientes/")({
  head: () => ({
    meta: [
      { title: "Clientes — PULSO CRM" },
      { name: "description", content: "Gerencie sua carteira de clientes." },
      { property: "og:title", content: "Clientes — PULSO CRM" },
      { property: "og:description", content: "Gerencie sua carteira de clientes." },
    ],
  }),
  component: Clientes,
});

function Clientes() {
  const qc = useQueryClient();
  const { data: clients = [], isLoading } = useQuery({ queryKey: ["clients"], queryFn: fetchClients });
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    prefetchLogos(clients.map((c) => c.logo_url));
  }, [clients]);

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("clients").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clients"] });
      toast.success("Cliente removido");
    },
  });

  const filtered = clients.filter((c) =>
    [c.name, c.company, c.segment].filter(Boolean).some((v) => v!.toLowerCase().includes(q.toLowerCase())),
  );

  const closeForm = () => { setShowForm(false); setEditing(null); };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Clientes</h2>
          <p className="text-sm text-muted-foreground mt-1">{clients.length} cliente(s) na sua carteira.</p>
        </div>
        <button
          onClick={() => { setEditing(null); setShowForm((s) => !s); }}
          className={BTN_PRIMARY}
          style={BTN_PRIMARY_STYLE}
        >
          <Plus className="h-3 w-3" /> NOVO CLIENTE
        </button>
      </div>

      {(showForm || editing) && <NewClientForm client={editing} onDone={closeForm} />}

      <div className="glass-panel p-4">
        <div className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 hover:border-white/20 focus-within:border-primary/50">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nome, empresa, segmento..."
            className="flex-1 bg-transparent text-sm outline-none"
          />
        </div>
      </div>

      <div className="glass-panel overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Carregando...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <UsersIcon className="mx-auto h-8 w-8 text-muted-foreground/50" />
            <p className="mt-3 text-sm text-muted-foreground">Nenhum cliente cadastrado ainda.</p>
            <p className="text-xs text-muted-foreground/70">Clique em NOVO CLIENTE para começar.</p>
          </div>
        ) : (
          <div className="text-sm">
            <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr_auto] gap-3 border-b border-white/5 px-5 py-3 text-[10px] font-mono tracking-widest text-muted-foreground">
              <div>EMPRESA</div>
              <div>VERBA MENSAL</div>
              <div>-13% (LÍQUIDA)</div>
              <div>DIÁRIA</div>
              <div>PAGAMENTO</div>
              <div>HEALTH</div>
              <div className="text-right">AÇÕES</div>
            </div>
            {filtered.map((c) => (
              <ClientRow
                key={c.id}
                c={c}
                onDelete={() => del.mutate(c.id)}
                onEdit={() => { setShowForm(false); setEditing(c); }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ClientLogo({ path, name }: { path: string | null; name: string }) {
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
  if (!path || !url) {
    return (
      <div className="flex h-9 w-9 items-center justify-center rounded-md border border-white/10 bg-white/[0.03] text-[10px] font-bold text-muted-foreground">
        {name.slice(0, 2).toUpperCase()}
      </div>
    );
  }
  return <img src={url} alt={name} className="h-9 w-9 rounded-md object-cover border border-white/10" loading="eager" />;
}

function ClientRow({ c, onDelete, onEdit }: { c: Client; onDelete: () => void; onEdit: () => void }) {
  const bucket = healthBucket(c.health_score);
  const color = bucket === "saudavel" ? "text-success" : bucket === "atencao" ? "text-warning" : "text-primary";
  const mensal = Number(c.monthly_investment);
  const stop = (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); };
  return (
    <Link
      to="/clientes/$id"
      params={{ id: c.id }}
      className="group grid grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr_auto] gap-3 items-center border-b border-white/5 px-5 py-4 hover:bg-white/[0.03] transition-colors"
    >
      <div className="flex items-center gap-3 min-w-0">
        <ClientLogo path={c.logo_url} name={c.name} />
        <div className="min-w-0">
          <div className="font-semibold truncate group-hover:text-primary transition-colors">{c.name}</div>
          <div className="text-xs text-muted-foreground truncate">{c.segment ?? "sem segmento"}</div>
        </div>
      </div>
      <div className="font-bold tabular-nums">{formatBRL(mensal)}</div>
      <div className="tabular-nums text-muted-foreground">{formatBRL(verbaLiquida(mensal))}</div>
      <div className="tabular-nums text-muted-foreground">{formatBRL(verbaDiaria(mensal))}</div>
      <div>
        <span className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[10px] font-mono tracking-widest uppercase">
          {PAYMENT_LABELS[c.payment_method]}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Activity className={`h-4 w-4 ${color}`} />
        <span className={`font-bold tabular-nums ${color}`}>{c.health_score}</span>
      </div>
      <div className="flex items-center justify-end gap-1.5" onClick={stop}>
        <button
          onClick={(e) => { stop(e); onEdit(); }}
          title="Editar"
          aria-label="Editar cliente"
          className={BTN_ICON}
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={(e) => { stop(e); onDelete(); }}
          title="Excluir"
          aria-label="Excluir cliente"
          className={BTN_ICON_DANGER}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/40 group-hover:text-primary transition-colors ml-1" />
      </div>
    </Link>
  );
}

function NewClientForm({ client, onDone }: { client?: Client | null; onDone: () => void }) {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const isEdit = !!client;
  const [form, setForm] = useState({
    name: client?.name ?? "",
    segment: client?.segment ?? "",
    monthly_investment: client ? String(client.monthly_investment) : "",
    payment_method: (client?.payment_method ?? "pix") as Client["payment_method"],
    health_score: client?.health_score ?? 60,
    meta_ad_account_id: client?.meta_ad_account_id ?? "",
    meta_access_token: client?.meta_access_token ?? "",
  });

  const mensal = Number(form.monthly_investment) || 0;
  const liquida = verbaLiquida(mensal);
  const diaria = verbaDiaria(mensal);
  const dias = daysInCurrentMonth();

  function onPickLogo(f: File | null) {
    setLogoFile(f);
    setLogoPreview(f ? URL.createObjectURL(f) : null);
  }

  const save = useMutation({
    mutationFn: async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Sem sessão");
      const userId = userData.user.id;

      let logo_url: string | null | undefined = undefined;
      if (logoFile) {
        const ext = logoFile.name.split(".").pop() ?? "png";
        const path = `${userId}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("client-logos")
          .upload(path, logoFile, { upsert: false, contentType: logoFile.type });
        if (upErr) throw upErr;
        logo_url = path;
      }

      if (isEdit && client) {
        const patch: Record<string, unknown> = {
          name: form.name,
          company: form.name,
          segment: form.segment || null,
          monthly_investment: mensal,
          payment_method: form.payment_method,
          health_score: form.health_score,
          meta_ad_account_id: form.meta_ad_account_id.trim() || null,
          meta_access_token: form.meta_access_token.trim() || null,
        };
        if (logo_url !== undefined) patch.logo_url = logo_url;
        const { error } = await supabase.from("clients").update(patch as never).eq("id", client.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("clients").insert({
          owner_id: userId,
          name: form.name,
          company: form.name,
          segment: form.segment || null,
          monthly_investment: mensal,
          payment_method: form.payment_method,
          health_score: form.health_score,
          logo_url: logo_url ?? null,
          meta_ad_account_id: form.meta_ad_account_id.trim() || null,
          meta_access_token: form.meta_access_token.trim() || null,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clients"] });
      toast.success(isEdit ? "Cliente atualizado" : "Cliente cadastrado");
      onDone();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); save.mutate(); }}
      className="glass-panel p-5 space-y-4"
    >
      <h3 className="font-bold text-sm tracking-widest">{isEdit ? "EDITAR CLIENTE" : "NOVO CLIENTE"}</h3>

      <div className="flex items-center gap-4">
        <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-lg border border-dashed border-white/15 bg-black/30">
          {logoPreview ? (
            <img src={logoPreview} alt="prévia" className="h-full w-full object-cover" />
          ) : (
            <ImageIcon className="h-6 w-6 text-muted-foreground/60" />
          )}
        </div>
        <div>
          <label className="text-[10px] font-mono tracking-widest text-muted-foreground">LOGO DA EMPRESA</label>
          <div className="mt-1 flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium hover:bg-white/[0.06]"
            >
              <Upload className="h-3.5 w-3.5" /> {logoFile ? "Trocar arquivo" : "Anexar logo"}
            </button>
            {logoFile && (
              <button type="button" onClick={() => onPickLogo(null)} className="text-xs text-muted-foreground hover:text-foreground">
                Remover
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => onPickLogo(e.target.files?.[0] ?? null)}
            />
          </div>
          {logoFile && <p className="mt-1 text-[10px] text-muted-foreground truncate max-w-[240px]">{logoFile.name}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Input label="Nome da empresa *" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required />
        <Input label="Segmento" value={form.segment} onChange={(v) => setForm({ ...form, segment: v })} placeholder="ex: Vendas, Serviços" />
        <Input label="Verba mensal (R$) *" type="number" value={form.monthly_investment} onChange={(v) => setForm({ ...form, monthly_investment: v })} required />
        <div>
          <label className="text-[10px] font-mono tracking-widest text-muted-foreground">MÉTODO DE PAGAMENTO *</label>
          <div className="mt-1">
            <PulsoSelect
              value={form.payment_method}
              onValueChange={(v) => setForm({ ...form, payment_method: v as Client["payment_method"] })}
              options={[
                { value: "cartao", label: "Cartão" },
                { value: "pix", label: "PIX" },
                { value: "boleto", label: "Boleto" },
              ]}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <ReadOnlyField
          label="Verba -13% (líquida)"
          value={formatBRL(liquida)}
          hint="Meta retém 13% de imposto"
        />
        <ReadOnlyField
          label="Verba diária"
          value={formatBRL(diaria)}
          hint={`Líquida ÷ ${dias} dias do mês`}
        />
      </div>

      <Input
        label="Meta Ad Account ID (opcional)"
        value={form.meta_ad_account_id}
        onChange={(v) => setForm({ ...form, meta_ad_account_id: v })}
        placeholder="act_1234567890  (ID da conta de anúncios no Meta Ads Manager)"
      />

      <Input
        label="Meta Access Token da BM (opcional)"
        value={form.meta_access_token}
        onChange={(v) => setForm({ ...form, meta_access_token: v })}
        placeholder="EAAG...  (cole aqui quando obtiver acesso à BM do cliente)"
        type="password"
      />

      <div>
        <label className="text-[10px] font-mono tracking-widest text-muted-foreground">HEALTH SCORE: {form.health_score}</label>
        <input
          type="range" min={0} max={100} value={form.health_score}
          onChange={(e) => setForm({ ...form, health_score: Number(e.target.value) })}
          className="w-full accent-primary"
        />
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onDone} className={BTN_MONO}>Cancelar</button>
        <button type="submit" disabled={save.isPending} className={BTN_PRIMARY} style={BTN_PRIMARY_STYLE}>
          {save.isPending ? "..." : "Salvar"}
        </button>
      </div>
    </form>
  );
}

function ReadOnlyField({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-md border border-white/10 bg-white/[0.03] px-3 py-2">
      <div className="text-[10px] font-mono tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-sm font-bold tabular-nums">{value}</div>
      {hint && <div className="text-[10px] text-muted-foreground/70 mt-0.5">{hint}</div>}
    </div>
  );
}

function Input({ label, value, onChange, type = "text", required, placeholder }: { label: string; value: string; onChange: (v: string) => void; type?: string; required?: boolean; placeholder?: string }) {
  return (
    <div>
      <label className="text-[10px] font-mono tracking-widest text-muted-foreground">{label}</label>
      <input
        type={type} value={value} onChange={(e) => onChange(e.target.value)} required={required} placeholder={placeholder}
        className="mt-1 w-full rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-sm outline-none hover:border-white/20 focus:border-primary/50"
      />
    </div>
  );
}

function UsersIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="7" r="4" /><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" /></svg>;
}