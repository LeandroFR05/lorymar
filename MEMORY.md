# MEMORY.md — Cosmética natural LoryMar
Memoria del proyecto entre sesiones. Máximo ~50 líneas.

## Estado actual
- Landing v1 (Hero, Values, ProductGrid, About, Testimonials, Newsletter, Footer): el catálogo público lee de Supabase con rol anónimo en una sola petición.
- Specs 001–006 implementadas, cerradas y verificadas. La 006 (alta con presentación directa) incluye la validación manual desde `/admin` con sesión de administrador (15/12/2026).
- Base (verificado el 14/12/2026): 5 categorías, 10 productos, 12 variedades, 14 presentaciones, 4 imágenes; aromas: 3 (dato previo, sin reverificar). La validación manual del 15/12/2026 publicó un producto con variedad por defecto; los conteos pueden haber cambiado.
- Roles en Supabase Auth sin tablas de usuarios: el claim `role` de `app_metadata` distingue admin (`admin`) de cliente (ausencia); registro abierto. 18 políticas RLS: el admin CRUDea las 6 tablas y el cliente no escribe.
- Stack: Vite + React 19 + React Router 8 + JS puro. Estilos en `src/styles/`. Tests de lógica con `node --test` (162 verdes).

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
- 006: el nombre de la tarjeta lleva "Producto — Variedad" **siempre que la variedad tenga nombre** (tras `trim`), sea o no la única del producto; solo la variedad por defecto (`name = ''`) muestra el nombre del producto sin sufijo. **Esto contradice el RF-7 de la spec 002** ("solo el nombre del producto cuando esa variedad es la única visible"): la spec 002 hay que actualizarla. Consecuencia en los datos demo: 5 productos con una sola variedad llamada `Única` ahora muestran "… — Única" (pendiente de decisión: limpiar el dato o tratar `Única` como marcador).
- La base garantiza como máximo una variedad sin nombre por producto: índice único `varieties_product_name_unique` sobre `(product_id, lower(btrim(name)))`. No hace falta añadir reglas en el frontend para impedir la mezcla.
- El catálogo consulta filas y columnas `deleted_at` sin filtros explícitos; RLS las oculta para anon/cliente, pero la política admin permite leer bajas. Mantener en `catalogMapper` los guards de variedad y producto para que la vista pública no dependa de la sesión activa.
- Las imágenes del catálogo guardan `storage_path` en la base; el mapper conserva las imágenes de la presentación representativa y el hook las convierte a URL pública del bucket `product-images` para `ProductCard`.
- 006: migración `20261214190949_direct_presentation.sql` aplicada en el Supabase remoto del proyecto: quita `varieties_name_not_blank` y reemplaza `publish_product`. Verificada en base con transacción y rollback (publicación normal y directa, rechazo de la segunda variedad vacía con 23505, sin filas residuales).

## Aprendizajes y errores a evitar
- No encadenar `setActiveVariety` + `saveVariety` leyendo el estado después de despachar: el cierre obsoleto perdía la presentación (causa del bug de la 006). Calcular el estado derivado antes de despachar.
- `publishProductAggregate` no ejecutaba `validatePublicationDraft` (regresión de la 005, corregida en T1): la orquestación debe validar aunque el hook ya lo haga.
- `apply_migration` registra la versión del momento de aplicación, que puede diferir del nombre del archivo: renombrar el archivo a la versión registrada para que una sincronización no lo reaplique.
- Los tests del caso mixto no pueden fallar en rojo previo (el código viejo rechaza todo borrador sin nombre): son guardas contra una exención indebida, no pruebas del cambio.
- El sufijo "— Variedad" no debe depender de cuántas variedades tenga el producto: condicionarlo a "más de una" ocultaba el nombre de la única variedad (producto 58, "Shampoo — Cabello graso"). La condición correcta es solo si la variedad tiene nombre.
- En el editor directo, `AddVariety` se remonta con una `key` por presentación objetivo (`variedad-nueva` / `variedad-presentación`): evita un efecto de sincronización que pise lo escrito.
- Verificar en base sin dejar rastro: `begin; … rollback;` y capturar los errores de la RPC con `exception when others` hacia una tabla temporal (los `RAISE NOTICE` no llegan por la herramienta).
- `useSearchParams`: `getAll('categoria')` devuelve `['']` con `?categoria=`; hay que distinguirlo de `[]`. `supabase-js` reintenta solo GET; desactivado con `db: { retry: false }`.
- PG 17: `pg_policies` expone el WITH CHECK como `with_check`. `has_table_privilege` puede dar `true` y la barrera real es RLS: probar el INSERT de verdad.
- GoTrue: `example.*` rechazado; el signup duplicado no actualiza la contraseña; confirmación de correo activa y cuota horaria baja (429).
- El servidor de desarrollo en `localhost:5173` suele quedar corriendo de sesiones anteriores: al levantar otro, Vite usa 5174.
- Deuda: marca mezclada LoryMar/Raíz & Flor; falta `robots.txt`; input del newsletter sin `autocomplete`; falta fallback SPA en deploy.

## Próximos pasos
- Pendientes previos: vista de detalle y carrusel de categorías (el Hero sigue con `src/data/products.js`); focus trap y retorno de foco del modal de login.
- La cuenta de cliente de las pruebas queda a elección del usuario (borrable desde el dashboard); la del dueño se conserva.
