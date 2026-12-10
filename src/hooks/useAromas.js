import { useEffect, useState } from 'react'
import { fetchAromas, insertAroma } from '../utils/aromaQuery.js'
import { supabase } from '../utils/supabaseClient.js'

// Carga los aromas al abrir una presentación y evita actualizar estado después del desmontaje.
export function useAromas() {
  const [aromas, setAromas] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let isMounted = true

    fetchAromas(supabase).then(
      (rows) => {
        if (!isMounted) return
        setAromas(rows)
        setIsLoading(false)
      },
      () => {
        if (!isMounted) return
        setError('No se pudieron cargar los aromas. Recargá la página para reintentar.')
        setIsLoading(false)
      },
    )

    return () => {
      isMounted = false
    }
  }, [])

  // Guarda y suma el aroma al selector sin volver a consultar toda la tabla.
  const addAroma = async (name) => {
    const aroma = await insertAroma(supabase, name)
    setAromas((current) => [...current, aroma].sort((a, b) => a.name.localeCompare(b.name, 'es')))
    return aroma
  }

  return { aromas, isLoading, error, addAroma }
}
