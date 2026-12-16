// Consulta de una variedad del catálogo público para la página de detalle.
// La raíz es `varieties` (como el catálogo): una fila es la variedad clickeada y trae
// su producto con la categoría y todas sus presentaciones con aroma e imágenes.
// Se piden solo columnas que las políticas RLS permiten leer y que la página usa;
// el stock no se pide porque la compra sigue deshabilitada (RF-31).

export const VARIETY_DETAIL_SELECT = [
  'id, name, description, deleted_at',
  'products (id, name, description, deleted_at, categories (id, name))',
  'presentations (id, description, price, weight, unit, tag, deleted_at, aromas (name), pictures (id, storage_path, is_main))',
].join(', ')

// Los parámetros de ruta llegan como texto: devuelve el entero positivo o null.
function parseId(value) {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

// Lee la variedad pedida con su producto y sus presentaciones en una sola petición y
// devuelve la fila recibida. Si algún id de la URL no es válido, la variedad no existe
// o no es visible, o no pertenece al producto de la URL, devuelve null: no es un fallo
// de lectura, la tienda lo trata como "no encontrado".
export async function fetchVarietyDetail(client, varietyId, productId) {
  if (!client || typeof client.from !== 'function') {
    throw new Error('No se pudo leer el producto: falta el cliente de base de datos.')
  }

  // Se validan ambos ids antes de tocar la base.
  const variety = parseId(varietyId)
  const product = parseId(productId)
  if (variety == null || product == null) {
    return null
  }

  const { data, error } = await client
    .from('varieties')
    .select(VARIETY_DETAIL_SELECT)
    .eq('id', variety)
    .maybeSingle() // acepta 0 o 1 fila

  if (error) {
    throw new Error(
      `No se pudo leer el producto desde la base de datos: ${error.message ?? 'error desconocido'}`,
      { cause: error },
    )
  }

  // Segunda barrera de visibilidad: RLS oculta las bajas al rol anónimo, pero la
  // sesión de admin puede leerlas; la página pública no depende de la sesión activa.
  if (!data || data.deleted_at != null) return null

  // Cascada: variedad sin producto visible no tiene página.
  const productRow = data.products
  if (!productRow || productRow.deleted_at != null) return null

  // La URL nombra el producto: si la variedad no pertenece a él, la ruta no es válida.
  if (Number(productRow.id) !== product) return null

  // Sin categoría no hay página: mismo criterio de visibilidad que el catálogo.
  const category = productRow.categories
  if (!category || category.id == null || !category.name) return null

  // Fila de la variedad con producto, categoría y presentaciones (relaciones anidadas).
  return data
}
