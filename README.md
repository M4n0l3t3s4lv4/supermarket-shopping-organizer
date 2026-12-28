# Mis Compras – súper de Tandil

Web privada para comparar precios entre **Monarca, Carrefour (Maxi Tandil), La Coope (Av. Balbín)
y Golopolis** y armar una lista de compras por supermercado. Se usa desde la compu y el celular
(se puede instalar como app).

La especificación completa está en [docs/ESPECIFICACION.md](docs/ESPECIFICACION.md).

## Qué hace

- **Buscar**: escribís un producto y la app consulta los 4 súper en ese momento. Muestra el precio
  de cada uno, el precio por kg o litro, los descuentos y las promos por cantidad ("2da unidad al 70%",
  "Llevando 2"). Nunca muestra promos de tarjetas o bancos. Marca cuál es el más barato.
- **Mi lista**: una pestaña por súper, con cantidades, casilla para tachar y total estimado.
  Es compartida entre los usuarios de la misma lista (se actualiza sola cada 10 segundos); se pueden tener varias listas separadas.

## Probarla en tu compu

1. Instalá [Node.js](https://nodejs.org) (versión 22 o más nueva).
2. En una terminal, dentro de esta carpeta:
   ```bash
   npm install
   cp .env.example .env.local
   ```
3. Abrí `.env.local` y poné los usuarios y contraseñas en `APP_USERS` y un texto largo al azar en `AUTH_SECRET`.
4. Ejecutá `npm run dev` y entrá a http://localhost:3000

Para probar solo el buscador desde la terminal: `npx tsx scripts/probar-busqueda.ts "yogur"`.

## Dónde está cada cosa

| Carpeta / archivo | Qué es |
| --- | --- |
| `src/lib/stores/` | Un archivo por súper: cómo se consulta cada web y cómo se leen sus precios y promos |
| `src/lib/stores/index.ts` | Busca en los 4 a la vez y junta el mismo producto de distintos súper |
| `src/app/(app)/page.tsx` | Pantalla **Buscar** |
| `src/app/(app)/lista/page.tsx` | Pantalla **Mi lista** |
| `src/app/login/page.tsx` | Pantalla de ingreso |
| `src/lib/db.ts` | Base de datos de la lista |
| `src/lib/auth.ts` | Login |

## Variables de entorno

| Nombre | Para qué |
| --- | --- |
| `APP_USERS` | Usuarios y contraseñas: `usuario1:clave1,usuario2:clave2,usuario3:clave3:lista` (ver abajo) |
| `AUTH_SECRET` | Texto largo al azar para firmar la sesión |
| `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` | Base de datos publicada (Turso, plan gratis). En la compu se pueden dejar vacías |

## Usuarios y listas

Cada usuario se escribe como `usuario:contraseña` o `usuario:contraseña:lista`, separados por coma.

- Los que **no** ponen lista comparten la lista **principal**.
- Los que ponen el **mismo nombre de lista** la comparten entre ellos.
- Cada lista es independiente: nadie ve ni modifica la lista de otro.

Ejemplo: `manu:clave1,sofi:clave2,mama:clave3:mama,papa:clave4:mama` → Manu y Sofi comparten
la principal; mamá y papá comparten la lista "mama".

Para agregar, cambiar o sacar usuarios: en Vercel, **Settings → Environment Variables → APP_USERS**,
editar, guardar y volver a publicar (**Deployments → ⋯ → Redeploy**).
