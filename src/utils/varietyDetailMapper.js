import { getCategoryColor } from './categoryColor.js'
import { comparePresentations, pickRepresentativePresentation } from './representativePresentation.js'

// Construcción del modelo de la página de detalle de una variedad: textos del producto y
// de la variedad, color de la categoría, presentaciones visibles ordenadas por precio y la
// imagen principal de cada una. El resolver convierte las rutas de Storage en URLs públicas
// sin acoplar el mapper al cliente Supabase, igual que en el catálogo.

// Texto visible: recorta y devuelve null cuando no es texto o queda vacío.
function cleanText(value) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

// Etiqueta de una presentación: "100 g", "1 unidad". Sin peso ni unidad usa la descripción.
function presentationLabel(presentation) {
  const parts = []
  if (Number.isFinite(presentation.weight) && presentation.weight > 0) {
    parts.push(String(presentation.weight))
  }
  const unit = cleanText(presentation.unit)
  if (unit) parts.push(unit)

  return parts.length > 0 ? parts.join(' ') : cleanText(presentation.description)
}

// Etiquetas del selector. Si dos presentaciones comparten etiqueta, les suma el aroma (o la
// descripción) para que no haya botones idénticos.
function buildLabels(presentations) {
  const labels = presentations.map((item) => presentationLabel(item) ?? 'Presentación')
  const repeated = new Set(labels.filter((label, index) => labels.indexOf(label) !== index))

  return labels.map((label, index) => {
    if (!repeated.has(label)) return label
    const extra = presentations[index].aroma ?? presentations[index].description
    return extra ? `${label} · ${extra}` : label
  })
}

// Imagen principal de una presentación: la marcada como principal o, si no, la primera.
function pickMainPicture(pictures) {
  if (!Array.isArray(pictures)) return null
  const withPath = pictures.filter((picture) => cleanText(picture?.storage_path))
  return withPath.find((picture) => picture.is_main === true) ?? withPath[0] ?? null
}

// Devuelve el modelo de la variedad o null cuando no hay fila. La fila ya llega validada por
// `fetchVarietyDetail` (variedad, producto y categoría visibles); acá solo se normaliza.
export function buildVarietyDetail(row, getPublicImageUrl) {
  if (!row || typeof row !== 'object') return null

  const product = row.products ?? {}
  const categoryName = cleanText(product.categories?.name) ?? ''
  const canResolve = typeof getPublicImageUrl === 'function'

  // Solo las presentaciones visibles; los campos numéricos llegan como texto desde PostgREST.
  const presentations = (Array.isArray(row.presentations) ? row.presentations : [])
    .filter((item) => item != null && item.deleted_at == null)
    .map((item) => ({
      id: Number(item.id),
      price: Number(item.price),
      weight: Number(item.weight),
      unit: item.unit,
      tag: cleanText(item.tag),
      aroma: cleanText(item.aromas?.name),
      description: cleanText(item.description),
      pictures: item.pictures,
    }))
    .sort(comparePresentations)

  const labels = buildLabels(presentations)

  return {
    productName: cleanText(product.name) ?? '',
    varietyName: cleanText(row.name) ?? '',
    categoryName,
    color: getCategoryColor(categoryName),
    productDescription: cleanText(product.description),
    varietyDescription: cleanText(row.description),
    presentations: presentations.map((item, index) => {
      const picture = pickMainPicture(item.pictures)
      return {
        id: item.id,
        label: labels[index],
        price: item.price,
        tag: item.tag,
        aroma: item.aroma,
        description: item.description,
        image: picture && canResolve ? getPublicImageUrl(picture.storage_path) : null,
      }
    }),
    // Presentación elegida al abrir la página: la representativa (la más barata con precio).
    defaultPresentationId: pickRepresentativePresentation(presentations)?.id ?? null,
  }
}
