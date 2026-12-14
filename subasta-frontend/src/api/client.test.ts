import { afterEach, describe, expect, it, vi } from 'vitest'
import { request, HttpError, setSession } from './client'

afterEach(() => { vi.restoreAllMocks(); setSession(null) })

describe('API client', () => {
  it('sets an idempotency UUID on idempotent commands', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ id: '1' }), { status: 201 }))
    await request('/lots/abc/bids', { method: 'POST', body: { amount: 100 }, idempotent: true, authenticated: false })
    const headers = new Headers(fetchMock.mock.calls[0]?.[1]?.headers)
    expect(headers.get('Idempotency-Key')).toMatch(/^[0-9a-f-]{36}$/i)
    expect(headers.get('Content-Type')).toBe('application/json')
  })

  it('sends If-Match for optimistic concurrency and parses an API error', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ status: 412, code: 'VERSION_CONFLICT', message: 'Actualiza el expediente', contextId: 'ctx', details: [] }), { status: 412 }))
    await expect(request('/reviews/applications/1/decision', { method: 'PATCH', body: { decision: 'APROBAR' }, ifMatch: '4' })).rejects.toMatchObject({ payload: { code: 'VERSION_CONFLICT' } })
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('If-Match')).toBe('4')
  })

  it('keeps the backend error shape available to the UI', () => {
    const error = new HttpError({ status: 422, code: 'VALIDACION_INVALIDA', message: 'Revisa los datos', details: [{ field: 'vin' }] })
    expect(error.message).toBe('Revisa los datos')
    expect(error.payload.details?.[0]?.field).toBe('vin')
  })

  it('shows a Spanish fallback when the API message is only a technical code', () => {
    const error = new HttpError({ status: 403, code: 'CORREO_NO_VERIFICADO', message: 'CORREO_NO_VERIFICADO' })
    expect(error.message).toBe('Debes verificar tu correo electrónico antes de iniciar sesión.')
  })
})
