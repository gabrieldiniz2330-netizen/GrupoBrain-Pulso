import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Activity } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — PULSO CRM" },
      { name: "description", content: "Acesse seu CRM PULSO." },
      { property: "og:title", content: "Entrar — PULSO CRM" },
      { property: "og:description", content: "Acesse seu CRM PULSO." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/" });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) navigate({ to: "/" });
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/` },
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao autenticar");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) setError(result.error.message ?? "Erro no Google");
  };

  return (
    <div className="relative z-10 flex min-h-screen items-center justify-center px-4">
      <div className="glass-panel w-full max-w-md p-8">
        <div className="mb-8 flex items-center gap-3">
          <div className="relative">
            <Activity className="h-8 w-8 text-primary" strokeWidth={2.4} />
            <span className="absolute -bottom-1 -right-1 h-2 w-2 rounded-full bg-primary pulse-dot" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold leading-none brand-gradient">PULSO</h1>
            <p className="text-[10px] font-mono tracking-[0.25em] text-muted-foreground mt-1">CRM · GESTÃO DE CLIENTES</p>
          </div>
        </div>

        <h2 className="text-xl font-bold">{mode === "login" ? "Entrar" : "Criar conta"}</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {mode === "login" ? "Acesse sua carteira de clientes." : "Comece a gerenciar sua carteira em segundos."}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-3">
          <input
            type="email"
            required
            placeholder="E-mail"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-black/40 px-4 py-2.5 text-sm outline-none focus:border-primary/50"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="Senha"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-black/40 px-4 py-2.5 text-sm outline-none focus:border-primary/50"
          />
          {error && <p className="text-xs text-destructive">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg py-2.5 text-sm font-bold tracking-widest text-primary-foreground disabled:opacity-50"
            style={{ background: "var(--gradient-primary)" }}
          >
            {loading ? "..." : mode === "login" ? "ENTRAR" : "CRIAR CONTA"}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-[10px] font-mono tracking-widest text-muted-foreground">OU</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <button
          onClick={handleGoogle}
          className="w-full rounded-lg border border-white/10 bg-white/5 py-2.5 text-sm font-semibold hover:bg-white/10"
        >
          Continuar com Google
        </button>

        <button
          onClick={() => setMode(mode === "login" ? "signup" : "login")}
          className="mt-6 w-full text-center text-xs text-muted-foreground hover:text-foreground"
        >
          {mode === "login" ? "Não tem conta? Criar conta" : "Já tem conta? Entrar"}
        </button>

        <div className="mt-4 text-center">
          <Link to="/" className="text-[10px] font-mono tracking-widest text-muted-foreground hover:text-foreground">
            ← VOLTAR
          </Link>
        </div>
      </div>
    </div>
  );
}
