"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ProductGroup, SearchResponse, StoreId, StoreProduct } from "@/lib/types";
import { STORES, storeName } from "@/lib/types";
import { money, unitLabel } from "@/lib/format";
import StoreBadge from "@/components/StoreBadge";
import { useList } from "@/components/ListProvider";
import ProductImage from "@/components/ProductImage";
import QtyStepper from "@/components/QtyStepper";

type Sort = "relevancia" | "precio" | "unidad";

const SUGGESTIONS = ["Leche", "Yogur", "Coca Cola", "Fideos", "Yerba", "Aceite", "Papel higiénico"];

/** Mejor precio por unidad que se puede conseguir (con promo si la hay). */
const best = (o: StoreProduct) => (o.promo ? Math.min(o.price, o.promo.unitPrice) : o.price);

function cheapestUnit(g: ProductGroup): number {
  const vals = g.offers
    .map((o) => (o.unitPrice ? (o.unitPrice.value * best(o)) / o.price : undefined))
    .filter((v): v is number => v !== undefined);
  return vals.length ? Math.min(...vals) : Infinity;
}

export default function SearchPage() {
  const { lastSearch, setLastSearch } = useList();
  const [query, setQuery] = useState(lastSearch?.query ?? "");
  const [data, setData] = useState<SearchResponse | null>(lastSearch);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stores, setStores] = useState<StoreId[]>(STORES.map((s) => s.id));
  const [brand, setBrand] = useState("");
  const [sort, setSort] = useState<Sort>("relevancia");
  const [toast, setToast] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const reqId = useRef(0);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  async function search(q: string) {
    const term = q.trim();
    if (term.length < 2) return;
    inputRef.current?.blur();
    const id = ++reqId.current;
    setLoading(true);
    setError(null);
    setBrand("");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`);
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      const d = await res.json();
      if (id !== reqId.current) return;
      if (!res.ok) throw new Error(d.error ?? "No se pudo buscar");
      setData(d);
      setLastSearch(d);
    } catch (e) {
      if (id === reqId.current) setError(e instanceof Error ? e.message : "No se pudo buscar");
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }

  const brands = useMemo(() => {
    const set = new Map<string, string>();
    for (const g of data?.groups ?? []) if (g.brand) set.set(g.brand.toLowerCase(), g.brand);
    return [...set.values()].sort((a, b) => a.localeCompare(b, "es"));
  }, [data]);

  const groups = useMemo(() => {
    let gs = (data?.groups ?? [])
      .map((g) => ({ ...g, offers: g.offers.filter((o) => stores.includes(o.store)) }))
      .filter((g) => g.offers.length > 0);
    if (brand) gs = gs.filter((g) => g.brand?.toLowerCase() === brand.toLowerCase());
    if (sort === "precio") gs = [...gs].sort((a, b) => best(a.offers[0]) - best(b.offers[0]));
    if (sort === "unidad") gs = [...gs].sort((a, b) => cheapestUnit(a) - cheapestUnit(b));
    return gs;
  }, [data, stores, brand, sort]);

  const toggleStore = (id: StoreId) =>
    setStores((s) => (s.includes(id) ? (s.length > 1 ? s.filter((x) => x !== id) : s) : [...s, id]));

  return (
    <main>
      <header className="sticky top-0 z-20 bg-brand-600 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 shadow-sm">
        <h1 className="mb-2 text-lg font-bold text-white">🛒 Mis Compras</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            search(query);
          }}
          className="flex gap-2"
        >
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="¿Qué buscás? Ej: yogur La Serenísima 1 kg"
            className="min-w-0 flex-1 rounded-xl border-0 bg-white px-4 py-3 text-base text-zinc-900 shadow-inner outline-none placeholder:text-zinc-400 focus:ring-2 focus:ring-brand-100"
          />
          <button
            type="submit"
            disabled={loading || query.trim().length < 2}
            className="rounded-xl bg-brand-700 px-4 font-semibold text-white disabled:opacity-60"
          >
            Buscar
          </button>
        </form>
      </header>

      {data && (
        <div className="space-y-2 border-b border-zinc-200 bg-white px-4 py-3">
          <div className="flex flex-wrap gap-1.5">
            {STORES.map((s) => {
              const on = stores.includes(s.id);
              return (
                <button
                  key={s.id}
                  onClick={() => toggleStore(s.id)}
                  className={`rounded-full border px-3 py-1 text-sm font-medium transition ${
                    on ? "border-transparent text-white" : "border-zinc-300 bg-white text-zinc-400 line-through"
                  }`}
                  style={on ? { backgroundColor: s.color } : undefined}
                >
                  {s.name}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="flex-1 rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm"
            >
              <option value="relevancia">Más parecidos primero</option>
              <option value="precio">Menor precio</option>
              <option value="unidad">Menor precio por kg / litro</option>
            </select>
            <select
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="flex-1 rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm"
            >
              <option value="">Todas las marcas</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <section className="space-y-3 p-3">
        {loading && <Loading />}

        {!loading && error && (
          <p className="rounded-xl bg-red-50 p-4 text-center text-red-700">{error}</p>
        )}

        {!loading && data?.errors.length ? (
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            ⚠️ {data.errors.map((e) => storeName(e.store)).join(", ")}{" "}
            {data.errors.length === 1 ? "no respondió" : "no respondieron"}. Te mostramos el resto.
          </p>
        ) : null}

        {!loading && !data && !error && (
          <div className="py-10 text-center text-zinc-500">
            <p className="mb-1 text-4xl">🔎</p>
            <p className="mb-4">Buscá un producto y comparalo en Monarca, Carrefour, La Coope y Golopolis.</p>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    setQuery(s);
                    search(s);
                  }}
                  className="rounded-full bg-white px-3 py-1.5 text-sm text-zinc-700 shadow-sm"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {!loading && data && groups.length === 0 && (
          <p className="py-10 text-center text-zinc-500">No encontramos nada con “{data.query}”. Probá con otras palabras.</p>
        )}

        {!loading &&
          groups.map((g) => <ProductCard key={g.key} group={g} onAdded={(m) => setToast(m)} />)}
      </section>

      {toast && (
        <div className="fixed inset-x-0 bottom-20 z-40 flex justify-center px-4">
          <div className="rounded-full bg-zinc-900 px-4 py-2 text-sm text-white shadow-lg">{toast}</div>
        </div>
      )}
    </main>
  );
}

function Loading() {
  return (
    <div className="space-y-3">
      <p className="text-center text-sm text-zinc-500">Consultando los 4 súper…</p>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-36 animate-pulse rounded-2xl bg-white" />
      ))}
    </div>
  );
}

function ProductCard({ group, onAdded }: { group: ProductGroup; onAdded: (msg: string) => void }) {
  const cheapest = Math.min(...group.offers.map(best));
  const several = group.offers.length > 1;
  return (
    <article className="overflow-hidden rounded-2xl bg-white shadow-sm">
      <div className="flex gap-3 p-3 pb-2">
        <ProductImage src={group.image} />
        <div className="min-w-0 flex-1">
          <h2 className="leading-snug font-semibold text-zinc-900">{group.name}</h2>
          <p className="text-sm text-zinc-500">
            {[group.brand, group.size].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
      <ul className="divide-y divide-zinc-100 border-t border-zinc-100">
        {group.offers.map((o) => (
          <OfferRow
            key={`${o.store}-${o.id}`}
            offer={o}
            group={group}
            isCheapest={several && best(o) === cheapest}
            onAdded={onAdded}
          />
        ))}
      </ul>
    </article>
  );
}

function OfferRow({
  offer,
  group,
  isCheapest,
  onAdded,
}: {
  offer: StoreProduct;
  group: ProductGroup;
  isCheapest: boolean;
  onAdded: (msg: string) => void;
}) {
  const { add } = useList();
  const [open, setOpen] = useState(false);
  const [qty, setQty] = useState(offer.promo?.minQty ?? 1);
  const [saving, setSaving] = useState(false);

  async function confirm() {
    setSaving(true);
    const ok = await add({
      store: offer.store,
      productId: offer.id,
      name: offer.name,
      brand: offer.brand ?? group.brand,
      size: offer.size ?? group.size,
      image: offer.image ?? group.image,
      price: offer.price,
      promoText: offer.promo?.text,
      promoMinQty: offer.promo?.minQty,
      promoUnitPrice: offer.promo?.unitPrice,
      qty,
    });
    setSaving(false);
    if (ok) {
      setOpen(false);
      onAdded(`✓ Agregado a la lista de ${storeName(offer.store)}`);
    } else {
      onAdded("No se pudo agregar. Probá de nuevo.");
    }
  }

  return (
    <li className={`px-3 py-2.5 ${isCheapest ? "bg-brand-50" : ""}`}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <StoreBadge store={offer.store} small />
            {isCheapest && (
              <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">
                Más barato
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <span className="text-lg font-bold text-zinc-900">{money(offer.price)}</span>
            {offer.regularPrice && (
              <span className="text-sm text-zinc-400 line-through">{money(offer.regularPrice)}</span>
            )}
            {offer.unitPrice && <span className="text-xs text-zinc-500">{unitLabel(offer.unitPrice)}</span>}
          </div>
          {offer.promo && (
            <p className="mt-0.5 text-sm font-medium text-orange-700">
              🏷️ {offer.promo.text}: llevando {offer.promo.minQty} te queda a {money(offer.promo.unitPrice)} c/u
            </p>
          )}
          {several(group) && offer.name !== group.name && (
            <p className="truncate text-xs text-zinc-400">{offer.name}</p>
          )}
        </div>
        {!open && (
          <button
            onClick={() => setOpen(true)}
            aria-label={`Agregar a la lista de ${storeName(offer.store)}`}
            className="shrink-0 rounded-xl border border-brand-600 px-3 py-2 text-sm font-semibold text-brand-700 active:bg-brand-50"
          >
            + Lista
          </button>
        )}
      </div>
      {open && (
        <div className="mt-2 flex items-center gap-2">
          <QtyStepper value={qty} onChange={setQty} />
          <button
            onClick={confirm}
            disabled={saving}
            className="flex-1 rounded-xl bg-brand-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving ? "Agregando…" : `Agregar a ${storeName(offer.store)}`}
          </button>
          <button onClick={() => setOpen(false)} className="px-2 text-sm text-zinc-500">
            Cancelar
          </button>
        </div>
      )}
    </li>
  );
}

const several = (g: ProductGroup) => g.offers.length > 1;
