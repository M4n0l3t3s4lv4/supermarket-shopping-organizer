"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ListItem, StoreId } from "@/lib/types";
import { STORES, storeName } from "@/lib/types";
import { lineTotal, money } from "@/lib/format";
import { useList } from "@/components/ListProvider";
import ProductImage from "@/components/ProductImage";
import QtyStepper from "@/components/QtyStepper";

const total = (xs: ListItem[]) =>
  xs.reduce((sum, i) => sum + lineTotal(i.price, i.qty, i.promoMinQty, i.promoUnitPrice), 0);

export default function ListPage() {
  const { items, loaded, error, update, remove, clear } = useList();
  const [chosen, setTab] = useState<StoreId | null>(null);

  const byStore = useMemo(() => {
    const m = new Map<StoreId, ListItem[]>();
    for (const s of STORES) m.set(s.id, []);
    for (const i of items) m.get(i.store)?.push(i);
    return m;
  }, [items]);

  // Si no elegiste pestaña, abrimos la primera que tenga productos.
  const tab: StoreId | null =
    chosen ?? (loaded ? (STORES.find((s) => (byStore.get(s.id)?.length ?? 0) > 0)?.id ?? "monarca") : null);

  const current = tab ? (byStore.get(tab) ?? []) : [];
  const pending = current.filter((i) => !i.checked);
  const done = current.filter((i) => i.checked);

  async function onClear(onlyChecked: boolean) {
    if (!tab) return;
    const msg = onlyChecked
      ? `¿Borrar lo que ya tachaste en ${storeName(tab)}?`
      : `¿Vaciar toda la lista de ${storeName(tab)}?`;
    if (confirm(msg)) await clear(tab, onlyChecked);
  }

  return (
    <main>
      <header className="sticky top-0 z-20 bg-brand-600 pt-[max(0.75rem,env(safe-area-inset-top))] shadow-sm">
        <h1 className="px-4 pb-2 text-lg font-bold text-white">🛒 Mi lista</h1>
        <div className="flex overflow-x-auto px-2">
          {STORES.map((s) => {
            const xs = byStore.get(s.id) ?? [];
            const left = xs.filter((i) => !i.checked).length;
            const active = tab === s.id;
            return (
              <button
                key={s.id}
                onClick={() => setTab(s.id)}
                className={`flex shrink-0 flex-col items-center rounded-t-xl px-3 pt-2 pb-1.5 text-sm font-semibold transition ${
                  active ? "bg-[#f4f6f5] text-zinc-900" : "text-white/85"
                }`}
              >
                <span className="flex items-center gap-1">
                  {s.name}
                  {left > 0 && (
                    <span
                      className="min-w-5 rounded-full px-1 text-[11px] leading-5 text-white"
                      style={{ backgroundColor: active ? s.color : "rgba(0,0,0,.25)" }}
                    >
                      {left}
                    </span>
                  )}
                </span>
                <span className={`text-[11px] font-normal ${active ? "text-zinc-500" : "text-white/70"}`}>
                  {xs.length ? money(total(xs)) : "—"}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      <section className="p-3">
        {error && <p className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        {!loaded && <div className="h-32 animate-pulse rounded-2xl bg-white" />}

        {loaded && tab && current.length === 0 && (
          <div className="py-12 text-center text-zinc-500">
            <p className="mb-1 text-4xl">📝</p>
            <p>Tu lista de {storeName(tab)} está vacía.</p>
            <Link href="/" className="mt-3 inline-block rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white">
              Buscar productos
            </Link>
          </div>
        )}

        {current.length > 0 && (
          <>
            <div className="mb-3 flex items-end justify-between rounded-2xl bg-white p-4 shadow-sm">
              <div>
                <p className="text-sm text-zinc-500">Total estimado en {tab && storeName(tab)}</p>
                <p className="text-2xl font-bold text-zinc-900">{money(total(current))}</p>
              </div>
              {done.length > 0 && (
                <p className="text-right text-xs text-zinc-500">
                  Ya en el changuito:
                  <br />
                  <span className="font-semibold text-zinc-700">{money(total(done))}</span>
                </p>
              )}
            </div>

            <ul className="space-y-2">
              {[...pending, ...done].map((i) => (
                <Row key={i.id} item={i} onUpdate={update} onRemove={remove} />
              ))}
            </ul>

            <div className="mt-5 flex justify-center gap-3 text-sm">
              {done.length > 0 && (
                <button onClick={() => onClear(true)} className="rounded-xl bg-white px-3 py-2 text-zinc-700 shadow-sm">
                  Borrar tachados
                </button>
              )}
              <button onClick={() => onClear(false)} className="rounded-xl bg-white px-3 py-2 text-red-600 shadow-sm">
                Vaciar lista
              </button>
            </div>
            <p className="mt-4 text-center text-xs text-zinc-400">
              Los precios son los del momento en que agregaste cada producto.
            </p>
          </>
        )}
      </section>
    </main>
  );
}

function Row({
  item,
  onUpdate,
  onRemove,
}: {
  item: ListItem;
  onUpdate: (id: number, c: { qty?: number; checked?: boolean }) => void;
  onRemove: (id: number) => void;
}) {
  const line = lineTotal(item.price, item.qty, item.promoMinQty, item.promoUnitPrice);
  const promoApplies = item.promoMinQty && item.promoMinQty > 1 && item.qty >= item.promoMinQty;
  const missing = item.promoMinQty && item.promoMinQty > 1 && item.qty < item.promoMinQty
    ? item.promoMinQty - item.qty
    : 0;
  return (
    <li className={`flex gap-3 rounded-2xl bg-white p-3 shadow-sm transition ${item.checked ? "opacity-55" : ""}`}>
      <button
        onClick={() => onUpdate(item.id, { checked: !item.checked })}
        aria-label={item.checked ? "Destachar" : "Tachar"}
        className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 text-white ${
          item.checked ? "border-brand-600 bg-brand-600" : "border-zinc-300 bg-white"
        }`}
      >
        {item.checked && "✓"}
      </button>
      <ProductImage src={item.image} size="h-12 w-12" />
      <div className="min-w-0 flex-1">
        <p className={`leading-snug font-medium ${item.checked ? "text-zinc-500 line-through" : "text-zinc-900"}`}>
          {item.name}
        </p>
        <p className="text-xs text-zinc-500">
          {[item.brand, item.size].filter(Boolean).join(" · ")}
          {item.addedBy && ` · agregó ${item.addedBy}`}
        </p>
        {item.promoText && (
          <p className="text-xs font-medium text-orange-700">
            🏷️ {item.promoText}
            {promoApplies ? " (aplicada)" : missing ? ` · sumá ${missing} más para la promo` : ""}
          </p>
        )}
        <div className="mt-2 flex items-center justify-between gap-2">
          <QtyStepper value={item.qty} onChange={(n) => onUpdate(item.id, { qty: n })} />
          <div className="text-right">
            <p className="font-bold text-zinc-900">{money(line)}</p>
            {item.qty > 1 && <p className="text-[11px] text-zinc-500">{money(item.price)} c/u</p>}
          </div>
        </div>
      </div>
      <button
        onClick={() => onRemove(item.id)}
        aria-label="Quitar"
        className="-mt-1 -mr-1 h-8 w-8 shrink-0 text-xl text-zinc-400"
      >
        ×
      </button>
    </li>
  );
}
