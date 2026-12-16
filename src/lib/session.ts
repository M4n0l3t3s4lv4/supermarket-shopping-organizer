import type { NextRequest } from "next/server";
import { readSessionToken, SESSION_COOKIE } from "./auth";

/** Usuario de la sesión, o null. */
export function currentUser(request: NextRequest): string | null {
  return readSessionToken(request.cookies.get(SESSION_COOKIE)?.value);
}

export const unauthorized = () =>
  Response.json({ error: "Tenés que iniciar sesión" }, { status: 401 });
