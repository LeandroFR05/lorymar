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

// Crea una categoría con el nombre normalizado y devuelve la fila guardada.
export async function insertCategory(client, name) {
  if (!client || typeof client.from !== 'function') {
    throw new Error('No se pudo crear la categoría: falta el cliente de base de datos.')
  }

  const normalizedName = name.trim()
  if (!normalizedName) {
    throw new Error('Ingresá un nombre para la categoría.')
  }

  const { data, error } = await client
    .from('categories')
    .insert({ name: normalizedName })
    .select('name')
    .single()

  if (error) {
    if (error.code === '23505') {
      throw new Error('Ya existe una categoría con ese nombre.', { cause: error })
    }

    throw new Error(`No se pudo crear la categoría: ${error.message ?? 'error desconocido'}`, {
      cause: error,
    })
  }

  return data
}
