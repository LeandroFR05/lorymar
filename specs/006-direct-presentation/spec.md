# Spec 006 — Alta de producto con presentación directa (variedad por defecto)
Estado: implementada

## Contexto y objetivo
Hoy el alta `/admin` exige crear una variedad con nombre para poder cargar presentaciones.
Hay productos que **no tienen una variedad distinguible** pero sí varias presentaciones
(envase, gramaje, precio). Para esos casos el administrador entra por el botón
**"+ Agregar presentación"** del formulario de producto.

El comportamiento actual está roto: al pulsar "Guardar presentación" la presentación no se
consolida en el borrador del producto y no se vuelve al formulario de producto. El objetivo
es que ese camino guarde la presentación dentro de una **variedad por defecto** (sin nombre
ni descripción), vuelva al formulario de producto mostrando las presentaciones cargadas, y
permita seguir agregando más. En la base de datos se persiste una variedad real (una sola
por producto) con nombre vacío y descripción nula; en la web pública el producto se muestra
solo con su nombre (caso ya contemplado cuando hay una única variedad visible).

## Usuarios
- Administrador del catálogo (rol `admin`): carga productos sin variedad distinguible.

## Historias de usuario
- HU-1. Como administrador, quiero cargar un producto directamente con sus presentaciones
  (sin inventar una variedad) para no forzar un dato que el producto no tiene.
- HU-2. Como administrador, quiero que al guardar una presentación vuelva al formulario de
  producto viendo las presentaciones ya cargadas, para agregar más sin rehacer el camino.
- HU-3. Como administrador, quiero publicar ese producto y que en la web pública aparezca
  solo con su nombre, sin una variedad artificial.
- HU-4. Como administrador, quiero cancelar un alta o edición sin alterar lo ya consolidado.

## Definiciones
- **Variedad por defecto**: variedad generada por el flujo de presentación directa. Tiene
  `name` vacío (`''`) y `description` nula. Es la única variedad del producto en este flujo.
  En el borrador local lleva una marca `isDefault` que **no** se persiste.
- **Presentación directa**: presentación cargada dentro de la variedad por defecto.

## Requisitos funcionales
- RF-1: CUANDO el administrador pulsa "+ Agregar presentación" en un producto sin variedades,
  EL SISTEMA abre el editor de presentación asociado a una variedad por defecto nueva, sin
  pedir nombre ni descripción de variedad.
- RF-2: CUANDO el administrador pulsa "Guardar presentación" en ese flujo, EL SISTEMA agrega
  la presentación a la variedad por defecto, consolida esa variedad en el borrador del
  producto y vuelve al formulario de producto en una única acción, sin pérdida de datos.
- RF-3: MIENTRAS el producto tenga únicamente la variedad por defecto, EL SISTEMA muestra en
  el formulario de producto el listado de sus presentaciones (con editar y eliminar) y un
  botón "+ Agregar presentación", en lugar de una tarjeta de variedad.
- RF-4: CUANDO el administrador agrega otra presentación desde ese listado, EL SISTEMA abre
  el editor sobre la misma variedad por defecto y, al guardar, actualiza el listado (RF-2).
- RF-5: CUANDO el administrador edita una presentación directa, EL SISTEMA la reemplaza por su
  identificador conservando el orden, sin duplicarla.
- RF-6: SI el administrador elimina la última presentación de la variedad por defecto,
  ENTONCES EL SISTEMA quita la variedad por defecto del borrador y vuelve a mostrar los
  botones iniciales ("+ Agregar variedad" / "+ Agregar presentación"), conservando en el
  formulario el nombre, la descripción y la categoría del producto ya cargados.
- RF-7: EL SISTEMA permite a lo sumo una variedad por defecto por producto.
- RF-8: CUANDO se publica un producto cuya única variedad es la variedad por defecto, EL
  SISTEMA acepta su nombre vacío y descripción nula en la validación y los persiste junto con
  sus presentaciones en una única transacción.
- RF-9: CUANDO la web pública lista ese producto, EL SISTEMA muestra la tarjeta solo con el
  nombre del producto (sin sufijo de variedad), por tener una única variedad visible.
- RF-10: EL SISTEMA no permite generar desde la interfaz un producto que mezcle variedades
  normales y una variedad por defecto. SI un borrador mixto llega a existir, ENTONCES EL
  SISTEMA muestra la rama normal de variedades y exige nombre y descripción en todas las
  variedades, incluida la marcada `isDefault`; la exención de RF-8 solo se aplica cuando la
  variedad por defecto es la única.
- RF-11: CUANDO el administrador cancela el editor de presentación directa, EL SISTEMA vuelve
  al formulario de producto sin consolidar los cambios del editor y con esta preservación:
  - Si cancela la primera presentación, no consolida ninguna variedad y conserva el nombre,
    la descripción y la categoría del producto.
  - Si cancela una presentación adicional, conserva sin cambios la variedad y las
    presentaciones ya consolidadas.
  - Si cancela una edición, la presentación previamente consolidada queda como estaba.

## Requisitos no funcionales
- RNF-1: La consolidación de la presentación y de la variedad ocurre sin leer estado obsoleto
  del cierre de React (se calcula el estado derivado antes de despachar las actualizaciones).
- RNF-2: Toda la lógica nueva del borrador y del payload es pura y lleva test con `node --test`.
- RNF-3: La base de datos garantiza la unicidad de la variedad por defecto por producto.
- RNF-4: Los comentarios y mensajes visibles están en español.

## Casos límite
- Guardar la primera presentación y luego la segunda: la misma variedad se completa, sin
  duplicarse ni perder la presentación anterior.
- Editar una presentación directa conservando el orden de las demás.
- Eliminar la última presentación y volver a empezar sin perder nombre, descripción ni
  categoría del producto.
- Cancelar la primera presentación, un alta adicional y una edición, con la preservación de
  estado definida en RF-11.
- Publicar con una única variedad por defecto sin nombre: validación y RPC la aceptan.
- Un borrador mixto no generado por la UI usa la rama normal y no recibe la exención de RF-8.
- El producto ya tenía variedades normales: el botón "+ Agregar presentación" no se ofrece.

## Fuera de alcance
- Soportar la coexistencia como flujo válido; RF-10 solo define una respuesta defensiva.
- Editar el nombre/descripción de la variedad por defecto (siempre vacíos).
- Vista de detalle y carrusel de categorías (spec futura).
- Mostrar la variedad por defecto como entidad separada en la web pública.

## Criterios de finalización
- El camino "+ Agregar presentación" → "Guardar presentación" vuelve al formulario de
  producto con la presentación visible y permite agregar más.
- Los tests con `node --test` ejecutan la misma transición pura que usa el hook para la
  primera y segunda presentación, edición con orden estable y modo normal sin consolidar.
- Las tres cancelaciones de RF-11 conservan exactamente el estado previo correspondiente.
- La validación acepta la variedad por defecto única y rechaza la exención en un estado mixto.
- La suite completa queda verde, incluida la regresión preexistente de validación antes de
  subir imágenes o llamar a la RPC.
- La nueva migración se aplica y `publish_product` acepta una variedad con nombre vacío,
  garantizando una sola por producto.
- La web pública muestra el producto solo con su nombre.

## Dudas abiertas
- Ninguna. Decisiones confirmadas con el usuario: nombre vacío y descripción nula en la
  variedad por defecto (requiere migración); una sola por producto; marca local `isDefault`
  sin persistir; listado directo solo en este flujo; corrección de la regresión previa incluida.
