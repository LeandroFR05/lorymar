# Tareas — Spec 006: Alta de producto con presentación directa

- [x] **T1. Restaurar la validación previa de la publicación.** RF-8, RNF-2
  - Hecho cuando: sin reescribir el test ya rojo «falla antes de subir o llamar a la RPC cuando el borrador es inválido», `publishProductAggregate` importa y ejecuta `validatePublicationDraft(draft)` antes de generar IDs, Storage o RPC; ese test y los 130 de la línea base pasan con `node --test`, sin cambiar la validación del hook ni la orquestación restante.
  - Dependencia: ninguna.

- [x] **T2. Extraer la transición completa del borrador con tests primero.** RF-1, RF-2, RF-4, RF-5, RF-7, RNF-1, RNF-2
  - Hecho cuando: fallan primero los tests de `getOrCreateDefaultVariety`, `upsertVariety` y `savePresentationToDraft`, y luego quedan verdes; estos últimos ejecutan la misma función que usará el hook y comprueban primera directa consolidada con `activeVariety: null`, segunda sin perder la primera, edición con orden estable/sin duplicados, modo normal sin consolidar `product`, e inmutabilidad.
  - Dependencia: T1.

- [x] **T3. Dejar el hook como cableado de la transición pura.** RF-1, RF-2, RF-4, RF-5, RF-7, RF-11, RNF-1
  - Hecho cuando: `useProductPublication` elimina `onlyPresentation`, activa/reutiliza la variedad por defecto, precarga la edición y despacha directamente el `{ product, activeVariety }` de `savePresentationToDraft` sin llamar al viejo `saveVariety`; guardar, cancelar y publicar limpian `initialPresentation`, y cancelar no ejecuta `setProduct`. Los tests de T2 siguen verdes.
  - Dependencia: T2.

- [x] **T4. Adaptar el editor directo y las conexiones de guardar/cancelar.** RF-1, RF-2, RF-4, RF-5, RF-11, RNF-4
  - Hecho cuando: `AddVariety` deriva el modo de `variety.isDefault`, abre el editor con `initialPresentation`, oculta controles de variedad y en «Volver atrás» solo cancela; `ProductPublicationFlow` conecta las nuevas props sin el flag, el modo normal queda intacto y `npm run lint` no introduce errores.
  - Dependencia: T3.

- [x] **T5. Implementar borrado y listado directo con tests primero.** RF-3, RF-4, RF-5, RF-6, RF-10, RNF-2, RNF-4
  - Hecho cuando: los tests de `removeDirectPresentation` fallan antes del código y después pasan para borrado parcial, última eliminación con nombre/descripción/categoría preservados e inmutabilidad; hook y flujo conectan `deleteDirectPresentation`, y `AddProductForm` muestra editar/eliminar/agregar/Guardar/Publicar solo con una variedad `isDefault` única. Al quedar vacía vuelven los botones iniciales y cualquier mixto usa la rama normal.
  - Dependencia: T4.

- [x] **T6. Ajustar validación y payload con tests primero.** RF-8, RF-10, RNF-2, RNF-4
  - Hecho cuando: fallan primero los tests de aceptación de la variedad por defecto única y rechazo del mixto, y después pasa la suite; se cubren presentaciones obligatorias, `name`/`description` nulos, ausencia de `isDefault` en JSON, rechazo de nombre/descripción vacíos en la `isDefault` cuando coexiste con otra variedad y todos los casos normales previos.
  - Dependencia: T1; puede avanzar en paralelo con T2–T5.

- [x] **T7. Crear la migración nueva con fecha 2026-12-14.** RF-7, RF-8, RNF-3, RNF-4
  - Hecho cuando: un archivo `supabase/migrations/20261214..._direct_presentation.sql`, posterior a `20261210111153`, elimina `varieties_name_not_blank`, reemplaza `publish_product` para aceptar/normalizar nombre vacío, hace legible el error sin presentaciones y conserva seguridad y contrato restantes; no edita migraciones viejas ni crea índices o permisos nuevos.
  - Dependencia: T6.

- [x] **T8. Aplicar y verificar la migración en Supabase remoto.** RF-7, RF-8, RNF-3
  - Hecho cuando: MCP `apply_migration` la aplica; se comprueban constraint ausente, índice único existente, seguridad/grants y, en una transacción con rollback, publicación normal y directa (`name = ''`, descripción nula), rechazo de una segunda variedad vacía por `varieties_product_name_unique` y ninguna fila residual.
  - Dependencia: T7.

- [x] **T9. Ejecutar la verificación automática y de build.** RF-1–RF-11, RNF-1–RNF-4
  - Resultado (2026-12-14): `node --test` 156/156 verdes en 25 suites (0 fallos), incluidos el test de validación previa recuperado en T1, los de `getOrCreateDefaultVariety`/`upsertVariety`/`savePresentationToDraft`/`removeDirectPresentation`, los de payload de la variedad por defecto única y del rechazo del mixto, y el de `catalogMapper` de única variedad visible. `npm run lint` sin errores. `npm run build` correcto (186 módulos, 5,34 s; único aviso informativo de tiempos de plugins). La migración se renombró a `supabase/migrations/20261214190949_direct_presentation.sql` para coincidir con la versión registrada en la base; contenido idéntico (mismo SHA-256).
  - Hecho cuando: el 100 % de `node --test` queda verde, incluido explícitamente el test de validación previa recuperado en T1, los nuevos tests de transición/borrado/payload y el test existente de `catalogMapper`; `npm run lint` y `npm run build` pasan y se registran los resultados en `tasks.md`.
  - Dependencia: T1–T8.

- [ ] **T10. Validar en Chrome y actualizar la memoria.** RF-1–RF-11, RNF-1, RNF-4
  - Resultado (2026-12-14): SIN sesión admin, T10 NO se marca. Verificado sin sesión con Chrome DevTools sobre el servidor de desarrollo: `/` carga el catálogo (12 tarjetas) sin errores ni warnings en consola (solo el issue conocido de `autocomplete` del newsletter); escritorio y móvil (390×844) correctos; las tarjetas de los productos con una única variedad visible muestran solo el nombre del producto; `/admin` redirige a `/login`. No se intentó el login: no hay credenciales de administrador y no se crean cuentas ni claims. Pendiente: todo el flujo de alta (primera y segunda presentación, edición sin duplicados, las tres cancelaciones, borrado parcial y total, alta normal sin regresiones, publicación persistida) y la tarjeta pública de un producto con variedad por defecto (hoy no existe ninguno en la base). `MEMORY.md` quedó actualizado.
  - Hecho cuando: con sesión admin se verifican primera/segunda presentación y edición sin duplicados; cancelar la primera conserva el producto sin variedades, cancelar un alta adicional conserva el listado y cancelar una edición conserva el ítem original; borrado parcial/total, alta normal sin regresiones, publicación persistida, tarjeta pública solo con el producto, consola y móvil. Se actualiza `MEMORY.md`; sin sesión admin, lo pendiente queda documentado y la tarea no se marca como verificada.
  - Dependencia: T8 y T9.
