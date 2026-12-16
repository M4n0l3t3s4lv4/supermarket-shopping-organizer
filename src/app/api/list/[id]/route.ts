import type { NextRequest } from "next/server";
import { deleteItem, getList, updateItem } from "@/lib/db";
import { currentUser, unauthorized } from "@/lib/session";

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/list/[id]">) {
  if (!currentUser(request)) return unauthorized();
  const id = Number((await ctx.params).id);
  const b = await request.json().catch(() => null);
  if (!Number.isInteger(id) || !b) return Response.json({ error: "Datos inválidos" }, { status: 400 });
  const qty = typeof b.qty === "number" ? Math.round(b.qty) : undefined;
  if (qty !== undefined && (qty < 1 || qty > 99)) {
    return Response.json({ error: "Cantidad inválida" }, { status: 400 });
  }
  const checked = typeof b.checked === "boolean" ? b.checked : undefined;
  await updateItem(id, { qty, checked });
  return Response.json({ items: await getList() });
}

export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/list/[id]">) {
  if (!currentUser(request)) return unauthorized();
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return Response.json({ error: "Datos inválidos" }, { status: 400 });
  await deleteItem(id);
  return Response.json({ items: await getList() });
}
