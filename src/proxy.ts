// Antes de cada página: si no iniciaste sesión, te manda al login.

import { NextResponse, type NextRequest } from "next/server";
import { readSessionToken, SESSION_COOKIE } from "@/lib/auth";

export function proxy(request: NextRequest) {
  const user = readSessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (user) return NextResponse.next();
  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Tenés que iniciar sesión" }, { status: 401 });
  }
  const url = new URL("/login", request.url);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    // Todo menos el login, los archivos de Next, los íconos y el manifest.
    "/((?!login|api/login|_next/|icons/|icon.svg|manifest.webmanifest).*)",
  ],
};
