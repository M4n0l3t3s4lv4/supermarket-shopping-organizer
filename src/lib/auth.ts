// Login simple. Usuarios y contraseñas salen de la variable de entorno APP_USERS;
// nunca se guardan en el código. Formato: usuario:clave o usuario:clave:lista,
// separados por coma. Ej: "manu:clave1,sofi:clave2,mama:clave3:mama".
// Los que no dicen lista comparten la lista "principal"; los que ponen el mismo
// nombre de lista la comparten entre ellos.

import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "sesion";
export const SESSION_DAYS = 90;

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("Falta AUTH_SECRET (mínimo 16 caracteres) en las variables de entorno");
  return s;
}

export const DEFAULT_LIST = "principal";

interface UserConfig {
  password: string;
  list: string;
}

function users(): Map<string, UserConfig> {
  const map = new Map<string, UserConfig>();
  for (const entry of (process.env.APP_USERS ?? "").split(",")) {
    const parts = entry.split(":").map((x) => x.trim());
    if (parts.length < 2 || !parts[0] || !parts[1]) continue;
    const name = parts[0].toLowerCase();
    const list = parts.length >= 3 && parts[2] ? parts[2].toLowerCase() : DEFAULT_LIST;
    map.set(name, { password: parts[1], list });
  }
  return map;
}

/** Nombre de la lista que usa este usuario. */
export function listOf(user: string): string {
  return users().get(user)?.list ?? DEFAULT_LIST;
}

const sign = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url");

function safeEqual(a: string, b: string): boolean {
  const A = Buffer.from(a);
  const B = Buffer.from(b);
  return A.length === B.length && timingSafeEqual(A, B);
}

export function checkPassword(user: string, password: string): string | null {
  const name = user.trim().toLowerCase();
  const expected = users().get(name)?.password;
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
