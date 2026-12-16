// Base de datos de "Mi lista". En la compu usa un archivo local (local.db);
// publicada usa Turso (plan gratis) con TURSO_DATABASE_URL y TURSO_AUTH_TOKEN.

import { createClient, type Client, type Row } from "@libsql/client";
import type { ListItem, StoreId } from "./types";

let client: Client | null = null;
let ready: Promise<void> | null = null;

function db(): Client {
  client ??= createClient({
    url: process.env.TURSO_DATABASE_URL || "file:local.db",
    authToken: process.env.TURSO_AUTH_TOKEN || undefined,
  });
  return client;
}

async function init(): Promise<Client> {
  const c = db();
  ready ??= c
    .execute(`CREATE TABLE IF NOT EXISTS list_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store TEXT NOT NULL,
      product_id TEXT NOT NULL,
      name TEXT NOT NULL,
      brand TEXT,
      size TEXT,
      image TEXT,
      price REAL NOT NULL,
      promo_text TEXT,
      promo_min_qty INTEGER,
      promo_unit_price REAL,
      qty INTEGER NOT NULL DEFAULT 1,
      checked INTEGER NOT NULL DEFAULT 0,
      added_by TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(store, product_id)
    )`)
    .then(() => undefined)
    .catch((e) => {
      ready = null;
      throw e;
    });
  await ready;
  return c;
}

function toItem(r: Row): ListItem {
  return {
    id: Number(r.id),
    store: r.store as StoreId,
    productId: String(r.product_id),
    name: String(r.name),
    brand: (r.brand as string) ?? null,
    size: (r.size as string) ?? null,
    image: (r.image as string) ?? null,
    price: Number(r.price),
    promoText: (r.promo_text as string) ?? null,
    promoMinQty: r.promo_min_qty == null ? null : Number(r.promo_min_qty),
    promoUnitPrice: r.promo_unit_price == null ? null : Number(r.promo_unit_price),
    qty: Number(r.qty),
    checked: Number(r.checked) === 1,
    addedBy: (r.added_by as string) ?? null,
    createdAt: String(r.created_at),
  };
}

export async function getList(): Promise<ListItem[]> {
  const c = await init();
  const res = await c.execute("SELECT * FROM list_items ORDER BY checked ASC, id DESC");
  return res.rows.map(toItem);
}

export interface NewItem {
  store: StoreId;
  productId: string;
  name: string;
  brand?: string | null;
  size?: string | null;
  image?: string | null;
  price: number;
  promoText?: string | null;
  promoMinQty?: number | null;
  promoUnitPrice?: number | null;
  qty: number;
}

/** Agrega un producto. Si ya estaba en la lista de ese súper, suma la cantidad. */
export async function addItem(item: NewItem, user: string): Promise<void> {
  const c = await init();
  await c.execute({
    sql: `INSERT INTO list_items
      (store, product_id, name, brand, size, image, price, promo_text, promo_min_qty, promo_unit_price, qty, added_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(store, product_id) DO UPDATE SET
        qty = list_items.qty + excluded.qty,
        price = excluded.price,
        promo_text = excluded.promo_text,
        promo_min_qty = excluded.promo_min_qty,
        promo_unit_price = excluded.promo_unit_price,
        checked = 0`,
    args: [
      item.store, item.productId, item.name, item.brand ?? null, item.size ?? null,
      item.image ?? null, item.price, item.promoText ?? null, item.promoMinQty ?? null,
      item.promoUnitPrice ?? null, item.qty, user,
    ],
  });
}

export async function updateItem(id: number, changes: { qty?: number; checked?: boolean }) {
  const c = await init();
  if (changes.qty !== undefined) {
    await c.execute({ sql: "UPDATE list_items SET qty = ? WHERE id = ?", args: [changes.qty, id] });
  }
  if (changes.checked !== undefined) {
    await c.execute({
      sql: "UPDATE list_items SET checked = ? WHERE id = ?",
      args: [changes.checked ? 1 : 0, id],
    });
  }
}

export async function deleteItem(id: number) {
  const c = await init();
  await c.execute({ sql: "DELETE FROM list_items WHERE id = ?", args: [id] });
}

/** Vacía la lista de un súper (o solo lo ya tachado). */
export async function clearStore(store: StoreId, onlyChecked: boolean) {
  const c = await init();
  await c.execute({
    sql: `DELETE FROM list_items WHERE store = ?${onlyChecked ? " AND checked = 1" : ""}`,
    args: [store],
  });
}
