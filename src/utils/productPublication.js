// Orquestación de la publicación de un producto: subida de imágenes a Storage
// y una única llamada RPC transaccional (RF-1, RF-4, RF-5, RF-9, RF-11, RNF-3).
// El cliente de Supabase es inyectable para poder probar sin red ni credenciales.

import {
  buildImagePath,
  buildPublicationPayload,
  validatePublicationDraft,
} from './productPublicationPayload.js'

// Bucket público donde se guardan las imágenes de las presentaciones.
const IMAGE_BUCKET = 'product-images'

// Tiempo de caché de las imágenes servidas desde el bucket (un año en segundos).
const IMAGE_CACHE_CONTROL = '31536000'

// Nombre de la función RPC que inserta el agregado completo.
const PUBLISH_RPC = 'publish_product'

// Genera un UUID con la API disponible en el navegador y en Node moderno.
function defaultCreatePublicationId() {
  return globalThis.crypto.randomUUID()
}

// Extrae las presentaciones del borrador, tolerando estructuras incompletas.
function listPresentations(draft) {
  const varieties = Array.isArray(draft?.varieties) ? draft.varieties : []

  return varieties.flatMap((variety) =>
    Array.isArray(variety?.presentations) ? variety.presentations : [],
  )
}

// Sube la imagen de una presentación y devuelve la ruta donde quedó guardada.
async function uploadPresentationImage(client, publicationId, presentation) {
  const image = presentation.image
  const path = buildImagePath(publicationId, presentation.id, image.name)

  const { error } = await client.storage
    .from(IMAGE_BUCKET)
    .upload(path, image, {
      upsert: false,
      contentType: image.type,
      cacheControl: IMAGE_CACHE_CONTROL,
    })

  if (error) {
    throw new Error(
      `No se pudo subir la imagen de la presentación: ${error.message ?? 'error desconocido'}.`,
    )
  }

  return path
}

// Normaliza la respuesta de la RPC al identificador numérico del producto.
// Acepta un número directo o un objeto con la propiedad `id`.
function normalizeProductId(data) {
  if (typeof data === 'number') return data

  if (data && typeof data === 'object' && typeof data.id === 'number') {
    return data.id
  }

  throw new Error('La publicación no devolvió el identificador del producto.')
}



// Publica el agregado completo: valida, sube las imágenes y llama una sola vez a la RPC.
export async function publishProductAggregate(client, draft, { createPublicationId } = {}) {
  // Valida el borrador antes de generar IDs, tocar Storage o llamar a la RPC.
  validatePublicationDraft(draft)

  const generateId = typeof createPublicationId === 'function' ? createPublicationId : defaultCreatePublicationId
  const publicationId = generateId()

  // Sube primero todas las imágenes para no crear filas si alguna falla.
  const storagePaths = {}
  for (const presentation of listPresentations(draft)) {
    if (!presentation?.image) continue

    storagePaths[presentation.id] = await uploadPresentationImage(
      client,
      publicationId,
      presentation,
    )
  }

  const payload = buildPublicationPayload(draft, storagePaths)

  const { data, error } = await client.rpc(PUBLISH_RPC, { payload })

  if (error) {
    throw new Error(`No se pudo publicar el producto: ${error.message ?? 'error desconocido'}.`)
  }

  return normalizeProductId(data)
}
