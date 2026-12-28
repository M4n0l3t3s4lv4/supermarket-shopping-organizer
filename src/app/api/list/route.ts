import type { NextRequest } from "next/server";
import { addItem, clearStore, getList } from "@/lib/db";
import { currentUser, unauthorized } from "@/lib/session";
import { STORES, type StoreId } from "@/lib/types";

const isStore = (s: unknown): s is StoreId => STORES.some((x) => x.id === s);
const str = (v: unknown, max = 300) => (typeof v === "string" ? v.slice(0, max) : null);
const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : null);

export async function GET(request: NextRequest) {
  const user = currentUser(request);
  if (!user) return unauthorized();
  return Response.json({ items: await getList(user.list) });
}

export async function POST(request: NextRequest) {
  const user = currentUser(request);
  if (!user) return unauthorized();
  const b = await request.json().catch(() => null);
  const name = str(b?.name);
  const productId = str(b?.productId, 100);
  const price = num(b?.price);
  const qty = Math.round(num(b?.qty) ?? 1);
  if (!b || !isStore(b.store) || !name || !productId || price === null || price <= 0 || qty < 1 || qty > 99) {
    return Response.json({ error: "Datos inválidos" }, { status: 400 });
  }
  await addItem(
    user.list,
    {
      store: b.store,
      productId,
      name,
      brand: str(b.brand),
      size: str(b.size, 40),
      image: str(b.image, 1000),
      price,
      promoText: str(b.promoText, 100),
      promoMinQty: num(b.promoMinQty),
      promoUnitPrice: num(b.promoUnitPrice),
      qty,
    },
    user.name,
  );
  return Response.json({ items: await getList(user.list) });
}

/** Vaciar la lista de un súper: DELETE /api/list?store=coope (&soloTachados=1) */
export async function DELETE(request: NextRequest) {
  const user = currentUser(request);
  if (!user) return unauthorized();
  const store = request.nextUrl.searchParams.get("store");
  if (!isStore(store)) return Response.json({ error: "Súper inválido" }, { status: 400 });
  await clearStore(user.list, store, request.nextUrl.searchParams.get("soloTachados") === "1");
  return Response.json({ items: await getList(user.list) });
}
