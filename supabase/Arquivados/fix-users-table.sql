-- =====================================================
-- FIX: Erro 400 ao criar usuário
-- Pharmacy.IA - Supabase Auth Migration
-- =====================================================
--
-- PROBLEMA:
-- A coluna 'id' na tabela 'users' tem DEFAULT gen_random_uuid()
-- mas tentamos inserir o UUID do Supabase Auth manualmente,
-- causando erro 400 (Bad Request)
--
-- SOLUÇÃO:
-- Remover o DEFAULT para permitir inserção manual do UUID
--
-- Execute este script no SQL Editor do Supabase
-- =====================================================

-- Remover DEFAULT da coluna id
ALTER TABLE users ALTER COLUMN id DROP DEFAULT;

-- Verificar se funcionou
SELECT column_name, column_default
FROM information_schema.columns
WHERE table_name = 'users' AND column_name = 'id';

-- Resultado esperado:
-- column_name | column_default
-- ------------+----------------
-- id          | (null)

-- =====================================================
-- APÓS EXECUTAR:
-- Teste o cadastro novamente em /cadastro/passo-2
-- O erro 400 deve estar resolvido
-- =====================================================
