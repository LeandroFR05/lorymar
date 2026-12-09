# Spec 005 — Publicación de productos desde el panel
Estado: borrador

## Contexto y objetivo

El flujo de administración ya permite construir localmente un producto con variedades y presentaciones, incluidos aroma, etiqueta e imagen opcionales. Sin embargo, «Publicar producto» y «Guardar como borrador» solo muestran avisos: no persisten datos ni archivos.

La base ya dispone de categorías, aromas, productos, variedades, presentaciones e imágenes; productos, variedades y presentaciones admiten baja lógica y no existe un estado borrador/publicado. Las políticas existentes autorizan la escritura únicamente al administrador autenticado.

El objetivo es conectar **solamente «Publicar producto»**, guardando el agregado completo y sus imágenes opcionales sin filas parciales ni visibilidad parcial. «Guardar como borrador» seguirá siendo exclusivamente local.

## Usuarios

- Administrador autenticado: publica productos y sus imágenes desde el panel.
- Visitante: encuentra el agregado publicado mediante las reglas de catálogo ya existentes.
- Equipo de desarrollo: verifica integridad, permisos y recuperación ante errores.

## Historias de usuario

- HU-1. Como administrador, quiero publicar el producto completo que preparé para no volver a cargar sus variedades y presentaciones.
- HU-2. Como administrador, quiero asociar las imágenes opcionales a sus presentaciones para conservar el material del catálogo.
- HU-3. Como administrador, quiero conservar mi trabajo si la publicación falla o su resultado es incierto, para corregirlo o verificarlo sin reconstruirlo.
- HU-4. Como administrador, quiero que los envíos concurrentes del mismo formulario produzcan una sola publicación y que el éxito se confirme antes de limpiar, para evitar duplicados accidentales y pérdida de datos.

## Definiciones

- **Borrador local**: datos y archivos presentes únicamente en la memoria del flujo actual; no sobrevive a una recarga.
- **Instantánea del borrador**: copia inmutable tomada al iniciar una publicación; es la única fuente de datos y archivos de ese intento.
- **Agregado publicado**: un producto, todas sus variedades y presentaciones, y los vínculos de las imágenes suministradas.
- **Publicar**: crear ese agregado como activo y visible; no implica crear un estado de publicación.
- **Texto normalizado**: texto sin espacios al inicio ni al final. Para comparar aromas también se ignoran las mayúsculas; no se eliminan espacios internos.
- **Fallo conocido**: el sistema sabe que la transacción no quedó confirmada.
- **Resultado incierto**: no puede conocerse si la transacción quedó confirmada, por ejemplo porque se perdió la respuesta.

## Requisitos funcionales

### Validación y datos

- RF-1: CUANDO el administrador inicia una publicación, EL SISTEMA debe tomar una instantánea inmutable del borrador y usarla durante todo el intento.
- RF-2: SI falta un campo requerido, no hay al menos una variedad y una presentación por variedad, un valor incumple los rangos del formulario o una imagen no es válida, ENTONCES EL SISTEMA debe rechazar localmente la publicación antes de cualquier escritura en la base o en Storage.
- RF-3: EL SISTEMA debe conservar validaciones deliberadamente más estrictas que la base: descripción obligatoria en cada variedad y presentación y precio estrictamente mayor que cero; peso mínimo 0,01, precio mínimo 0,01, stock entero no negativo, unidad no vacía de hasta 20 caracteres y etiqueta de hasta 50 caracteres.
- RF-4: EL SISTEMA debe asociar el producto a una categoría existente al momento de publicar y no debe crear categorías durante esta operación.
- RF-5: SI una restricción de unicidad, clave foránea o validación de la base se detecta al intentar escribir, ENTONCES EL SISTEMA debe revertir toda la transacción, sin exigir que esa detección ocurra antes de escribir.
- RF-6: CUANDO la publicación se confirma, EL SISTEMA debe dejar sin fecha de baja el producto, sus variedades y sus presentaciones, sin añadir un estado borrador/publicado.
- RF-7: CUANDO el catálogo público vuelva a leer sus datos después de una publicación exitosa, EL SISTEMA debe hacer visible el agregado según las reglas vigentes, sin modificar ese catálogo.

### Textos opcionales, aromas e imágenes

- RF-8: CUANDO aroma o etiqueta están vacíos o contienen solo espacios, EL SISTEMA debe persistirlos como valor nulo; CUANDO contienen texto, EL SISTEMA debe guardar su texto normalizado.
- RF-9: CUANDO una presentación contiene un aroma textual, EL SISTEMA debe reutilizar el aroma existente con el mismo texto normalizado ignorando mayúsculas o crear uno nuevo si no existe; las presentaciones del intento que coincidan deben compartir una única fila.
- RF-10: CUANDO dos publicaciones distintas crean concurrentemente el mismo aroma normalizado, EL SISTEMA debe resolver el conflicto en la base reutilizando una única fila existente, sin duplicarla ni fallar solo por esa carrera.
- RF-11: EL SISTEMA debe considerar válida una imagen únicamente si su MIME declarado comienza con `image/` y el navegador puede decodificarla como imagen.
- RF-12: SI el MIME está ausente o no comienza con `image/`, o el contenido está corrupto, truncado o no puede decodificarse, ENTONCES EL SISTEMA debe rechazar la imagen localmente antes de cualquier escritura.
- RF-13: CUANDO una presentación incluye una imagen válida, EL SISTEMA debe subirla a Supabase Storage mediante una ruta que no sobrescriba otros archivos y guardar esa ruta —no la dirección completa— como imagen principal de la presentación.
- RF-14: CUANDO una presentación no incluye imagen, EL SISTEMA debe publicarla sin crear un registro de imagen.

### Atomicidad, errores y concurrencia

- RF-15: EL SISTEMA debe escribir todas las filas del agregado y los aromas nuevos en una única transacción, confirmarla solo cuando todos los archivos requeridos se hayan subido correctamente y evitar que un agregado parcial quede o se haga visible públicamente, incluso durante el intento.
- RF-16: SI ocurre un fallo conocido, ENTONCES EL SISTEMA debe revertir todas las filas insertadas por esa transacción y solo ellas, e intentar borrar cada archivo subido por ese intento; nunca debe deshacer aromas preexistentes o confirmados por otra transacción.
- RF-17: SI la limpieza de archivos falla o su resultado se desconoce tras un fallo conocido, ENTONCES EL SISTEMA debe permitir que queden objetos huérfanos sin vincularlos a imágenes del catálogo y avisar la limpieza pendiente o incierta sin prometer borrado absoluto.
- RF-18: SI ocurre un fallo conocido, ENTONCES EL SISTEMA debe desbloquear y conservar íntegro el mismo borrador y mostrar en español que no se pudo publicar, que el producto no quedó guardado y que el borrador se conserva para corregir o reintentar.
- RF-19: SI el resultado es incierto, ENTONCES EL SISTEMA debe conservar y desbloquear el borrador, no reintentar ni compensar automáticamente y mostrar en español: «No pudimos confirmar si el producto quedó publicado. Verificá el catálogo antes de reintentar. El borrador se conserva.»
- RF-20: MIENTRAS una publicación está en curso, EL SISTEMA debe informar ese estado y bloquear en esa vista la edición de campos, agregar, editar o eliminar variedades y presentaciones, «Guardar como borrador» y todo nuevo envío; las llamadas concurrentes del mismo formulario deben producir una sola operación.
- RF-21: CUANDO todas las filas y archivos requeridos se confirman correctamente, EL SISTEMA debe mostrar el éxito en español y limpiar el formulario y sus archivos; nunca debe confirmar ni limpiar antes de ambos resultados.
- RF-22: CUANDO no hay una publicación en curso y el administrador activa «Guardar como borrador», EL SISTEMA debe conservar los datos únicamente en memoria, no escribir en la base ni en Storage y avisar que el borrador no fue persistido.
- RF-23: SI la sesión deja de ser válida o el usuario no tiene rol de administrador, ENTONCES EL SISTEMA debe impedir la escritura mediante los permisos del servicio y aplicar RF-18 o RF-19 según se conozca o no el resultado.

## Requisitos no funcionales

- RNF-1: EL SISTEMA debe garantizar atomicidad y aislamiento de las filas de cada publicación; las compensaciones de archivos no alteran esa garantía ni prometen eliminar siempre los objetos.
- RNF-2: EL SISTEMA debe exigir autenticación de administrador para escribir datos o archivos y no debe introducir credenciales nuevas ni privadas en el cliente ni en los mensajes.
- RNF-3: EL SISTEMA debe permitir lectura pública de los archivos del catálogo en Storage, pero restringir su creación, modificación y eliminación al administrador.
- RNF-4: EL SISTEMA debe mantener las reglas de acceso existentes: visitantes y clientes no adquieren escritura por esta funcionalidad.
- RNF-5: EL SISTEMA no debe añadir una lista cerrada de formatos ni límites nuevos de tamaño o dimensiones; la validez se limita al MIME y la decodificación exigidos por RF-11 y RF-12.
- RNF-6: EL SISTEMA debe anunciar los estados de publicación en curso, éxito, fallo conocido y resultado incierto a tecnologías de asistencia y expresar sus mensajes en español.
- RNF-7: EL SISTEMA debe conservar los campos de entrada controlados, la edición y eliminación local, la navegación interna, los acordeones y las validaciones actuales; solo se permiten los cambios de estado, bloqueo y mensajes necesarios para publicar.
- RNF-8: EL SISTEMA debe limitar la prevención de duplicados a llamadas concurrentes del mismo formulario, sin prometer unicidad automática entre reintentos manuales, formularios o pestañas distintos.

## Casos límite

- Campos requeridos vacíos, producto sin variedades, variedad sin presentaciones, rangos inválidos o imágenes inválidas: rechazo local antes de cualquier escritura.
- Descripción de variedad o presentación vacía y precio cero: se rechazan en esta pantalla aunque la base los admita.
- Una unicidad, clave foránea o validación que solo detecta la base al escribir: revierte toda la transacción; no se clasifica como validación local.
- Categoría eliminada después de cargar el formulario: se detecta al verificarla o al escribir y no deja filas del agregado.
- Aroma o etiqueta vacíos o con solo espacios: quedan nulos; « Lavanda », «lavanda» y «LAVANDA» comparten aroma; una presentación sin etiqueta queda sin etiqueta.
- Dos publicaciones distintas necesitan el mismo aroma nuevo: ambas reutilizan una única fila; si una revierte, no elimina la fila preexistente o confirmada por la otra.
- Un texto renombrado como imagen, un MIME ausente o no `image/`, o una imagen corrupta/truncada que el navegador no decodifica: rechazo local antes de escrituras.
- Presentaciones con y sin imagen o etiqueta pueden publicarse juntas; imágenes con igual nombre de archivo no se sobrescriben.
- Fallo conocido con limpieza exitosa: no quedan filas ni archivos del intento; con limpieza fallida o incierta: pueden quedar objetos huérfanos, pero no vínculos a ellos ni agregado visible.
- Respuesta perdida tras un posible compromiso de la transacción: resultado incierto, borrador conservado y verificación del catálogo obligatoria antes de reintentar.
- Doble clic, Enter repetido o llamadas concurrentes del mismo formulario: una sola operación; un reintento manual posterior no tiene deduplicación automática.
- Durante el intento no se puede modificar la instantánea desde esa vista; ante error se desbloquea el mismo borrador íntegro y tras éxito se limpia.
- Recargar la página descarta el borrador local; «Guardar como borrador» no evita esa pérdida.

## Fuera de alcance

- Edición, baja, restauración o eliminación de productos ya publicados.
- Borradores persistidos, autoguardado, reanudación tras recargar o estados borrador/publicado.
- Flujo de presentación directa sin variedad.
- Cambios funcionales, visuales o de consulta en el catálogo público, incluida la incorporación de estas imágenes a sus tarjetas.
- Creación o gestión de categorías y gestión independiente de aromas.
- Selección múltiple, recorte, compresión, reordenamiento o edición de imágenes; nuevos límites o lista cerrada de formatos.
- Deduplicación automática entre reintentos manuales, formularios o pestañas distintos.
- Flexibilizar las descripciones obligatorias o admitir precio cero en esta pantalla; cambiar la base para equiparar esas reglas.
- Cambios en autenticación, roles, estructura de las tablas del catálogo o permisos de escritura de otros usuarios.

## Criterios de finalización

- Las validaciones locales se ejecutan antes de cualquier escritura y cubren requeridos, estructura mínima, rangos y MIME más decodificación; las restricciones detectadas por la base revierten toda la transacción.
- Descripción de variedad o presentación vacía y precio cero son rechazados localmente; las demás reglas actuales del formulario se conservan.
- Un producto con varias variedades y presentaciones se publica en una única transacción, sin filas parciales ni visibilidad pública parcial en ningún momento del intento.
- Aromas y etiquetas vacíos quedan nulos y sus textos con contenido se recortan; una presentación sin etiqueta no genera etiqueta y los aromas equivalentes comparten una única fila.
- Dos publicaciones concurrentes que necesitan el mismo aroma nuevo terminan vinculadas a una sola fila, sin fallar solo por la carrera ni borrar datos ajenos al revertir.
- Cada imagen suministrada queda almacenada, decodificable y vinculada por una ruta única como principal; un texto renombrado, MIME inválido o contenido no decodificable se rechaza antes de escribir.
- Al forzar un fallo conocido no quedan filas del intento; se intenta compensar cada subida y cualquier objeto restante queda huérfano y desvinculado, con aviso si su limpieza falló o es incierta.
- El mensaje de fallo conocido incluye que no se pudo publicar, que el producto no quedó guardado y que el borrador se conserva; no expone detalles técnicos ni credenciales.
- Al perder la respuesta se muestra el mensaje especial de resultado incierto, se conserva el borrador y no hay reintento ni compensación automática antes de verificar el catálogo.
- Durante la publicación se bloquean todos los controles indicados y dos envíos concurrentes del mismo formulario producen una única operación; no se promete deduplicación de reintentos manuales.
- El éxito se confirma solo con filas y archivos correctos y después limpia el formulario; una nueva lectura del catálogo incluye el agregado conforme a sus reglas actuales.
- «Guardar como borrador» no produce escrituras ni subidas y queda bloqueado durante una publicación; campos controlados, navegación, acordeones y edición/eliminación local siguen funcionando fuera de ese bloqueo.
- Las comprobaciones automatizadas y manuales pasan, no hay contradicciones entre requisitos y el usuario aprueba la spec.

## Dudas abiertas

Ninguna. Las decisiones y defaults siguientes quedan explícitamente sometidos a aprobación:

1. Publicar crea el agregado activo, con fechas de baja nulas y visible en la próxima lectura del catálogo; no agrega estado de publicación ni cambia el catálogo público. La categoría debe existir.
2. Las validaciones locales preceden cualquier escritura y conservan descripciones de variedad/presentación obligatorias y precio estrictamente mayor que cero; las restricciones detectadas por la base revierten la transacción.
3. Todas las filas del agregado y los aromas nuevos usan una única transacción, confirmada solo con todos los archivos correctos; nunca hay un agregado parcial guardado o visible.
4. Ante fallo conocido se intenta borrar cada archivo subido por el intento; si la limpieza falla o es incierta pueden quedar huérfanos desvinculados, sin promesa de borrado absoluto.
5. Aroma y etiqueta vacíos se guardan nulos y sus textos se recortan; el aroma se reutiliza sin distinguir mayúsculas o se crea, y una carrera entre publicaciones se resuelve reutilizando una única fila.
6. Una imagen exige MIME `image/` y decodificación por el navegador; MIME ausente o inválido y contenido corrupto, truncado o no decodificable se rechazan localmente. Se sube con ruta no colisionante y se vincula como principal, sin lista cerrada de formatos ni límites nuevos de tamaño o dimensiones.
7. Cada intento usa una instantánea inmutable y bloquea en esa vista toda edición, «Guardar como borrador» y nuevos envíos; solo las llamadas concurrentes del mismo formulario tienen garantía de operación única.
8. El fallo conocido informa que no se pudo publicar, que el producto no quedó guardado y que el borrador se conserva para corregir o reintentar; la limpieza pendiente o incierta se advierte sin detalles técnicos ni credenciales.
9. Si el resultado es incierto se conserva el borrador y se pide verificar el catálogo antes de reintentar, sin deduplicación automática entre reintentos manuales.
10. El éxito se confirma solo con filas y archivos correctos y luego limpia; «Guardar como borrador» sigue local, Storage tiene lectura pública y escritura solo administradora, y no se agregan credenciales al cliente.
