// Reglas comunes para las promos: solo cantidad/unidad, nunca tarjetas ni bancos.

const CARD_WORDS =
  /tarjeta|banco|bancari|visa|master|amex|american express|cabal|naranja|modo\b|mercado ?pago|cuenta dni|debito|d[eé]bito|cr[eé]dito|cuotas|bin\b|santander|galicia|bbva|macro|provincia|nacion|naci[oó]n|icbc|hsbc|patagonia|supervielle|credicoop|comafi/i;

export function isCardPromo(text: string): boolean {
  return CARD_WORDS.test(text);
}

/** Texto de la promo a partir de cantidad y % de descuento en la última unidad. */
export function nthUnitText(qty: number, pct: number): string {
  if (pct >= 100) return `${qty}x${qty - 1}`;
  return `${qty === 2 ? "2da" : `${qty}ª`} unidad al ${pct}%`;
}

/** Precio por unidad llevando qty, con la última unidad al pct% de descuento. */
export function nthUnitPrice(price: number, qty: number, pct: number): number {
  return (price * (qty - 1) + price * (1 - pct / 100)) / qty;
}

export const round2 = (n: number) => Math.round(n * 100) / 100;
