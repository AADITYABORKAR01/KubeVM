import axios, { AxiosError } from 'axios'

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '') + '/api/v1'

export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30_000,
})

export interface ApiError {
  message: string
  code: string
}

apiClient.interceptors.response.use(
  (res) => res,
  (error: AxiosError<{ error?: string; code?: string }>) => {
    const msg = error.response?.data?.error ?? error.message ?? 'Unknown error'
    const code = error.response?.data?.code ?? 'UNKNOWN'
    const apiErr: ApiError = { message: msg, code }
    return Promise.reject(apiErr)
  }
)

export function getErrorMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err) {
    return (err as ApiError).message
  }
  return 'An unexpected error occurred'
}
