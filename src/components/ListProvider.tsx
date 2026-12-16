"use client";

// Guarda "Mi lista" en memoria del navegador y la sincroniza con el servidor
// cada 10 segundos, así lo que agrega uno lo ve el otro.

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ListItem, SearchResponse, StoreId } from "@/lib/types";
import BottomNav from "./BottomNav";

export interface AddPayload {
  store: StoreId;
  productId: string;
  name: string;
  brand?: string;
  size?: string;
  image?: string;
  price: number;
  promoText?: string;
  promoMinQty?: number;
  promoUnitPrice?: number;
  qty: number;
}

interface ListCtx {
  items: ListItem[];
  loaded: boolean;
  error: string | null;
  add: (p: AddPayload) => Promise<boolean>;
  update: (id: number, changes: { qty?: number; checked?: boolean }) => Promise<void>;
  remove: (id: number) => Promise<void>;
  clear: (store: StoreId, onlyChecked: boolean) => Promise<void>;
  refresh: () => Promise<void>;
  /** Última búsqueda, para no perderla al ir y volver de "Mi lista". */
  lastSearch: SearchResponse | null;
  setLastSearch: (s: SearchResponse | null) => void;
}

const Ctx = createContext<ListCtx | null>(null);

export function useList() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useList fuera de ListProvider");
  return c;
}

async function call(url: string, init?: RequestInit): Promise<ListItem[]> {
  const res = await fetch(url, {
    ...init,
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
  });
  if (res.status === 401) {
    window.location.href = "/login";
    throw new Error("Sesión vencida");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Algo salió mal");
  return data.items as ListItem[];
}

export default function ListProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ListItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSearch, setLastSearch] = useState<SearchResponse | null>(null);
  const busy = useRef(0);

  const run = useCallback(async (url: string, init?: RequestInit) => {
    busy.current++;
    try {
      setItems(await call(url, init));
      setError(null);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Algo salió mal");
      return false;
    } finally {
      busy.current--;
      setLoaded(true);
    }
  }, []);

  const refresh = useCallback(async () => {
    if (busy.current > 0) return;
    await run("/api/list");
  }, [run]);

  useEffect(() => {
    refresh();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 10000);
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  const value: ListCtx = {
    items,
    loaded,
    error,
    refresh,
    lastSearch,
    setLastSearch,
    add: (p) => run("/api/list", { method: "POST", body: JSON.stringify(p) }),
    update: async (id, changes) => {
      // Lo mostramos al toque y después confirmamos con el servidor.
      setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...changes } : x)));
      await run(`/api/list/${id}`, { method: "PATCH", body: JSON.stringify(changes) });
    },
    remove: async (id) => {
      setItems((xs) => xs.filter((x) => x.id !== id));
      await run(`/api/list/${id}`, { method: "DELETE" });
    },
    clear: async (store, onlyChecked) => {
      await run(`/api/list?store=${store}${onlyChecked ? "&soloTachados=1" : ""}`, { method: "DELETE" });
    },
  };

  const pending = items.filter((i) => !i.checked).length;

  return (
    <Ctx.Provider value={value}>
      <div className="mx-auto min-h-dvh max-w-2xl pb-24">{children}</div>
      <BottomNav count={pending} />
    </Ctx.Provider>
  );
}
