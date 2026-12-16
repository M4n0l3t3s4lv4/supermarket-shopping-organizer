// La Coope en Casa (Cooperativa Obrera). Por defecto muestra Bahía Blanca, así que
// primero abrimos una sesión y elegimos la sucursal de Tandil (Av. Balbín 1225).

import type { Promo, StoreProduct } from "../types";
import { fetchWithTimeout } from "../http";
import { formatSize, sentenceCase, titleCase, unitPriceFromSize, type ParsedSize } from "../text";
import { round2 } from "./promo";

const API = "https://api.lacoopeencasa.coop/api";
const TANDIL = { id_local: "149", localidad_cliente: "326", punto_retiro: "149", modo_entrega: "2" };
const SESSION_TTL = 6 * 60 * 60 * 1000;

let session: { cookie: string; expires: number } | null = null;
let pending: Promise<string> | null = null;

function mergeCookies(current: Record<string, string>, res: Response) {
  for (const c of res.headers.getSetCookie()) {
    const pair = c.split(";")[0];
    const i = pair.indexOf("=");
    if (i > 0) current[pair.slice(0, i)] = pair.slice(i + 1);
  }
}

const cookieHeader = (c: Record<string, string>) =>
  Object.entries(c).map(([k, v]) => `${k}=${v}`).join("; ");

function searchBody(term: string) {
  return JSON.stringify({
    pagina: 0,
    filtros: {
      preciomenor: -1,
      preciomayor: -1,
      categoria: [],
      marca: [],
      tipo_seleccion: "busqueda",
      cant_articulos: 0,
      filtros_gramaje: [],
      modificado: false,
      ofertas: false,
      primer_filtro: "",
      termino: term,
      tipo_relacion: "busqueda",
    },
    orden: 0,
  });
}

async function newSession(): Promise<string> {
  const cookies: Record<string, string> = {};
  // 1) Una búsqueda cualquiera nos da una sesión de invitado.
  const first = await fetchWithTimeout(`${API}/articulos/pagina_busqueda`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: searchBody("leche"),
  });
  mergeCookies(cookies, first);
  await first.arrayBuffer();
  // 2) Elegimos la sucursal de Tandil para esa sesión.
  const res = await fetchWithTimeout(`${API}/cliente/local`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: cookieHeader(cookies) },
    body: JSON.stringify(TANDIL),
  });
  mergeCookies(cookies, res);
  const data = (await res.json()) as { estado: number; mensaje?: string };
  if (data.estado !== 1) throw new Error(`no se pudo elegir la sucursal Tandil (${data.mensaje ?? ""})`);
  return cookieHeader(cookies);
}

async function getSession(force = false): Promise<string> {
  if (!force && session && session.expires > Date.now()) return session.cookie;
  pending ??= newSession()
    .then((cookie) => {
      session = { cookie, expires: Date.now() + SESSION_TTL };
      return cookie;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}

interface CoopeArticle {
  cod_interno: string;
  descripcion: string;
  marca_desc: string | null;
  precio: string;
  precio_anterior: string | null;
  precio_promo: string | null;
  cantidad_promo: string | null;
  descripcion_promo: string | null;
  gramaje: string | null;
  unimed_desc: string | null;
  precio_unitario: string | null;
  unimed_unitario_desc: string | null;
  imagen: string | null;
  existe_promo: string;
  estado: string;
}

interface CoopeResponse {
  estado: number;
  mensaje?: string;
  datos?: { articulos?: CoopeArticle[] };
}

async function rawSearch(query: string, cookie: string): Promise<CoopeResponse> {
  const res = await fetchWithTimeout(`${API}/articulos/pagina_busqueda`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: searchBody(query),
  });
  const cookies: Record<string, string> = {};
  mergeCookies(cookies, res);
  const data = (await res.json()) as CoopeResponse;
  // Si la sesión vence, la web vuelve a Bahía Blanca (local 840): la renovamos.
  const linf = cookies["_lcec_linf"];
  if (linf && !linf.includes(`"id_local":"${TANDIL.id_local}"`)) throw new SessionLost();
  return data;
}

class SessionLost extends Error {}

function sizeOf(a: CoopeArticle): ParsedSize | undefined {
  const n = parseFloat(a.gramaje ?? "");
  const u = (a.unimed_desc ?? "").toLowerCase();
  if (!isFinite(n) || n <= 0) return undefined;
  if (u.startsWith("gr")) return { amount: n, base: "g" };
  if (u.startsWith("kg")) return { amount: n * 1000, base: "g" };
  if (u.startsWith("cm3") || u.startsWith("ml") || u === "cc") return { amount: n, base: "ml" };
  if (u.startsWith("lt") || u.startsWith("li")) return { amount: n * 1000, base: "ml" };
  if (u.startsWith("u")) return { amount: n, base: "u" };
  return undefined;
}

export async function searchCoope(query: string): Promise<StoreProduct[]> {
  let data: CoopeResponse;
  try {
    data = await rawSearch(query, await getSession());
  } catch (e) {
    if (!(e instanceof SessionLost)) throw e;
    data = await rawSearch(query, await getSession(true));
  }
  if (data.estado !== 1) throw new Error(data.mensaje ?? "error en la búsqueda");
  const out: StoreProduct[] = [];
  for (const a of data.datos?.articulos ?? []) {
    const price = parseFloat(a.precio);
    if (!(price > 0) || a.estado !== "1") continue;
    const before = parseFloat(a.precio_anterior ?? "");
    const promoQty = parseInt(a.cantidad_promo ?? "", 10);
    const promoPrice = parseFloat(a.precio_promo ?? "");
    let promo: Promo | undefined;
    if (promoQty > 1 && promoPrice > 0 && promoPrice < price) {
      promo = { text: `Llevando ${promoQty}`, minQty: promoQty, unitPrice: round2(promoPrice) };
    }
    const size = sizeOf(a);
    const unitValue = parseFloat(a.precio_unitario ?? "");
    const unitDesc = (a.unimed_unitario_desc ?? "").toLowerCase();
    const unit = unitDesc.startsWith("k") ? "kg" : unitDesc.startsWith("l") ? "l" : undefined;
    out.push({
      store: "coope",
      id: a.cod_interno,
      name: sentenceCase(a.descripcion),
      brand: a.marca_desc ? titleCase(a.marca_desc) : undefined,
      size: size ? formatSize(size) : undefined,
      image: a.imagen || undefined,
      price: round2(price),
      regularPrice: before > price ? round2(before) : undefined,
      unitPrice: unit && unitValue > 0 ? { value: unitValue, unit } : unitPriceFromSize(price, size),
      promo,
    });
  }
  return out;
}
