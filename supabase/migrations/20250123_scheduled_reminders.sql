-- ============================================================================
-- Migration: scheduled_reminders
-- Sistema de Lembretes Automáticos para Medicamentos de Uso Contínuo
-- Data: 2025-01-23
-- ============================================================================

-- ============================================================================
-- TABELA: scheduled_reminders
-- Armazena lembretes agendados para envio via WhatsApp
-- ============================================================================
CREATE TABLE IF NOT EXISTS scheduled_reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE NOT NULL,
  customer_id UUID REFERENCES customers(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,

  -- Tipo de lembrete
  reminder_type VARCHAR(50) NOT NULL, -- 'repurchase', 'appointment', 'custom'

  -- Mensagem
  message_template TEXT NOT NULL,
  message_variables JSONB, -- Variáveis para substituição no template

  -- Agendamento
  scheduled_for TIMESTAMPTZ NOT NULL,
  scheduled_date DATE NOT NULL, -- Coluna separada para índice único (evita problema IMMUTABLE)

  -- Status
  status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'sent', 'failed', 'cancelled'

  -- Envio
  sent_at TIMESTAMPTZ,
  error_message TEXT,
  whatsapp_message_id VARCHAR(255),

  -- Metadata
  metadata JSONB, -- Dados adicionais (ex: urgency, dias_desde_compra)

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- ÍNDICES
-- ============================================================================

-- Índice principal para buscar lembretes pendentes a processar
CREATE INDEX IF NOT EXISTS idx_scheduled_reminders_pending
ON scheduled_reminders(scheduled_for, status)
WHERE status = 'pending';

-- Índice para buscar lembretes por farmácia
CREATE INDEX IF NOT EXISTS idx_scheduled_reminders_pharmacy
ON scheduled_reminders(pharmacy_id);

-- Índice para buscar lembretes por cliente
CREATE INDEX IF NOT EXISTS idx_scheduled_reminders_customer
ON scheduled_reminders(customer_id);

-- Índice para evitar lembretes duplicados (mesmo cliente + produto + tipo no mesmo dia)
-- Usa coluna scheduled_date (DATE) ao invés de cast de TIMESTAMPTZ para evitar erro IMMUTABLE
CREATE UNIQUE INDEX IF NOT EXISTS idx_scheduled_reminders_unique
ON scheduled_reminders(customer_id, product_id, reminder_type, scheduled_date)
WHERE status = 'pending';

-- ============================================================================
-- TRIGGER: Popular scheduled_date automaticamente a partir de scheduled_for
-- ============================================================================
CREATE OR REPLACE FUNCTION set_scheduled_date()
RETURNS TRIGGER AS $$
BEGIN
  -- Converte TIMESTAMPTZ para DATE no timezone de São Paulo
  NEW.scheduled_date := (NEW.scheduled_for AT TIME ZONE 'America/Sao_Paulo')::date;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_scheduled_date_trigger ON scheduled_reminders;
CREATE TRIGGER set_scheduled_date_trigger
  BEFORE INSERT OR UPDATE OF scheduled_for ON scheduled_reminders
  FOR EACH ROW EXECUTE FUNCTION set_scheduled_date();

-- ============================================================================
-- TRIGGER: Atualizar updated_at automaticamente
-- ============================================================================
DROP TRIGGER IF EXISTS update_scheduled_reminders_updated_at ON scheduled_reminders;
CREATE TRIGGER update_scheduled_reminders_updated_at
  BEFORE UPDATE ON scheduled_reminders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
ALTER TABLE scheduled_reminders ENABLE ROW LEVEL SECURITY;

-- Políticas RLS
CREATE POLICY "Users can view reminders in their pharmacy"
  ON scheduled_reminders FOR SELECT
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can insert reminders in their pharmacy"
  ON scheduled_reminders FOR INSERT
  WITH CHECK (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can update reminders in their pharmacy"
  ON scheduled_reminders FOR UPDATE
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can delete reminders in their pharmacy"
  ON scheduled_reminders FOR DELETE
  USING (pharmacy_id = get_user_pharmacy_id());

-- ============================================================================
-- COMENTÁRIOS
-- ============================================================================
COMMENT ON TABLE scheduled_reminders IS 'Lembretes agendados para envio via WhatsApp';
COMMENT ON COLUMN scheduled_reminders.reminder_type IS 'Tipo: repurchase (recompra), appointment (consulta), custom (personalizado)';
COMMENT ON COLUMN scheduled_reminders.status IS 'Status: pending (aguardando), sent (enviado), failed (falhou), cancelled (cancelado)';
COMMENT ON COLUMN scheduled_reminders.message_variables IS 'Variáveis JSON para substituição no template (ex: {customer_name, product_name})';

-- ============================================================================
-- FIM DA MIGRATION
-- ============================================================================
