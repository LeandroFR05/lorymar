# Spec 005 — Publicación de productos desde el panel
Estado: implementada

## Contexto y objetivo

El panel construye localmente un producto con variedades y presentaciones. El aroma ya se elige en un selector con aromas cargados, «Sin aroma» y alta mediante el botón «+»; el manejo de imágenes y el frontend del catálogo ya funcionan.
«Publicar producto» todavía no persiste. Esta spec conecta únicamente esa acción; «Guardar como borrador» sigue siendo local.

## Usuarios

- Administrador autenticado: publica productos desde el panel.
- Visitante: ve los productos publicados mediante el catálogo existente.

## Historias de usuario

- HU-1. Como administrador, quiero publicar el agregado completo para no cargar nuevamente sus datos.
- HU-2. Como administrador, quiero conservar aromas, etiquetas e imágenes opcionales según lo seleccionado.
- HU-3. Como administrador, quiero evitar envíos duplicados y conservar mi trabajo si la publicación falla.

## Definiciones

- **Borrador local**: datos y archivos del flujo actual, sin persistencia entre recargas.
- **Publicar**: persistir el producto y sus dependencias como activos, sin crear un estado borrador/publicado.

## Requisitos funcionales

- RF-1: CUANDO un administrador activa «Publicar producto» con datos válidos, EL SISTEMA debe guardar el producto, su categoría, todas sus variedades y presentaciones y los datos ingresados en cada una.
- RF-2: EL SISTEMA debe vincular cada aroma seleccionado a un aroma existente; CUANDO se elige «Sin aroma», EL SISTEMA debe guardar valor nulo; la publicación no debe crear aromas ni cambiar el alta mediante «+».
- RF-3: CUANDO se guarda una etiqueta, EL SISTEMA debe recortar sus espacios extremos y persistir valor nulo si está vacía o contiene solo espacios.
- RF-4: CUANDO una presentación tiene una imagen seleccionada, EL SISTEMA debe subirla a Supabase Storage y guardar su ruta en `pictures`, marcada como principal.
- RF-5: CUANDO una presentación no tiene imagen seleccionada, EL SISTEMA no debe crear una fila en `pictures`.
- RF-6: CUANDO la publicación se confirma, EL SISTEMA debe dejar activas las filas del agregado y hacerlas visibles en la próxima lectura del catálogo existente.
- RF-7: MIENTRAS la publicación está en curso, EL SISTEMA debe indicar ese estado y bloquear un segundo envío del mismo formulario.
- RF-8: CUANDO la publicación termina con éxito, EL SISTEMA debe mostrar una confirmación en español y limpiar el formulario.
- RF-9: SI la publicación falla, ENTONCES EL SISTEMA debe mostrar un error en español, conservar íntegro el borrador local y no dejar publicado un producto incompleto.
- RF-10: CUANDO el administrador activa «Guardar como borrador», EL SISTEMA debe conservar los datos solo en memoria, sin escribir en la base ni en Storage.
- RF-11: EL SISTEMA debe permitir estas escrituras solo al administrador autorizado mediante las políticas RLS existentes.

## Requisitos no funcionales

- RNF-1: EL SISTEMA debe conservar los selectores, el alta de aromas, el manejo de imágenes, las validaciones y el catálogo existentes.
- RNF-2: EL SISTEMA no debe añadir secretos ni credenciales privadas al frontend.
- RNF-3: EL SISTEMA debe mantener la lógica fuera de los componentes y cubrir con `node --test` toda lógica no trivial añadida o modificada.

## Casos límite

- Falta la categoría, el producto no tiene variedades o una variedad no tiene presentaciones: no se publica el agregado.
- Presentaciones con y sin aroma, etiqueta o imagen: cada valor opcional se persiste según RF-2 a RF-5.
- Fallo de red, permiso denegado o error de la base: mensaje en español, borrador conservado y ningún producto incompleto publicado.
- Doble clic o dos envíos mientras la primera publicación está en curso: una sola operación.

## Fuera de alcance

- Borradores persistentes o autoguardado.
- Edición o eliminación de productos publicados.
- Cambios al selector de aromas o al alta mediante «+».
- Cambios al manejo de imágenes o al frontend del catálogo.
- Flujo de presentación directa sin variedad.

## Criterios de finalización

- Un producto de prueba se publica con su categoría, variedades, presentaciones y todos sus datos relacionados.
- Los aromas seleccionados referencian filas existentes sin crear aromas; «Sin aroma» queda nulo; las etiquetas se recortan y las vacías quedan nulas.
- Cada imagen seleccionada queda en Storage con su ruta registrada como principal; las presentaciones sin imagen no generan filas en `pictures`.
- El agregado queda activo y aparece en la próxima lectura del catálogo sin cambios en su frontend.
- Durante la publicación se muestra el estado en curso y un doble envío produce una sola operación.
- Tras el éxito se muestra el mensaje en español y el formulario queda limpio.
- Al simular fallos de red, permisos o base se muestra el error, el borrador permanece intacto y no queda un producto incompleto publicado.
- «Guardar como borrador» no genera escrituras; los permisos existentes siguen limitando la escritura al administrador y no aparecen secretos nuevos en el frontend.
- Los tests con `node --test` de la lógica no trivial pasan.

## Dudas abiertas

Ninguna.
