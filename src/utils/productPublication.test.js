import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { publishProductAggregate } from './productPublication.js'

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

// Cliente falso: registra las llamadas en orden y no usa red ni credenciales.
// Las respuestas configuradas se consumen por orden para las subidas.
function createFakeClient(options = {}) {
  const {
    uploadResponses = [],
    rpcResponse = { data: { id: 42 }, error: null },
  } = options

  const calls = []
  const uploads = []
  const rpcs = []

  const client = {
    calls,
    uploads,
    rpcs,
    storage: {
      from(bucket) {
        calls.push({ type: 'storage.from', bucket })

        return {
          upload(path, file, uploadOptions) {
            const record = { bucket, path, file, options: uploadOptions }
            calls.push({ type: 'upload', ...record })
            uploads.push(record)
            const response = uploadResponses.shift() ?? { data: { path }, error: null }
            return Promise.resolve(response)
          },
        }
      },
    },
    rpc(functionName, rpcArgs) {
      calls.push({ type: 'rpc', functionName, args: rpcArgs })
      rpcs.push({ functionName, args: rpcArgs })
      return Promise.resolve(rpcResponse)
    },
  }

  return client
}

// Generador de UUID fijo para las pruebas.
function createFixedId(value = 'publicacion-fija') {
  return () => value
}

// Pruebas de la orquestación de imágenes y RPC de publicación (RF-1, RF-4, RF-5, RF-9, RNF-3).
describe('productPublication', () => {
  describe('publishProductAggregate', () => {
    it('sin imágenes no llama a Storage y hace una sola llamada RPC', async () => {
      const client = createFakeClient()

      await publishProductAggregate(client, createDraft(), { createPublicationId: createFixedId() })

      assert.equal(client.calls.filter((call) => call.type === 'storage.from').length, 0)
      assert.equal(client.uploads.length, 0)
      assert.equal(client.rpcs.length, 1)
      assert.equal(client.rpcs[0].functionName, 'publish_product')
    })

    it('sube una imagen con upsert false, contentType del archivo y cacheControl largo', async () => {
      const image = new File(['contenido'], 'imagen.jpg', { type: 'image/jpeg' })
      const draft = createDraft({
        varieties: [createVariety({ presentations: [createPresentation({ image })] })],
      })
      const client = createFakeClient()

      await publishProductAggregate(client, draft, { createPublicationId: createFixedId() })

      assert.equal(client.uploads.length, 1)
      const upload = client.uploads[0]
      assert.equal(upload.bucket, 'product-images')
      assert.equal(upload.file, image)
      assert.equal(upload.options.upsert, false)
      assert.equal(upload.options.contentType, 'image/jpeg')
      assert.equal(upload.options.cacheControl, '31536000')
    })

    it('arma la ruta de la imagen con publicación, presentación y nombre', async () => {
      const image = new File(['contenido'], 'mi foto.jpg', { type: 'image/jpeg' })
      const draft = createDraft({
        varieties: [createVariety({ presentations: [createPresentation({ image })] })],
      })
      const client = createFakeClient()

      await publishProductAggregate(client, draft, {
        createPublicationId: createFixedId('publicacion-fija'),
      })

      assert.equal(client.uploads[0].path, 'publicacion-fija/presentacion-1/mi-foto.jpg')
    })

    it('sube una imagen por presentación y genera rutas distintas', async () => {
      const firstImage = new File(['uno'], 'uno.jpg', { type: 'image/jpeg' })
      const secondImage = new File(['dos'], 'dos.jpg', { type: 'image/png' })
      const draft = createDraft({
        varieties: [
          createVariety({
            presentations: [
              createPresentation({ id: 'presentacion-1', image: firstImage }),
              createPresentation({ id: 'presentacion-2', image: secondImage }),
            ],
          }),
        ],
      })
      const client = createFakeClient()

      await publishProductAggregate(client, draft, {
        createPublicationId: createFixedId('publicacion-fija'),
      })

      assert.equal(client.uploads.length, 2)
      assert.equal(client.uploads[0].path, 'publicacion-fija/presentacion-1/uno.jpg')
      assert.equal(client.uploads[1].path, 'publicacion-fija/presentacion-2/dos.jpg')
      assert.notEqual(client.uploads[0].path, client.uploads[1].path)
    })

    it('sube todas las imágenes antes de la llamada RPC', async () => {
      const firstImage = new File(['uno'], 'uno.jpg', { type: 'image/jpeg' })
      const secondImage = new File(['dos'], 'dos.jpg', { type: 'image/png' })
      const draft = createDraft({
        varieties: [
          createVariety({
            presentations: [
              createPresentation({ id: 'presentacion-1', image: firstImage }),
              createPresentation({ id: 'presentacion-2', image: secondImage }),
            ],
          }),
        ],
      })
      const client = createFakeClient()

      await publishProductAggregate(client, draft, { createPublicationId: createFixedId() })

      const types = client.calls.map((call) => call.type)
      assert.deepEqual(types, ['storage.from', 'upload', 'storage.from', 'upload', 'rpc'])
      assert.equal(types.at(-1), 'rpc')
    })

    it('envía las rutas de las imágenes en el payload de la RPC', async () => {
      const image = new File(['contenido'], 'imagen.jpg', { type: 'image/jpeg' })
      const draft = createDraft({
        varieties: [createVariety({ presentations: [createPresentation({ image })] })],
      })
      const client = createFakeClient()

      await publishProductAggregate(client, draft, {
        createPublicationId: createFixedId('publicacion-fija'),
      })

      const payload = client.rpcs[0].args.payload
      assert.equal(
        payload.varieties[0].presentations[0].storage_path,
        'publicacion-fija/presentacion-1/imagen.jpg',
      )
    })

    it('deja la ruta nula en el payload cuando la presentación no tiene imagen', async () => {
      const client = createFakeClient()

      await publishProductAggregate(client, createDraft(), { createPublicationId: createFixedId() })

      const payload = client.rpcs[0].args.payload
      assert.equal(payload.varieties[0].presentations[0].storage_path, null)
    })

    it('hace una sola llamada RPC aunque haya varias imágenes', async () => {
      const firstImage = new File(['uno'], 'uno.jpg', { type: 'image/jpeg' })
      const secondImage = new File(['dos'], 'dos.jpg', { type: 'image/png' })
      const draft = createDraft({
        varieties: [
          createVariety({
            presentations: [
              createPresentation({ id: 'presentacion-1', image: firstImage }),
              createPresentation({ id: 'presentacion-2', image: secondImage }),
            ],
          }),
        ],
      })
      const client = createFakeClient()

      await publishProductAggregate(client, draft, { createPublicationId: createFixedId() })

      assert.equal(client.rpcs.length, 1)
    })

    it('aborta con error en español y no llama a la RPC cuando falla una subida', async () => {
      const image = new File(['contenido'], 'imagen.jpg', { type: 'image/jpeg' })
      const draft = createDraft({
        varieties: [createVariety({ presentations: [createPresentation({ image })] })],
      })
      const client = createFakeClient({
        uploadResponses: [{ data: null, error: { message: 'bucket no disponible' } }],
      })

      await assert.rejects(
        () => publishProductAggregate(client, draft, { createPublicationId: createFixedId() }),
        (error) => error instanceof Error && /imagen/i.test(error.message),
      )

      assert.equal(client.rpcs.length, 0)
    })

    it('propaga el error de la RPC sin volver a llamar a Storage', async () => {
      const image = new File(['contenido'], 'imagen.jpg', { type: 'image/jpeg' })
      const draft = createDraft({
        varieties: [createVariety({ presentations: [createPresentation({ image })] })],
      })
      const client = createFakeClient({
        rpcResponse: { data: null, error: { message: 'boom' } },
      })

      await assert.rejects(
        () => publishProductAggregate(client, draft, { createPublicationId: createFixedId() }),
        /boom/,
      )

      assert.equal(client.rpcs.length, 1)
      assert.equal(client.uploads.length, 1)
    })

    it('devuelve el identificador numérico del producto creado', async () => {
      const client = createFakeClient({ rpcResponse: { data: 7, error: null } })

      const productId = await publishProductAggregate(client, createDraft(), {
        createPublicationId: createFixedId(),
      })

      assert.equal(productId, 7)
    })

    it('devuelve el identificador del producto cuando la RPC responde un objeto', async () => {
      const client = createFakeClient({ rpcResponse: { data: { id: 13 }, error: null } })

      const productId = await publishProductAggregate(client, createDraft(), {
        createPublicationId: createFixedId(),
      })

      assert.equal(productId, 13)
    })

    it('no muta el borrador ni sus archivos', async () => {
      const image = new File(['contenido'], 'imagen.jpg', { type: 'image/jpeg' })
      const presentation = createPresentation({ image, tag: '  Original  ' })
      const draft = createDraft({ varieties: [createVariety({ presentations: [presentation] })] })
      const client = createFakeClient()

      await publishProductAggregate(client, draft, { createPublicationId: createFixedId() })

      assert.equal(draft.name, 'Sérum de Rosa')
      assert.equal(draft.varieties[0].presentations[0].tag, '  Original  ')
      assert.equal(draft.varieties[0].presentations[0].image, image)
      assert.equal(draft.varieties[0].presentations[0].price, '24900')
      assert.equal(client.rpcs[0].args.payload.varieties[0].presentations[0].tag, 'Original')
    })

    it('falla antes de subir o llamar a la RPC cuando el borrador es inválido', async () => {
      const client = createFakeClient()

      await assert.rejects(
        () =>
          publishProductAggregate(client, createDraft({ category: '' }), {
            createPublicationId: createFixedId(),
          }),
        (error) => error instanceof Error && /categoría/i.test(error.message),
      )

      assert.equal(client.uploads.length, 0)
      assert.equal(client.rpcs.length, 0)
    })

    it('usa el UUID por defecto cuando no se inyecta el generador', async () => {
      const client = createFakeClient()

      await publishProductAggregate(client, createDraft())

      const payload = client.rpcs[0].args.payload
      assert.equal(typeof payload.name, 'string')
      assert.equal(client.rpcs.length, 1)
    })
  })
})
