import { z } from 'zod'

export const userProfileSchema = z.object({
  nome: z.string().min(1, 'Nome é obrigatório'),
  email: z.string().email('E-mail inválido'),
  phone: z.string().optional().nullable(),
  role: z.string().optional().nullable(),
})

export type UserProfileFormData = z.infer<typeof userProfileSchema>