import type { NextRequest } from "next/server";
import { listOf, readSessionToken, SESSION_COOKIE } from "./auth";

export interface SessionUser {
  name: string;
  /** La lista que ve y modifica este usuario. */
  list: string;
}

/** Usuario de la sesión (con su lista), o null. */
export function currentUser(request: NextRequest): SessionUser | null {
  const name = readSessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  return name ? { name, list: listOf(name) } : null;
}

export const unauthorized = () =>
  Response.json({ error: "Tenés que iniciar sesión" }, { status: 401 });
