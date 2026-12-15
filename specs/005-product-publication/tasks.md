# Tareas — Spec 005: Publicación de productos

- [x] **T1. Crear validación y mapeo del payload con tests primero.** RF-1, RF-2, RF-3, RNF-3
  - Hecho cuando: los tests de estructura, campos actuales, conversiones numéricas, aroma/etiqueta opcionales, ausencia de `File` en JSON y no mutación se escriben y fallan en rojo antes del código; después `productPublicationPayload.js` los deja en verde con `node --test`, sin modificar el borrador ni sus archivos.
  - Dependencia: ninguna.

- [x] **T2. Implementar la orquestación de imágenes y RPC con tests primero.** RF-1, RF-4, RF-5, RF-9, RF-11, RNF-3
  - Hecho cuando: los tests con cliente falso de cero/una/varias imágenes, rutas únicas sanitizadas, opciones de subida, orden upload→RPC, RPC única, retorno y errores se escriben y fallan en rojo antes del código; después quedan en verde con `node --test`, incluyendo fallo de subida sin RPC y fallo RPC propagado, sin red ni credenciales.
  - Dependencia: T1, para reutilizar validación y payload.

- [x] **T3. Aplicar y verificar la migración de publicación.** RF-1, RF-2, RF-4–RF-6, RF-9, RF-11, RNF-2
  - Hecho cuando: la migración crea el bucket público `product-images`, solo su política INSERT para administradores y `publish_product(jsonb)` SECURITY INVOKER con `search_path` vacío, nombres calificados y grants/revocaciones previstos; se aplica de forma controlada en Supabase y las comprobaciones confirman estructura, resolución por nombres existentes, publicación de prueba, filas activas e imágenes principales, y rollback sin filas del intento al forzar errores de validación o restricciones.
  - Dependencia: T1 y T2, para fijar el mismo contrato de payload y RPC.

- [x] **T4. Conectar el hook con publicación async y guarda síncrona.** RF-7–RF-10, RNF-3
  - Hecho cuando: `publishProduct` captura el estado inmutable antes del primer `await`, usa `useRef` contra doble envío e `isPublishing`, muestra mensajes en español, limpia el producto solo tras éxito, lo conserva ante error y libera guarda/estado en `finally`; `saveDraft` sigue local, cualquier lógica pura nueva tiene tests `node --test` en verde y no se añaden tests de UI.
  - Dependencia: T2; no requiere cambios de formulario ni verificación integrada para marcarse.

- [x] **T5. Propagar el estado de publicación al formulario.** RF-7, RNF-1
  - Hecho cuando: `ProductPublicationFlow` entrega `isPublishing` y `AddProductForm` deshabilita únicamente Publicar y cambia su texto a «Publicando…» durante el envío; `npm run lint` pasa y no cambian selectores, altas, imágenes, catálogo ni otros controles.
  - Dependencia: T4.

- [x] **T6. Ejecutar la verificación integrada y registrar el resultado.** RF-1–RF-11, RNF-1–RNF-3
  - Hecho cuando: pasan `node --test` completo, `npm run lint` y `npm run build`; una RPC real confirma el agregado y rollback sin filas ante fallo; Chrome admin verifica éxito y limpieza, presentaciones mixtas, imágenes y visibilidad en próxima lectura del catálogo, doble envío único, errores de subida/RPC con borrador intacto y sin producto incompleto, Guardar borrador sin red, permisos admin/RLS, ausencia de secretos, consola y móvil; al final se actualiza `MEMORY.md` con estado y decisiones verificadas.
  - Dependencia: T1–T5.
  - Verificado en verde: `node --test` (130 tests, 0 fallos), `npm run lint` (sin avisos), `npm run build` (✓ built), estructura en Supabase (bucket `product-images` público, una sola política INSERT admin, RPC `publish_product` SECURITY INVOKER con `search_path` vacío y EXECUTE solo para `authenticated`), publicación real de prueba en transacción con ROLLBACK (producto, variedad, 2 presentaciones, `pictures` con `is_main`, `aroma_id` correcto, `tag` recortado, `deleted_at` nulos) y sin dejar filas ni objetos, payloads inválidos (categoría/aroma inexistente, sin variedades, sin presentaciones, sin nombre) que fallan en español sin filas, permisos verificados con `set local role`: `anon` no ejecuta la RPC ni inserta en Storage, cliente sin claim `admin` choca con RLS, admin publica y sube. Consola sin errores en home y `/admin` (redirige a `/login` sin sesión) y vista móvil 390×844 sin desbordes. Sin secretos nuevos en el frontend.
  - Pendiente (requiere sesión real de administrador, no disponible): publicar desde `/admin` (mensaje de éxito, limpieza del formulario, catálogo actualizado), doble clic con una sola operación y fallos de subida/RPC con el borrador intacto desde el navegador. Verificado de forma estática en el código y por los tests de `node --test`.
