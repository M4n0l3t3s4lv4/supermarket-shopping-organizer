// Golopolis: no tiene API, leemos la página de resultados (ya es la sucursal Tandil).

import type { StoreProduct } from "../types";
import { fetchWithTimeout } from "../http";
import { formatSize, parseSize, unitPriceFromSize } from "../text";
import { round2 } from "./promo";

const BASE = "https://golopolis.com.ar/app/";

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&aacute;/g, "á").replace(/&eacute;/g, "é").replace(/&iacute;/g, "í")
    .replace(/&oacute;/g, "ó").replace(/&uacute;/g, "ú").replace(/&ntilde;/g, "ñ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** "$5,468.32" → 5468.32 */
const money = (s: string) => parseFloat(s.replace(/[^0-9.]/g, ""));

export async function searchGolopolis(query: string): Promise<StoreProduct[]> {
  const res = await fetchWithTimeout(`${BASE}?action=products&search=${encodeURIComponent(query)}`, {}, 12000);
  const html = await res.text();
  const blocks = html.split(/class="[^"]*\bproduct-item"/).slice(1);
  const out: StoreProduct[] = [];
  for (const b of blocks) {
    const title = b.match(/class="tt-title"><a href="\?action=detail&(?:amp;)?itemId=(\d+)">([\s\S]*?)<\/a>/);
    const priceBox = b.match(/<div class="tt-price">([\s\S]*?)<\/div>/);
    if (!title || !priceBox) continue;
    if (/tt-label-out-stock/.test(b.split("tt-description")[0] ?? "")) continue;
    const prices = [...priceBox[1].matchAll(/<span class="([^"]*)">\s*(\$[\d.,]+)\s*<\/span>/g)];
    const current = prices.find((p) => /new-price|sale-price/.test(p[1])) ?? prices[0];
    const old = prices.find((p) => /old-price/.test(p[1]));
    if (!current) continue;
    const price = money(current[2]);
    if (!(price > 0)) continue;
    const before = old ? money(old[2]) : NaN;
    const name = decode(title[2]);
    const img = b.match(/data-src="([^"]+)"/)?.[1];
    const size = parseSize(name.replace(/\bx\s*(?=\d)/i, " "));
    // El nombre de la foto suele traer el código de barras.
    const ean = img?.match(/(?:^|[_/])(779\d{10})(?=[_.a-z])/i)?.[1];
    out.push({
      store: "golopolis",
      id: title[1],
      name,
      size: size ? formatSize(size) : undefined,
      ean,
      image: img ? new URL(img, BASE).toString() : undefined,
      url: `${BASE}?action=detail&itemId=${title[1]}`,
      price: round2(price),
      regularPrice: before > price ? round2(before) : undefined,
      unitPrice: unitPriceFromSize(price, size),
    });
    if (out.length >= 40) break;
  }
  return out;
}
