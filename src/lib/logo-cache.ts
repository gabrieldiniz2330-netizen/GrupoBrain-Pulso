import { supabase } from "@/integrations/supabase/client";

// Signed URLs last 1h; we cache for 50min to be safe.
const TTL_MS = 50 * 60 * 1000;
const cache = new Map<string, { url: string; expires: number }>();
const inflight = new Map<string, Promise<string | null>>();

export function getCachedLogoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const hit = cache.get(path);
  if (hit && hit.expires > Date.now()) return hit.url;
  return null;
}

const warmed = new Set<string>();
function warmImage(url: string) {
  if (warmed.has(url) || typeof window === "undefined") return;
  warmed.add(url);
  const img = new Image();
  img.decoding = "async";
  img.src = url;
}

export async function loadLogoUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  const cached = getCachedLogoUrl(path);
  if (cached) {
    warmImage(cached);
    return cached;
  }
  const existing = inflight.get(path);
  if (existing) return existing;
  const p = supabase.storage
    .from("client-logos")
    .createSignedUrl(path, 3600)
    .then(({ data }) => {
      inflight.delete(path);
      const url = data?.signedUrl ?? null;
      if (url) {
        cache.set(path, { url, expires: Date.now() + TTL_MS });
        warmImage(url);
      }
      return url;
    })
    .catch(() => {
      inflight.delete(path);
      return null;
    });
  inflight.set(path, p);
  return p;
}

/** Fire-and-forget prefetch of many logos — signs URLs AND warms the browser image cache. */
export function prefetchLogos(paths: (string | null | undefined)[]) {
  for (const p of paths) {
    if (!p) continue;
    const cached = getCachedLogoUrl(p);
    if (cached) warmImage(cached);
    else loadLogoUrl(p);
  }
}
