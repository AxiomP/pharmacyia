import { z } from 'zod'

// Schema para item de venda
export const saleItemSchema = z.object({
  product_id: z.string().uuid('ID do produto inválido'),
  product_descricao: z.string().min(1, 'Descrição do produto é obrigatória'),
  product_ean: z.string().nullable().optional(),
  quantidade_comprimidos: z.number().nullable().optional(),
  dosagem_ml: z.number().nullable().optional(),
  quantidade: z.number().positive('Quantidade deve ser maior que zero'),
  preco_unitario: z.number().positive('Preço unitário deve ser maior que zero'),
  preco_total: z.number().positive('Preço total deve ser maior que zero'),
})

// Schema para criação de venda
export const createSaleSchema = z.object({
  customer_id: z.string().uuid('ID do cliente inválido'),
  data_venda: z.string().datetime('Data de venda inválida').optional(),
  origem: z.enum(['manual', 'whatsapp', 'importacao']).default('manual'),
  metodo_pagamento: z
    .enum(['dinheiro', 'credito', 'debito', 'pix', 'outros'])
    .optional(),
  observacoes: z.string().nullable().optional(),
  items: z
    .array(saleItemSchema)
    .min(1, 'A venda deve ter pelo menos um item'),
})

// Schema para atualização de venda
export const updateSaleSchema = createSaleSchema.partial().extend({
  status: z.enum(['concluida', 'cancelada', 'pendente']).optional(),
})

// Types derivados dos schemas
export type SaleItem = z.infer<typeof saleItemSchema>
export type CreateSale = z.infer<typeof createSaleSchema>
export type UpdateSale = z.infer<typeof updateSaleSchema>
