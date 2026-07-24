import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { FileText, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchClients, type Client } from "@/lib/pulso-queries";

export const Route = createFileRoute("/_app/relatorios/")({
  head: () => ({
    meta: [
      { title: "Relatórios — PULSO CRM" },
      { name: "description", content: "Selecione um cliente para gerenciar seus relatórios semanais." },
      { property: "og:title", content: "Relatórios — PULSO CRM" },
      { property: "og:description", content: "Selecione um cliente para gerenciar seus relatórios semanais." },
    ],
  }),
  component: ReportsIndex,
});

function ReportsIndex() {
  const { data: clients = [] } = useQuery({ queryKey: ["clients"], queryFn: fetchClients });
  const { data: counts = {} } = useQuery({
    queryKey: ["report-counts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("client_reports").select("client_id");
      if (error) throw error;
      const map: Record<string, number> = {};
      for (const r of data ?? []) map[r.client_id as string] = (map[r.client_id as string] ?? 0) + 1;
      return map;
    },
  });
  const [search, setSearch] = useState("");

  const filtered = useMemo(
    () => clients.filter((c) => c.name.toLowerCase().includes(search.toLowerCase())),
    [clients, search],
  );

  return (
    <div className="space-y-6">
      <header>
        <div className="text-[10px] font-mono tracking-widest text-muted-foreground">RELATÓRIOS</div>
        <h1 className="text-2xl font-bold tracking-tight">Selecionar Cliente</h1>
        <p className="text-xs text-muted-foreground mt-1">
          Clique em um cliente para acessar seus relatórios semanais.
        </p>
      </header>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar cliente..."
          className="w-full max-w-md rounded-lg border border-white/10 bg-white/[0.03] pl-9 pr-3 py-2 text-sm outline-none focus:border-primary/40"
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
        {filtered.map((c) => (
          <ClientKpi key={c.id} client={c} count={counts[c.id] ?? 0} />
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full glass-panel p-6 text-center text-sm text-muted-foreground">
            Nenhum cliente encontrado.
          </div>
        )}
      </div>
    </div>
  );
}

function ClientKpi({ client, count }: { client: Client; count: number }) {
  const { data: url } = useQuery({
    queryKey: ["logo", client.logo_url],
    queryFn: async () => {
      if (!client.logo_url) return null;
      const { data } = await supabase.storage.from("client-logos").createSignedUrl(client.logo_url, 3600);
      return data?.signedUrl ?? null;
    },
    enabled: !!client.logo_url,
  });
  return (
    <Link
      to="/relatorios/$id"
      params={{ id: client.id }}
      className="glass-panel p-4 text-left transition-all hover:border-primary/30"
    >
      <div className="flex items-center gap-3">
        {url ? (
          <img src={url} alt={client.name} className="h-10 w-10 rounded-md object-cover border border-white/10" />
        ) : (
          <div className="h-10 w-10 rounded-md border border-white/10 bg-white/[0.03] flex items-center justify-center text-sm font-bold text-muted-foreground">
            {client.name.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{client.name}</div>
          <div className="truncate text-[10px] font-mono tracking-widest text-muted-foreground uppercase">
            {client.segment ?? client.company ?? "CLIENTE"}
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between text-[10px] font-mono tracking-widest text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <FileText className="h-3 w-3" />
          RELATÓRIOS
        </span>
        <span className="text-foreground font-semibold tabular-nums">{count}</span>
      </div>
    </Link>
  );
}
