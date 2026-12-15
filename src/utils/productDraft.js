// Crea valores independientes para que cada alta empiece con un formulario limpio.
export function createEmptyProduct() {
  return {
    name: '',
    description: '',
    category: '',
    varieties: [],
  }
}

export function createEmptyVariety() {
  return {
    id: crypto.randomUUID(),
    name: '',
    description: '',
    presentations: [],
  }
}

export function createEmptyPresentation() {
  return {
    id: crypto.randomUUID(),
    description: '',
    weight: '',
    unit: '',
    price: '',
    stock: '',
    tag: '',
    aroma: '',
    image: null,
  }
}

// Las operaciones son inmutables: las vistas anteriores nunca comparten arreglos modificados.
export function addPresentation(variety, presentation) {
  return {
    ...variety,
    presentations: [...variety.presentations, presentation],
  }
}

// Reemplaza la presentación con el mismo id y conserva el orden del arreglo.
export function updatePresentation(variety, presentation) {
  return {
    ...variety,
    presentations: variety.presentations.map((item) => (
      item.id === presentation.id ? presentation : item
    )),
  }
}

export function removePresentation(variety, presentationId) {
  return {
    ...variety,
    presentations: variety.presentations.filter(({ id }) => id !== presentationId), // Filtra las presentaciones que no contengan el id que queremos eliminar.
  }
}

export function addVariety(product, variety) {
  return {
    ...product,
    varieties: [...product.varieties, variety],
  }
}

export function updatingVariety(product, variety) {
  return {
    ...product,
    varieties: product.varieties.map((item) => (
      item.id === variety.id ? variety : item
    )),
  }
}

export function removeVariety(product, varietyId) {
  return {
    ...product,
    varieties: product.varieties.filter(({ id }) => id !== varietyId),
  }
}

// Devuelve la variedad por defecto ya consolidada o crea una nueva sin nombre ni descripción.
export function getOrCreateDefaultVariety(product) {
  const existing = product.varieties.find((variety) => variety?.isDefault === true)
  if (existing) return existing // Si ya existe una variedad por defecto, la reutiliza para no perder las presentaciones ya agregadas.

  return {
    id: crypto.randomUUID(),
    name: '',
    description: null,
    presentations: [],
    isDefault: true,
  }
}

// Agrega la variedad al producto o la reemplaza en su misma posición si ya está por id.
export function upsertVariety(product, variety) {
  const isSaved = product.varieties.some(({ id }) => id === variety.id)
  return isSaved ? updatingVariety(product, variety) : addVariety(product, variety)
}

// Transición completa de guardar una presentación: la variedad actualizada se calcula antes
// de cualquier despacho. En el flujo directo se consolida en el producto y se cierra el editor.
export function savePresentationToDraft(product, activeVariety, presentation) {
  if (!activeVariety) return { product, activeVariety }

  const isSaved = activeVariety.presentations.some(({ id }) => id === presentation.id)
  const updated = isSaved
    ? updatePresentation(activeVariety, presentation) // Se actualiza
    : addPresentation(activeVariety, presentation) // Se agrega

  if (activeVariety.isDefault === true) {
    return { product: upsertVariety(product, updated), activeVariety: null }
  }

  return { product, activeVariety: updated }
}

// Quita una presentación de la variedad por defecto. Si queda sin presentaciones, elimina esa
// variedad del producto sin tocar los datos del producto.
export function removeDirectPresentation(product, presentationId) {
  const defaultVariety = product.varieties.find((variety) => variety?.isDefault === true)
  if (!defaultVariety) return product

  const isSaved = defaultVariety.presentations.some(({ id }) => id === presentationId)
  if (!isSaved) return product

  const updated = removePresentation(defaultVariety, presentationId)

  if (updated.presentations.length > 0) return upsertVariety(product, updated)

  return removeVariety(product, defaultVariety.id)
}

// Una variedad todavía no tiene imagen propia: representa la primera presentación que sí la tenga.
export function getVarietyImage(variety) {
  return variety.presentations.find(({ image }) => image)?.image ?? null
}
