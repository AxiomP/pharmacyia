-- Migration: Adicionar array de JIDs para correlacionar identidades LID do WhatsApp
-- Problema: WhatsApp pode alternar entre formatos de JID (telefone@s.whatsapp.net e LID@lid)
-- Solucao: Armazenar historico de todos os JIDs conhecidos para cada conversa

-- 1. Adicionar coluna para armazenar array de JIDs conhecidos
ALTER TABLE conversations
ADD COLUMN IF NOT EXISTS whatsapp_jids TEXT[] DEFAULT '{}';

-- 2. Popular a nova coluna com JIDs existentes (migrar dados legados)
UPDATE conversations
SET whatsapp_jids = ARRAY[last_whatsapp_jid]
WHERE last_whatsapp_jid IS NOT NULL
  AND (whatsapp_jids IS NULL OR whatsapp_jids = '{}');

-- 3. Criar indice GIN para busca eficiente no array
CREATE INDEX IF NOT EXISTS idx_conversations_whatsapp_jids
ON conversations USING GIN (whatsapp_jids);

-- 4. Criar funcao para adicionar JID ao array sem duplicatas
-- Usa verificacao atomica para evitar race conditions
CREATE OR REPLACE FUNCTION append_jid_if_not_exists(
  p_conversation_id UUID,
  p_jid TEXT
) RETURNS VOID AS $$
BEGIN
  UPDATE conversations
  SET whatsapp_jids = array_append(COALESCE(whatsapp_jids, '{}'), p_jid)
  WHERE id = p_conversation_id
    AND NOT (p_jid = ANY(COALESCE(whatsapp_jids, '{}')));
END;
$$ LANGUAGE plpgsql;

-- Comentario na coluna para documentacao
COMMENT ON COLUMN conversations.whatsapp_jids IS 'Array de JIDs conhecidos para esta conversa. Permite correlacionar mensagens quando WhatsApp alterna entre formatos (telefone@s.whatsapp.net e LID@lid)';
