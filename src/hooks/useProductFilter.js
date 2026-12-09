import { useEffect } from 'react'
import { useSearchParams } from 'react-router'
import {
  ALL_CATEGORY,
  buildFilterOptions,
  resolveActiveCategory,
} from '../utils/categoryFilter.js'
import { normalizeText } from '../utils/text.js'



// Referencia estable para la lista vacía, usada mientras no hay catálogo.
const NO_CATEGORIES = []

// Mantiene la categoría activa del catálogo sincronizada con la URL (?categoria=Rostro)
// y devuelve las tarjetas visibles según el filtro (RF-21 a RF-25).
//
// `catalog` proviene de `useCatalog`: mientras no hay datos, el filtro queda oculto
// y el parámetro de la URL no se toca (RF-22, RF-24).
export function useProductFilter(catalog, status) {
  const [searchParams, setSearchParams] = useSearchParams()

  const categories = catalog?.categories ?? NO_CATEGORIES

  // "Todos" siempre primero y después las categorías visibles ordenadas (RF-21).
  const options = buildFilterOptions(categories)

  // El parámetro puede repetirse: vale el primer valor (RF-23).
  // getAll distingue "sin parámetro" de "parámetro presente pero vacío" (RF-22).
  const requestedParam = searchParams.getAll('categoria')

  const { activeCategory, shouldCleanParam } = resolveActiveCategory(
    requestedParam,
    categories,
  )

  // Si el parámetro está vacío o pide una categoría inexistente, se elimina de la URL
  // solo cuando el catálogo ya cargó con éxito; mientras carga o tras un error no se toca (RF-22).
  useEffect(() => {
    if (!shouldCleanParam) return
    if (status !== 'ready') return

    const next = new URLSearchParams(searchParams)
    next.delete('categoria')
    setSearchParams(next, { replace: true })
  }, [shouldCleanParam, status, searchParams, setSearchParams])

  // Cambia el filtro: "Todos" quita el parámetro y otra categoría guarda su nombre (RF-23).
  const setCategory = (category) => {
    const next = new URLSearchParams(searchParams)
    if (category === ALL_CATEGORY) {
      next.delete('categoria')
    } else {
      next.set('categoria', category)
    }
    setSearchParams(next, { replace: true })
  }

  // Tarjetas visibles: todas con "Todos" o las de la categoría activa (RF-6).
  const cards = catalog?.cards ?? []
  const visibleCards =
    activeCategory === ALL_CATEGORY
      ? cards
      : cards.filter(
          (card) =>
            normalizeText(card.category) === normalizeText(activeCategory),
        )

  return { options, activeCategory, setCategory, visibleCards }
}