// Cache en memoria por unos minutos, para no consultar de más a los súper.

const store = new Map<string, { expires: number; value: Promise<unknown> }>();

export function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expires > now) return hit.value as Promise<T>;
  const value = fn();
  store.set(key, { expires: now + ttlMs, value });
  // Si falla, no lo guardamos: el próximo intento vuelve a consultar.
  value.catch(() => store.delete(key));
  if (store.size > 500) {
    for (const [k, v] of store) if (v.expires <= now) store.delete(k);
  }
  return value;
}

export const SEARCH_TTL = 5 * 60 * 1000;
