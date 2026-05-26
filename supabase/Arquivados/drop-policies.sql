-- =====================================================
-- SCRIPT PARA REMOVER POLÍTICAS RLS ANTIGAS
-- Pharmacy.IA - Correção de Recursão Infinita
-- =====================================================
--
-- Execute este script PRIMEIRO no SQL Editor do Supabase
-- para remover todas as políticas antigas antes de aplicar
-- as novas políticas corrigidas
-- =====================================================

-- Desabilitar RLS temporariamente para limpeza
ALTER TABLE pharmacies DISABLE ROW LEVEL SECURITY;
ALTER TABLE users DISABLE ROW LEVEL SECURITY;
ALTER TABLE products DISABLE ROW LEVEL SECURITY;
ALTER TABLE customers DISABLE ROW LEVEL SECURITY;
ALTER TABLE sales DISABLE ROW LEVEL SECURITY;
ALTER TABLE sale_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE repurchase_patterns DISABLE ROW LEVEL SECURITY;
ALTER TABLE conversations DISABLE ROW LEVEL SECURITY;
ALTER TABLE messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_configs DISABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_faqs DISABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions DISABLE ROW LEVEL SECURITY;
ALTER TABLE payments DISABLE ROW LEVEL SECURITY;

-- Remover todas as políticas existentes
DROP POLICY IF EXISTS "Users can view own pharmacy" ON pharmacies;
DROP POLICY IF EXISTS "Users can update own pharmacy" ON pharmacies;
DROP POLICY IF EXISTS "Users can view users from own pharmacy" ON users;
DROP POLICY IF EXISTS "Admins can insert users in own pharmacy" ON users;
DROP POLICY IF EXISTS "Admins can update users in own pharmacy" ON users;
DROP POLICY IF EXISTS "Users can view products from own pharmacy" ON products;
DROP POLICY IF EXISTS "Users can insert products in own pharmacy" ON products;
DROP POLICY IF EXISTS "Users can update products in own pharmacy" ON products;
DROP POLICY IF EXISTS "Users can delete products from own pharmacy" ON products;
DROP POLICY IF EXISTS "Users can view customers from own pharmacy" ON customers;
DROP POLICY IF EXISTS "Users can insert customers in own pharmacy" ON customers;
DROP POLICY IF EXISTS "Users can update customers in own pharmacy" ON customers;
DROP POLICY IF EXISTS "Users can delete customers from own pharmacy" ON customers;
DROP POLICY IF EXISTS "Users can view sales from own pharmacy" ON sales;
DROP POLICY IF EXISTS "Users can insert sales in own pharmacy" ON sales;
DROP POLICY IF EXISTS "Users can update sales in own pharmacy" ON sales;
DROP POLICY IF EXISTS "Users can delete sales from own pharmacy" ON sales;
DROP POLICY IF EXISTS "Users can view sale items from own pharmacy" ON sale_items;
DROP POLICY IF EXISTS "Users can insert sale items in own pharmacy" ON sale_items;
DROP POLICY IF EXISTS "Users can view repurchase patterns from own pharmacy" ON repurchase_patterns;
DROP POLICY IF EXISTS "System can manage repurchase patterns" ON repurchase_patterns;
DROP POLICY IF EXISTS "Users can view conversations from own pharmacy" ON conversations;
DROP POLICY IF EXISTS "Users can manage conversations in own pharmacy" ON conversations;
DROP POLICY IF EXISTS "Users can view messages from own pharmacy" ON messages;
DROP POLICY IF EXISTS "Users can manage messages in own pharmacy" ON messages;
DROP POLICY IF EXISTS "Users can view chatbot config from own pharmacy" ON chatbot_configs;
DROP POLICY IF EXISTS "Users can update chatbot config in own pharmacy" ON chatbot_configs;
DROP POLICY IF EXISTS "Users can view chatbot FAQs from own pharmacy" ON chatbot_faqs;
DROP POLICY IF EXISTS "Users can manage chatbot FAQs in own pharmacy" ON chatbot_faqs;
DROP POLICY IF EXISTS "Users can view subscriptions from own pharmacy" ON subscriptions;
DROP POLICY IF EXISTS "System can manage subscriptions" ON subscriptions;
DROP POLICY IF EXISTS "Users can view payments from own pharmacy" ON payments;
DROP POLICY IF EXISTS "System can manage payments" ON payments;

-- Remover função helper se existir
DROP FUNCTION IF EXISTS get_user_pharmacy_id(uuid);

-- =====================================================
-- VERIFICAÇÃO
-- =====================================================
-- Execute para verificar se todas as políticas foram removidas:
SELECT tablename, policyname
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- Deve retornar vazio ou apenas políticas do Supabase Auth
-- =====================================================
