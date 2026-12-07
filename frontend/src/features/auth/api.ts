import type { z } from 'zod'
import { request } from '@/shared/api/http'
import { useAuthStore } from './store'
import { loginResponseSchema, registerResponseSchema } from './schemas'
import type { LoginResponse, RegisterResponse, loginSchema, registerSchema } from './schemas'

export async function postLogin(body: z.infer<typeof loginSchema>): Promise<LoginResponse> {
  const response = await request(
    { method: 'POST', url: '/auth/login', data: body },
    loginResponseSchema,
  )
  useAuthStore.getState().setSession(response.user)
  return response
}

export async function postRegister(
  body: z.infer<typeof registerSchema>,
): Promise<RegisterResponse> {
  return request({ method: 'POST', url: '/auth/register', data: body }, registerResponseSchema)
}
