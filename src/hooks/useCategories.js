import { useEffect, useState } from 'react'
import { fetchCategories } from '../utils/categoryQuery.js'
import { supabase } from '../utils/supabaseClient.js'

// Carga las categorías una sola vez y evita actualizar estado después del desmontaje.
export function useCategories() {
  const [categories, setCategories] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let isMounted = true

    fetchCategories(supabase).then(
      (rows) => {
        if (!isMounted) return
        setCategories(rows)
        setIsLoading(false)
      },
      () => {
        if (!isMounted) return
        setError('No se pudieron cargar las categorías. Recargá la página para reintentar.')
        setIsLoading(false)
      },
    )

    return () => {
      isMounted = false
    }
  }, [])

  return { categories, isLoading, error }
}
