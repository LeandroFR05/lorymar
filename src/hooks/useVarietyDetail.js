import { useEffect, useState } from 'react'
import { buildVarietyDetail } from '../utils/varietyDetailMapper.js'
import { fetchVarietyDetail } from '../utils/varietyQuery.js'
import { supabase } from '../utils/supabaseClient.js'

// Estado de la lectura de una variedad: 'loading' | 'ready' | 'notfound' | 'error'.
const LOADING_STATUS = 'loading'
const READY_STATUS = 'ready'
const NOT_FOUND_STATUS = 'notfound'
const ERROR_STATUS = 'error'
const IMAGE_BUCKET = 'product-images'

function getPublicImageUrl(storagePath) {
  return supabase.storage.from(IMAGE_BUCKET).getPublicUrl(storagePath).data.publicUrl
}

// Hook propio que lee la variedad de la URL con su producto y presentaciones en una sola
// petición y devuelve el modelo que consume la vista de detalle.
export function useVarietyDetail(productId, varietyId) {
  
  const [result, setResult] = useState(null) // Cada lectura guarda su resultado junto a la petición que lo originó.
  const [attempt, setAttempt] = useState(0) // El reintento incrementa el contador para repetir el efecto con los mismos ids.

  const requestId = `${productId}/${varietyId}#${attempt}` // Identificador de la petición vigente: cambia con cualquiera de los dos ids o con el reintento.

  useEffect(() => {
    // Ignora la respuesta de una petición anterior (cambio de ids, reintento o desmontaje).
    let stale = false

    fetchVarietyDetail(supabase, varietyId, productId).then(
      // Variedad encontrada (o no encontrada: null) según validez, visibilidad y coherencia.
      (found) => {
        if (stale) return
        // La fila cruda se convierte en el modelo de la vista; sin fila, "no encontrado".
        setResult({
          requestId,
          detail: found ? buildVarietyDetail(found, getPublicImageUrl) : null,
        })
      },
      // Error de lectura: se muestra con reintento.
      (loadError) => {
        if (stale) return
        setResult({ requestId, error: loadError })
      },
    )

    return () => {
      stale = true
    }
  }, [productId, varietyId, attempt])


  // Estado derivado en el render: un resultado de otra petición (ids o reintento
  // anteriores) equivale a "cargando" mientras llega la respuesta vigente.
  const isCurrent = result?.requestId === requestId
  const status = !isCurrent
    ? LOADING_STATUS
    : result.error
      ? ERROR_STATUS
      : result.detail
        ? READY_STATUS
        : NOT_FOUND_STATUS


  // Repite la lectura: con solo cambiar el contador, el estado vuelve a "cargando".
  const retry = () => setAttempt((n) => n + 1)


  return {
    status,
    detail: isCurrent ? (result.detail ?? null) : null,
    error: isCurrent ? (result.error ?? null) : null,
    retry,
  }
}
