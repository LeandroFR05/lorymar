import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fetchCategories } from './categoryQuery.js'

function createFakeClient(response) {
  const calls = []

  return {
    calls,
    from(table) {
      return {
        select(columns) {
          return {
            order(column) {
              calls.push({ table, columns, column })
              return Promise.resolve(response)
            },
          }
        },
      }
    },
  }
}

describe('categoryQuery', () => {
  it('consulta los nombres de categoría ordenados alfabéticamente', async () => {
    const client = createFakeClient({ data: [], error: null })

    await fetchCategories(client)

    assert.deepEqual(client.calls, [{ table: 'categories', columns: 'name', column: 'name' }])
  })

  it('devuelve las categorías recibidas', async () => {
    const categories = [{ name: 'Cabello' }, { name: 'Rostro' }]
    const client = createFakeClient({ data: categories, error: null })

    assert.deepEqual(await fetchCategories(client), categories)
  })

  it('devuelve un arreglo vacío si no llegan datos', async () => {
    const client = createFakeClient({ data: null, error: null })

    assert.deepEqual(await fetchCategories(client), [])
  })

  it('informa el error de la consulta', async () => {
    const client = createFakeClient({ data: null, error: { message: 'boom' } })

    await assert.rejects(() => fetchCategories(client), /boom/)
  })
})
