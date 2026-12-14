const API = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'
export type Session = { accessToken: string; refreshToken: string; expiresIn: number }
export type ApiError = { status: number; code: string; message: string; contextId?: string; details?: { field?: string; constraint?: string }[] }
let session: Session | null = null
let refreshing: Promise<boolean> | null = null
export const setSession = (value: Session | null) => { session = value; if (typeof localStorage === 'undefined') return; if (value) localStorage.setItem('subasta.session', JSON.stringify(value)); else localStorage.removeItem('subasta.session') }
export const getSession = (): Session | null => {
  if (session) return session
  try { const raw = localStorage.getItem('subasta.session'); session = raw ? JSON.parse(raw) as Session : null } catch { session = null }
  return session
}
const errorMessages: Record<string, string> = {
  CREDENCIALES_INVALIDAS: 'El correo electrónico o la contraseña son incorrectos.',
  CORREO_NO_VERIFICADO: 'Debes verificar tu correo electrónico antes de iniciar sesión.',
  PERFIL_NO_ACTIVO: 'Tu solicitud aún está en revisión. Te notificaremos por correo cuando sea aprobada.',
  PERFIL_RECHAZADO: 'Tu solicitud fue rechazada. Revisa el correo electrónico asociado para conocer los detalles.',
  CONFLICTO: 'Ya existe un registro con estos datos.',
  HTTP_ERROR: 'No fue posible completar la solicitud. Inténtalo de nuevo.',
}
export function humanizeErrorMessage(message: string | undefined, code?: string): string {
  if (!message || /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/.test(message)) return errorMessages[code ?? ''] ?? 'No fue posible completar la solicitud. Inténtalo de nuevo.'
  return message
}
export class HttpError extends Error { constructor(public payload: ApiError) { super(humanizeErrorMessage(payload.message, payload.code)); this.name = 'HttpError' } }
async function renew(): Promise<boolean> {
  const current = getSession(); if (!current?.refreshToken) return false
  if (!refreshing) refreshing = fetch(`${API}/auth/tokens`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ grantType: 'refresh_token', refreshToken: current.refreshToken }) }).then(async response => {
    if (!response.ok) { setSession(null); return false }
    const tokens = await response.json() as Session; setSession(tokens); return true
  }).catch(() => { setSession(null); return false }).finally(() => { refreshing = null })
  return refreshing
}
type RequestOptions = { method?: string; body?: unknown; headers?: HeadersInit; idempotent?: boolean; ifMatch?: string; authenticated?: boolean }
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const idempotencyKey = options.idempotent ? crypto.randomUUID() : undefined
  const execute = async (retry: boolean): Promise<Response> => {
    const headers = new Headers(options.headers)
    const sessionNow = getSession()
    if (options.authenticated !== false && sessionNow?.accessToken) headers.set('Authorization', `Bearer ${sessionNow.accessToken}`)
    if (idempotencyKey) headers.set('Idempotency-Key', idempotencyKey)
    if (options.ifMatch) headers.set('If-Match', options.ifMatch)
    let body: BodyInit | undefined
    if (options.body instanceof FormData || options.body instanceof Blob) body = options.body
    else if (options.body !== undefined) { headers.set('Content-Type', 'application/json'); body = JSON.stringify(options.body) }
    let response: Response
    try { response = await fetch(`${API}${path}`, { method: options.method ?? 'GET', headers, body }) }
    catch { throw new Error('No fue posible conectar con el servicio. Revisa tu conexión e inténtalo de nuevo.') }
    if (response.status === 401 && retry && options.authenticated !== false && await renew()) return execute(false)
    return response
  }
  const response = await execute(true)
  if (!response.ok) {
    let data: ApiError
    try { data = await response.json() as ApiError } catch { data = { status: response.status, code: 'HTTP_ERROR', message: response.statusText || 'No fue posible completar la solicitud' } }
    throw new HttpError(data)
  }
  if (response.status === 204) return undefined as T
  return await response.json() as T
}
export async function authorizedFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const send = () => {
    const headers = new Headers(init.headers)
    const current = getSession()
    if (current?.accessToken) headers.set('Authorization', `Bearer ${current.accessToken}`)
    return fetch(`${API}${path}`, { ...init, headers })
  }
  let response = await send()
  if (response.status === 401 && await renew()) response = await send()
  return response
}
export async function download(path: string): Promise<Blob> {
  const current = getSession()
  let response = await fetch(`${API}${path}`, { headers: current?.accessToken ? { Authorization: `Bearer ${current.accessToken}` } : {} })
  if (response.status === 401 && await renew()) { const next = getSession(); response = await fetch(`${API}${path}`, { headers: next?.accessToken ? { Authorization: `Bearer ${next.accessToken}` } : {} }) }
  if (!response.ok) { let error: ApiError; try { error = await response.json() as ApiError } catch { error = { status: response.status, code: 'HTTP_ERROR', message: 'No fue posible descargar el documento' } }; throw new HttpError(error) }
  return response.blob()
}
