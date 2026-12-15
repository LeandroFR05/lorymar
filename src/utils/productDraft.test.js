import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  addPresentation,
  addVariety,
  getOrCreateDefaultVariety,
  getVarietyImage,
  removeDirectPresentation,
  removePresentation,
  removeVariety,
  savePresentationToDraft,
  updatePresentation,
  upsertVariety,
} from './productDraft.js'

const presentation = (id, image = null) => ({ id, image })
const variety = (id, presentations = []) => ({ id, presentations })

// Variedad por defecto del flujo directo: sin nombre, descripción nula y marca local.
const defaultVariety = (id, presentations = []) => ({
  id,
  name: '',
  description: null,
  presentations,
  isDefault: true,
})

// Producto con los datos del formulario y sus variedades.
const product = (varieties = []) => ({
  name: 'Sérum de Rosa',
  description: 'Sérum regenerador',
  category: 'Rostro',
  varieties,
})

describe('productDraft', () => {
  it('agrega presentaciones sin mutar la variedad original', () => {
    const original = variety('variedad-1')
    const firstPresentation = presentation('presentacion-1')

    const updated = addPresentation(original, firstPresentation)

    assert.deepEqual(original.presentations, [])
    assert.deepEqual(updated.presentations, [firstPresentation])
  })

  it('reemplaza la presentación editada sin cambiar el orden ni mutar el original', () => {
    const original = variety('variedad-1', [presentation('a'), presentation('b')])
    const edited = { ...presentation('a'), description: 'Nueva descripción' }

    const updated = updatePresentation(original, edited)

    assert.deepEqual(updated.presentations.map(({ id }) => id), ['a', 'b'])
    assert.equal(updated.presentations[0].description, 'Nueva descripción')
    assert.equal(original.presentations[0].description, undefined)
  })

  it('elimina solo la presentación indicada', () => {
    const original = variety('variedad-1', [presentation('a'), presentation('b')])

    const updated = removePresentation(original, 'a')

    assert.deepEqual(updated.presentations.map(({ id }) => id), ['b'])
    assert.deepEqual(original.presentations.map(({ id }) => id), ['a', 'b'])
  })

  it('agrega y elimina variedades del producto', () => {
    const emptyProduct = { varieties: [] }
    const firstVariety = variety('a')
    const secondVariety = variety('b')
    const withVarieties = addVariety(addVariety(emptyProduct, firstVariety), secondVariety)

    const updated = removeVariety(withVarieties, 'a')

    assert.deepEqual(updated.varieties, [secondVariety])
    assert.deepEqual(withVarieties.varieties, [firstVariety, secondVariety])
  })

  it('usa la primera imagen disponible entre las presentaciones', () => {
    const firstImage = { name: 'primera.jpg' }
    const secondImage = { name: 'segunda.jpg' }
    const item = variety('variedad-1', [
      presentation('a'),
      presentation('b', firstImage),
      presentation('c', secondImage),
    ])

    assert.equal(getVarietyImage(item), firstImage)
  })

  it('devuelve null si ninguna presentación tiene imagen', () => {
    assert.equal(getVarietyImage(variety('variedad-1', [presentation('a')])), null)
  })

  it('crea una variedad por defecto sin nombre ni descripción cuando el producto no tiene una', () => {
    const original = product()

    const created = getOrCreateDefaultVariety(original)

    assert.equal(created.isDefault, true)
    assert.equal(created.name, '')
    assert.equal(created.description, null)
    assert.deepEqual(created.presentations, [])
    assert.equal(typeof created.id, 'string')
    assert.ok(created.id.length > 0)
    assert.deepEqual(original.varieties, [])
  })

  it('reutiliza la variedad por defecto existente conservando su id y sus presentaciones', () => {
    const original = product([
      variety('normal', [presentation('a')]),
      defaultVariety('por-defecto', [presentation('b'), presentation('c')]),
    ])

    const reused = getOrCreateDefaultVariety(original)

    assert.equal(reused.id, 'por-defecto')
    assert.deepEqual(reused.presentations.map(({ id }) => id), ['b', 'c'])
    assert.deepEqual(original.varieties.map(({ id }) => id), ['normal', 'por-defecto'])
  })

  it('crea una variedad por defecto nueva cuando el producto solo tiene variedades normales', () => {
    const original = product([variety('normal', [presentation('a')])])

    const created = getOrCreateDefaultVariety(original)

    assert.equal(created.isDefault, true)
    assert.notEqual(created.id, 'normal')
    assert.deepEqual(created.presentations, [])
    assert.deepEqual(original.varieties.map(({ id }) => id), ['normal'])
  })

  it('agrega la variedad cuando su id todavía no está en el producto', () => {
    const original = product([variety('a')])
    const added = defaultVariety('b', [presentation('x')])

    const updated = upsertVariety(original, added)

    assert.deepEqual(updated.varieties.map(({ id }) => id), ['a', 'b'])
    assert.deepEqual(original.varieties.map(({ id }) => id), ['a'])
  })

  it('reemplaza la variedad existente en su misma posición sin mutar el producto', () => {
    const original = product([variety('a'), variety('b'), variety('c')])
    const edited = defaultVariety('b', [presentation('x')])

    const updated = upsertVariety(original, edited)

    assert.deepEqual(updated.varieties.map(({ id }) => id), ['a', 'b', 'c'])
    assert.deepEqual(updated.varieties[1], edited)
    assert.deepEqual(original.varieties[1].presentations, [])
  })

  it('consolida la primera presentación directa y cierra la variedad activa', () => {
    const original = product()
    const activeVariety = getOrCreateDefaultVariety(original)
    const firstPresentation = presentation('presentacion-1')

    const result = savePresentationToDraft(original, activeVariety, firstPresentation)

    assert.equal(result.activeVariety, null)
    assert.equal(result.product.varieties.length, 1)
    assert.equal(result.product.varieties[0].id, activeVariety.id)
    assert.equal(result.product.varieties[0].isDefault, true)
    assert.equal(result.product.varieties[0].name, '')
    assert.equal(result.product.varieties[0].description, null)
    assert.deepEqual(result.product.varieties[0].presentations, [firstPresentation])
    assert.equal(result.product.name, 'Sérum de Rosa')
    assert.equal(result.product.description, 'Sérum regenerador')
    assert.equal(result.product.category, 'Rostro')
    assert.deepEqual(original.varieties, [])
    assert.deepEqual(activeVariety.presentations, [])
  })

  it('agrega la segunda presentación directa sin perder la primera ni duplicar la variedad', () => {
    const original = product()
    const first = savePresentationToDraft(
      original,
      getOrCreateDefaultVariety(original),
      presentation('a'),
    )

    const second = savePresentationToDraft(
      first.product,
      getOrCreateDefaultVariety(first.product),
      presentation('b'),
    )

    assert.equal(second.activeVariety, null)
    assert.equal(second.product.varieties.length, 1)
    assert.deepEqual(second.product.varieties[0].presentations.map(({ id }) => id), ['a', 'b'])
    assert.deepEqual(first.product.varieties[0].presentations.map(({ id }) => id), ['a'])
  })

  it('reemplaza la presentación directa editada conservando el orden y sin duplicarla', () => {
    const original = product([
      defaultVariety('por-defecto', [presentation('a'), presentation('b'), presentation('c')]),
    ])
    const activeVariety = getOrCreateDefaultVariety(original)
    const edited = { ...presentation('b'), description: 'Descripción editada' }

    const result = savePresentationToDraft(original, activeVariety, edited)

    assert.equal(result.activeVariety, null)
    assert.equal(result.product.varieties.length, 1)
    const presentations = result.product.varieties[0].presentations
    assert.deepEqual(presentations.map(({ id }) => id), ['a', 'b', 'c'])
    assert.equal(presentations[1].description, 'Descripción editada')
    assert.equal(original.varieties[0].presentations[1].description, undefined)
    assert.deepEqual(original.varieties[0].presentations.map(({ id }) => id), ['a', 'b', 'c'])
  })

  it('en modo normal devuelve la variedad activa actualizada sin consolidar el producto', () => {
    const original = product([variety('normal')])
    const activeVariety = variety('nueva')
    const newPresentation = presentation('a')

    const result = savePresentationToDraft(original, activeVariety, newPresentation)

    assert.equal(result.product, original)
    assert.deepEqual(result.activeVariety.presentations, [newPresentation])
    assert.deepEqual(activeVariety.presentations, [])
    assert.deepEqual(original.varieties.map(({ id }) => id), ['normal'])
  })

  it('en modo normal reemplaza la presentación editada sin consolidar el producto', () => {
    const original = product([variety('normal')])
    const activeVariety = variety('nueva', [presentation('a'), presentation('b')])
    const edited = { ...presentation('a'), description: 'Descripción editada' }

    const result = savePresentationToDraft(original, activeVariety, edited)

    assert.equal(result.product, original)
    assert.deepEqual(result.activeVariety.presentations.map(({ id }) => id), ['a', 'b'])
    assert.equal(result.activeVariety.presentations[0].description, 'Descripción editada')
    assert.equal(activeVariety.presentations[0].description, undefined)
  })

  it('sin variedad activa devuelve el producto y la variedad sin cambios', () => {
    const original = product()

    const result = savePresentationToDraft(original, null, presentation('a'))

    assert.equal(result.product, original)
    assert.equal(result.activeVariety, null)
    assert.deepEqual(original.varieties, [])
  })

  it('elimina una presentación directa conservando las demás y la variedad por defecto', () => {
    const original = product([
      defaultVariety('por-defecto', [presentation('a'), presentation('b')]),
    ])

    const updated = removeDirectPresentation(original, 'a')

    assert.equal(updated.varieties.length, 1)
    assert.equal(updated.varieties[0].id, 'por-defecto')
    assert.equal(updated.varieties[0].isDefault, true)
    assert.deepEqual(updated.varieties[0].presentations.map(({ id }) => id), ['b'])
    assert.deepEqual(original.varieties[0].presentations.map(({ id }) => id), ['a', 'b'])
  })

  it('elimina la variedad por defecto al borrar la última presentación y preserva los datos del producto', () => {
    const original = product([defaultVariety('por-defecto', [presentation('a')])])

    const updated = removeDirectPresentation(original, 'a')

    assert.deepEqual(updated.varieties, [])
    assert.equal(updated.name, 'Sérum de Rosa')
    assert.equal(updated.description, 'Sérum regenerador')
    assert.equal(updated.category, 'Rostro')
    assert.deepEqual(original.varieties.map(({ id }) => id), ['por-defecto'])
  })

  it('no muta el producto original ni comparte arreglos modificados', () => {
    const original = product([
      defaultVariety('por-defecto', [presentation('a'), presentation('b')]),
    ])
    const originalPresentations = original.varieties[0].presentations

    const updated = removeDirectPresentation(original, 'a')

    assert.deepEqual(original.varieties[0].presentations, [presentation('a'), presentation('b')])
    assert.notEqual(updated.varieties, original.varieties)
    assert.notEqual(updated.varieties[0].presentations, originalPresentations)
  })

  it('devuelve el producto sin cambios cuando la presentación no está en la variedad por defecto', () => {
    const original = product([defaultVariety('por-defecto', [presentation('a')])])

    const updated = removeDirectPresentation(original, 'inexistente')

    assert.equal(updated, original)
  })

  it('devuelve el producto sin cambios cuando no tiene variedad por defecto', () => {
    const original = product([variety('normal', [presentation('a')])])

    const updated = removeDirectPresentation(original, 'a')

    assert.equal(updated, original)
    assert.deepEqual(original.varieties[0].presentations.map(({ id }) => id), ['a'])
  })

  it('en un producto mixto elimina la presentación directa sin tocar las variedades normales', () => {
    const original = product([
      variety('normal', [presentation('a')]),
      defaultVariety('por-defecto', [presentation('b'), presentation('c')]),
    ])

    const updated = removeDirectPresentation(original, 'b')

    assert.deepEqual(updated.varieties.map(({ id }) => id), ['normal', 'por-defecto'])
    assert.deepEqual(updated.varieties[0].presentations.map(({ id }) => id), ['a'])
    assert.deepEqual(updated.varieties[1].presentations.map(({ id }) => id), ['c'])
    assert.deepEqual(original.varieties[1].presentations.map(({ id }) => id), ['b', 'c'])
  })

  it('en un producto mixto quita solo la variedad por defecto cuando queda sin presentaciones', () => {
    const original = product([
      variety('normal', [presentation('a')]),
      defaultVariety('por-defecto', [presentation('b')]),
    ])

    const updated = removeDirectPresentation(original, 'b')

    assert.deepEqual(updated.varieties.map(({ id }) => id), ['normal'])
    assert.deepEqual(updated.varieties[0].presentations.map(({ id }) => id), ['a'])
    assert.deepEqual(original.varieties.map(({ id }) => id), ['normal', 'por-defecto'])
  })
})
