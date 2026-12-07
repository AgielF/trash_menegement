import axios, { type AxiosRequestConfig } from 'axios'
import { z } from 'zod'
import { env } from '@/config/env'
import { showGlobalToast } from '@/shared/components/ui/toast-constants'

export class ApiError extends Error {
  readonly status: number | null
  readonly code: string | null
  constructor(message: string, status: number | null, code: string | null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

interface HttpHooks {
  onUnauthorized: () => void
  /** Request auth (login/register) tidak memicu onUnauthorized. */
  isAuthRequest: (url: string) => boolean
}

let hooks: HttpHooks = {
  onUnauthorized: () => undefined,
  isAuthRequest: () => false,
}

/** Dipanggil sekali di app/ untuk menyambungkan store auth tanpa impor melingkar. */
export function configureHttp(next: HttpHooks): void {
  hooks = next
}

const CSRF_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])
const CSRF_HEADER = 'X-CSRF-Token'
const csrfResponseSchema = z.object({ csrfToken: z.string().min(1) })

let csrfToken: string | null = null

/** Ambil token CSRF dari backend; cache hanya di memory, bukan localStorage. */
export async function getCsrfToken(): Promise<string> {
  const response = await request({ method: 'GET', url: '/auth/csrf' }, csrfResponseSchema)
  csrfToken = response.csrfToken
  return csrfToken
}

export function clearCsrfToken(): void {
  csrfToken = null
}

export const http = axios.create({
  baseURL: env.VITE_API_URL,
  timeout: 15_000,
  withCredentials: true,
})

http.interceptors.request.use(async (config) => {
  const method = config.method?.toUpperCase() ?? 'GET'
  if (CSRF_METHODS.has(method)) {
    const token = csrfToken ?? (await getCsrfToken())
    config.headers.set(CSRF_HEADER, token)
  }
  return config
})

http.interceptors.response.use(undefined, (error: unknown) => {
  if (!axios.isAxiosError(error)) {
    return Promise.reject(
      error instanceof Error ? error : new Error('Permintaan gagal.', { cause: error }),
    )
  }
  const status = error.response?.status ?? null
  if (status === 401) {
    csrfToken = null
    if (!hooks.isAuthRequest(error.config?.url ?? '')) hooks.onUnauthorized()
  }
  const data: unknown = error.response?.data
  const rawMessage: unknown =
    typeof data === 'object' && data !== null && 'message' in data
      ? (data as { message?: unknown }).message
      : undefined
  // NestJS validasi mengembalikan `message` sebagai array; gabung dengan ', '.
  const backendMessage =
    typeof rawMessage === 'string'
      ? rawMessage
      : Array.isArray(rawMessage)
        ? rawMessage.map((m) => (typeof m === 'string' ? m : JSON.stringify(m))).join(', ')
        : null
  const fallbackMessage =
    status === null
      ? 'Tidak dapat terhubung ke server. Harap periksa koneksi internet.'
      : status === 401
        ? 'Sesi login telah berakhir. Harap login ulang.'
        : status === 403
          ? 'Anda tidak memiliki izin untuk mengakses ini.'
          : status === 404
            ? 'Data tidak ditemukan.'
            : status === 429
              ? 'Terlalu banyak permintaan. Coba lagi beberapa saat.'
              : status >= 500
                ? 'Terjadi kesalahan pada server. Coba lagi nanti.'
                : 'Terjadi kesalahan saat mengirim permintaan.'
  // 429 Too Many Requests: tidak ada retry otomatis; beri tahu pengguna ringan.
  if (status === 429) {
    showGlobalToast('Terlalu banyak permintaan, tunggu sebentar.', 'warning')
  }
  const message = backendMessage ?? fallbackMessage
  return Promise.reject(new ApiError(message, status, error.code ?? null))
})

/** Respons divalidasi skema bila skema diberikan; tanpa skema mengembalikan data mentah. */
export async function request<S extends z.ZodType>(
  config: AxiosRequestConfig,
  schema: S,
): Promise<z.infer<S>>
export async function request(config: AxiosRequestConfig): Promise<unknown>
export async function request(config: AxiosRequestConfig, schema?: z.ZodType): Promise<unknown> {
  const response = await http.request<unknown>(config)
  return schema === undefined ? response.data : schema.parse(response.data)
}
