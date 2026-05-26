-- =====================================================
-- Migration: 004_chatbot_tables.sql
-- Descrição: Cria tabelas para configuração do chatbot e FAQs
-- Data: 2025-01-16
-- =====================================================

-- Tabela: chatbot_configs
-- Armazena as configurações do chatbot por farmácia
CREATE TABLE IF NOT EXISTS chatbot_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,

    -- Mensagens automáticas
    welcome_message TEXT DEFAULT 'Olá! 👋 Bem-vindo à nossa farmácia. Como posso ajudá-lo hoje?',
    away_message TEXT DEFAULT 'Obrigado pela mensagem! Estamos fora do horário de atendimento. Retornaremos em breve.',
    transfer_message TEXT DEFAULT 'Entendo que você gostaria de falar com um atendente. Vou transferir você agora. Por favor, aguarde um momento.',

    -- Configurações de funcionamento
    is_active BOOLEAN DEFAULT true,
    delay_seconds INTEGER DEFAULT 1 CHECK (delay_seconds >= 0 AND delay_seconds <= 5),
    max_unknown_before_escalate INTEGER DEFAULT 3 CHECK (max_unknown_before_escalate >= 1 AND max_unknown_before_escalate <= 10),

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Constraint: apenas uma configuração por farmácia
    CONSTRAINT unique_pharmacy_chatbot_config UNIQUE (pharmacy_id)
);

-- Tabela: chatbot_faqs
-- Armazena as perguntas frequentes configuradas
CREATE TABLE IF NOT EXISTS chatbot_faqs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pharmacy_id UUID NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,

    -- Conteúdo da FAQ
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    keywords TEXT[] DEFAULT '{}',
    category TEXT,

    -- Controle
    is_active BOOLEAN DEFAULT true,
    display_order INTEGER DEFAULT 0,

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- Índices
-- =====================================================

-- Índice para busca por pharmacy_id em chatbot_configs
CREATE INDEX IF NOT EXISTS idx_chatbot_configs_pharmacy_id
ON chatbot_configs(pharmacy_id);

-- Índice para busca por pharmacy_id em chatbot_faqs
CREATE INDEX IF NOT EXISTS idx_chatbot_faqs_pharmacy_id
ON chatbot_faqs(pharmacy_id);

-- Índice para ordenação das FAQs
CREATE INDEX IF NOT EXISTS idx_chatbot_faqs_order
ON chatbot_faqs(pharmacy_id, display_order);

-- Índice GIN para busca por keywords
CREATE INDEX IF NOT EXISTS idx_chatbot_faqs_keywords
ON chatbot_faqs USING GIN(keywords);

-- Índice para FAQs ativas
CREATE INDEX IF NOT EXISTS idx_chatbot_faqs_active
ON chatbot_faqs(pharmacy_id, is_active) WHERE is_active = true;

-- =====================================================
-- Triggers para updated_at
-- =====================================================

-- Trigger para chatbot_configs
CREATE TRIGGER update_chatbot_configs_updated_at
    BEFORE UPDATE ON chatbot_configs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Trigger para chatbot_faqs
CREATE TRIGGER update_chatbot_faqs_updated_at
    BEFORE UPDATE ON chatbot_faqs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- Row Level Security (RLS)
-- =====================================================

-- Habilitar RLS nas tabelas
ALTER TABLE chatbot_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_faqs ENABLE ROW LEVEL SECURITY;

-- Policy para chatbot_configs: usuários só podem ver/editar configs da sua farmácia
CREATE POLICY "Users can view their pharmacy chatbot config" ON chatbot_configs
    FOR SELECT
    USING (
        pharmacy_id IN (
            SELECT pharmacy_id FROM users WHERE id = auth.uid()
        )
    );

CREATE POLICY "Users can insert their pharmacy chatbot config" ON chatbot_configs
    FOR INSERT
    WITH CHECK (
        pharmacy_id IN (
            SELECT pharmacy_id FROM users WHERE id = auth.uid()
        )
    );

CREATE POLICY "Users can update their pharmacy chatbot config" ON chatbot_configs
    FOR UPDATE
    USING (
        pharmacy_id IN (
            SELECT pharmacy_id FROM users WHERE id = auth.uid()
        )
    )
    WITH CHECK (
        pharmacy_id IN (
            SELECT pharmacy_id FROM users WHERE id = auth.uid()
        )
    );

-- Policy para chatbot_faqs: usuários só podem ver/editar FAQs da sua farmácia
CREATE POLICY "Users can view their pharmacy faqs" ON chatbot_faqs
    FOR SELECT
    USING (
        pharmacy_id IN (
            SELECT pharmacy_id FROM users WHERE id = auth.uid()
        )
    );

CREATE POLICY "Users can insert their pharmacy faqs" ON chatbot_faqs
    FOR INSERT
    WITH CHECK (
        pharmacy_id IN (
            SELECT pharmacy_id FROM users WHERE id = auth.uid()
        )
    );

CREATE POLICY "Users can update their pharmacy faqs" ON chatbot_faqs
    FOR UPDATE
    USING (
        pharmacy_id IN (
            SELECT pharmacy_id FROM users WHERE id = auth.uid()
        )
    )
    WITH CHECK (
        pharmacy_id IN (
            SELECT pharmacy_id FROM users WHERE id = auth.uid()
        )
    );

CREATE POLICY "Users can delete their pharmacy faqs" ON chatbot_faqs
    FOR DELETE
    USING (
        pharmacy_id IN (
            SELECT pharmacy_id FROM users WHERE id = auth.uid()
        )
    );

-- =====================================================
-- Comentários nas tabelas
-- =====================================================

COMMENT ON TABLE chatbot_configs IS 'Configurações do chatbot por farmácia';
COMMENT ON TABLE chatbot_faqs IS 'Perguntas frequentes configuradas para o chatbot';

COMMENT ON COLUMN chatbot_configs.welcome_message IS 'Mensagem enviada quando um cliente inicia conversa';
COMMENT ON COLUMN chatbot_configs.away_message IS 'Mensagem enviada fora do horário de funcionamento';
COMMENT ON COLUMN chatbot_configs.transfer_message IS 'Mensagem enviada quando transfere para atendente humano';
COMMENT ON COLUMN chatbot_configs.is_active IS 'Se o chatbot está ativo para esta farmácia';
COMMENT ON COLUMN chatbot_configs.delay_seconds IS 'Delay em segundos antes de enviar resposta (0-5)';
COMMENT ON COLUMN chatbot_configs.max_unknown_before_escalate IS 'Quantas mensagens não compreendidas antes de escalar para humano';

COMMENT ON COLUMN chatbot_faqs.question IS 'Pergunta que o cliente pode fazer';
COMMENT ON COLUMN chatbot_faqs.answer IS 'Resposta automática para a pergunta';
COMMENT ON COLUMN chatbot_faqs.keywords IS 'Palavras-chave para matching da pergunta';
COMMENT ON COLUMN chatbot_faqs.category IS 'Categoria da FAQ (ex: Horário, Entrega, Pagamento)';
COMMENT ON COLUMN chatbot_faqs.display_order IS 'Ordem de exibição na interface de configuração';
