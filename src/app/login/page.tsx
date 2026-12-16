"use client";

import { useState } from "react";

export default function LoginPage() {
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "No se pudo entrar");
      window.location.href = "/";
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo entrar");
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-brand-600 p-6">
      <form onSubmit={onSubmit} className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
        <p className="text-center text-5xl">🛒</p>
        <h1 className="mt-2 text-center text-2xl font-bold text-zinc-900">Mis Compras</h1>
        <p className="mb-6 text-center text-sm text-zinc-500">Precios de los súper de Tandil</p>
        <label className="mb-1 block text-sm font-medium text-zinc-700" htmlFor="user">
          Usuario
        </label>
        <input
          id="user"
          autoComplete="username"
          autoCapitalize="none"
          value={user}
          onChange={(e) => setUser(e.target.value)}
          className="mb-4 w-full rounded-xl border border-zinc-300 px-4 py-3 text-base outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />
        <label className="mb-1 block text-sm font-medium text-zinc-700" htmlFor="password">
          Contraseña
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-4 w-full rounded-xl border border-zinc-300 px-4 py-3 text-base outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />
        {error && <p className="mb-4 rounded-lg bg-red-50 p-2 text-center text-sm text-red-700">{error}</p>}
        <button
          type="submit"
          disabled={loading || !user || !password}
          className="w-full rounded-xl bg-brand-600 py-3 font-semibold text-white disabled:opacity-60"
        >
          {loading ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}
