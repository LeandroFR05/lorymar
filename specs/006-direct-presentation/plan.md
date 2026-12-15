# Plan — Spec 006: Alta de producto con presentación directa
Estado: borrador, pendiente de aprobación.

## Condición inicial y corrección previa (T1)

- QA ejecutó `node --test`: 130 tests, 129 verdes y falla «falla antes de subir o llamar a la RPC cuando el borrador es inválido» (`productPublication.test.js:299`). Este subagente no pudo repetir la corrida porque el permiso de shell fue denegado; la causa se confirmó por lectura directa.
- `publishProductAggregate` no importa ni llama `validatePublicationDraft`, pese a que su comentario y el test establecen ese contrato. El hook valida por separado para mostrar el mensaje, pero otras llamadas a la utilidad podrían subir/RPC con un borrador inválido: es un bug real pequeño, no un test desactualizado.
- Corrección: importar la validación y ejecutarla como primera instrucción del agregado, antes de generar IDs, Storage o RPC. Conservar la validación del hook para sus mensajes específicos y conservar intacto el test ya rojo. Estimación: dos líneas, 5–10 minutos, bajo riesgo; no requiere una decisión adicional.

## Archivos y responsabilidades

| Archivo | Responsabilidad | Requisitos |
|---|---|---|
| `src/utils/productPublication.js` | Restaurar la validación previa; el resto de la orquestación queda igual. | RF-8, RNF-2 |
| `src/utils/productPublication.test.js` | Conservar la regresión existente como prueba roja previa de T1. | RF-8 |
| `src/utils/productDraft.js` | Contener la transición completa y helpers inmutables del borrador. | RF-1, RF-2, RF-4–RF-7, RNF-1, RNF-2 |
| `src/utils/productDraft.test.js` | Ejecutar la misma transición del hook, creación/reutilización y borrado directo. | RF-1, RF-2, RF-4–RF-7 |
| `src/hooks/useProductPublication.js` | Cablear la transición pura, activar/cancelar editores y eliminar `onlyPresentation`. | RF-1, RF-2, RF-4–RF-7, RF-11, RNF-1 |
| `src/components/admin/ProductPublicationFlow.jsx` / `src/components/admin/AddVariety.jsx` | Conectar presentación inicial, guardar y cancelar sin cambios indebidos. | RF-1, RF-2, RF-4, RF-5, RF-11 |
| `src/components/admin/AddProductForm.jsx` | Listar solo la variedad por defecto única; mantener la rama normal. | RF-3–RF-6, RF-10, RNF-4 |
| `src/utils/productPublicationPayload.js` y `.test.js` | Eximir campos solo a la variedad por defecto única y probar el estado mixto. | RF-8, RF-10, RNF-2 |
| `supabase/migrations/<20261214...>_direct_presentation.sql` | Admitir nombre vacío y ajustar la RPC sin editar migraciones anteriores. | RF-7, RF-8, RNF-3 |
| `MEMORY.md` | Registrar resultados y pendientes al implementar. | Todos |

No se modifican `AddPresentation.jsx`, `catalogMapper.js` ni estilos. RF-9 ya tiene comportamiento y test; no hay dependencias nuevas.

## Funciones puras en `productDraft.js`

- `getOrCreateDefaultVariety(product)`: reutiliza la variedad `isDefault` con su `id` y presentaciones, o crea una con `name: ''`, `description: null`, `presentations: []` e `isDefault: true` (RF-1, RF-7).
- `upsertVariety(product, variety)`: agrega por `id` o reemplaza en la misma posición, sin mutar (RF-2, RF-4, RF-5, RF-7).
- `savePresentationToDraft(product, activeVariety, presentation)`: devuelve `{ product, activeVariety }` y concentra alta/edición, cálculo derivado, consolidación y salida del editor en ambos modos (RF-2, RF-4, RF-5, RNF-1).
- `removeDirectPresentation(product, presentationId)`: quita la presentación de la variedad por defecto; si queda vacía, elimina la variedad sin tocar los datos del producto (RF-6).

Se reutilizan `addPresentation`, `updatePresentation`, `removePresentation` y `removeVariety`.

## Pseudocódigo de la transición completa (RF-2, RF-4, RF-5, RNF-1)

```text
savePresentationToDraft(product, activeVariety, presentation):
  si activeVariety es null:
    devolver { product, activeVariety }
  updated = si presentation.id ya existe en activeVariety
            entonces updatePresentation(activeVariety, presentation)
            si no addPresentation(activeVariety, presentation)
  si activeVariety.isDefault === true:
    devolver { product: upsertVariety(product, updated), activeVariety: null }
  si no:
    devolver { product, activeVariety: updated }
```

El hook queda delgado y ejecuta exactamente esa función:

```text
next = savePresentationToDraft(product, activeVariety, presentation)
setProduct(next.product)             // en modo normal conserva la misma referencia
setActiveVariety(next.activeVariety) // directo: null; normal: variedad actualizada
setInitialPresentation(null)
```

`next` se calcula antes de despachar estados y nunca se llama al viejo `saveVariety`. En el código actual `onlyPresentation` sí llega a `savePresentation`; la pérdida visible proviene del cierre obsoleto de `saveVariety`, no de un argumento ausente.

## Activación, cancelación y borrado

```text
alta directa: activeVariety = getOrCreateDefaultVariety(product); initialPresentation = null
edición directa: activeVariety = variedad isDefault consolidada; initialPresentation = copia elegida
cancelVariety: setActiveVariety(null); setInitialPresentation(null); NO ejecutar setProduct

removeDirectPresentation(product, presentationId):
  localizar defaultVariety; si no existe o no contiene el id, devolver product
  updated = removePresentation(defaultVariety, presentationId)
  si conserva presentaciones: devolver upsertVariety(product, updated)
  si no: devolver copia de product sin defaultVariety
```

Al cancelar no se escribe `product`: la primera variedad aún no consolidada desaparece con `activeVariety`; un alta adicional o edición deja intacto lo consolidado. Los campos del producto siempre se conservan (RF-11). Al guardar, cancelar o publicar se limpia `initialPresentation`.

## Interfaz y validación

- El hook elimina `onlyPresentation` y el segundo parámetro de `savePresentation`; expone `initialPresentation`, `editDirectPresentation` y `deleteDirectPresentation`.
- `ProductPublicationFlow` pasa `initialPresentation` a `AddVariety` y `onEditPresentation`/`onDeletePresentation` al formulario.
- `AddVariety` deriva el modo de `variety.isDefault`, abre el editor directo con la presentación inicial y, en «Volver atrás», invoca solo `cancelVariety`. El modo normal conserva su comportamiento.
- `AddProductForm` usa el listado directo solo si `product.varieties.length === 1 && product.varieties[0].isDefault === true`; cualquier estado mixto usa la rama normal (RF-3, RF-10).
- `validatePublicationDraft` calcula `isSoleDefault = varieties.length === 1 && varieties[0]?.isDefault === true`. Saltea nombre/descripción solo si esa condición es verdadera; en un mixto exige ambos campos también a la variedad `isDefault`. Presentaciones y demás campos siguen obligatorios (RF-8, RF-10).
- `buildPublicationPayload` no cambia: emite nombre/descripción nulos para la variedad directa y excluye `isDefault`, IDs y `File`.

## Migración y decisiones

- La migración con timestamp `20261214...` elimina `varieties_name_not_blank`, quita el rechazo de nombre vacío en `publish_product`, inserta `btrim(coalesce(v_variety ->> 'name', ''))` y usa `coalesce(nullif(nombre_recortado, ''), '(sin nombre)')` en el error sin presentaciones.
- Conserva `SECURITY INVOKER`, `search_path = ''`, nombres calificados y el resto del cuerpo; verifica los grants preservados sin ampliarlos.
- No crea índice: `varieties_product_name_unique (product_id, lower(btrim(name)))` ya impide dos nombres `''` por producto y `name` es `NOT NULL` (RNF-3). Se descartan editar migraciones viejas o añadir un índice parcial redundante.
- **Transición pura completa:** se descarta probar solo helpers porque dejaría sin cobertura la decisión que produjo el bug. Se descarta un harness de React; el hook solo despacha el resultado puro.
- **`initialPresentation` mínimo:** evita un clic extra al editar. Se descarta incluir la presentación seleccionada dentro de la variedad del borrador.
- **Validación también en el agregado:** cierra el acceso directo a Storage/RPC. Se descarta quitar la validación del hook, que preserva mensajes específicos en español.
- **Frontend público intacto:** se descarta una excepción especial porque RF-9 ya funciona.

## Estrategia de tests y verificación

- T1 parte del test existente en rojo y lo deja verde sin reescribirlo; después exige los 130 tests iniciales verdes.
- T2 escribe primero en rojo tests de `savePresentationToDraft`: primera directa consolida y devuelve `activeVariety: null`; segunda reutiliza el resultado y conserva ambas; edición mantiene orden/sin duplicar; normal devuelve el mismo `product` y la variedad activa actualizada. También cubre creación/reutilización e inmutabilidad.
- T5 prueba primero borrado parcial, última eliminación con producto preservado e inmutabilidad. T6 prueba variedad única aceptada, presentaciones obligatorias, payload sin `isDefault`, variedades normales intactas y mixto rechazado.
- T9 exige `node --test` 100 % verde —incluido el test de validación previa—, el test existente de `catalogMapper`, `npm run lint` y `npm run build`.
- Aplicar la migración con MCP y verificar en `begin`/`rollback`: publicación normal/directa, nombre `''`, descripción nula, unicidad y ausencia de residuos.
- En Chrome verificar altas, edición, las tres cancelaciones de RF-11, borrados, rama normal sin alta directa, publicación, RF-9, consola y móvil; el mixto defensivo se cubre en tests. Sin sesión admin queda pendiente documentado.
