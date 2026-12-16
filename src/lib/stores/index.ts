// Busca en los 4 súper a la vez y junta los resultados.

import type { ProductGroup, SearchResponse, StoreError, StoreId, StoreProduct } from "../types";
import { STORES } from "../types";
import { cached, SEARCH_TTL } from "../cache";
import { normalize, parseSize, similarity, tokens } from "../text";
import { searchMonarca } from "./monarca";
import { searchCarrefour } from "./carrefour";
import { searchCoope } from "./coope";
import { searchGolopolis } from "./golopolis";

const SEARCHERS: Record<StoreId, (q: string) => Promise<StoreProduct[]>> = {
  monarca: searchMonarca,
  carrefour: searchCarrefour,
  coope: searchCoope,
  golopolis: searchGolopolis,
};

const STORE_TIMEOUT = 15000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("tardó demasiado")), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

/** Deja solo productos que mencionan alguna palabra de la búsqueda. */
function relevant(query: string, items: StoreProduct[]): StoreProduct[] {
  const q = normalize(query)
    .split(" ")
    .filter((t) => t.length > 2)
    .map((t) => t.replace(/e?s$/, ""));
  if (!q.length) return items;
  const kept = items.filter((p) => {
    const text = normalize(`${p.name} ${p.brand ?? ""}`);
    return q.some((t) => text.includes(t));
  });
  return kept.length ? kept : items;
}

interface Draft {
  group: ProductGroup;
  /** Palabras del nombre de cada oferta del grupo. */
  toks: string[][];
  size?: ReturnType<typeof parseSize>;
  brand?: string;
  rank: number;
}

const NAME_PRIORITY: StoreId[] = ["carrefour", "monarca", "coope", "golopolis"];

function sameSize(a: Draft["size"], b: Draft["size"]) {
  if (!a || !b) return false;
  return a.base === b.base && Math.abs(a.amount - b.amount) / Math.max(a.amount, b.amount) < 0.03;
}

/** El mejor precio por unidad posible (con promo si la hay). */
export function effective(p: StoreProduct): number {
  return p.promo ? Math.min(p.price, p.promo.unitPrice) : p.price;
}

export function groupProducts(lists: StoreProduct[][]): ProductGroup[] {
  const drafts: Draft[] = [];
  const byEan = new Map<string, Draft>();

  const add = (p: StoreProduct, rank: number) => {
    const size = parseSize(p.size) ?? parseSize(p.name);
    const brand = p.brand ? normalize(p.brand) : undefined;
    const toks = tokens(`${p.brand ?? ""} ${p.name}`);
    let d = p.ean ? byEan.get(p.ean) : undefined;
    if (!d) {
      // Sin código de barras: buscamos uno muy parecido, del mismo tamaño, en otro súper.
      let best: Draft | undefined;
      let bestScore = 0;
      for (const c of drafts) {
        if (c.group.offers.some((o) => o.store === p.store)) continue;
        if (p.ean && c.group.offers.some((o) => o.ean && o.ean !== p.ean)) continue;
        if (!sameSize(size, c.size)) continue;
        if (brand && c.brand && !brand.includes(c.brand) && !c.brand.includes(brand)) continue;
        // Tiene que ser compatible con TODAS las ofertas del grupo.
        const scores = c.toks.map((t) => similarity(toks, t));
        const s = scores.some((x) => x === 0) ? 0 : Math.max(...scores);
        if (s > bestScore) {
          bestScore = s;
          best = c;
        }
      }
      if (best && bestScore >= 0.4) d = best;
    }
    if (d && d.group.offers.some((o) => o.store === p.store)) {
      // Mismo súper dos veces (variantes): nos quedamos con la más barata.
      const i = d.group.offers.findIndex((o) => o.store === p.store);
      if (p.price < d.group.offers[i].price) d.group.offers[i] = p;
      return;
    }
    if (!d) {
      d = {
        group: { key: p.ean ? `ean:${p.ean}` : `${p.store}:${p.id}`, name: p.name, offers: [] },
        toks: [],
        size,
        brand,
        rank,
      };
      drafts.push(d);
    }
    d.group.offers.push(p);
    d.toks.push(toks);
    d.rank = Math.min(d.rank, rank);
    if (p.ean) byEan.set(p.ean, d);
    if (!d.brand && brand) d.brand = brand;
    if (!d.size && size) d.size = size;
  };

  // Intercalamos los súper para que el orden de relevancia sea parejo.
  const max = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < max; i++) {
    for (const l of lists) if (l[i]) add(l[i], i / Math.max(l.length, 1));
  }

  for (const d of drafts) {
    const g = d.group;
    const best = [...g.offers].sort(
      (a, b) => NAME_PRIORITY.indexOf(a.store) - NAME_PRIORITY.indexOf(b.store),
    )[0];
    g.name = best.name;
    g.brand = g.offers.find((o) => o.brand)?.brand;
    g.size = g.offers.find((o) => o.size)?.size;
    g.image = g.offers.find((o) => o.image)?.image;
    g.offers.sort((a, b) => effective(a) - effective(b));
  }
  return drafts
    .sort(
      (a, b) => a.rank - 0.2 * a.group.offers.length - (b.rank - 0.2 * b.group.offers.length),
    )
    .map((d) => d.group);
}

export async function searchAll(query: string, stores?: StoreId[]): Promise<SearchResponse> {
  const q = query.trim().slice(0, 80);
  const ids = (stores?.length ? stores : STORES.map((s) => s.id)).filter((s) => s in SEARCHERS);
  const errors: StoreError[] = [];
  const lists = await Promise.all(
    ids.map(async (id) => {
      try {
        const items = await withTimeout(
          cached(`${id}:${normalize(q)}`, SEARCH_TTL, () => SEARCHERS[id](q)),
          STORE_TIMEOUT,
        );
        return relevant(q, items);
      } catch (e) {
        console.error(`[${id}]`, e);
        errors.push({ store: id, message: e instanceof Error ? e.message : String(e) });
        return [];
      }
    }),
  );
  return { query: q, groups: groupProducts(lists), errors };
}
