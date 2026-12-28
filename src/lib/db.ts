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

// Cada producto pertenece a una lista ("list_name"): así cada grupo de usuarios tiene la suya.
const COLUMNS = `
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  list_name TEXT NOT NULL DEFAULT 'principal',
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
  UNIQUE(list_name, store, product_id)`;

const OLD_FIELDS =
  "id, store, product_id, name, brand, size, image, price, promo_text, promo_min_qty, promo_unit_price, qty, checked, added_by, created_at";

async function hasListColumn(c: Client): Promise<boolean | null> {
  const res = await c.execute("PRAGMA table_info(list_items)");
  if (res.rows.length === 0) return null; // la tabla todavía no existe
  return res.rows.some((r) => r.name === "list_name");
}

async function migrate(c: Client) {
  const has = await hasListColumn(c);
  if (has === null) {
    await c.execute(`CREATE TABLE IF NOT EXISTS list_items (${COLUMNS})`);
    return;
  }
  if (has) return;
  // Versión vieja (una sola lista para todos): pasamos todo a la lista "principal".
  try {
    await c.batch(
      [
        "DROP TABLE IF EXISTS list_items_new",
        `CREATE TABLE list_items_new (${COLUMNS})`,
        `INSERT INTO list_items_new (${OLD_FIELDS}, list_name)
           SELECT ${OLD_FIELDS}, 'principal' FROM list_items`,
        "DROP TABLE list_items",
        "ALTER TABLE list_items_new RENAME TO list_items",
      ],
      "write",
    );
  } catch (e) {
    // Si otro servidor hizo la migración al mismo tiempo, ya está todo bien.
    if (!(await hasListColumn(c))) throw e;
  }
}

async function init(): Promise<Client> {
  const c = db();
  ready ??= migrate(c).catch((e) => {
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

export async function getList(list: string): Promise<ListItem[]> {
  const c = await init();
  const res = await c.execute({
    sql: "SELECT * FROM list_items WHERE list_name = ? ORDER BY checked ASC, id DESC",
    args: [list],
  });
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
export async function addItem(list: string, item: NewItem, user: string): Promise<void> {
  const c = await init();
  await c.execute({
    sql: `INSERT INTO list_items
      (list_name, store, product_id, name, brand, size, image, price, promo_text, promo_min_qty, promo_unit_price, qty, added_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(list_name, store, product_id) DO UPDATE SET
        qty = list_items.qty + excluded.qty,
        price = excluded.price,
        promo_text = excluded.promo_text,
        promo_min_qty = excluded.promo_min_qty,
        promo_unit_price = excluded.promo_unit_price,
        checked = 0`,
    args: [
      list, item.store, item.productId, item.name, item.brand ?? null, item.size ?? null,
      item.image ?? null, item.price, item.promoText ?? null, item.promoMinQty ?? null,
      item.promoUnitPrice ?? null, item.qty, user,
    ],
  });
}

// En todas las modificaciones filtramos por lista: nadie puede tocar la lista de otro.

export async function updateItem(list: string, id: number, changes: { qty?: number; checked?: boolean }) {
  const c = await init();
  if (changes.qty !== undefined) {
    await c.execute({
      sql: "UPDATE list_items SET qty = ? WHERE id = ? AND list_name = ?",
      args: [changes.qty, id, list],
    });
  }
  if (changes.checked !== undefined) {
    await c.execute({
      sql: "UPDATE list_items SET checked = ? WHERE id = ? AND list_name = ?",
      args: [changes.checked ? 1 : 0, id, list],
    });
  }
}

export async function deleteItem(list: string, id: number) {
  const c = await init();
  await c.execute({ sql: "DELETE FROM list_items WHERE id = ? AND list_name = ?", args: [id, list] });
}

/** Vacía la lista de un súper (o solo lo ya tachado). */
export async function clearStore(list: string, store: StoreId, onlyChecked: boolean) {
  const c = await init();
  await c.execute({
    sql: `DELETE FROM list_items WHERE list_name = ? AND store = ?${onlyChecked ? " AND checked = 1" : ""}`,
    args: [list, store],
  });
}
