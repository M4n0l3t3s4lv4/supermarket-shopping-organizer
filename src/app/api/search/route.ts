import type { NextRequest } from "next/server";
import { searchAll } from "@/lib/stores";
import { currentUser, unauthorized } from "@/lib/session";
import { STORES, type StoreId } from "@/lib/types";

export async function GET(request: NextRequest) {
  if (!currentUser(request)) return unauthorized();
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return Response.json({ error: "Escribí al menos 2 letras" }, { status: 400 });
  const stores = (request.nextUrl.searchParams.get("stores") ?? "")
    .split(",")
    .filter((s): s is StoreId => STORES.some((x) => x.id === s));
  const result = await searchAll(q, stores);
  return Response.json(result);
}
