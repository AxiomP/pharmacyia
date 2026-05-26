-- =====================================================
-- DIAGNÓSTICO DO SCHEMA DO BANCO DE DADOS
-- Pharmacy.IA - Script de Diagnóstico Completo
-- =====================================================
--
-- INSTRUÇÕES:
-- 1. Copie TODO este arquivo
-- 2. Cole no SQL Editor do Supabase
-- 3. Execute o script completo (ou seção por seção)
-- 4. Copie TODOS os resultados e compartilhe
--
-- =====================================================

-- =====================================================
-- 1. LISTAR TODAS AS TABELAS EXISTENTES
-- =====================================================
SELECT
  table_name,
  CASE
    WHEN table_name IN ('pharmacies', 'users', 'products', 'customers', 'sales', 'sale_items',
                        'repurchase_patterns', 'conversations', 'messages', 'chatbot_faqs',
                        'chatbot_configs', 'subscriptions', 'payments', 'imports', 'audit_logs')
    THEN '✓ Schema Base'
    WHEN table_name = 'notifications' THEN '✓ Migration 001'
    ELSE '? Desconhecida'
  END as origem
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- =====================================================
-- 2. VERIFICAR ESTRUTURA DA TABELA PHARMACIES
-- =====================================================
SELECT
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'pharmacies' AND table_schema = 'public'
ORDER BY ordinal_position;

-- VERIFICAR SE EXISTE pharmacy_id (NÃO DEVERIA EXISTIR)
SELECT COUNT(*) as tem_pharmacy_id
FROM information_schema.columns
WHERE table_name = 'pharmacies'
  AND table_schema = 'public'
  AND column_name = 'pharmacy_id';

-- =====================================================
-- 3. VERIFICAR ESTRUTURA DA TABELA USERS
-- =====================================================
SELECT
  column_name,
  data_type,
  character_maximum_length,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'users' AND table_schema = 'public'
ORDER BY ordinal_position;

-- VERIFICAR SE EXISTE pharmacy_id (DEVERIA EXISTIR)
SELECT COUNT(*) as tem_pharmacy_id
FROM information_schema.columns
WHERE table_name = 'users'
  AND table_schema = 'public'
  AND column_name = 'pharmacy_id';

-- VERIFICAR SE É 'nome' OU 'name'
SELECT
  CASE
    WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'nome') THEN 'nome (CORRETO - Português)'
    WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'name') THEN 'name (ERRADO - Inglês)'
    ELSE 'NENHUM (ERRO CRÍTICO)'
  END as coluna_nome;

-- =====================================================
-- 4. VERIFICAR ESTRUTURA DA TABELA CUSTOMERS
-- =====================================================
SELECT
  column_name,
  data_type,
  character_maximum_length,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'customers' AND table_schema = 'public'
ORDER BY ordinal_position;

-- VERIFICAR SE EXISTE pharmacy_id (DEVERIA EXISTIR)
SELECT COUNT(*) as tem_pharmacy_id
FROM information_schema.columns
WHERE table_name = 'customers'
  AND table_schema = 'public'
  AND column_name = 'pharmacy_id';

-- VERIFICAR SE É 'nome_completo' OU 'nome'
SELECT
  CASE
    WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'nome_completo') THEN 'nome_completo (CORRETO)'
    WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'nome') THEN 'nome (ERRADO - deveria ser nome_completo)'
    ELSE 'NENHUM (ERRO CRÍTICO)'
  END as coluna_nome;

-- VERIFICAR SE É 'endereco' OU 'logradouro'
SELECT
  CASE
    WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'endereco') THEN 'endereco (CORRETO)'
    WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'logradouro') THEN 'logradouro (ERRADO - deveria ser endereco)'
    ELSE 'NENHUM (ERRO CRÍTICO)'
  END as coluna_endereco;

-- =====================================================
-- 5. VERIFICAR ESTRUTURA DA TABELA PRODUCTS
-- =====================================================
SELECT
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'products' AND table_schema = 'public'
ORDER BY ordinal_position;

-- VERIFICAR SE EXISTE pharmacy_id (DEVERIA EXISTIR)
SELECT COUNT(*) as tem_pharmacy_id
FROM information_schema.columns
WHERE table_name = 'products'
  AND table_schema = 'public'
  AND column_name = 'pharmacy_id';

-- =====================================================
-- 6. VERIFICAR ESTRUTURA DA TABELA SALES
-- =====================================================
SELECT
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'sales' AND table_schema = 'public'
ORDER BY ordinal_position;

-- VERIFICAR SE EXISTE pharmacy_id (DEVERIA EXISTIR)
SELECT COUNT(*) as tem_pharmacy_id
FROM information_schema.columns
WHERE table_name = 'sales'
  AND table_schema = 'public'
  AND column_name = 'pharmacy_id';

-- VERIFICAR SE É 'valor_total' OU 'total'
SELECT
  CASE
    WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales' AND column_name = 'valor_total') THEN 'valor_total (CORRETO)'
    WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales' AND column_name = 'total') THEN 'total (ERRADO - deveria ser valor_total)'
    ELSE 'NENHUM (ERRO CRÍTICO)'
  END as coluna_valor;

-- =====================================================
-- 7. VERIFICAR ESTRUTURA DA TABELA SALE_ITEMS
-- =====================================================
SELECT
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'sale_items' AND table_schema = 'public'
ORDER BY ordinal_position;

-- VERIFICAR SE É 'quantidade' OU 'quantity'
SELECT
  CASE
    WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sale_items' AND column_name = 'quantidade') THEN 'quantidade (CORRETO)'
    WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sale_items' AND column_name = 'quantity') THEN 'quantity (ERRADO - deveria ser quantidade)'
    ELSE 'NENHUM (ERRO CRÍTICO)'
  END as coluna_quantidade;

-- =====================================================
-- 8. RESUMO: TODAS AS TABELAS COM/SEM pharmacy_id
-- =====================================================
SELECT
  t.table_name,
  CASE
    WHEN c.column_name IS NOT NULL THEN '✓ TEM pharmacy_id'
    WHEN t.table_name = 'pharmacies' THEN '✓ NÃO TEM (correto - é a raiz)'
    WHEN t.table_name = 'sale_items' THEN '✓ NÃO TEM (correto - usa sale_id)'
    WHEN t.table_name = 'messages' THEN '✓ NÃO TEM (correto - usa conversation_id)'
    ELSE '✗ FALTA pharmacy_id (ERRO)'
  END as status_pharmacy_id
FROM information_schema.tables t
LEFT JOIN information_schema.columns c
  ON t.table_name = c.table_name
  AND c.column_name = 'pharmacy_id'
  AND c.table_schema = 'public'
WHERE t.table_schema = 'public'
  AND t.table_type = 'BASE TABLE'
ORDER BY t.table_name;

-- =====================================================
-- 9. VERIFICAR POLÍTICAS RLS EXISTENTES
-- =====================================================
SELECT
  schemaname,
  tablename,
  policyname,
  CASE
    WHEN cmd = 'SELECT' THEN 'SELECT'
    WHEN cmd = 'INSERT' THEN 'INSERT'
    WHEN cmd = 'UPDATE' THEN 'UPDATE'
    WHEN cmd = 'DELETE' THEN 'DELETE'
    WHEN cmd = '*' THEN 'ALL'
    ELSE cmd
  END as tipo_operacao
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- CONTAR POLÍTICAS POR TABELA
SELECT
  tablename,
  COUNT(*) as total_politicas
FROM pg_policies
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY tablename;

-- =====================================================
-- 10. VERIFICAR SE FUNÇÃO HELPER EXISTE
-- =====================================================
SELECT
  proname as nome_funcao,
  prosrc as codigo_funcao
FROM pg_proc
WHERE proname = 'get_user_pharmacy_id';

-- Se não existir, retorna vazio
SELECT
  CASE
    WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_user_pharmacy_id')
    THEN '✓ Função helper existe (RLS policies FIXED)'
    ELSE '✗ Função helper NÃO existe (usando RLS policies original - PODE TER RECURSÃO)'
  END as status_funcao_helper;

-- =====================================================
-- 11. VERIFICAR FOREIGN KEYS PARA pharmacy_id
-- =====================================================
SELECT
  tc.table_name,
  kcu.column_name,
  ccu.table_name AS foreign_table_name,
  ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
  ON tc.constraint_name = kcu.constraint_name
  AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_name = tc.constraint_name
  AND ccu.table_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY'
  AND kcu.column_name = 'pharmacy_id'
  AND tc.table_schema = 'public'
ORDER BY tc.table_name;

-- =====================================================
-- 12. VERIFICAR ÍNDICES RELACIONADOS A pharmacy_id
-- =====================================================
SELECT
  schemaname,
  tablename,
  indexname,
  indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND indexdef LIKE '%pharmacy_id%'
ORDER BY tablename, indexname;

-- =====================================================
-- 13. TESTE DE INTEGRIDADE: Verificar se há dados
-- =====================================================
SELECT
  (SELECT COUNT(*) FROM pharmacies) as total_pharmacies,
  (SELECT COUNT(*) FROM users) as total_users,
  (SELECT COUNT(*) FROM customers) as total_customers,
  (SELECT COUNT(*) FROM products) as total_products,
  (SELECT COUNT(*) FROM sales) as total_sales;

-- =====================================================
-- FIM DO DIAGNÓSTICO
-- =====================================================
--
-- COMPARTILHE TODOS OS RESULTADOS DESTE SCRIPT
-- para que possamos identificar o problema exato
-- e aplicar a correção apropriada.
--
-- =====================================================
