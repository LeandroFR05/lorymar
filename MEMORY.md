# MEMORY.md — Cosmética natural LoryMar
Memoria del proyecto entre sesiones. Máximo ~50 líneas.

## Estado actual
- Tarjetas clicables → `/productos/:productId/variedades/:varietyId`: página por variedad que la lee por id en una sola petición (raíz `varieties` con producto+categoría y presentaciones con aroma e imágenes anidadas) y hoy muestra el nombre del producto (16/12/2026).
- El SELECT del detalle ya trae todo para el render completo: descripciones de producto/variedad/presentación, precio, peso, unidad, etiqueta, aroma y fotos con `is_main`. Sin stock (la compra sigue deshabilitada).
- Specs 001–006 implementadas, cerradas y verificadas; la 006 validada manualmente desde `/admin` (15/12/2026). Hay altas de prueba en la base (productos 58, 67, 68, 70).
- Roles en Supabase Auth sin tablas de usuarios: claim `role` de `app_metadata` distingue admin de cliente; registro abierto. 18 políticas RLS: el admin CRUDea las 6 tablas y el cliente no escribe.
- Stack: Vite + React 19 + React Router 8 + JS puro. Estilos en `src/styles/`. Tests `node --test` (174 verdes).
- Verificado con Chrome DevTools: clic en tarjeta (desktop y móvil), link directo con refresco, desajuste producto/variedad → "no existe", ids inválidos sin consultar la base.

## Decisiones (y por qué)
- **Páginas por VARIEDAD** (revierte la del 15/12): la URL jerárquica lleva ambos ids y `fetchVarietyDetail` compara `products.id` de la fila contra el parámetro — desajuste = "no existe". `varietyQuery.js` reemplaza a `productQuery.js` (borrado) y `useProduct` → `useVarietyDetail`.
- **Decisión del usuario (16/12): el catálogo NO reordena tarjetas** (sort RF-5 comentado por él) y `CATALOG_SELECT` sin `weight`/`unit`. Consecuencias aceptadas: tarjetas en orden de inserción (PostgREST sin `.order()` las devuelve en orden arbitrario) y desempate a igual precio de la representativa librado al orden de filas (`weight` llega `NaN`, no rompe). Tests adaptados para documentarlo.
- La tarjeta suma `productId` como 8.ª clave (contrato "7 claves" de la 002: actualizar esa spec, pendiente también por RF-7 y ahora por RF-5).
- Tarjeta clicable con "stretched link": el `Link` vive en el h3 y su `::after` cubre la tarjeta; el botón "Comprar" queda fuera del ancla y elevado (z-index 1) para no navegar al clicarlo.
- `useVarietyDetail` deriva el estado en el render (resultado etiquetado `productId/varietyId#attempt`): evita `setState` síncrono dentro del efecto, que oxlint marca.
- Router con `BrowserRouter`, `lazy()` + `Suspense`. Sin Zustand: no hay estado global compartido. Lógica fuera de componentes: `utils/` + `hooks/` + tests.
- Clave pública de Supabase en el frontend (excepción aprobada al principio 5); `service_role` prohibido. `aromas` tiene política SELECT para anon: el anidado funciona sin tocar RLS.
- Publicación (005): valida → sube imágenes a Storage → una sola RPC `publish_product` (SECURITY INVOKER, `search_path` vacío). «Guardar borrador» solo memoria. 006: variedad por defecto con `name = ''`; la transición vive en `productDraft.js`.
- El sufijo "— Variedad" va siempre que la variedad tenga nombre. Dato demo "Única": pendiente limpiar o tratar como marcador.

## Aprendizajes y errores a evitar
- oxlint `react/set-state-in-effect` + `exhaustive-deps`: derivar el estado en el render etiquetando cada resultado con su petición, y meter las dependencias derivadas en el arreglo de deps.
- El catálogo consulta `deleted_at` sin filtrar: RLS oculta bajas a anon/cliente, pero el mapper y `fetchVarietyDetail` mantienen guards (la sesión de admin ve bajas).
- PostgREST sin `.order()` devuelve filas en orden arbitrario: con el reordenado desactivado, el orden de la grilla depende de la base.
- No encadenar `setActiveVariety` + `saveVariety` leyendo el estado tras el despacho: calcular el estado derivado antes de despachar.
- `apply_migration` registra la versión del momento, que puede diferir del nombre del archivo: renombrar al valor registrado.
- Verificar en base sin rastro: `begin; … rollback;` y capturar errores de RPC hacia tabla temporal (los `RAISE NOTICE` no llegan).
- `useSearchParams`: `getAll('categoria')` devuelve `['']` con `?categoria=`. `supabase-js` reintenta solo GET: desactivado con `db: { retry: false }`.
- PG 17: `pg_policies` expone el WITH CHECK como `with_check`. `has_table_privilege` puede dar true y la barrera real es RLS: probar el INSERT real.
- El dev server suele quedar corriendo (5173 de sesiones previas); al levantar otro, Vite usa 5174.
- Deuda: imagen demo `demo/champu-romero-1.jpg` bloqueada por CORB en Storage (naturalWidth 0; las subidas por el flujo cargan bien); enlaces del navbar (`#productos`…) no hacen nada fuera del home; falta `robots.txt`; `autocomplete` del newsletter; fallback SPA en deploy; marca mezclada LoryMar/Raíz & Flor.

## Próximos pasos
- Render completo del detalle: mapper `buildVarietyDetail` (guards + presentaciones ordenadas por precio + imágenes con `is_main` primero) y UI con descripciones, presentaciones y galería.
- Carrusel de categorías (el Hero sigue con `src/data/products.js`); focus trap y retorno de foco del modal de login.
- La cuenta de cliente de las pruebas queda a elección del usuario (borrable desde el dashboard); la del dueño se conserva.
