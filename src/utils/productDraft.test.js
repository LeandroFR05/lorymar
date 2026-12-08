import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  addPresentation,
  addVariety,
  getVarietyImage,
  removePresentation,
  removeVariety,
  updatePresentation,
} from './productDraft.js'

const presentation = (id, image = null) => ({ id, image })
const variety = (id, presentations = []) => ({ id, presentations })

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
})
