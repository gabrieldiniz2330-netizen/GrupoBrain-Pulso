import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const MetricsSchema = z.object({
  client_name: z.string().min(1),
  period: z.string().min(1),
  metrics: z.array(z.object({ label: z.string(), value: z.string() })),
  done: z.string().default(""),
  next_steps: z.string().default(""),
  previous: z
    .object({
      period: z.string(),
      metrics: z.array(z.object({ label: z.string(), value: z.string() })),
      done: z.string().default(""),
      next_steps: z.string().default(""),
      opinion: z.string().default(""),
    })
    .nullable()
    .optional(),
});

export const generateManagerOpinion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => MetricsSchema.parse(input))
  .handler(async ({ data }): Promise<{ opinion: string }> => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY não configurada");

    const metricsText = data.metrics.map((m) => `- ${m.label}: ${m.value}`).join("\n") || "(sem métricas)";

    const previousBlock = data.previous
      ? `\n\nRELATÓRIO ANTERIOR (${data.previous.period}) — use como base comparativa:\nMétricas:\n${data.previous.metrics.map((m) => `- ${m.label}: ${m.value}`).join("\n") || "(sem métricas)"}\nO que foi feito: ${data.previous.done || "(vazio)"}\nPróximos passos: ${data.previous.next_steps || "(vazio)"}\nOpinião anterior: ${data.previous.opinion || "(vazia)"}`
      : "";

    const prompt = `Você é o gestor de tráfego da agência PULSO escrevendo a seção "OPINIÃO DO GESTOR" do relatório semanal do cliente ${data.client_name} (período ${data.period}).

MÉTRICAS DA SEMANA:
${metricsText}

O QUE FOI FEITO:
${data.done || "(não informado)"}

PRÓXIMOS PASSOS:
${data.next_steps || "(não informado)"}${previousBlock}

Escreva 2 parágrafos curtos, em português do Brasil, tom profissional e consultivo, analisando os resultados${data.previous ? " e comparando com a semana anterior quando fizer sentido" : ""}, destacando pontos positivos e o plano para a próxima semana. Não use markdown, não repita as métricas cruas, não use saudações nem despedidas. Máximo 900 caracteres.`;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: "Você redige análises consultivas de tráfego pago, objetivas e em português do Brasil." },
          { role: "user", content: prompt },
        ],
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      if (res.status === 429) throw new Error("Limite de requisições atingido. Tente novamente em instantes.");
      if (res.status === 402) throw new Error("Créditos do Lovable AI esgotados. Adicione créditos no workspace.");
      throw new Error(`AI ${res.status}: ${body.slice(0, 200)}`);
    }
    const json = await res.json();
    const opinion = json?.choices?.[0]?.message?.content?.trim() ?? "";
    return { opinion };
  });
