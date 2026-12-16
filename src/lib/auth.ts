// Login simple para dos personas. Usuarios y contraseñas salen de la variable
// de entorno APP_USERS ("manu:clave1,novia:clave2"); nunca se guardan en el código.

import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "sesion";
export const SESSION_DAYS = 90;

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("Falta AUTH_SECRET (mínimo 16 caracteres) en las variables de entorno");
  return s;
}

function users(): Map<string, string> {
  const map = new Map<string, string>();
  for (const pair of (process.env.APP_USERS ?? "").split(",")) {
    const i = pair.indexOf(":");
    if (i > 0) map.set(pair.slice(0, i).trim().toLowerCase(), pair.slice(i + 1).trim());
  }
  return map;
}

const sign = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url");

function safeEqual(a: string, b: string): boolean {
  const A = Buffer.from(a);
  const B = Buffer.from(b);
  return A.length === B.length && timingSafeEqual(A, B);
}

export function checkPassword(user: string, password: string): string | null {
  const name = user.trim().toLowerCase();
  const expected = users().get(name);
  if (!expected || !safeEqual(expected, password)) return null;
  return name;
}

export function createSessionToken(user: string): string {
  const expires = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const data = `${Buffer.from(user).toString("base64url")}.${expires}`;
  return `${data}.${sign(data)}`;
}

/** Devuelve el usuario si la cookie es válida. */
export function readSessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [u, exp, sig] = parts;
  try {
    if (!safeEqual(sig, sign(`${u}.${exp}`))) return null;
  } catch {
    return null;
  }
  if (!(Number(exp) > Date.now())) return null;
  const user = Buffer.from(u, "base64url").toString();
  // Si se borra un usuario de APP_USERS, su sesión deja de valer.
  return users().has(user) ? user : null;
}
