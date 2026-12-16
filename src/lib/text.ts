// Utilidades para leer tamaños ("1,5 L", "200grs") y comparar nombres.

export interface ParsedSize {
  /** Cantidad en la unidad base: gramos, mililitros o unidades. */
  amount: number;
  base: "g" | "ml" | "u";
}

const UNIT_RE =
  /(\d+(?:[.,]\d+)?)\s*(kgs?|kilos?|k\b|grs?|gramos?|g\b|ml|cm3|cc|lts?|litros?|l\b|un(?:idades|d|ds)?\b|u\b)/i;

/** Busca un tamaño dentro de un texto. "Coca Cola X2,25l" → 2250 ml. */
export function parseSize(text: string | undefined | null): ParsedSize | undefined {
  if (!text) return undefined;
  const m = text.toLowerCase().match(UNIT_RE);
  if (!m) return undefined;
  const n = parseFloat(m[1].replace(",", "."));
  if (!isFinite(n) || n <= 0) return undefined;
  const u = m[2];
  if (/^k/.test(u)) return { amount: n * 1000, base: "g" };
  if (/^g/.test(u)) return { amount: n, base: "g" };
  if (u === "ml" || u === "cm3" || u === "cc") return { amount: n, base: "ml" };
  if (/^l/.test(u)) return { amount: n * 1000, base: "ml" };
  return { amount: n, base: "u" };
}

/** Texto lindo para un tamaño: 1000 g → "1 kg", 500 ml → "500 ml". */
export function formatSize(s: ParsedSize): string {
  const fmt = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");
  if (s.base === "g") return s.amount >= 1000 ? `${fmt(s.amount / 1000)} kg` : `${fmt(s.amount)} g`;
  if (s.base === "ml") return s.amount >= 1000 ? `${fmt(s.amount / 1000)} L` : `${fmt(s.amount)} ml`;
  return `${fmt(s.amount)} u`;
}

/** Precio por kg / litro calculado a partir del tamaño. */
export function unitPriceFromSize(price: number, s: ParsedSize | undefined) {
  if (!s) return undefined;
  if (s.base === "g") return { value: (price / s.amount) * 1000, unit: "kg" as const };
  if (s.base === "ml") return { value: (price / s.amount) * 1000, unit: "l" as const };
  if (s.amount > 1) return { value: price / s.amount, unit: "u" as const };
  return undefined;
}

/** Minúsculas, sin tildes ni signos. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const STOP = new Set([
  "de", "del", "la", "el", "los", "las", "con", "en", "x", "y", "a", "al", "por",
  "sabor", "u", "un", "unid",
]);

/** Palabras de envase o relleno que no cambian qué producto es. */
const NEUTRAL = new Set([
  "uat", "larga", "vida", "ultra", "pet", "botella", "bot", "sachet", "pote", "bolsa", "caja",
  "paquete", "paq", "pack", "envase", "estilo", "tipo", "descartable", "retornable", "lata",
  "parc", "parcialmente", "doypack", "frasco", "vidrio", "tetra", "brik", "mas",
]);

const ALIASES: Record<string, string> = {
  desc: "descremada", descrem: "descremada", deslactosada: "lactosa", zero: "lactosa",
  clasico: "clasica", clasic: "clasica",
};

/** Palabras importantes de un nombre (sin tamaños ni palabras de relleno). */
export function tokens(text: string): string[] {
  return normalize(text.replace(/(\d+(?:[.,]\d+)?)\s*%/g, " $1pct "))
    .replace(/\b\d+(?:\s\d+)?\s*(kgs?|kilos?|k|grs?|gramos?|g|ml|cm3|cc|lts?|litros?|l)\b/g, " ")
    .split(" ")
    .filter((t) => t.length > 1 && !STOP.has(t) && !/^\d+$/.test(t))
    .map((t) => (t.length > 3 ? t.replace(/s$/, "") : t))
    .map((t) => ALIASES[t] ?? t);
}

/**
 * ¿Son el mismo producto? Somos estrictos: todas las palabras importantes del nombre
 * más corto tienen que estar en el otro, y los porcentajes (1%, 3%) tienen que coincidir.
 * Devuelve 0 si no coinciden, o un puntaje entre 0 y 1.
 */
export function similarity(a: string[], b: string[]): number {
  const A = new Set(a.filter((t) => !NEUTRAL.has(t)));
  const B = new Set(b.filter((t) => !NEUTRAL.has(t)));
  if (A.size < 2 || B.size < 2) return 0;
  const pctA = [...A].filter((t) => t.endsWith("pct"));
  const pctB = [...B].filter((t) => t.endsWith("pct"));
  if (pctA.length && pctB.length && !pctA.some((t) => B.has(t))) return 0;
  const [small, big] = A.size <= B.size ? [A, B] : [B, A];
  for (const t of small) if (!big.has(t) && !t.endsWith("pct")) return 0;
  let inter = 0;
  for (const t of small) if (big.has(t)) inter++;
  return inter / big.size;
}

/** "YOGUR NATURAL " → "Yogur natural". */
export function sentenceCase(text: string): string {
  const t = text.trim().replace(/\s+/g, " ").toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** "LA SERENISIMA" → "La Serenisima". */
export function titleCase(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
}
