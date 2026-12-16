import type { UnitPrice } from "./types";

const fmt0 = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });
const fmt2 = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 2100 → "$ 2.100" · 2333.05 → "$ 2.333,05" */
export function money(n: number): string {
  return Number.isInteger(Math.round(n * 100) / 100) ? fmt0.format(n) : fmt2.format(n);
}

/** Redondeado, para precios por kg. */
export const moneyRound = (n: number) => fmt0.format(Math.round(n));

export function unitLabel(u: UnitPrice): string {
  const unit = u.unit === "kg" ? "kg" : u.unit === "l" ? "litro" : "unidad";
  return `${moneyRound(u.value)} x ${unit}`;
}

/** Total de una línea aplicando la promo cuando se llega a la cantidad. */
export function lineTotal(price: number, qty: number, promoMinQty?: number | null, promoUnitPrice?: number | null): number {
  if (promoMinQty && promoUnitPrice && promoMinQty > 1 && qty >= promoMinQty) {
    const packs = Math.floor(qty / promoMinQty);
    return packs * promoMinQty * promoUnitPrice + (qty - packs * promoMinQty) * price;
  }
  return price * qty;
}
