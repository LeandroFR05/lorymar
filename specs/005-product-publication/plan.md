# Plan — Spec 005: Publicación de productos
Estado: implementado

## Archivos y responsabilidades

| Archivo | Responsabilidad | RF |
|---|---|---|
| `supabase/migrations/<timestamp>_product_publication.sql` | Crear el bucket público `product-images`, su política INSERT de administrador y la función RPC transaccional. | RF-1, RF-2, RF-4–RF-6, RF-9, RF-11 |
| `src/utils/productPublicationPayload.js` | Validar la estructura mínima y mapear el borrador a JSON normalizado, sin mutarlo. | RF-1–RF-3, RNF-3 |
| `src/utils/productPublicationPayload.test.js` | Probar validación, conversiones, opcionales e inmutabilidad. | RF-1–RF-3 |
| `src/utils/productPublication.js` | Orquestar UUID, subidas y una única llamada RPC con cliente inyectable. | RF-1, RF-4, RF-5, RF-9, RF-11 |
| `src/utils/productPublication.test.js` | Probar orden, rutas, opciones y errores con un cliente falso. | RF-4, RF-5, RF-9 |
| `src/hooks/useProductPublication.js` | Hacer async `publishProduct`, capturar el borrador, guardar contra doble envío, exponer estado/mensajes y limpiar solo tras éxito. | RF-7–RF-10 |
| `src/components/admin/ProductPublicationFlow.jsx` | Propagar `isPublishing` al formulario. | RF-7 |
| `src/components/admin/AddProductForm.jsx` | Deshabilitar Publicar durante el envío y mostrar «Publicando…». | RF-7 |

No se modifican `useAromas`, `useCategories`, `AddPresentation`, los selectores/altas, el manejo actual de imágenes ni el catálogo. No hay dependencias nuevas.

## Contrato de datos y funciones

El payload RPC conserva `name`, `description` y las colecciones anidadas; usa `category_name` y `aroma_name` con los nombres exactos seleccionados. Cada presentación incluye `description`, `weight`, `unit`, `price`, `stock`, `tag`, `aroma_name` y `storage_path`. Los IDs locales y los objetos `File` no viajan en JSON; sin imagen, `storage_path` es nulo.

Funciones puras en `productPublicationPayload.js`:
- `validatePublicationDraft(draft)`: exige categoría, campos actuales, al menos una variedad y una presentación por variedad; lanza errores útiles en español.
- `buildPublicationPayload(draft, storagePaths)`: recorta `tag` y devuelve nulo si queda vacía, convierte peso/precio a números finitos y stock a entero, mantiene aroma vacío como nulo y no muta el borrador.
- `buildImagePath(publicationId, presentationId, fileName)`: genera `<publication>/<presentation>/<nombre-sanitizado>`, conservando una extensión sanitizada cuando exista.

Interfaz de orquestación: `publishProductAggregate(client, draft, { createPublicationId })` recibe el cliente y permite inyectar el generador de UUID en tests; devuelve el ID del producto creado o lanza un error útil para el hook.

El hook captura `snapshot = product` antes del primer `await`: las actualizaciones inmutables existentes conservan esa instantánea y sus `File`. Muestra estados en español, limpia el producto solo tras éxito, lo conserva ante error y libera la ref y `isPublishing` en `finally`; `saveDraft` no cambia.

## Pseudocódigo de publicación en cliente

```text
validar el borrador antes de cualquier escritura
publicationId = UUID nuevo
storagePaths = mapa vacío
para cada presentación con File:
  path = buildImagePath(publicationId, presentation.id, File.name)
  storage.from("product-images").upload(path, File, {
    upsert: false, contentType: File.type, cacheControl: "31536000"
  })
  si falla: lanzar error y NO llamar RPC
  registrar path por presentation.id
payload = buildPublicationPayload(snapshot, storagePaths)
ejecutar una sola rpc("publish_product", { payload })
si falla: lanzar error útil
devolver product id
```

Las subidas se hacen antes del RPC; sin imágenes no se llama a Storage. No se agregan compensaciones, reintentos automáticos ni idempotencia entre intentos.

## Pseudocódigo de la migración y RPC

```text
insertar bucket storage.buckets(id = name = "product-images", público)
crear política INSERT en storage.objects para authenticated:
  bucket correcto y (select auth.jwt() -> app_metadata ->> role) = "admin"
no crear políticas SELECT/UPDATE/DELETE; la descarga la permite el bucket público

crear public.publish_product(payload jsonb)
  SECURITY INVOKER, search_path vacío y nombres totalmente calificados
  validar JSON, categoría, variedades no vacías y presentaciones no vacías
  resolver category_id por nombre exacto; error si no existe
  insertar products y obtener product id
  para cada variedad:
    insertar varieties y obtener variety id
    para cada presentación:
      resolver aroma_id por nombre exacto, o null; error si un nombre no existe
      insertar presentations
      si storage_path no es null: insertar pictures con is_main = true
  devolver product id
revocar EXECUTE de PUBLIC/anon y otorgarlo solo a authenticated
```

La única llamada RPC confirma todas las inserciones o revierte todo ante una excepción. Las fechas de baja quedan nulas por defecto; RLS sigue decidiendo si quien llama es administrador.

## Decisiones y alternativas descartadas

- **Nombres seleccionados en el payload:** reutiliza el contrato actual. Se descarta cambiar los selectores para transportar IDs.
- **Subidas antes de una sola RPC:** evita filas cuando falla una subida y mantiene atómica la escritura del agregado. Se descarta insertar primero y subir después.
- **`SECURITY INVOKER`:** conserva RLS como barrera. Se descarta `SECURITY DEFINER`, que exigiría otro modelo de privilegios.
- **UUID + ID local de presentación y `upsert:false`:** evita colisiones y sobrescrituras. Se descartan nombres originales como ruta única.
- **`useRef` + `isPublishing`:** la ref bloquea síncronamente y el estado refleja la UI. Se descarta usar solo estado, vulnerable a dos envíos antes del render.
- **Cliente Supabase existente e inyectable:** reutiliza la sesión y facilita tests. Se descarta crear otro cliente o usar `service_role`.

## Estrategia de tests con `node --test`

- Payload: agregado válido, categoría/estructura faltante, conversiones numéricas, aroma y etiqueta opcionales, ausencia de `File` en JSON y no mutación.
- Orquestación: cero/una/varias imágenes, subidas antes del RPC, una sola RPC, error de subida sin RPC, error RPC propagado y retorno del ID.
- Rutas/opciones: unicidad por publicación/presentación, sanitización, `upsert:false`, `contentType` del archivo y `cacheControl` largo.
- Cliente falso con llamadas registradas, sin red, archivos reales ni credenciales; ejecutar también toda la suite existente.
- Concurrencia y conservación/limpieza del borrador se validan manualmente; no se añaden tests de UI ni extracciones artificiales del hook.

## Verificación de base y manual

- Aplicar la migración en el entorno de verificación: comprobar bucket público, única política INSERT y grants de ejecución; cliente/anónimo no suben y administrador sí.
- Publicar un agregado de prueba y verificar IDs, relaciones, aromas existentes, etiquetas, imágenes principales y bajas nulas.
- Forzar categoría/aroma inexistente y una restricción fallida en una presentación posterior: la RPC devuelve error y no queda ninguna fila del intento.
- En Chrome con sesión admin: publicar con presentaciones mixtas, comprobar mensaje y limpieza, recargar el catálogo y verificar visibilidad e imágenes.
- Doble clic: una sola operación. Simular error de subida y de RPC: mensaje en español, borrador intacto y ningún agregado incompleto; Guardar borrador no genera red.
- Revisar consola, móvil, `node --test`, `npm run lint` y `npm run build`; no modificar el catálogo para obtener estos resultados.

## Secuencia orientativa de implementación

1. Payload y pruebas de validación/mapeo (RF-1–RF-3).
2. Orquestación y pruebas con cliente falso (RF-4, RF-5, RF-9).
3. Migración de bucket, política y RPC (RF-1, RF-2, RF-4–RF-6, RF-9, RF-11).
4. Estado async y guarda del hook (RF-7–RF-10).
5. Propagación mínima de `isPublishing` (RF-7).
6. Verificación integrada de base, suite y navegador (todos los RF).

Esta secuencia no sustituye `tasks.md`; se redactará únicamente después de aprobar el plan.
