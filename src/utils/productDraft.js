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

// Una variedad todavía no tiene imagen propia: representa la primera presentación que sí la tenga.
export function getVarietyImage(variety) {
  return variety.presentations.find(({ image }) => image)?.image ?? null
}
