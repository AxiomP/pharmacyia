import { z } from 'zod'

// Schema para atualização das configurações do chatbot
export const chatbotConfigUpdateSchema = z.object({
  welcome_message: z
    .string()
    .max(1000, 'Mensagem de boas-vindas deve ter no máximo 1000 caracteres')
    .optional(),
  away_message: z
    .string()
    .max(1000, 'Mensagem fora do horário deve ter no máximo 1000 caracteres')
    .optional(),
  transfer_message: z
    .string()
    .max(500, 'Mensagem de transferência deve ter no máximo 500 caracteres')
    .optional(),
  is_active: z.boolean().optional(),
  delay_seconds: z
    .number()
    .int()
    .min(0, 'Delay mínimo é 0 segundos')
    .max(5, 'Delay máximo é 5 segundos')
    .optional(),
  max_unknown_before_escalate: z
    .number()
    .int()
    .min(1, 'Mínimo de 1 tentativa')
    .max(10, 'Máximo de 10 tentativas')
    .optional(),
})

export type ChatbotConfigUpdateData = z.infer<typeof chatbotConfigUpdateSchema>

// Schema para criação de FAQ
export const chatbotFaqCreateSchema = z.object({
  question: z
    .string()
    .min(5, 'Pergunta deve ter no mínimo 5 caracteres')
    .max(500, 'Pergunta deve ter no máximo 500 caracteres'),
  answer: z
    .string()
    .min(5, 'Resposta deve ter no mínimo 5 caracteres')
    .max(2000, 'Resposta deve ter no máximo 2000 caracteres'),
  keywords: z.array(z.string().max(50)).max(20, 'Máximo de 20 palavras-chave').optional(),
  category: z.string().max(50, 'Categoria deve ter no máximo 50 caracteres').optional(),
  is_active: z.boolean().default(true),
  display_order: z.number().int().min(0).default(0),
})

export type ChatbotFaqCreateData = z.infer<typeof chatbotFaqCreateSchema>

// Schema para atualização de FAQ
export const chatbotFaqUpdateSchema = z.object({
  question: z
    .string()
    .min(5, 'Pergunta deve ter no mínimo 5 caracteres')
    .max(500, 'Pergunta deve ter no máximo 500 caracteres')
    .optional(),
  answer: z
    .string()
    .min(5, 'Resposta deve ter no mínimo 5 caracteres')
    .max(2000, 'Resposta deve ter no máximo 2000 caracteres')
    .optional(),
  keywords: z.array(z.string().max(50)).max(20, 'Máximo de 20 palavras-chave').optional(),
  category: z.string().max(50, 'Categoria deve ter no máximo 50 caracteres').optional().nullable(),
  is_active: z.boolean().optional(),
  display_order: z.number().int().min(0).optional(),
})

export type ChatbotFaqUpdateData = z.infer<typeof chatbotFaqUpdateSchema>

// Categorias pré-definidas para FAQs
export const FAQ_CATEGORIES = [
  { value: 'horario', label: 'Horário' },
  { value: 'entrega', label: 'Entrega' },
  { value: 'pagamento', label: 'Pagamento' },
  { value: 'produtos', label: 'Produtos' },
  { value: 'localizacao', label: 'Localização' },
  { value: 'outro', label: 'Outro' },
] as const

export type FaqCategory = (typeof FAQ_CATEGORIES)[number]['value']
