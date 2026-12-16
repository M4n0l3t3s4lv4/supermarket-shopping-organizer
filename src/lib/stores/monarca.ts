// Monarca: tiene una API JSON pública y ya devuelve la sucursal de Tandil.

import type { Promo, StoreProduct } from "../types";
import { fetchWithTimeout } from "../http";
import { formatSize, parseSize, sentenceCase, titleCase, unitPriceFromSize } from "../text";
import { isCardPromo, round2 } from "./promo";

interface MonarcaPromotion {
  type: string;
  productQuantity: number | null;
  percentageOff: number | null;
  unitPrice: string | null;
  content: string | null;
  description: string | null;
}

interface MonarcaProduct {
  id: number;
  description: string;
  presentation: string | null;
  brand: string | null;
  barcode: string | null;
  price: number;
  priceByUnity: number | null;
  referenceUnit: string | null;
  promotions: MonarcaPromotion[] | null;
  featuredImage?: { path?: string } | null;
  status?: string;
}

function unitFromReference(ref: string | null): "kg" | "l" | "u" | undefined {
  if (!ref) return undefined;
  const r = ref.toLowerCase();
  if (r.includes("kg")) return "kg";
  if (/\bl(t|ts|itro)?\b/.test(r)) return "l";
  if (r.includes("u")) return "u";
  return undefined;
}

function toPromo(p: MonarcaProduct): { promo?: Promo; price: number; regular?: number } {
  let price = p.price;
  let regular: number | undefined;
  let promo: Promo | undefined;
  for (const pr of p.promotions ?? []) {
    const text = `${pr.content ?? ""} ${pr.description ?? ""}`;
    if (isCardPromo(text)) continue;
    const unit = pr.unitPrice ? parseFloat(pr.unitPrice) : NaN;
    const qty = pr.productQuantity ?? 1;
    if (!isFinite(unit) || unit <= 0 || unit >= p.price) continue;
    if (qty <= 1) {
      // Descuento directo: baja el precio de 1 unidad.
      if (unit < price) {
        regular = p.price;
        price = unit;
      }
    } else if (!promo || unit < promo.unitPrice) {
      let label: string;
      if (pr.type === "PERCENTAGE_N_OFF" && pr.percentageOff) {
        label = pr.percentageOff >= 100 ? `${qty}x${qty - 1}` : `${qty === 2 ? "2da" : `${qty}ª`} unidad al ${pr.percentageOff}%`;
      } else {
        label = pr.content ? sentenceCase(pr.content) : `Llevando ${qty}`;
      }
      promo = { text: label, minQty: qty, unitPrice: round2(unit) };
    }
  }
  if (promo && promo.unitPrice >= price) promo = undefined;
  return { promo, price, regular };
}

export async function searchMonarca(query: string): Promise<StoreProduct[]> {
  const url = `https://web.monarcadigital.com.ar/api/products/search?page=0&size=30&query=${encodeURIComponent(query)}`;
  const res = await fetchWithTimeout(url);
  const data = (await res.json()) as { products?: { content?: MonarcaProduct[] } };
  const items = data.products?.content ?? [];
  return items
    .filter((p) => p.price > 0 && (!p.status || p.status === "Publicado"))
    .map((p) => {
      const { promo, price, regular } = toPromo(p);
      const parsed = parseSize(p.presentation);
      const unit = unitFromReference(p.referenceUnit);
      const unitPrice =
        p.priceByUnity && unit && unit !== "u"
          ? { value: (p.priceByUnity * price) / p.price, unit }
          : unitPriceFromSize(price, parsed);
      return {
        store: "monarca" as const,
        id: String(p.id),
        name: sentenceCase(p.description),
        brand: p.brand ? titleCase(p.brand) : undefined,
        size: parsed ? formatSize(parsed) : p.presentation?.trim() || undefined,
        ean: p.barcode || undefined,
        image: p.featuredImage?.path || undefined,
        price: round2(price),
        regularPrice: regular,
        unitPrice,
        promo,
      };
    });
}
