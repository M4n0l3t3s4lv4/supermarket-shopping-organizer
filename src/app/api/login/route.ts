import type { NextRequest } from "next/server";
import { checkPassword, createSessionToken, SESSION_COOKIE, SESSION_DAYS } from "@/lib/auth";

// Freno simple contra quien quiera adivinar contraseñas.
const attempts = new Map<string, { count: number; until: number }>();

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const a = attempts.get(ip);
  if (a && a.count >= 8 && a.until > Date.now()) {
    return Response.json({ error: "Demasiados intentos. Probá de nuevo en unos minutos." }, { status: 429 });
  }
  const b = await request.json().catch(() => null);
  const user = typeof b?.user === "string" && typeof b?.password === "string"
    ? checkPassword(b.user, b.password)
    : null;
  if (!user) {
    const next = a && a.until > Date.now() ? a.count + 1 : 1;
    attempts.set(ip, { count: next, until: Date.now() + 10 * 60 * 1000 });
    return Response.json({ error: "Usuario o contraseña incorrectos" }, { status: 401 });
  }
  attempts.delete(ip);
  const res = Response.json({ user });
  res.headers.append(
    "Set-Cookie",
    `${SESSION_COOKIE}=${createSessionToken(user)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
  );
  return res;
}
