import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildVarietyDetail } from './varietyDetailMapper.js'

// Resolver de imágenes de prueba: devuelve una URL ficticia con la ruta de Storage.
function fakeResolver(storagePath) {
  return `https://storage.test/${storagePath}`
}

// Fila de variedad con producto, categoría y una presentación (base demo: Champú Sólido de Romero).
function createRow() {
  return {
    id: 14,
    name: 'Cabello graso',
    description: 'Fórmula para cuero cabelludo graso.',
    deleted_at: null,
    products: {
      id: 6,
      name: 'Champú Sólido de Romero',
      description: 'Champú sólido de romero.',
      deleted_at: null,
      categories: { id: 2, name: 'Cabello' },
    },
    presentations: [
      {
        id: 3,
        description: 'Barrita',
        price: '8900.00',
        weight: '100.00',
        unit: 'g',
        tag: null,
        deleted_at: null,
        aromas: null,
        pictures: [],
      },
    ],
  }
}

// Pruebas del modelo de la página de detalle de una variedad.
describe('varietyDetailMapper', () => {
  describe('buildVarietyDetail', () => {
    it('devuelve null cuando no hay fila', () => {
      assert.equal(buildVarietyDetail(null, fakeResolver), null)
      assert.equal(buildVarietyDetail(undefined, fakeResolver), null)
      assert.equal(buildVarietyDetail('fila', fakeResolver), null)
    })

    it('expone los textos de producto, variedad y categoría con el color de la categoría', () => {
      const detail = buildVarietyDetail(createRow(), fakeResolver)

      assert.equal(detail.productName, 'Champú Sólido de Romero')
      assert.equal(detail.varietyName, 'Cabello graso')
      assert.equal(detail.categoryName, 'Cabello')
      assert.equal(detail.color, '#bccbb0')
      assert.equal(detail.productDescription, 'Champú sólido de romero.')
      assert.equal(detail.varietyDescription, 'Fórmula para cuero cabelludo graso.')
    })

    it('ordena las presentaciones por precio y elige como inicial la representativa', () => {
      const row = createRow()
      row.presentations = [
        { id: 3, price: '24900.00', weight: '100.00', unit: 'g', tag: null, deleted_at: null },
        { id: 4, price: '15900.00', weight: '50.00', unit: 'g', tag: 'Nuevo', deleted_at: null },
        { id: 1, price: '0.00', weight: '5.00', unit: 'ml', tag: null, deleted_at: null },
      ]

      const detail = buildVarietyDetail(row, fakeResolver)

      assert.deepEqual(
        detail.presentations.map((item) => item.id),
        [1, 4, 3],
      )
      // La representativa es la más barata con precio mayor que cero, no la muestra sin costo.
      assert.equal(detail.defaultPresentationId, 4)
    })

    it('descarta presentaciones dadas de baja', () => {
      const row = createRow()
      row.presentations.push({
        id: 9,
        price: '100.00',
        weight: '10.00',
        unit: 'g',
        tag: 'Oferta',
        deleted_at: '2026-01-01T00:00:00Z',
      })

      const detail = buildVarietyDetail(row, fakeResolver)

      assert.deepEqual(
        detail.presentations.map((item) => item.id),
        [3],
      )
    })

    it('arma la etiqueta de cada presentación con peso y unidad', () => {
      const row = createRow()
      row.presentations = [
        { id: 1, price: '100.00', weight: '100.00', unit: 'g', deleted_at: null },
        { id: 2, price: '200.00', weight: '1.00', unit: 'unidad', deleted_at: null },
        { id: 3, price: '300.00', weight: '2.50', unit: 'ml', deleted_at: null },
      ]

      const detail = buildVarietyDetail(row, fakeResolver)

      assert.deepEqual(
        detail.presentations.map((item) => item.label),
        ['100 g', '1 unidad', '2.5 ml'],
      )
    })

    it('usa la descripción como etiqueta cuando falta peso y unidad', () => {
      const row = createRow()
      row.presentations = [
        { id: 1, description: 'Barrita', price: '100.00', weight: null, unit: '', deleted_at: null },
        { id: 2, description: null, price: '200.00', weight: null, unit: null, deleted_at: null },
      ]

      const detail = buildVarietyDetail(row, fakeResolver)

      assert.deepEqual(
        detail.presentations.map((item) => item.label),
        ['Barrita', 'Presentación'],
      )
    })

    it('desambigua etiquetas repetidas con el aroma o la descripción', () => {
      const row = createRow()
      row.presentations = [
        { id: 1, price: '100.00', weight: '100.00', unit: 'g', aromas: { name: 'Lavanda' }, deleted_at: null },
        { id: 2, price: '100.00', weight: '100.00', unit: 'g', aromas: { name: 'Romero' }, deleted_at: null },
        { id: 3, description: 'Caja', price: '100.00', weight: '100.00', unit: 'g', aromas: null, deleted_at: null },
        { id: 4, price: '100.00', weight: '50.00', unit: 'g', aromas: { name: 'Lavanda' }, deleted_at: null },
      ]

      const detail = buildVarietyDetail(row, fakeResolver)

      assert.deepEqual(
        detail.presentations.map((item) => item.label),
        // A igual precio van primero las de menor peso; la de 50 g no se desambigua.
        ['50 g', '100 g · Lavanda', '100 g · Romero', '100 g · Caja'],
      )
    })

    it('elige la imagen principal de cada presentación', () => {
      const row = createRow()
      row.presentations = [
        {
          id: 1,
          price: '100.00',
          weight: '100.00',
          unit: 'g',
          deleted_at: null,
          pictures: [
            { id: 1, storage_path: 'publication/soap-1.jpg', is_main: false },
            { id: 2, storage_path: 'publication/soap-2.jpg', is_main: true },
          ],
        },
        {
          id: 2,
          price: '200.00',
          weight: '50.00',
          unit: 'g',
          deleted_at: null,
          pictures: [{ id: 3, storage_path: 'publication/soap-3.jpg', is_main: false }],
        },
        { id: 3, price: '300.00', weight: '10.00', unit: 'g', deleted_at: null, pictures: [] },
      ]

      const detail = buildVarietyDetail(row, fakeResolver)

      assert.deepEqual(
        detail.presentations.map((item) => item.image),
        ['https://storage.test/publication/soap-2.jpg', 'https://storage.test/publication/soap-3.jpg', null],
      )
    })

    it('devuelve null como imagen cuando no hay resolver', () => {
      const row = createRow()
      row.presentations[0].pictures = [{ id: 1, storage_path: 'publication/soap.jpg', is_main: true }]

      const detail = buildVarietyDetail(row)

      assert.equal(detail.presentations[0].image, null)
    })

    it('normaliza los textos vacíos y los campos ausentes', () => {
      const row = createRow()
      row.name = ''
      row.description = '   '
      row.products.description = null
      row.presentations[0].tag = '  '
      row.presentations[0].aromas = null

      const detail = buildVarietyDetail(row, fakeResolver)

      assert.equal(detail.varietyName, '')
      assert.equal(detail.varietyDescription, null)
      assert.equal(detail.productDescription, null)
      assert.equal(detail.presentations[0].tag, null)
      assert.equal(detail.presentations[0].aroma, null)
    })

    it('tolera una variedad sin presentaciones', () => {
      const row = createRow()
      row.presentations = []

      const detail = buildVarietyDetail(row, fakeResolver)

      assert.deepEqual(detail.presentations, [])
      assert.equal(detail.defaultPresentationId, null)
    })
  })
})
