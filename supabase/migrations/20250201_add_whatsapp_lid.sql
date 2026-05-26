-- Migration: Adicionar coluna whatsapp_lid para correlação LID ↔ Telefone
--
-- Problema: O WhatsApp usa dois formatos de identificação:
-- - Phone JID: 558499200636@s.whatsapp.net (contém o telefone real)
-- - LID: 136395461025862@lid (identificador interno, SEM relação com telefone)
--
-- Esta coluna armazena o LID dedicado do contato para busca eficiente.

-- Coluna dedicada para armazenar o LID do WhatsApp
ALTER TABLE conversations
ADD COLUMN IF NOT EXISTS whatsapp_lid VARCHAR(50);

-- Índice para busca rápida por LID
CREATE INDEX IF NOT EXISTS idx_conversations_whatsapp_lid
ON conversations(whatsapp_lid);

-- Comentário explicativo
COMMENT ON COLUMN conversations.whatsapp_lid IS
  'WhatsApp LID (Linked ID) - identificador alternativo usado pelo WhatsApp em algumas mensagens';
