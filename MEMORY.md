# MEMORY.md — Cosmética natural LoryMar
Memoria del proyecto entre sesiones. Máximo ~50 líneas.

## Estado actual
- Tarjetas clicables → `/productos/:productId/variedades/:varietyId`: página por variedad leída por id en una petición (raíz `varieties` con producto+categoría y presentaciones anidadas con aroma e imágenes) que hoy muestra el nombre del producto (16/12/2026).
- El SELECT del detalle ya trae todo para el render completo: descripciones de producto/variedad/presentación, precio, peso, unidad, etiqueta, aroma y fotos con `is_main`. Sin stock (la compra sigue deshabilitada).
- Specs 001–006 implementadas, cerradas y verificadas; la 006 validada manualmente desde `/admin` (15/12/2026). Altas de prueba en la base (productos 58, 67, 68, 70).
- Roles en Supabase Auth sin tablas de usuarios: claim `role` de `app_metadata` distingue admin de cliente; registro abierto. 18 políticas RLS: el admin CRUDea las 6 tablas y el cliente no escribe.
- Stack: Vite + React 19 + React Router 8 + JS puro + **Tailwind v4 + shadcn/ui + registro @shadcncraft Free** (setup 16/12, pedido explícito del usuario: cuenta como aprobación del principio "no UI-kit sin spec"). Tests `node --test` (174 verificados).
- shadcncraft Free: `components.json` (estilo `base-nova`, `tsx:false` → todo en JS), tema en `src/styles/shadcn.css`, alias `@/*` en `vite.config.js` + `jsconfig.json`, MCP de shadcn en `opencode.json` (con chrome-devtools y supabase); recarga en caliente OK, lista 977 items.
- Chrome DevTools sobre `npm run preview`: consola limpia (solo `autocomplete` preexistente) y `--muted:#54604d`, `--radius:8px`, Fraunces/Figtree ganan al tema shadcn.

## Decisiones (y por qué)
- **Páginas por VARIEDAD**: la URL lleva ambos ids y `fetchVarietyDetail` compara `products.id` contra el parámetro — desajuste = "no existe". `varietyQuery.js` reemplazó a `productQuery.js`; `useProduct` → `useVarietyDetail`.
- **El catálogo NO reordena** (decisión del usuario 16/12): tarjetas en orden de inserción; desempate a igual precio librado al orden de filas (`weight` llega `NaN`, no rompe). Tests lo documentan.
- **Tema shadcn en archivo propio, importado ANTES de `variables.css`**: shadcn define `--muted` y `--radius` con otros valores; en un mismo `:root` gana el último import, así que el proyecto gana. `index.css` sigue siendo solo `@import`s y `components.json.tailwind.css` apunta al archivo nuevo (las próximas inyecciones del CLI van allí).
- **Tailwind primero en `index.css`**: su preflight/utilidades viven en `@layer` y el CSS propio (sin capa) siempre gana → el diseño no cambia. `jsconfig.json` existe solo para que editores y CLI resuelvan `@/*`.
- **Tarjeta clicable con "stretched link"**: el `Link` vive en el h3 y su `::after` cubre la tarjeta; "Comprar" fuera del ancla (z-index 1).
- Clave pública de Supabase en el frontend (excepción aprobada, spec 002); `service_role` prohibido. Publicación: valida → Storage → RPC única `publish_product`. «Guardar borrador» solo memoria.
- Router con `BrowserRouter`, `lazy()` + `Suspense`. Sin Zustand: no hay estado global. Lógica fuera de componentes: `utils/` + `hooks/` + tests.

## Aprendizajes y errores a evitar
- `shadcn init` v4 detecta JS solo (`tsx:false`) pero **appendea el tema al final de `index.css`**, lo que pisaría variables del proyecto: moverlo a archivo propio e importarlo antes de `variables.css`.
- El preset del CLI es solo el nombre de color (`--preset nova`); la librería va aparte (`--base base`); `base-nova` junto no es un preset válido.
- Tailwind v4 escanea archivos para generar utilidades: una clase inyectada solo en runtime (p. ej. `hidden` en un probe) no existe en el CSS; se genera al usarse en archivos de `src/`.
- oxlint `react/set-state-in-effect` + `exhaustive-deps`: derivar estado en el render etiquetando cada resultado con su petición y meter las deps derivadas en el arreglo.
- PostgREST sin `.order()` devuelve filas en orden arbitrario; `getAll('categoria')` devuelve `['']` con `?categoria=`; `supabase-js` solo reintenta GET (`db: { retry: false }`).
- Verificar en base sin rastro: `begin; … rollback;` y capturar errores de RPC en tabla temporal (los `RAISE NOTICE` no llegan).
- No encadenar `setActiveVariety` + `saveVariety` leyendo el estado tras el despacho: calcular el estado derivado antes.

## Próximos pasos
- Render completo del detalle: mapper `buildVarietyDetail` (guards + presentaciones por precio + imágenes con `is_main` primero) y UI con descripciones, presentaciones y galería.
- Probar shadcncraft: instalar un bloque Free y ajustar tokens del tema shadcn (neutros) a la paleta LoryMar (aloe/romero/rosa mosqueta) al usarlo.
- Carrusel de categorías (el Hero sigue con `src/data/products.js`); focus trap y retorno de foco del modal de login.
- Deuda: imagen demo `demo/champu-romero-1.jpg` bloqueada por CORB en Storage; enlaces del navbar (`#productos`…) inertes fuera del home; falta `robots.txt`; `autocomplete` del newsletter; fallback SPA en deploy; marca mezclada LoryMar/Raíz & Flor; cuenta de cliente de pruebas a borrar desde el dashboard.
