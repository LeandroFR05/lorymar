// Validación y mapeo del borrador local al payload JSON de publicación (RF-1, RF-2, RF-3, RNF-3).
// Son funciones puras: no mutan el borrador ni tocan los objetos File.

const DEFAULT_IMAGE_NAME = 'imagen'

// Recorta un texto y devuelve null cuando queda vacío o no es texto.
function normalizeText(value) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

// Convierte a número finito; devuelve null cuando el valor no sirve.
function toFiniteNumber(value) {
  if (value === '' || value === null || value === undefined) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

// Convierte a entero finito; devuelve null cuando el valor no sirve.
function toInteger(value) {
  const parsed = toFiniteNumber(value)
  return parsed === null ? null : Math.trunc(parsed)
}


// Verifica que el borrador tenga la estructura mínima para publicar. Manejo de errores.
export function validatePublicationDraft(draft) {
  if (!draft || typeof draft !== 'object') {
    throw new Error('No hay datos del producto para publicar.')
  }

  if (!normalizeText(draft.category)) {
    throw new Error('Elegí una categoría para el producto.')
  }

  if (!normalizeText(draft.name)) {
    throw new Error('Ingresá el nombre del producto.')
  }

  if (!normalizeText(draft.description)) {
    throw new Error('Ingresá la descripción del producto.')
  }

  if (!Array.isArray(draft.varieties) || draft.varieties.length === 0) {
    throw new Error('Agregá al menos una variedad al producto.')
  }

  // La exención de nombre y descripción solo aplica a la variedad por defecto cuando es la única.
  const isSoleDefault = draft.varieties.length === 1 && draft.varieties[0]?.isDefault === true

  draft.varieties.forEach((variety, varietyIndex) => {
    const varietyNumber = varietyIndex + 1

    if (!variety || typeof variety !== 'object') {
      throw new Error(`La variedad ${varietyNumber} no es válida.`)
    }

    if (!isSoleDefault && !normalizeText(variety.name)) {
      throw new Error(`Ingresá el nombre de la variedad ${varietyNumber}.`)
    }

    if (!isSoleDefault && !normalizeText(variety.description)) {
      throw new Error(`Ingresá la descripción de la variedad ${varietyNumber}.`)
    }

    if (!Array.isArray(variety.presentations) || variety.presentations.length === 0) {
      throw new Error(`Agregá al menos una presentación a la variedad ${varietyNumber}.`)
    }

    variety.presentations.forEach((presentation, presentationIndex) => {
      const position = presentationIndex + 1

      if (!presentation || typeof presentation !== 'object') {
        throw new Error(`La presentación ${position} de la variedad ${varietyNumber} no es válida.`)
      }

      if (!normalizeText(presentation.description)) {
        throw new Error(
          `Ingresá la descripción de la presentación ${position} de la variedad ${varietyNumber}.`,
        )
      }

      if (toFiniteNumber(presentation.weight) === null) {
        throw new Error(
          `Ingresá el peso de la presentación ${position} de la variedad ${varietyNumber}.`,
        )
      }

      if (!normalizeText(presentation.unit)) {
        throw new Error(
          `Ingresá la unidad de la presentación ${position} de la variedad ${varietyNumber}.`,
        )
      }

      if (toFiniteNumber(presentation.price) === null) {
        throw new Error(
          `Ingresá el precio de la presentación ${position} de la variedad ${varietyNumber}.`,
        )
      }

      if (toInteger(presentation.stock) === null) {
        throw new Error(
          `Ingresá el stock de la presentación ${position} de la variedad ${varietyNumber}.`,
        )
      }
    })
  })
}



// Mapea el borrador al payload de la RPC sin mutarlo ni serializar los archivos.
export function buildPublicationPayload(draft, storagePaths = {}) {
  const paths = storagePaths && typeof storagePaths === 'object' ? storagePaths : {}

  return {
    name: normalizeText(draft?.name),
    description: normalizeText(draft?.description),
    category_name: normalizeText(draft?.category),
    varieties: (Array.isArray(draft?.varieties) ? draft.varieties : []).map((variety) => ({
      name: normalizeText(variety?.name),
      description: normalizeText(variety?.description),
      presentations: (Array.isArray(variety?.presentations) ? variety.presentations : []).map(
        (presentation) => ({
          description: normalizeText(presentation?.description),
          weight: toFiniteNumber(presentation?.weight),
          unit: normalizeText(presentation?.unit),
          price: toFiniteNumber(presentation?.price),
          stock: toInteger(presentation?.stock),
          tag: normalizeText(presentation?.tag),
          aroma_name: normalizeText(presentation?.aroma),
          storage_path: resolveStoragePath(presentation, paths),
        }),
      ),
    })),
  }
}

// draft.name  // Puede dar error si draft es null o undefined
// draft?.name // Devuelve undefined en ese caso

// Devuelve la ruta ya subida de la presentación, o null si no tiene imagen o no está en el mapa.
function resolveStoragePath(presentation, paths) {
  const image = presentation?.image
  if (!image) return null

  const id = presentation?.id
  if (id === undefined || id === null) return null

  const path = paths[id]
  return typeof path === 'string' && path.length > 0 ? path : null
}

// Arma la ruta única de la imagen en Storage: <publicacion>/<presentacion>/<nombre-sanitizado>.
export function buildImagePath(publicationId, presentationId, fileName) {
  const publication = sanitizeSegment(publicationId, 'publicacion')
  const presentation = sanitizeSegment(presentationId, 'presentacion')
  const file = sanitizeFileName(fileName)

  return `${publication}/${presentation}/${file}`
}

// Limpia un segmento de ruta quitando separadores y recorrido de directorios.
function sanitizeSegment(value, fallback) {
  const normalized = normalizeText(value)
  if (!normalized) return fallback

  // Reemplaza separadores y cualquier indicación de recorrido de directorios.
  const cleaned = normalized
    .replace(/[\\/]+/g, '-')
    .replace(/\.{2,}/g, '')
    .replace(/[^A-Za-z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+/, '')
    .replace(/[.-]+$/, '')

  return cleaned.length > 0 ? cleaned : fallback
}

// Limpia el nombre del archivo conservando la extensión cuando es utilizable.
function sanitizeFileName(fileName) {
  const normalized = normalizeText(fileName)
  if (!normalized) return DEFAULT_IMAGE_NAME

  // Se aplana la ruta: los separadores pasan a guiones y el recorrido se elimina.
  const flattened = normalized
    .split(/[\\/]+/)
    .filter((segment) => segment.length > 0 && !/^\.+$/.test(segment))
    .join('-')
    .replace(/\.{2,}/g, '')

  if (!flattened) return DEFAULT_IMAGE_NAME

  // Separa nombre y extensión para poder limpiar el nombre sin tocar la extensión.
  const match = flattened.match(/^(.+?)(\.[A-Za-z0-9]{1,5})$/)
  const rawName = match ? match[1] : flattened
  const rawExtension = match ? match[2].slice(1) : ''

  const cleanedName = rawName
    .replace(/[^A-Za-z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+/, '')
    .replace(/[.-]+$/, '')

  if (!cleanedName) return DEFAULT_IMAGE_NAME
  if (!rawExtension) return cleanedName

  return `${cleanedName}.${rawExtension}`
}
