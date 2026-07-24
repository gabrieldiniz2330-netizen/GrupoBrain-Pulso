import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const META_GRAPH = "https://graph.facebook.com/v21.0";

export type MetaInsights = {
  ad_account_id: string;
  spend: number;
  impressions: number;
  clicks: number;
  ctr: number;
  cpm: number;
  cpc: number;
  reach: number;
  actions: number;
  cpa: number | null;
  currency: string | null;
  campaigns_active: number;
  leads: number;
  error?: string;
};

function normalizeActId(raw: string): string {
  const v = raw.trim();
  if (!v) return v;
  return v.startsWith("act_") ? v : `act_${v.replace(/^act_/, "")}`;
}

async function metaGet(path: string, params: Record<string, string>, token: string) {
  const url = new URL(`${META_GRAPH}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("access_token", token);
  const res = await fetch(url.toString());
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = body?.error?.message ?? `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return body as { data?: unknown[]; [k: string]: unknown };
}

async function fetchInsightsFor(actId: string, token: string, datePreset: string): Promise<MetaInsights> {
  const base: MetaInsights = {
    ad_account_id: actId,
    spend: 0, impressions: 0, clicks: 0, ctr: 0, cpm: 0, cpc: 0,
    reach: 0, actions: 0, cpa: null, currency: null,
    campaigns_active: 0, leads: 0,
  };
  try {
    const ins = await metaGet(`/${actId}/insights`, {
      fields: "spend,impressions,clicks,ctr,cpm,cpc,reach,actions,account_currency",
      date_preset: datePreset,
      level: "account",
    }, token);
    const row = (ins.data as Array<Record<string, unknown>> | undefined)?.[0];
    if (row) {
      base.spend = Number(row.spend ?? 0);
      base.impressions = Number(row.impressions ?? 0);
      base.clicks = Number(row.clicks ?? 0);
      base.ctr = Number(row.ctr ?? 0);
      base.cpm = Number(row.cpm ?? 0);
      base.cpc = Number(row.cpc ?? 0);
      base.reach = Number(row.reach ?? 0);
      base.currency = (row.account_currency as string) ?? null;
      const actions = (row.actions as Array<{ action_type: string; value: string }> | undefined) ?? [];
      const leads = actions.find((a) => a.action_type === "lead" || a.action_type === "onsite_conversion.lead_grouped");
      base.leads = leads ? Number(leads.value) : 0;
      base.actions = actions.reduce((s, a) => s + Number(a.value), 0);
      base.cpa = base.leads > 0 ? base.spend / base.leads : null;
    }

    const camps = await metaGet(`/${actId}/campaigns`, {
      fields: "id,status,effective_status",
      limit: "200",
    }, token);
    const list = (camps.data as Array<{ effective_status?: string; status?: string }> | undefined) ?? [];
    base.campaigns_active = list.filter((c) => (c.effective_status ?? c.status) === "ACTIVE").length;
  } catch (e) {
    base.error = e instanceof Error ? e.message : "Erro Meta";
  }
  return base;
}

export const fetchClientMetaInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      date_preset: z.enum(["today", "yesterday", "last_7d", "last_30d", "this_month", "last_month"]).default("last_30d"),
    }).parse(input),
  )
  .handler(async ({ data, context }): Promise<MetaInsights[]> => {
    const token = process.env.META_ACCESS_TOKEN;
    if (!token) throw new Error("META_ACCESS_TOKEN não configurado");

    const { data: clients, error } = await context.supabase
      .from("clients")
      .select("id, name, meta_ad_account_id")
      .not("meta_ad_account_id", "is", null);
    if (error) throw error;

    const results = await Promise.all(
      (clients ?? [])
        .filter((c) => c.meta_ad_account_id && c.meta_ad_account_id.trim())
        .map((c) => fetchInsightsFor(normalizeActId(c.meta_ad_account_id as string), token, data.date_preset)),
    );
    return results;
  });

export const fetchAccountInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      ad_account_id: z.string().min(1),
      date_preset: z.enum(["today", "yesterday", "last_7d", "last_30d", "this_month", "last_month"]).default("last_30d"),
    }).parse(input),
  )
  .handler(async ({ data }): Promise<MetaInsights> => {
    const token = process.env.META_ACCESS_TOKEN;
    if (!token) throw new Error("META_ACCESS_TOKEN não configurado");
    return fetchInsightsFor(normalizeActId(data.ad_account_id), token, data.date_preset);
  });
