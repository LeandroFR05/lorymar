# MEMORY.md — Cosmética natural LoryMar
Memoria del proyecto entre sesiones. Máximo ~50 líneas.

## Estado actual
- Landing v1: Hero, Values, ProductGrid, About, Testimonials, Newsletter, Footer; el catálogo público lee de Supabase (rol anónimo) en una sola petición.
- Specs 001–003 implementadas. Datos demo: 4 categorías, 3 aromas, 7 productos, 9 variedades, 11 presentaciones, 2 imágenes.
- La lectura pública cubre las 6 tablas del catálogo: la 003 abrió aromas (completos) e imágenes (solo de presentaciones visibles) a anónimo y cliente.
- Roles en Supabase Auth sin tablas de usuarios: el claim `role` de `app_metadata` distingue admin (`admin`) de cliente (ausencia del claim); registro abierto.
- 18 políticas RLS: las 4 de la 002 (`to anon`) + 14 de la 003 (2 anon, 6 espejo del cliente, 6 `*_admin_all`); el admin CRUDea las 6 tablas y el cliente no escribe nada.
- Stack: Vite + React 19 + React Router 8 + JS puro. Estilos en `src/styles/`.

## Decisiones (y por qué)
- Router con `BrowserRouter`, `lazy()` + `Suspense` en páginas.
- Filtro sincronizado con URL (`?categoria=...`) usando `replace: true`.
- Sin Zustand: no hay estado global compartido.
- Lógica fuera de componentes: `utils/` + `hooks/` + tests con `node --test`.
- Clave pública Supabase en frontend (excepción aprobada al principio 5); `service_role` prohibido.
- `CURRENT_YEAR` calculado al cargar el módulo, sin `Date` en render.
- Rol por claim de `app_metadata` (003, decisión del usuario): cero tablas nuevas; cambiar el rol surte efecto al refrescar la sesión (token nuevo), no en la consulta siguiente.
- Nuevos admins se crean desde el dashboard/SQL asignando el claim; nunca desde la web.
- Alta `/admin`: el flujo 1 comparte un borrador local entre producto, variedad y presentación; la tarjeta de variedad usa la primera foto disponible. Publicar/guardar aún no persiste y la presentación directa espera el flujo 2.
- `AddProductForm` usa inputs controlados por el borrador (un solo origen de verdad, sin commit en `blur`); el compilador se encarga de no re-renderizar los hijos, así que no hace falta `memo`/`useCallback` manual. Se descartó aislar inputs con estado local: duplicaba el estado, el `select` se rompió al cambiar la firma del handler compartido y Enter publicaba sin el último cambio.
- Los botones «+» de categorías y aromas comparten `AddNameDialog` (`<dialog>` nativo): persisten en Supabase, ordenan la lista local y seleccionan lo creado sin recargar; validan vacíos y duplicados. El aroma es opcional y se carga al abrir una presentación.

## Aprendizajes y errores a evitar
- Deuda: marca mezclada LoryMar/Raíz & Flor; falta `robots.txt`; input del newsletter sin `autocomplete`; falta fallback SPA en deploy.
- Login del panel provisional e inseguro (`sessionStorage`, credenciales demo en el cliente) y formulario `/admin` sin persistir: la 003 dejó la base lista, el frontend va en specs futuras.
- Nueva página `/login` con formulario de correo y contraseña, estilos propios y link a `/registro`.
- Autenticación con Supabase Auth: login con rol (`app_metadata.role === 'admin'`); admin redirige a `/admin` con sesión persistente, cliente a `/`.
- `supabaseClient.js` mantiene la sesión persistente. Se usa un único cliente para evitar conflictos entre instancias de GoTrue.
- Nuevo hook `useAuth` centraliza sesión, rol y logout; `useAdminSession` lo usa internamente.
- Logout disponible en el menú desplegable del navbar y en el panel de administración.
- Vista de detalle y carrusel de categorías pendientes; el Hero sigue con `src/data/products.js` (ya no alimenta la grilla).
- `useSearchParams`: `getAll('categoria')` devuelve `['']` con `?categoria=`; hay que distinguirlo de `[]`.
- Carrusel del Hero: respeta `prefers-reduced-motion` y se pausa en hover/focus.
- `supabase-js` reintenta solo GET (máx. 3, backoff) por defecto; desactivado con `db: { retry: false }` (RF-3 y RF-28 de la 002).
- GoTrue: `example.*` rechazado por la validación de correos; el signup duplicado NO actualiza la contraseña (respuesta señuelo 200 con UUID falso); confirmación de correo activa y cuota horaria muy baja → 429 en pruebas.
- PG 17: la vista `pg_policies` expone el WITH CHECK como `with_check`, no `with_qual`.
- `useAdminSession` registra el listener una sola vez; ambos caminos async verifican `mounted` y cierran `isLoading`, evitando capturar estado obsoleto.
- Alta de presentación: cadena síncrona `AddPresentation` → `AddVariety` → `ProductPublicationFlow` → `useProductPublication` → `productDraft`; cada salto tiene una razón (evento, estado de UI, dueño del borrador, lógica pura). Cuando llegue la persistencia, los dos últimos saltos pasan a async y `AddVariety` no debe resetear el borrador local hasta que el guardado resuelva.
- Las tarjetas con acciones separadas deben evitar botones anidados: borrar una presentación no debe propagar el clic a la acción de editar.
- Editar presentación: la tarjeta carga el ítem en el estado local de `AddVariety` (antes solo abría el editor y mostraba el último guardado) y `savePresentation` hace upsert por `id` (`updatePresentation` en `productDraft.js`) para no duplicar. `DraftItemCard` recibe `onEdit`, no el setter.
- `useProductFilter` no necesita memoización manual. En `useCatalog`, `applyResult` conserva `useCallback` porque es dependencia del efecto de carga inicial; `retry` no necesita identidad estable.

## Próximos pasos
- Aprobar la spec 005 ya redactada y revisada: solo «Publicar producto» persistirá, con transacción para filas e imágenes en Storage; el borrador seguirá local. Luego redactar plan y tareas.
- Spec del carrusel de categorías y vista de detalle; flujo 2 de presentación directa.
- Focus trap y retorno de foco al modal `AdminLogin`.
- La cuenta de cliente de las pruebas queda a elección del usuario (borrable desde el dashboard); la del dueño se conserva.
