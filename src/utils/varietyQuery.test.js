import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { VARIETY_DETAIL_SELECT, fetchVarietyDetail } from './varietyQuery.js'

// Cliente falso que registra las llamadas realizadas y devuelve una respuesta fija.
function createFakeClient(response) {
  const calls = { from: [], select: [], eq: [] }

  return {
    calls,
    from(table) {
      calls.from.push(table)
      return {
        select(columns) {
          calls.select.push(columns)
          return {
            eq(column, value) {
              calls.eq.push({ column, value })
              return {
                maybeSingle() {
                  return Promise.resolve(response)
                },
              }
            },
          }
        },
      }
    },
  }
}

// Fila válida de variedad con producto y categoría (base demo: Champú Sólido de Romero, variedad 14 del producto 6).
function createValidRow() {
  return {
    id: 14,
    name: 'Cabello graso',
    description: 'Fórmula para cuero cabelludo graso.',
    deleted_at: null,
    products: {
      id: 6,
      name: 'Champú Sólido de Romero',
      description: 'Champú sólico de romero.',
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

// Pruebas para la consulta de una variedad del catálogo público por id (vista de detalle).
describe('varietyQuery', () => {
  describe('VARIETY_DETAIL_SELECT', () => {
    it('es una consulta raíz en varieties con producto, categoría, presentaciones, aromas e imágenes', () => {
      assert.equal(typeof VARIETY_DETAIL_SELECT, 'string')
      assert.ok(VARIETY_DETAIL_SELECT.startsWith('id, name, description, deleted_at'))
      assert.ok(VARIETY_DETAIL_SELECT.includes('products ('))
      assert.ok(VARIETY_DETAIL_SELECT.includes('categories ('))
      assert.ok(VARIETY_DETAIL_SELECT.includes('presentations ('))
      assert.ok(VARIETY_DETAIL_SELECT.includes('aromas (name)'))
      assert.ok(VARIETY_DETAIL_SELECT.includes('pictures (id, storage_path, is_main)'))
    })

    it('no pide columnas que la página no usa (RF-17, RF-31)', () => {
      for (const forbidden of ['stock', 'created_at', 'updated_at']) {
        assert.equal(
          VARIETY_DETAIL_SELECT.includes(forbidden),
          false,
          `VARIETY_DETAIL_SELECT no debe mencionar "${forbidden}"`,
        )
      }
    })
  })

  describe('fetchVarietyDetail', () => {
    it('hace exactamente una consulta a varieties filtrando por el id de la variedad', async () => {
      const client = createFakeClient({ data: createValidRow(), error: null })

      await fetchVarietyDetail(client, '14', '6')

      assert.deepEqual(client.calls.from, ['varieties'])
      assert.equal(client.calls.select.length, 1)
      assert.equal(client.calls.select[0], VARIETY_DETAIL_SELECT)
      assert.deepEqual(client.calls.eq, [{ column: 'id', value: 14 }])
    })

    it('devuelve la fila recibida cuando la variedad es válida y coherente con la URL', async () => {
      const row = createValidRow()
      const client = createFakeClient({ data: row, error: null })

      assert.deepEqual(await fetchVarietyDetail(client, '14', '6'), row)
    })

    it('devuelve null sin consultar cuando algún id de la URL no es un entero positivo', async () => {
      const client = createFakeClient({ data: createValidRow(), error: null })

      for (const invalidId of ['abc', '12abc', '2.5', '0', '-3', '', null, undefined]) {
        assert.equal(
          await fetchVarietyDetail(client, invalidId, '6'),
          null,
          `variedad ${String(invalidId)} no debe dar fila`,
        )
        assert.equal(
          await fetchVarietyDetail(client, '14', invalidId),
          null,
          `producto ${String(invalidId)} no debe dar fila`,
        )
      }

      // Ningún valor inválido llega a la base: no se hace ninguna consulta.
      assert.equal(client.calls.from.length, 0)
    })

    it('devuelve null cuando la variedad no existe (respuesta sin fila)', async () => {
      const client = createFakeClient({ data: null, error: null })

      assert.equal(await fetchVarietyDetail(client, '99', '6'), null)
    })

    it('devuelve null cuando la variedad está dada de baja', async () => {
      const row = createValidRow()
      row.deleted_at = '2026-01-01T00:00:00Z'
      const client = createFakeClient({ data: row, error: null })

      assert.equal(await fetchVarietyDetail(client, '14', '6'), null)
    })

    it('devuelve null cuando el producto falta o está dado de baja', async () => {
      const deletedProduct = createValidRow()
      deletedProduct.products.deleted_at = '2026-01-01T00:00:00Z'

      const orphanVariety = createValidRow()
      orphanVariety.products = null

      assert.equal(
        await fetchVarietyDetail(createFakeClient({ data: deletedProduct, error: null }), '14', '6'),
        null,
      )
      assert.equal(
        await fetchVarietyDetail(createFakeClient({ data: orphanVariety, error: null }), '14', '6'),
        null,
      )
    })

    it('devuelve null cuando la variedad no pertenece al producto de la URL (desajuste)', async () => {
      // La fila trae el producto 6 pero la URL nombra el 7.
      const client = createFakeClient({ data: createValidRow(), error: null })

      assert.equal(await fetchVarietyDetail(client, '14', '7'), null)
    })

    it('devuelve null cuando el producto no tiene categoría', async () => {
      const row = createValidRow()
      row.products.categories = null
      const client = createFakeClient({ data: row, error: null })

      assert.equal(await fetchVarietyDetail(client, '14', '6'), null)
    })

    it('lanza un error con el mensaje del fallo cuando la consulta responde con error', async () => {
      const client = createFakeClient({ data: null, error: { message: 'boom' } })

      await assert.rejects(() => fetchVarietyDetail(client, '14', '6'), /boom/)
    })

    it('lanza un error cuando falta el cliente de base de datos', async () => {
      await assert.rejects(() => fetchVarietyDetail(null, '14', '6'), /falta el cliente/)
    })
  })
})
