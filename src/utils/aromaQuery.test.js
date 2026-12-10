import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fetchAromas, insertAroma } from './aromaQuery.js'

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

describe('aromaQuery', () => {
  it('consulta los nombres de aroma ordenados alfabéticamente', async () => {
    const client = createFakeClient({ data: [], error: null })

    await fetchAromas(client)

    assert.deepEqual(client.calls, [{ table: 'aromas', columns: 'name', column: 'name' }])
  })

  it('devuelve los aromas recibidos', async () => {
    const aromas = [{ name: 'Lavanda' }, { name: 'Romero' }]
    const client = createFakeClient({ data: aromas, error: null })

    assert.deepEqual(await fetchAromas(client), aromas)
  })

  it('devuelve un arreglo vacío si no llegan datos', async () => {
    const client = createFakeClient({ data: null, error: null })

    assert.deepEqual(await fetchAromas(client), [])
  })

  it('informa el error de la consulta', async () => {
    const client = createFakeClient({ data: null, error: { message: 'boom' } })

    await assert.rejects(() => fetchAromas(client), /boom/)
  })

  it('crea un aroma sin espacios extremos y devuelve la fila guardada', async () => {
    const aroma = { name: 'Vainilla' }
    const client = createFakeInsertClient({ data: aroma, error: null })

    assert.deepEqual(await insertAroma(client, '  Vainilla  '), aroma)
    assert.deepEqual(client.calls, [
      { table: 'aromas', row: { name: 'Vainilla' }, columns: 'name' },
    ])
  })

  it('rechaza un nombre vacío antes de consultar la base', async () => {
    const client = createFakeInsertClient({ data: null, error: null })

    await assert.rejects(() => insertAroma(client, '   '), /Ingresá un nombre/)
    assert.deepEqual(client.calls, [])
  })

  it('explica cuando el aroma ya existe', async () => {
    const client = createFakeInsertClient({
      data: null,
      error: { code: '23505', message: 'duplicate key' },
    })

    await assert.rejects(() => insertAroma(client, 'Romero'), /Ya existe un aroma/)
  })

  it('informa otros errores del alta', async () => {
    const client = createFakeInsertClient({ data: null, error: { message: 'boom' } })

    await assert.rejects(() => insertAroma(client, 'Romero'), /boom/)
  })
})
