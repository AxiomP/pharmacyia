-- =====================================================
-- ROW LEVEL SECURITY (RLS) POLICIES - CORRIGIDO
-- Pharmacy.IA - Supabase Auth Migration
-- =====================================================
--
-- Este script configura as políticas de segurança RLS
-- SEM RECURSÃO INFINITA, usando uma abordagem diferente
-- para a tabela users
--
-- IMPORTANTE: Execute drop-policies.sql ANTES deste script!
-- =====================================================

-- 1. CRIAR FUNÇÃO HELPER PARA EVITAR RECURSÃO
-- =====================================================
-- Esta função é SECURITY DEFINER, o que significa que ela
-- executa com privilégios do owner (ignora RLS)
-- Isso quebra o ciclo de recursão

CREATE OR REPLACE FUNCTION get_user_pharmacy_id(user_id uuid)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT pharmacy_id FROM users WHERE id = user_id LIMIT 1;
$$;

-- 2. HABILITAR RLS EM TODAS AS TABELAS
-- =====================================================

ALTER TABLE pharmacies ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE repurchase_patterns ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- 3. USERS - Políticas CORRIGIDAS (sem recursão)
-- =====================================================

-- Permitir que usuário autenticado insira seu próprio registro (cadastro inicial)
CREATE POLICY "Users can insert own record"
ON users FOR INSERT
WITH CHECK (auth.uid() = id);

-- Permitir que usuário veja seu próprio registro
CREATE POLICY "Users can view own record"
ON users FOR SELECT
USING (auth.uid() = id);

-- Permitir que usuário veja outros usuários da mesma farmácia (usando função helper)
CREATE POLICY "Users can view pharmacy users"
ON users FOR SELECT
USING (
  pharmacy_id = get_user_pharmacy_id(auth.uid())
  AND pharmacy_id IS NOT NULL
);

-- Admins podem atualizar usuários da mesma farmácia
CREATE POLICY "Admins can update pharmacy users"
ON users FOR UPDATE
USING (
  pharmacy_id = get_user_pharmacy_id(auth.uid())
  AND (SELECT role FROM users WHERE id = auth.uid()) = 'admin'
);

-- 4. PHARMACIES - Usuários veem apenas sua própria farmácia
-- =====================================================

-- Permitir inserir farmácia durante cadastro (service role ou admin)
CREATE POLICY "Allow pharmacy creation"
ON pharmacies FOR INSERT
WITH CHECK (true); -- API route usa service role key

CREATE POLICY "Users can view own pharmacy"
ON pharmacies FOR SELECT
USING (id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "Users can update own pharmacy"
ON pharmacies FOR UPDATE
USING (id = get_user_pharmacy_id(auth.uid()));

-- 5. PRODUCTS - Isolamento por farmácia
-- =====================================================

CREATE POLICY "Users can view products from own pharmacy"
ON products FOR SELECT
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "Users can insert products in own pharmacy"
ON products FOR INSERT
WITH CHECK (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "Users can update products in own pharmacy"
ON products FOR UPDATE
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "Users can delete products from own pharmacy"
ON products FOR DELETE
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

-- 6. CUSTOMERS - Isolamento por farmácia
-- =====================================================

CREATE POLICY "Users can view customers from own pharmacy"
ON customers FOR SELECT
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "Users can insert customers in own pharmacy"
ON customers FOR INSERT
WITH CHECK (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "Users can update customers in own pharmacy"
ON customers FOR UPDATE
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "Users can delete customers from own pharmacy"
ON customers FOR DELETE
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

-- 7. SALES - Isolamento por farmácia
-- =====================================================

CREATE POLICY "Users can view sales from own pharmacy"
ON sales FOR SELECT
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "Users can insert sales in own pharmacy"
ON sales FOR INSERT
WITH CHECK (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "Users can update sales in own pharmacy"
ON sales FOR UPDATE
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "Users can delete sales from own pharmacy"
ON sales FOR DELETE
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

-- 8. SALE_ITEMS - Isolamento via sales
-- =====================================================

CREATE POLICY "Users can view sale items from own pharmacy"
ON sale_items FOR SELECT
USING (
  sale_id IN (
    SELECT id FROM sales
    WHERE pharmacy_id = get_user_pharmacy_id(auth.uid())
  )
);

CREATE POLICY "Users can insert sale items in own pharmacy"
ON sale_items FOR INSERT
WITH CHECK (
  sale_id IN (
    SELECT id FROM sales
    WHERE pharmacy_id = get_user_pharmacy_id(auth.uid())
  )
);

-- 9. REPURCHASE_PATTERNS - Isolamento por farmácia
-- =====================================================

CREATE POLICY "Users can view repurchase patterns from own pharmacy"
ON repurchase_patterns FOR SELECT
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "System can manage repurchase patterns"
ON repurchase_patterns FOR ALL
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

-- 10. CONVERSATIONS & MESSAGES - Isolamento por farmácia
-- =====================================================

CREATE POLICY "Users can view conversations from own pharmacy"
ON conversations FOR SELECT
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "Users can manage conversations in own pharmacy"
ON conversations FOR ALL
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "Users can view messages from own pharmacy"
ON messages FOR SELECT
USING (
  conversation_id IN (
    SELECT id FROM conversations
    WHERE pharmacy_id = get_user_pharmacy_id(auth.uid())
  )
);

CREATE POLICY "Users can manage messages in own pharmacy"
ON messages FOR ALL
USING (
  conversation_id IN (
    SELECT id FROM conversations
    WHERE pharmacy_id = get_user_pharmacy_id(auth.uid())
  )
);

-- 11. CHATBOT_CONFIGS & CHATBOT_FAQS - Isolamento por farmácia
-- =====================================================

-- Permitir inserir config durante cadastro
CREATE POLICY "Allow chatbot config creation"
ON chatbot_configs FOR INSERT
WITH CHECK (true); -- API route usa service role key

CREATE POLICY "Users can view chatbot config from own pharmacy"
ON chatbot_configs FOR SELECT
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "Users can update chatbot config in own pharmacy"
ON chatbot_configs FOR UPDATE
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "Users can view chatbot FAQs from own pharmacy"
ON chatbot_faqs FOR SELECT
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "Users can manage chatbot FAQs in own pharmacy"
ON chatbot_faqs FOR ALL
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

-- 12. SUBSCRIPTIONS & PAYMENTS - Isolamento por farmácia
-- =====================================================

CREATE POLICY "Users can view subscriptions from own pharmacy"
ON subscriptions FOR SELECT
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "System can manage subscriptions"
ON subscriptions FOR ALL
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "Users can view payments from own pharmacy"
ON payments FOR SELECT
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

CREATE POLICY "System can manage payments"
ON payments FOR ALL
USING (pharmacy_id = get_user_pharmacy_id(auth.uid()));

-- =====================================================
-- VERIFICAÇÃO
-- =====================================================
-- Execute para verificar as políticas criadas:
SELECT schemaname, tablename, policyname
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- Deve mostrar todas as políticas acima
-- =====================================================
