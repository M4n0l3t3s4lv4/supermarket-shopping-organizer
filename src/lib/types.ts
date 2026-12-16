// Tipos compartidos por toda la app.

export type StoreId = "monarca" | "carrefour" | "coope" | "golopolis";

export const STORES: { id: StoreId; name: string; color: string }[] = [
  { id: "monarca", name: "Monarca", color: "#e4002b" },
  { id: "carrefour", name: "Carrefour", color: "#1e4b9c" },
  { id: "coope", name: "La Coope", color: "#00843d" },
  { id: "golopolis", name: "Golopolis", color: "#f28c00" },
];

export const storeName = (id: StoreId) =>
  STORES.find((s) => s.id === id)?.name ?? id;

/** Precio por kg, litro o unidad, para comparar presentaciones distintas. */
export interface UnitPrice {
  value: number;
  unit: "kg" | "l" | "u";
}

/** Promo por cantidad o descuento directo (nunca de tarjetas o bancos). */
export interface Promo {
  /** Texto corto para mostrar, ej. "2do al 50%". */
  text: string;
  /** Cuántas unidades hay que llevar. 1 = descuento directo. */
  minQty: number;
  /** Precio por unidad llevando minQty unidades. */
  unitPrice: number;
}

/** Un producto tal como lo vende un supermercado, ya normalizado. */
export interface StoreProduct {
  store: StoreId;
  /** Id del producto dentro del súper. */
  id: string;
  name: string;
  brand?: string;
  /** Tamaño en texto, ej. "1 L" o "200 g". */
  size?: string;
  /** Código de barras, si el súper lo informa. */
  ean?: string;
  image?: string;
  url?: string;
  /** Precio de 1 unidad hoy (con descuento directo ya aplicado). */
  price: number;
  /** Precio sin descuento, si hay descuento. */
  regularPrice?: number;
  unitPrice?: UnitPrice;
  promo?: Promo;
}

/** El mismo producto en uno o varios súper. */
export interface ProductGroup {
  key: string;
  name: string;
  brand?: string;
  size?: string;
  image?: string;
  offers: StoreProduct[];
}

export interface StoreError {
  store: StoreId;
  message: string;
}

export interface SearchResponse {
  query: string;
  groups: ProductGroup[];
  errors: StoreError[];
}

export interface ListItem {
  id: number;
  store: StoreId;
  productId: string;
  name: string;
  brand: string | null;
  size: string | null;
  image: string | null;
  price: number;
  promoText: string | null;
  promoMinQty: number | null;
  promoUnitPrice: number | null;
  qty: number;
  checked: boolean;
  addedBy: string | null;
  createdAt: string;
}
