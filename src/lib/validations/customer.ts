import { z } from 'zod'

// Validação de CPF (Mantida a sua lógica original que está correta)
function validateCPF(cpf: string): boolean {
  cpf = cpf.replace(/[^\d]/g, '')
  if (cpf.length !== 11) return false
  if (/^(\d)\1+$/.test(cpf)) return false

  let soma = 0
  for (let i = 0; i < 9; i++) soma += parseInt(cpf.charAt(i)) * (10 - i)
  let resto = 11 - (soma % 11)
  let digito1 = resto === 10 || resto === 11 ? 0 : resto
  if (digito1 !== parseInt(cpf.charAt(9))) return false

  soma = 0
  for (let i = 0; i < 10; i++) soma += parseInt(cpf.charAt(i)) * (11 - i)
  resto = 11 - (soma % 11)
  let digito2 = resto === 10 || resto === 11 ? 0 : resto
  if (digito2 !== parseInt(cpf.charAt(10))) return false

  return true
}

export const customerSchema = z.object({
  nome_completo: z.string().min(3, 'Nome completo deve ter no mínimo 3 caracteres'),
  
  cpf: z
    .string()
    .nullable() // Permite que o valor seja null
    .optional()
    .or(z.literal(''))
    .transform((val) => (val === '' || !val ? null : val.replace(/[^\d]/g, '')))
    .refine((val) => !val || validateCPF(val), {
      message: 'CPF inválido',
    }),

  email: z
    .string()
    .nullable() // Permite null
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), "Email inválido") // Validação manual se houver valor
    .transform((val) => (val === '' || !val ? null : val)),

  telefone: z
    .string()
    .nullable()
    .optional()
    .or(z.literal(''))
    .transform((val) => (val === '' || !val ? null : val)),

  endereco: z.string().nullable().optional().transform(v => v || null),
  numero: z.string().nullable().optional().transform(v => v || null),
  complemento: z.string().nullable().optional().transform(v => v || null),
  bairro: z.string().nullable().optional().transform(v => v || null),
  cidade: z.string().nullable().optional().transform(v => v || null),
  
  estado: z
    .string()
    .nullable()
    .optional()
    .or(z.literal(''))
    .transform((val) => (val === '' || !val ? null : val.toUpperCase())),

  cep: z
    .string()
    .nullable()
    .optional()
    .or(z.literal(''))
    .transform((val) => (val === '' || !val ? null : val.replace(/[^\d]/g, ''))),

  whatsapp: z.string().nullable().optional().transform(v => v || null),
  whatsapp_opt_in: z.boolean().default(true),

  tags: z.array(z.string()).default([]),
  observacoes: z.string().nullable().optional().transform(v => v || null),
})

export type CustomerFormData = z.infer<typeof customerSchema>

// Schema para importação de CSV
export const customerImportSchema = z.object({
  nome_completo: z.string(),
  cpf: z.string().transform(v => v.replace(/[^\d]/g, '')),
  email: z.string().email().optional().or(z.literal(null)),
  telefone: z.string().optional(),
  whatsapp: z.string().optional(),
  endereco: z.string().optional(),
  numero: z.string().optional(),
  bairro: z.string().optional(),
  cidade: z.string().optional(),
  estado: z.string().max(2).optional(),
  cep: z.string().optional(),
})

export type CustomerImportData = z.infer<typeof customerImportSchema>