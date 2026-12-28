# Organizador de compras de supermercado — Especificación

Web privada para dos personas (una pareja en Tandil, Buenos Aires, Argentina) que compara
precios de productos entre los supermercados de la ciudad y permite armar una lista de
compras separada por supermercado.

## Objetivo de la versión 1

1. Buscar un producto ("yogur", o algo específico como "yogur La Serenísima 1 kg").
2. Ver ese producto con su precio en cada supermercado, consultado **en el momento**.
3. Agregarlo a "Mi lista" **de un supermercado específico** (donde convenga).
4. Ver "Mi lista" con una pestaña por supermercado, tachar productos al comprar y ver el
   total estimado por supermercado.

Más adelante se pueden sumar funciones; la v1 solo compara precios y arma listas.

## Usuarios y acceso

- Login simple (usuario + contraseña) definido por la variable de entorno `APP_USERS`.
- Varias listas separadas (pedido del dueño, 28/12/2026): cada usuario pertenece a una lista
  (`usuario:clave:lista`; sin lista → "principal"). Los de la misma lista la comparten; nadie ve la
  de otro. Al actualizar, la lista existente pasó automáticamente a "principal".
- Se usa desde la compu y desde el celular. Debe verse muy bien en celular.
- Instalable como app en el celular (PWA: manifest + íconos).
- La lista se comparte entre los usuarios de la misma lista (refresco periódico alcanza).

## Costo

Gratis. Preferir planes gratuitos (ej. Vercel para publicar; base de datos con plan gratuito).
Cualquier servicio pago se consulta antes.

## Supermercados y fuentes de datos (verificado el 15/12/2026)

Todos se consultan del lado del servidor (no desde el navegador, por CORS).

### Monarca — web.monarcadigital.com.ar ✅
- `GET https://web.monarcadigital.com.ar/api/products/search?page=0&query=yogur&size=20`
- Responde JSON sin login. Ya es la sucursal de Tandil.
- Campos útiles: `products.content[]` → `description`, `brand`, `presentation` ("200grs"),
  `price`, `priceByUnity` + `referenceUnit` ("1 kg"), `barcode` (EAN), `promotions[]`,
  `featuredImage.path`.
- La web muestra promos tipo "70% en la 2da unidad" y descuentos "20%".

### Carrefour — www.carrefour.com.ar ✅
- Plataforma VTEX: `GET https://www.carrefour.com.ar/api/catalog_system/pub/products/search?ft=yogur&_from=0&_to=19`
- Campos: `productName`, `brand`, `items[0].ean`, `items[0].images`,
  `items[0].sellers[0].commertialOffer.Price` / `ListPrice` / `PromotionTeasers`.
- Las promos incluyen de tarjeta ("Tarjeta Carrefour 15%") → **ignorar las de tarjeta/banco**,
  quedarse solo con las de cantidad (3x2, 2do al 50/70/80%, etc.). También hay pistas en
  `productClusters`.
- ✅ Sucursal Tandil (16/12/2026): el catálogo general trae precios de la web, que **difieren** de
  Tandil. Para Tandil se simula un carrito con el vendedor `carrefourar0057` ("Maxi Tandil"):
  `POST /api/checkout/pub/orderForms/simulation?sc=1` con `postalCode: 7000`. Se usa `price`
  (1 unidad, con descuento directo) y `listPrice`; **no** `sellingPrice`, porque al pedir todo en un
  carrito puede incluir promos combinadas entre productos.
- Promos por cantidad: el nombre interno trae `-Reg-<cantidad>-<% de la última unidad>-`.
  Las que dicen "Mi Crf" son del programa Mi Carrefour y se muestran aclarándolo.

### Cooperativa Obrera (La Coope en Casa) — www.lacoopeencasa.coop ✅
- `POST https://api.lacoopeencasa.coop/api/articulos/pagina_busqueda` (cuerpo JSON con
  `filtros.termino`, `orden: 0`).
- Por defecto devuelve **Bahía Blanca** (local 840). ✅ Para Tandil: con la cookie de sesión de
  invitado, `PUT /api/cliente/local` con
  `{"id_local":"149","localidad_cliente":"326","punto_retiro":"149","modo_entrega":"2"}`.
- No informa código de barras: se empareja con los otros súper por nombre + tamaño (más estricto,
  puede quedar algún producto sin juntar).
- Promos: `precio_anterior` (precio regular) y `cantidad_promo` > 1 con `precio_promo` (precio c/u
  llevando esa cantidad).
- Muestra precio, "precio regular" (cuando hay oferta) y precio por kg.

### Golopolis — golopolis.com.ar/app/ ✅
- HTML del servidor (sin API JSON): `GET https://golopolis.com.ar/app/?action=products&search=yogur`
- Ya muestra la sucursal Tandil. El HTML trae los productos (nombre y precio "$5,468.32";
  formato con coma de miles y punto decimal) y también datos JSON embebidos.
- Es más bien almacén/mayorista: bebidas, golosinas, almacén, limpieza, perfumería.
  Casi no tiene frescos. **Decisión del dueño (16/12/2026): se incluye igual**, porque suele tener
  baratas otras cosas.
- El nombre de la foto suele traer el código de barras (779…): se usa para juntar productos.

## Reglas de negocio

- **Promos**: solo las de cantidad/unidad (2x1, 3x2, 2da unidad al X%, % de descuento directo).
  **Nunca** las de tarjetas o bancos. Mostrar "llevando N te queda a $X c/u".
- **Comparación justa**: mostrar precio por kg / litro / unidad.
- **Mismo producto en varios súper**: agrupar por código de barras (EAN) cuando exista;
  si no, por marca + nombre normalizado + tamaño.
- **Búsqueda**: genérica ("yogur") y específica (marca, tamaño). Filtros por marca y súper,
  orden por precio o precio por kg.
- Resaltar el súper más barato.
- Si un súper falla o tarda, mostrar los demás y avisar ("Carrefour no respondió").
- Cache corta (unos minutos) para no consultar de más a los súper.

## Pantallas

1. **Login**.
2. **Buscar**: buscador arriba; resultados agrupados por producto con el precio en cada súper,
   precio por kg, promo, y botón "+ Mi lista" por súper (con cantidad).
3. **Mi lista**: pestañas Monarca / Carrefour / La Coope / Golopolis; productos con cantidad,
   precio, casilla para tachar, total estimado; quitar productos; vaciar lista.

Diseño: lindo, simple, amigable, mobile-first, en español rioplatense.

## Stack sugerido

- Next.js (App Router) + TypeScript + Tailwind, publicado en Vercel (plan gratuito).
- Base de datos para las listas con plan gratuito que funcione en Vercel (ej. Turso/libSQL,
  que también corre con un archivo local para desarrollo, o Supabase).
- Un "conector" por supermercado con una interfaz común que devuelva productos normalizados.
