# MEMORY.md — Cosmética natural LoryMar
Memoria del proyecto entre sesiones. Máximo ~50 líneas.

## Estado actual
- Landing v1 (Hero, Values, ProductGrid, About, Testimonials, Newsletter, Footer): el catálogo público lee de Supabase con rol anónimo en una sola petición.
- Specs 001–005 implementadas y cerradas. Spec 006 (alta con presentación directa) implementada: T1–T9 verificadas; T10 quedó SIN sesión admin, no verificada.
- Base (verificado el 14/12/2026): 5 categorías, 10 productos, 12 variedades, 14 presentaciones, 4 imágenes; aromas: 3 (dato previo, sin reverificar). No hay productos con variedad por defecto (nombre vacío).
- Roles en Supabase Auth sin tablas de usuarios: el claim `role` de `app_metadata` distingue admin (`admin`) de cliente (ausencia); registro abierto. 18 políticas RLS: el admin CRUDea las 6 tablas y el cliente no escribe.
- Stack: Vite + React 19 + React Router 8 + JS puro. Estilos en `src/styles/`. Tests de lógica con `node --test` (156 verdes).

## Decisiones (y por qué)
- Router con `BrowserRouter`, `lazy()` + `Suspense`; filtro sincronizado con la URL (`?categoria=...`, `replace: true`). Sin Zustand: no hay estado global compartido.
- Lógica fuera de componentes: `utils/` + `hooks/` + tests con `node --test`. Clave pública de Supabase en el frontend (excepción aprobada al principio 5); `service_role` prohibido.
- Rol por claim de `app_metadata` (003): cero tablas nuevas; el cambio de rol surte efecto al refrescar la sesión. Los admins se crean desde el dashboard/SQL, nunca desde la web.
- Publicación (005): `publishProductAggregate` valida → sube imágenes a Storage → una sola RPC `publish_product` (SECURITY INVOKER, `search_path` vacío). «Guardar como borrador» sigue siendo solo memoria.
- Bucket `product-images` público con una sola política de INSERT para `authenticated` con claim `admin`. Imágenes antes de la RPC: si una subida falla no se llama a la RPC.
- `useProductPublication` publica con guarda doble (`useRef` + `isPublishing`) y captura el borrador antes del primer `await`.
- 006: la variedad por defecto se persiste con `name = ''` y `description` nula (no hay dato real que inventar); la marca local `isDefault` no viaja al payload. El índice único `(product_id, lower(btrim(name)))` ya impide dos por producto: no se creó índice ni permisos nuevos.
- 006: la transición completa vive en `productDraft.js` (`savePresentationToDraft`, `getOrCreateDefaultVariety`, `upsertVariety`, `removeDirectPresentation`) y el hook solo despacha su resultado; así el test cubre la misma función que usa la UI.
- 006: `validatePublicationDraft` exime nombre y descripción solo cuando la variedad por defecto es la única; un borrador mixto usa la rama normal y exige ambos campos. Frontend público sin cambios (RF-9 ya funcionaba).
- 006: migración `20261214190949_direct_presentation.sql` aplicada en el Supabase remoto del proyecto: quita `varieties_name_not_blank` y reemplaza `publish_product`. Verificada en base con transacción y rollback (publicación normal y directa, rechazo de la segunda variedad vacía con 23505, sin filas residuales).

## Aprendizajes y errores a evitar
- No encadenar `setActiveVariety` + `saveVariety` leyendo el estado después de despachar: el cierre obsoleto perdía la presentación (causa del bug de la 006). Calcular el estado derivado antes de despachar.
- `publishProductAggregate` no ejecutaba `validatePublicationDraft` (regresión de la 005, corregida en T1): la orquestación debe validar aunque el hook ya lo haga.
- `apply_migration` registra la versión del momento de aplicación, que puede diferir del nombre del archivo: renombrar el archivo a la versión registrada para que una sincronización no lo reaplique.
- Los tests del caso mixto no pueden fallar en rojo previo (el código viejo rechaza todo borrador sin nombre): son guardas contra una exención indebida, no pruebas del cambio.
- En el editor directo, `AddVariety` se remonta con una `key` por presentación objetivo (`variedad-nueva` / `variedad-presentación`): evita un efecto de sincronización que pise lo escrito.
- Verificar en base sin dejar rastro: `begin; … rollback;` y capturar los errores de la RPC con `exception when others` hacia una tabla temporal (los `RAISE NOTICE` no llegan por la herramienta).
- `useSearchParams`: `getAll('categoria')` devuelve `['']` con `?categoria=`; hay que distinguirlo de `[]`. `supabase-js` reintenta solo GET; desactivado con `db: { retry: false }`.
- PG 17: `pg_policies` expone el WITH CHECK como `with_check`. `has_table_privilege` puede dar `true` y la barrera real es RLS: probar el INSERT de verdad.
- GoTrue: `example.*` rechazado; el signup duplicado no actualiza la contraseña; confirmación de correo activa y cuota horaria baja (429).
- El servidor de desarrollo en `localhost:5173` suele quedar corriendo de sesiones anteriores: al levantar otro, Vite usa 5174.
- Deuda: marca mezclada LoryMar/Raíz & Flor; falta `robots.txt`; input del newsletter sin `autocomplete`; falta fallback SPA en deploy.

## Próximos pasos
- Validación manual de la 006 desde `/admin` con sesión admin real (pendiente por falta de credenciales): primera y segunda presentación, edición sin duplicados, las tres cancelaciones, borrado parcial y total, publicación persistida y tarjeta pública. Sin esa sesión, T10 no se marca como verificada.
- Pendientes previos: vista de detalle y carrusel de categorías (el Hero sigue con `src/data/products.js`); focus trap y retorno de foco del modal de login.
- La cuenta de cliente de las pruebas queda a elección del usuario (borrable desde el dashboard); la del dueño se conserva.
