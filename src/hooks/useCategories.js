import { useEffect, useState } from 'react'
import { fetchCategories, insertCategory } from '../utils/categoryQuery.js'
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

  // Guarda y suma la categoría al selector sin volver a consultar toda la tabla.
  const addCategory = async (name) => {
    const category = await insertCategory(supabase, name)
    setCategories((current) => [...current, category].sort((a, b) => a.name.localeCompare(b.name, 'es')))
    return category
  }

  return { categories, isLoading, error, addCategory }
}
