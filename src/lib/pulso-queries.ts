import { supabase } from "@/integrations/supabase/client";

export type Client = {
  id: string;
  owner_id: string;
  name: string;
  company: string | null;
  segment: string | null;
  email: string | null;
  phone: string | null;
  monthly_investment: number;
  health_score: number;
  status: string;
  notes: string | null;
  last_contact_at: string | null;
  logo_url: string | null;
  payment_method: "cartao" | "pix" | "boleto";
  meta_ad_account_id: string | null;
  meta_access_token: string | null;
  created_at: string;
  updated_at: string;
};

export const PAYMENT_LABELS: Record<Client["payment_method"], string> = {
  cartao: "Cartão",
  pix: "PIX",
  boleto: "Boleto",
};

/** Verba líquida após 13% de imposto da Meta. */
export function verbaLiquida(monthly: number): number {
  return monthly * 0.87;
}

/** Quantidade de dias no mês corrente. */
export function daysInCurrentMonth(d: Date = new Date()): number {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

/** Verba diária = (mensal - 13%) / dias no mês. */
export function verbaDiaria(monthly: number, date: Date = new Date()): number {
  return verbaLiquida(monthly) / daysInCurrentMonth(date);
}

export function formatBRL(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export type Urgency = "urgente" | "moderada" | "tranquila";

export type AgendaItem = {
  id: string;
  owner_id: string;
  client_id: string | null;
  kind: string;
  title: string;
  description: string | null;
  scheduled_at: string | null;
  due_at: string | null;
  urgency: Urgency;
  completed: boolean;
  created_at: string;
  updated_at: string;
};

export const URGENCY_LABELS: Record<Urgency, string> = {
  urgente: "Urgente",
  moderada: "Moderada",
  tranquila: "Tranquila",
};

export async function fetchClients(): Promise<Client[]> {
  const { data, error } = await supabase
    .from("clients")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Client[];
}

export async function fetchAgenda(): Promise<AgendaItem[]> {
  const { data, error } = await supabase
    .from("agenda_items")
    .select("*")
    .order("scheduled_at", { ascending: true, nullsFirst: false });
  if (error) throw error;
  return (data ?? []) as AgendaItem[];
}

export function healthBucket(score: number): "saudavel" | "atencao" | "critico" {
  if (score >= 70) return "saudavel";
  if (score >= 40) return "atencao";
  return "critico";
}
