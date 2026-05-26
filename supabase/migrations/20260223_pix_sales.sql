-- Adiciona colunas para rastreamento de pagamento PIX nas vendas
ALTER TABLE sales
  ADD COLUMN IF NOT EXISTS mercadopago_preference_id TEXT,
  ADD COLUMN IF NOT EXISTS mercadopago_payment_id TEXT;

-- Índice para lookup rápido pelo payment_id no webhook do MercadoPago
CREATE INDEX IF NOT EXISTS idx_sales_mp_payment ON sales(mercadopago_payment_id)
  WHERE mercadopago_payment_id IS NOT NULL;

-- Nota: O status 'aguardando_pagamento' é uma string válida para a coluna status (VARCHAR)
-- Não é necessário migração adicional para suportar esse novo valor.
