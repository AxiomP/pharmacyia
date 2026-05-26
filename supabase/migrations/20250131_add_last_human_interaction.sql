-- Adiciona coluna para rastrear última interação humana na conversa
-- Usada para silenciar a IA por 30 minutos após atendimento humano

ALTER TABLE conversations
ADD COLUMN IF NOT EXISTS last_human_interaction_at TIMESTAMP WITH TIME ZONE;

COMMENT ON COLUMN conversations.last_human_interaction_at IS 'Timestamp da última mensagem enviada por um atendente humano. Usada para silenciar respostas automáticas da IA por 30 minutos.';
