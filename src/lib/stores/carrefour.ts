// Carrefour: plataforma VTEX. El buscador devuelve el catálogo y, para tener el precio
// de la sucursal "Maxi Tandil", simulamos un carrito con esa sucursal (vendedor carrefourar0057).

import type { Promo, StoreProduct } from "../types";
import { fetchWithTimeout } from "../http";
import { formatSize, parseSize, titleCase, unitPriceFromSize, type ParsedSize } from "../text";
import { isCardPromo, nthUnitPrice, nthUnitText, round2 } from "./promo";

const BASE = "https://www.carrefour.com.ar";
const TANDIL_SELLER = "carrefourar0057";

interface Teaser {
  Name: string;
  Conditions?: { MinimumQuantity?: number; Parameters?: { Name: string; Value: string }[] };
}

interface VtexProduct {
  productId: string;
  productName: string;
  brand?: string;
  link?: string;
  "Gramaje de unidad de consumo"?: string[];
  "Gramaje de unidad de medida"?: string[];
  items: {
    itemId: string;
    ean?: string;
    images?: { imageUrl: string }[];
    sellers?: { commertialOffer?: { PromotionTeasers?: Teaser[] } }[];
  }[];
}

interface SimItem {
  id: string;
  price: number;
  listPrice: number;
  sellingPrice: number;
  availability: string;
}

function sizeOf(p: VtexProduct): ParsedSize | undefined {
  const fromName = parseSize(p.productName);
  if (fromName) return fromName;
  const amount = parseFloat(p["Gramaje de unidad de consumo"]?.[0] ?? "");
  const unit = (p["Gramaje de unidad de medida"]?.[0] ?? "").toUpperCase();
  if (isFinite(amount) && amount > 0) {
    if (unit === "GRM" || unit === "GRS") return { amount, base: "g" };
    if (unit === "CM3" || unit === "MLT" || unit === "ML") return { amount, base: "ml" };
  }
  return undefined;
}

/** Lee el nombre interno de la promo, ej. "PROMO-2do al 50% ...-Reg-2-50-...". */
function parseTeaser(t: Teaser, price: number): Promo | undefined {
  if (isCardPromo(t.Name)) return undefined;
  if (t.Conditions?.Parameters?.some((p) => /bins|payment|card/i.test(p.Name))) return undefined;
  let qty: number | undefined;
  let pct: number | undefined;
  const reg = t.Name.match(/Reg-(\d+)-(\d+)/i);
  if (reg) {
    qty = +reg[1];
    pct = +reg[2];
  } else {
    const nxm = t.Name.match(/(\d+)\s*x\s*(\d+)/i);
    const nth = t.Name.match(/(\d+)\s*(?:do|da|ro|ra|to|ta)\s+al\s+(\d+)\s*%/i);
    if (nxm) {
      qty = +nxm[1];
      pct = (100 * (+nxm[1] - +nxm[2])) || undefined;
      if (+nxm[1] - +nxm[2] !== 1) return undefined;
    } else if (nth) {
      qty = +nth[1];
      pct = +nth[2];
    }
  }
  if (!qty || !pct || qty < 2 || pct <= 0 || pct > 100) return undefined;
  const club = /mi ?crf|mi carrefour/i.test(t.Name);
  return {
    text: nthUnitText(qty, pct) + (club ? " (con Mi Carrefour)" : ""),
    minQty: qty,
    unitPrice: round2(nthUnitPrice(price, qty, pct)),
  };
}

async function simulate(itemIds: string[]): Promise<Map<string, SimItem>> {
  const res = await fetchWithTimeout(`${BASE}/api/checkout/pub/orderForms/simulation?sc=1`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: itemIds.map((id) => ({ id, quantity: 1, seller: TANDIL_SELLER })),
      country: "ARG",
      postalCode: "7000",
    }),
  });
  const data = (await res.json()) as { items?: SimItem[] };
  const map = new Map<string, SimItem>();
  for (const it of data.items ?? []) map.set(it.id, it);
  return map;
}

export async function searchCarrefour(query: string): Promise<StoreProduct[]> {
  const url = `${BASE}/api/catalog_system/pub/products/search?ft=${encodeURIComponent(query)}&_from=0&_to=29`;
  const res = await fetchWithTimeout(url);
  const products = (await res.json()) as VtexProduct[];
  if (!Array.isArray(products) || products.length === 0) return [];

  const ids = products.map((p) => p.items[0]?.itemId).filter(Boolean);
  const prices = await simulate(ids);

  const out: StoreProduct[] = [];
  for (const p of products) {
    const item = p.items[0];
    const sim = item && prices.get(item.itemId);
    // Solo lo que la sucursal de Tandil tiene disponible.
    if (!sim || sim.availability !== "available" || !(sim.price > 0)) continue;
    // Usamos "price" (precio de 1 unidad, con descuento directo) y no "sellingPrice":
    // como pedimos todo en un mismo carrito, sellingPrice puede traer promos tipo
    // "2do al 70%" combinadas entre productos distintos.
    const price = sim.price / 100;
    const list = sim.listPrice / 100;
    const size = sizeOf(p);
    let promo: Promo | undefined;
    for (const t of item.sellers?.[0]?.commertialOffer?.PromotionTeasers ?? []) {
      const pr = parseTeaser(t, price);
      if (pr && (!promo || pr.unitPrice < promo.unitPrice)) promo = pr;
    }
    out.push({
      store: "carrefour",
      id: item.itemId,
      name: p.productName.trim(),
      brand: p.brand ? titleCase(p.brand) : undefined,
      size: size ? formatSize(size) : undefined,
      ean: item.ean || undefined,
      image: item.images?.[0]?.imageUrl,
      url: p.link,
      price: round2(price),
      regularPrice: list > price ? round2(list) : undefined,
      unitPrice: unitPriceFromSize(price, size),
      promo,
    });
  }
  return out;
}
