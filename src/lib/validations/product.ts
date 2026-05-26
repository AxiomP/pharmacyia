import { z } from 'zod'

export const productSchema = z.object({
  ean: z
    .string()
    .min(8, 'EAN deve ter no mínimo 8 dígitos')
    .max(13, 'EAN deve ter no máximo 13 dígitos')
    .regex(/^\d+$/, 'EAN deve conter apenas números')
    .optional()
    .or(z.literal('')),

  descricao: z
    .string()
    .min(3, 'Descrição deve ter no mínimo 3 caracteres')
    .max(500, 'Descrição deve ter no máximo 500 caracteres'),

  categoria: z
    .enum(['RX', 'GX', 'HB', 'SIMILAR'], {
      errorMap: () => ({ message: 'Selecione uma categoria válida' }),
    })
    .optional()
    .or(z.literal('')),

  subcategoria: z
    .string()
    .max(100, 'Subcategoria deve ter no máximo 100 caracteres')
    .optional()
    .or(z.literal('')),

  quantidade_comprimidos: z
    .number()
    .int('Quantidade deve ser um número inteiro')
    .positive('Quantidade deve ser maior que zero')
    .optional()
    .or(z.literal(0).transform(() => undefined)),

  dosagem_ml: z
    .number()
    .positive('Dosagem deve ser maior que zero')
    .optional()
    .or(z.literal(0).transform(() => undefined)),

  dosagem_unidade: z
    .string()
    .max(10, 'Unidade deve ter no máximo 10 caracteres')
    .optional()
    .or(z.literal('')),

  uso_continuo: z.boolean().default(false),

  preco_venda: z
    .number()
    .positive('Preço de venda deve ser maior que zero')
    .optional()
    .or(z.literal(0).transform(() => undefined)),

  preco_custo: z
    .number()
    .positive('Preço de custo deve ser maior que zero')
    .optional()
    .or(z.literal(0).transform(() => undefined)),

  ativo: z.boolean().default(true),
})

export type ProductFormData = z.infer<typeof productSchema>

// Schema para importação de CSV - Aceita múltiplos formatos de colunas
export const productImportSchema = z.object({
  // Aceita "descricao", "DESCRIÇÃO", ou "DESCRIÇAO"
  descricao: z.string().optional(),
  DESCRIÇÃO: z.string().optional(),
  DESCRIÇAO: z.string().optional(),

  // Aceita "ean" ou "Código de Barras"
  ean: z.string().optional(),
  'Código de Barras': z.string().optional(),

  // Aceita "subcategoria" ou "Fabricante"
  categoria: z.string().optional(),
  subcategoria: z.string().optional(),
  Fabricante: z.string().optional(),

  // Campos opcionais adicionais
  quantidade_comprimidos: z.string().optional(),
  dosagem_ml: z.string().optional(),
  dosagem_unidade: z.string().optional(),
  uso_continuo: z.string().optional(),
  preco_venda: z.string().optional(),
  preco_custo: z.string().optional(),
}).transform((data) => {
  // Normalizar campos para formato padrão
  return {
    descricao: data.descricao || data.DESCRIÇÃO || data.DESCRIÇAO || '',
    ean: data.ean || data['Código de Barras'] || undefined,
    categoria: data.categoria || undefined,
    subcategoria: data.subcategoria || data.Fabricante || undefined,
    quantidade_comprimidos: data.quantidade_comprimidos,
    dosagem_ml: data.dosagem_ml,
    dosagem_unidade: data.dosagem_unidade,
    uso_continuo: data.uso_continuo,
    preco_venda: data.preco_venda,
    preco_custo: data.preco_custo,
  }
}).refine((data) => data.descricao && data.descricao.length > 0, {
  message: 'Descrição é obrigatória',
  path: ['descricao'],
})

export type ProductImportData = z.infer<typeof productImportSchema>
