import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  buildImagePath,
  buildPublicationPayload,
  validatePublicationDraft,
} from './productPublicationPayload.js'

// Crea una presentación válida con los campos que la base de datos espera.
function createPresentation(overrides = {}) {
  return {
    id: 'presentacion-1',
    description: 'Envase de 50 ml',
    weight: '50',
    unit: 'ml',
    price: '24900',
    stock: '10',
    tag: '',
    aroma: '',
    image: null,
    ...overrides,
  }
}

// Crea una variedad válida con una presentación dentro.
function createVariety(overrides = {}) {
  return {
    id: 'variedad-1',
    name: 'Rostro',
    description: 'Crema de uso diario',
    presentations: [createPresentation()],
    ...overrides,
  }
}

// Crea un borrador completo y válido.
function createDraft(overrides = {}) {
  return {
    name: 'Sérum de Rosa',
    description: 'Sérum regenerador',
    category: 'Rostro',
    varieties: [createVariety()],
    ...overrides,
  }
}

// Crea la variedad por defecto del flujo directo: sin nombre, descripción nula y marca local.
function createDefaultVariety(overrides = {}) {
  return {
    id: 'variedad-por-defecto',
    name: '',
    description: null,
    isDefault: true,
    presentations: [createPresentation()],
    ...overrides,
  }
}

// Pruebas de validación y mapeo del payload de publicación (RF-1, RF-2, RF-3, RNF-3).
describe('productPublicationPayload', () => {
  describe('validatePublicationDraft', () => {
    it('acepta un borrador completo sin lanzar errores', () => {
      assert.doesNotThrow(() => validatePublicationDraft(createDraft()))
    })

    it('rechaza un borrador sin categoría', () => {
      assert.throws(
        () => validatePublicationDraft(createDraft({ category: '  ' })),
        /categoría/i,
      )
    })

    it('rechaza un producto sin nombre', () => {
      assert.throws(
        () => validatePublicationDraft(createDraft({ name: '' })),
        /nombre/i,
      )
    })

    it('rechaza un producto sin descripción', () => {
      assert.throws(
        () => validatePublicationDraft(createDraft({ description: '' })),
        /descripción/i,
      )
    })

    it('rechaza un producto sin variedades', () => {
      assert.throws(
        () => validatePublicationDraft(createDraft({ varieties: [] })),
        /variedad/i,
      )
    })

    it('rechaza una variedad sin nombre', () => {
      const draft = createDraft({ varieties: [createVariety({ name: '' })] })

      assert.throws(() => validatePublicationDraft(draft), /variedad/i)
    })

    it('rechaza una variedad sin descripción', () => {
      const draft = createDraft({ varieties: [createVariety({ description: '' })] })

      assert.throws(() => validatePublicationDraft(draft), /variedad/i)
    })

    it('rechaza una variedad sin presentaciones', () => {
      const draft = createDraft({ varieties: [createVariety({ presentations: [] })] })

      assert.throws(() => validatePublicationDraft(draft), /presentación/i)
    })

    it('rechaza una presentación sin descripción', () => {
      const draft = createDraft({
        varieties: [createVariety({ presentations: [createPresentation({ description: '' })] })],
      })

      assert.throws(() => validatePublicationDraft(draft), /presentación/i)
    })

    it('rechaza una presentación sin peso válido', () => {
      const draft = createDraft({
        varieties: [createVariety({ presentations: [createPresentation({ weight: '' })] })],
      })

      assert.throws(() => validatePublicationDraft(draft), /peso/i)
    })

    it('rechaza una presentación sin unidad', () => {
      const draft = createDraft({
        varieties: [createVariety({ presentations: [createPresentation({ unit: '' })] })],
      })

      assert.throws(() => validatePublicationDraft(draft), /unidad/i)
    })

    it('rechaza una presentación sin precio válido', () => {
      const draft = createDraft({
        varieties: [createVariety({ presentations: [createPresentation({ price: 'abc' })] })],
      })

      assert.throws(() => validatePublicationDraft(draft), /precio/i)
    })

    it('rechaza una presentación sin stock válido', () => {
      const draft = createDraft({
        varieties: [createVariety({ presentations: [createPresentation({ stock: '' })] })],
      })

      assert.throws(() => validatePublicationDraft(draft), /stock/i)
    })

    it('lanza un Error con mensaje en español', () => {
      assert.throws(
        () => validatePublicationDraft(createDraft({ category: '' })),
        (error) => error instanceof Error && /categoría/i.test(error.message),
      )
    })

    it('acepta la variedad por defecto única sin nombre y con descripción nula', () => {
      const draft = createDraft({ varieties: [createDefaultVariety()] })

      assert.doesNotThrow(() => validatePublicationDraft(draft))
    })

    it('acepta la variedad por defecto única sin nombre y con descripción vacía', () => {
      const draft = createDraft({ varieties: [createDefaultVariety({ description: '' })] })

      assert.doesNotThrow(() => validatePublicationDraft(draft))
    })

    it('rechaza la variedad por defecto sin presentaciones', () => {
      const draft = createDraft({ varieties: [createDefaultVariety({ presentations: [] })] })

      assert.throws(() => validatePublicationDraft(draft), /presentación/i)
    })

    it('mantiene las validaciones de cada presentación dentro de la variedad por defecto', () => {
      const invalidPresentations = [
        [{ description: '' }, /presentación/i],
        [{ weight: '' }, /peso/i],
        [{ unit: '' }, /unidad/i],
        [{ price: 'abc' }, /precio/i],
        [{ stock: '' }, /stock/i],
      ]

      for (const [overrides, expectedError] of invalidPresentations) {
        const draft = createDraft({
          varieties: [createDefaultVariety({ presentations: [createPresentation(overrides)] })],
        })

        assert.throws(() => validatePublicationDraft(draft), expectedError)
      }
    })

    it('rechaza la variedad por defecto sin nombre cuando coexiste con otra variedad', () => {
      const draft = createDraft({
        varieties: [createVariety(), createDefaultVariety()],
      })

      assert.throws(() => validatePublicationDraft(draft), /variedad/i)
    })

    it('rechaza la variedad por defecto sin descripción cuando coexiste con otra variedad', () => {
      const draft = createDraft({
        varieties: [createDefaultVariety({ name: 'Rostro' }), createVariety()],
      })

      assert.throws(() => validatePublicationDraft(draft), /variedad/i)
    })
  })

  describe('buildPublicationPayload', () => {
    it('mapea el agregado con los nombres de categoría y aroma seleccionados', () => {
      const draft = createDraft({
        varieties: [
          createVariety({
            presentations: [createPresentation({ aroma: 'Rosa mosqueta' })],
          }),
        ],
      })

      const payload = buildPublicationPayload(draft, {})

      assert.equal(payload.name, 'Sérum de Rosa')
      assert.equal(payload.description, 'Sérum regenerador')
      assert.equal(payload.category_name, 'Rostro')
      assert.equal(payload.varieties.length, 1)
      assert.equal(payload.varieties[0].name, 'Rostro')
      assert.equal(payload.varieties[0].description, 'Crema de uso diario')
      assert.equal(payload.varieties[0].presentations.length, 1)
      assert.equal(payload.varieties[0].presentations[0].aroma_name, 'Rosa mosqueta')
    })

    it('convierte peso y precio a números y el stock a entero', () => {
      const draft = createDraft({
        varieties: [
          createVariety({
            presentations: [
              createPresentation({ weight: '50.5', price: '24900.75', stock: '10' }),
            ],
          }),
        ],
      })

      const presentation = buildPublicationPayload(draft, {}).varieties[0].presentations[0]

      assert.equal(presentation.weight, 50.5)
      assert.equal(presentation.price, 24900.75)
      assert.equal(presentation.stock, 10)
      assert.equal(Number.isInteger(presentation.stock), true)
    })

    it('recorta la etiqueta y la deja nula cuando queda vacía', () => {
      const draft = createDraft({
        varieties: [
          createVariety({
            presentations: [createPresentation({ tag: '  Nuevo  ' })],
          }),
        ],
      })

      assert.equal(
        buildPublicationPayload(draft, {}).varieties[0].presentations[0].tag,
        'Nuevo',
      )
      assert.equal(
        buildPublicationPayload(draft, {}).varieties[0].presentations[0].tag,
        'Nuevo',
      )
    })

    it('devuelve la etiqueta nula cuando solo tiene espacios', () => {
      const draft = createDraft({
        varieties: [
          createVariety({ presentations: [createPresentation({ tag: '   ' })] }),
        ],
      })

      assert.equal(
        buildPublicationPayload(draft, {}).varieties[0].presentations[0].tag,
        null,
      )
    })

    it('mantiene el aroma vacío como nulo', () => {
      const draft = createDraft()

      assert.equal(
        buildPublicationPayload(draft, {}).varieties[0].presentations[0].aroma_name,
        null,
      )
    })

    it('incluye la ruta de Storage de la presentación cuando tiene imagen y existe en el mapa', () => {
      const image = new File(['contenido'], 'imagen.jpg', { type: 'image/jpeg' })
      const draft = createDraft({
        varieties: [
          createVariety({ presentations: [createPresentation({ image })] }),
        ],
      })

      const payload = buildPublicationPayload(draft, {
        'presentacion-1': 'publicacion-1/presentacion-1/imagen.jpg',
      })

      assert.equal(
        payload.varieties[0].presentations[0].storage_path,
        'publicacion-1/presentacion-1/imagen.jpg',
      )
    })

    it('deja la ruta nula cuando la presentación no tiene imagen', () => {
      const draft = createDraft()

      const payload = buildPublicationPayload(draft, { 'presentacion-1': 'otra/ruta.jpg' })

      assert.equal(payload.varieties[0].presentations[0].storage_path, null)
    })

    it('deja la ruta nula cuando la presentación no está en el mapa de rutas', () => {
      const draft = createDraft()

      const payload = buildPublicationPayload(draft, { 'otra-presentacion': 'otra/ruta.jpg' })

      assert.equal(payload.varieties[0].presentations[0].storage_path, null)
    })

    it('no serializa los objetos File ni los identificadores locales', () => {
      const image = new File(['contenido'], 'imagen.jpg', { type: 'image/jpeg' })
      const draft = createDraft({
        varieties: [
          createVariety({ presentations: [createPresentation({ image })] }),
        ],
      })

      const payload = buildPublicationPayload(draft, {})
      const presentation = payload.varieties[0].presentations[0]

      assert.equal('image' in presentation, false)
      assert.equal('id' in presentation, false)
      assert.equal('id' in payload.varieties[0], false)
      assert.equal(JSON.stringify(payload).includes('contenido'), false)
    })

    it('devuelve un payload serializable en JSON', () => {
      const image = new File(['contenido'], 'imagen.jpg', { type: 'image/jpeg' })
      const draft = createDraft({
        varieties: [
          createVariety({ presentations: [createPresentation({ image })] }),
        ],
      })

      const payload = buildPublicationPayload(draft, {})

      assert.deepEqual(JSON.parse(JSON.stringify(payload)), payload)
    })

    it('no muta el borrador ni sus archivos', () => {
      const image = new File(['contenido'], 'imagen.jpg', { type: 'image/jpeg' })
      const presentation = createPresentation({ image, tag: '  Original  ' })
      const variety = createVariety({ presentations: [presentation] })
      const draft = createDraft({ varieties: [variety] })
      const snapshot = JSON.stringify({
        name: draft.name,
        description: draft.description,
        category: draft.category,
        varieties: draft.varieties.map((item) => ({
          name: item.name,
          description: item.description,
          presentations: item.presentations.map((entry) => ({
            description: entry.description,
            weight: entry.weight,
            unit: entry.unit,
            price: entry.price,
            stock: entry.stock,
            tag: entry.tag,
            aroma: entry.aroma,
            hasImage: entry.image === image,
          })),
        })),
      })

      buildPublicationPayload(draft, { 'presentacion-1': 'publicacion/imagen.jpg' })

      assert.equal(draft.name, 'Sérum de Rosa')
      assert.equal(draft.varieties[0].presentations[0].weight, '50')
      assert.equal(draft.varieties[0].presentations[0].price, '24900')
      assert.equal(draft.varieties[0].presentations[0].stock, '10')
      assert.equal(draft.varieties[0].presentations[0].tag, '  Original  ')
      assert.equal(draft.varieties[0].presentations[0].image, image)
      assert.equal(
        JSON.stringify({
          name: draft.name,
          description: draft.description,
          category: draft.category,
          varieties: draft.varieties.map((item) => ({
            name: item.name,
            description: item.description,
            presentations: item.presentations.map((entry) => ({
              description: entry.description,
              weight: entry.weight,
              unit: entry.unit,
              price: entry.price,
              stock: entry.stock,
              tag: entry.tag,
              aroma: entry.aroma,
              hasImage: entry.image === image,
            })),
          })),
        }),
        snapshot,
      )
    })

    it('mapea la variedad por defecto única con nombre y descripción nulos', () => {
      const draft = createDraft({
        varieties: [
          createDefaultVariety({
            presentations: [
              createPresentation({ id: 'presentacion-1' }),
              createPresentation({ id: 'presentacion-2', description: 'Envase de 100 ml' }),
            ],
          }),
        ],
      })

      const payload = buildPublicationPayload(draft, {})

      assert.equal(payload.varieties.length, 1)
      assert.equal(payload.varieties[0].name, null)
      assert.equal(payload.varieties[0].description, null)
      assert.equal(payload.varieties[0].presentations.length, 2)
      assert.equal(payload.varieties[0].presentations[0].description, 'Envase de 50 ml')
      assert.equal(payload.varieties[0].presentations[1].description, 'Envase de 100 ml')
    })

    it('no incluye isDefault ni identificadores locales en el payload de la variedad por defecto', () => {
      const draft = createDraft({ varieties: [createDefaultVariety()] })

      const payload = buildPublicationPayload(draft, {})
      const variety = payload.varieties[0]
      const presentation = variety.presentations[0]

      assert.deepEqual(Object.keys(variety).sort(), ['description', 'name', 'presentations'])
      assert.deepEqual(Object.keys(presentation).sort(), [
        'aroma_name',
        'description',
        'price',
        'stock',
        'storage_path',
        'tag',
        'unit',
        'weight',
      ])
      assert.equal('isDefault' in variety, false)
      assert.equal('id' in variety, false)
      assert.equal('id' in presentation, false)
      assert.equal(JSON.stringify(payload).includes('isDefault'), false)
    })
  })

  describe('buildImagePath', () => {
    it('arma la ruta con publicación, presentación y nombre de archivo', () => {
      assert.equal(
        buildImagePath('publicacion-1', 'presentacion-1', 'imagen.jpg'),
        'publicacion-1/presentacion-1/imagen.jpg',
      )
    })

    it('genera rutas distintas para presentaciones distintas', () => {
      const first = buildImagePath('publicacion-1', 'presentacion-1', 'imagen.jpg')
      const second = buildImagePath('publicacion-1', 'presentacion-2', 'imagen.jpg')

      assert.notEqual(first, second)
    })

    it('sustituye espacios y caracteres problemáticos del nombre', () => {
      const path = buildImagePath('publicacion-1', 'presentacion-1', 'mi foto (1).jpg')

      assert.equal(path, 'publicacion-1/presentacion-1/mi-foto-1.jpg')
      assert.equal(path.includes(' '), false)
      assert.equal(path.includes('('), false)
      assert.equal(path.includes(')'), false)
    })

    it('conserva la extensión sanitizada', () => {
      const path = buildImagePath('publicacion-1', 'presentacion-1', 'Foto Principal.PNG')

      assert.equal(path.endsWith('.PNG'), true)
    })

    it('no genera rutas absolutas ni recorrido de directorios', () => {
      const path = buildImagePath('publicacion-1', 'presentacion-1', '../../etc/passwd')

      assert.equal(path.startsWith('/'), false)
      assert.equal(path.includes('..'), false)
      assert.equal(path, 'publicacion-1/presentacion-1/etc-passwd')
    })

    it('devuelve solo la carpeta cuando el nombre queda vacío', () => {
      const path = buildImagePath('publicacion-1', 'presentacion-1', '///')

      assert.equal(path, 'publicacion-1/presentacion-1/imagen')
    })
  })
})
