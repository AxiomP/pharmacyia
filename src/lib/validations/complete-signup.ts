import { z } from 'zod'

// Validação de CNPJ
function validateCNPJ(cnpj: string): boolean {
  cnpj = cnpj.replace(/[^\d]/g, '')

  if (cnpj.length !== 14) return false

  // Elimina CNPJs invalidos conhecidos
  if (/^(\d)\1+$/.test(cnpj)) return false

  // Valida DVs
  let tamanho = cnpj.length - 2
  let numeros = cnpj.substring(0, tamanho)
  let digitos = cnpj.substring(tamanho)
  let soma = 0
  let pos = tamanho - 7

  for (let i = tamanho; i >= 1; i--) {
    soma += parseInt(numeros.charAt(tamanho - i)) * pos--
    if (pos < 2) pos = 9
  }

  let resultado = soma % 11 < 2 ? 0 : 11 - (soma % 11)
  if (resultado !== parseInt(digitos.charAt(0))) return false

  tamanho = tamanho + 1
  numeros = cnpj.substring(0, tamanho)
  soma = 0
  pos = tamanho - 7

  for (let i = tamanho; i >= 1; i--) {
    soma += parseInt(numeros.charAt(tamanho - i)) * pos--
    if (pos < 2) pos = 9
  }

  resultado = soma % 11 < 2 ? 0 : 11 - (soma % 11)
  if (resultado !== parseInt(digitos.charAt(1))) return false

  return true
}

/**
 * Schema de validação para completar cadastro de usuários OAuth
 * (usuários que fizeram login via Google/Social e precisam completar dados da farmácia)
 */
export const completeSignupSchema = z.object({
  // Dados da Farmácia
  cnpj: z
    .string()
    .min(14, 'CNPJ inválido')
    .refine((val) => validateCNPJ(val), {
      message: 'CNPJ inválido',
    }),
  razao_social: z.string().min(3, 'Razão social deve ter no mínimo 3 caracteres'),
  nome_fantasia: z.string().min(3, 'Nome fantasia deve ter no mínimo 3 caracteres'),
  telefone: z.string().min(10, 'Telefone inválido'),

  // Endereço
  cep: z.string().min(8, 'CEP inválido'),
  endereco: z.string().min(3, 'Endereço inválido'),
  numero: z.string().min(1, 'Número é obrigatório'),
  complemento: z.string().optional(),
  bairro: z.string().min(2, 'Bairro inválido'),
  cidade: z.string().min(2, 'Cidade inválida'),
  estado: z.string().length(2, 'Estado inválido'),

  // Plano
  plan: z.enum(['basic', 'complete']),

  // Pix
  pix_key: z.string().optional(),
})

export type CompleteSignupFormData = z.infer<typeof completeSignupSchema>
