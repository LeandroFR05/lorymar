import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fetchCategories, insertCategory } from './categoryQuery.js'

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

function createFakeInsertClient(response) {
  const calls = []

  return {
    calls,
    from(table) {
      return {
        insert(row) {
          return {
            select(columns) {
              return {
                single() {
                  calls.push({ table, row, columns })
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

  it('crea una categoría sin espacios extremos y devuelve la fila guardada', async () => {
    const category = { name: 'Corporal' }
    const client = createFakeInsertClient({ data: category, error: null })

    assert.deepEqual(await insertCategory(client, '  Corporal  '), category)
    assert.deepEqual(client.calls, [
      { table: 'categories', row: { name: 'Corporal' }, columns: 'name' },
    ])
  })

  it('rechaza un nombre vacío antes de consultar la base', async () => {
    const client = createFakeInsertClient({ data: null, error: null })

    await assert.rejects(() => insertCategory(client, '   '), /Ingresá un nombre/)
    assert.deepEqual(client.calls, [])
  })

  it('explica cuando la categoría ya existe', async () => {
    const client = createFakeInsertClient({
      data: null,
      error: { code: '23505', message: 'duplicate key' },
    })

    await assert.rejects(() => insertCategory(client, 'Rostro'), /Ya existe una categoría/)
  })

  it('informa otros errores del alta', async () => {
    const client = createFakeInsertClient({ data: null, error: { message: 'boom' } })

    await assert.rejects(() => insertCategory(client, 'Rostro'), /boom/)
  })
})
