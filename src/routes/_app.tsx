import { Outlet, Link, createFileRoute, useRouterState, useNavigate } from "@tanstack/react-router";
import { LayoutDashboard, Users, Calendar, LogOut, Activity, CheckSquare, FileText } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session } from "@supabase/supabase-js";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

const nav = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/clientes", label: "Clientes", icon: Users },
  { to: "/agenda", label: "Agenda", icon: Calendar },
  { to: "/tarefas", label: "Tarefas", icon: CheckSquare },
  { to: "/relatorios", label: "Relatórios", icon: FileText },
] as const;

function AppLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
      if (!data.session) navigate({ to: "/auth" });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (!s) navigate({ to: "/auth" });
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate]);

  if (!ready || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-xs font-mono tracking-widest text-muted-foreground">CARREGANDO...</div>
      </div>
    );
  }

  return (
    <div className="relative z-10 flex min-h-screen flex-col">
      <TopBar email={session.user.email ?? ""} onLogout={() => supabase.auth.signOut()} />
      <div className="flex flex-1 min-h-0">
        <aside className="w-60 shrink-0 border-r border-white/10 bg-gradient-to-b from-black/40 via-black/25 to-black/40 sticky top-0 self-start h-[calc(100vh-49px)] overflow-y-auto pulso-scroll">
          <div className="px-5 py-6 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-primary" />
              <h1 className="font-display text-2xl font-bold brand-gradient leading-none">PULSO</h1>
            </div>
            <p className="text-[10px] font-mono tracking-widest text-muted-foreground mt-2 uppercase">Gestão de Clientes</p>
          </div>
          <nav className="px-3 py-4 space-y-1">
            <div className="px-2 pb-2 text-[9px] font-mono tracking-[0.2em] text-muted-foreground/60">NAVEGAÇÃO</div>
            {nav.map(({ to, label, icon: Icon }) => {
              const isActive = to === "/" ? pathname === "/" : pathname.startsWith(to);
              return (
                <Link
                  key={to}
                  to={to}
                  className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-all ${
                    isActive
                      ? "bg-primary/10 text-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-white/[0.04]"
                  }`}
                >
                  {isActive && <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-primary" />}
                  <Icon className={`h-4 w-4 ${isActive ? "text-primary" : ""}`} />
                  {label}
                </Link>
              );
            })}
          </nav>
        </aside>
        <main className="min-w-0 flex-1 px-8 py-8 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
      <Footer />
    </div>
  );
}

function TopBar({ email: _email, onLogout }: { email: string; onLogout: () => void }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center border-b border-white/10 bg-black/40 px-6 py-3 backdrop-blur-sm">
      <div className="flex items-center gap-2">
        <Activity className="h-4 w-4 text-primary" />
        <span className="text-[10px] font-mono tracking-widest text-muted-foreground">CRM · TEMPO REAL</span>
      </div>
      <span className="font-display text-xs font-bold tracking-[0.35em] text-primary">PULSO</span>
      <div className="flex items-center justify-end gap-3">
        <div className="flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3 py-1">
          <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse" />
          <span className="text-[10px] font-mono font-semibold tracking-widest text-success">AO VIVO</span>
        </div>
        <button
          onClick={onLogout}
          title="Sair"
          className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] font-mono tracking-widest text-muted-foreground hover:text-foreground"
        >
          <LogOut className="h-3 w-3" /> SAIR
        </button>
      </div>
    </div>
  );
}

function Footer() {
  return (
    <footer className="mt-auto border-t border-white/10 bg-black/40 px-6 py-4 backdrop-blur-sm">
      <div className="flex items-center justify-center gap-3 text-xs">
        <span className="font-display font-bold tracking-[0.3em] text-primary">PULSO</span>
        <span className="text-muted-foreground">—</span>
        <span className="text-muted-foreground">
          Desenvolvido por <span className="font-semibold text-foreground">Gabriel Diniz</span>
        </span>
      </div>
    </footer>
  );
}
