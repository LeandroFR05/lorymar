// Lee los nombres de aroma que alimentan el selector del alta de presentaciones.
export async function fetchAromas(client) {
  if (!client || typeof client.from !== 'function') {
    throw new Error('No se pudieron cargar los aromas: falta el cliente de base de datos.')
  }

  const { data, error } = await client.from('aromas').select('name').order('name')

  if (error) {
    throw new Error(`No se pudieron cargar los aromas: ${error.message ?? 'error desconocido'}`, {
      cause: error,
    })
  }

  return Array.isArray(data) ? data : []
}

// Crea un aroma con el nombre normalizado y devuelve la fila guardada.
export async function insertAroma(client, name) {
  // Comprueba que el cliente de bd exista
  if (!client || typeof client.from !== 'function') {
    throw new Error('No se pudo crear el aroma: falta el cliente de base de datos.')
  }

  // Verifica que no haya espacios en blanco
  const normalizedName = name.trim()
  if (!normalizedName) {
    throw new Error('Ingresá un nombre para el aroma.')
  }

  // Acá hace la consulta a la bd
  const { data, error } = await client
    .from('aromas')
    .insert({ name: normalizedName })
    .select('name')
    .single()

  // Comprobación de errores
  if (error) {
    if (error.code === '23505') {
      throw new Error('Ya existe un aroma con ese nombre.', { cause: error })
    }

    throw new Error(`No se pudo crear el aroma: ${error.message ?? 'error desconocido'}`, {
      cause: error,
    })
  }

  // Devuelve la fila insertada
  return data
}
