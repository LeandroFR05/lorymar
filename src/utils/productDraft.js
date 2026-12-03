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

export function removePresentation(variety, presentationId) {
  return {
    ...variety,
    presentations: variety.presentations.filter(({ id }) => id !== presentationId),
  }
}

export function addVariety(product, variety) {
  return {
    ...product,
    varieties: [...product.varieties, variety],
  }
}

export function removeVariety(product, varietyId) {
  return {
    ...product,
    varieties: product.varieties.filter(({ id }) => id !== varietyId),
  }
}

// Una variedad todavía no tiene imagen propia: representa la primera presentación que sí la tenga.
export function getVarietyImage(variety) {
  return variety.presentations.find(({ image }) => image)?.image ?? null
}
