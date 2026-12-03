// Lee los nombres de categoría que alimentan el selector del alta de productos.
export async function fetchCategories(client) {
  if (!client || typeof client.from !== 'function') {
    throw new Error('No se pudieron cargar las categorías: falta el cliente de base de datos.')
  }

  const { data, error } = await client.from('categories').select('name').order('name')

  if (error) {
    throw new Error(`No se pudieron cargar las categorías: ${error.message ?? 'error desconocido'}`, {
      cause: error,
    })
  }

  return Array.isArray(data) ? data : []
}
