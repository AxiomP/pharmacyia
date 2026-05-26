-- =====================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- Pharmacy.IA - Supabase Auth Migration
-- =====================================================
--
-- Este script configura as políticas de segurança RLS
-- para garantir isolamento de dados entre farmácias
--
-- Execute este script no SQL Editor do Supabase
-- =====================================================

-- 1. HABILITAR RLS EM TODAS AS TABELAS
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

-- 2. PHARMACIES - Usuários veem apenas sua própria farmácia
-- =====================================================

CREATE POLICY "Users can view own pharmacy"
ON pharmacies FOR SELECT
USING (id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can update own pharmacy"
ON pharmacies FOR UPDATE
USING (id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

-- 3. USERS - Usuários veem apenas outros usuários da mesma farmácia
-- =====================================================

CREATE POLICY "Users can view users from own pharmacy"
ON users FOR SELECT
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Admins can insert users in own pharmacy"
ON users FOR INSERT
WITH CHECK (
  pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid())
  AND (SELECT role FROM users WHERE id = auth.uid()) = 'admin'
);

CREATE POLICY "Admins can update users in own pharmacy"
ON users FOR UPDATE
USING (
  pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid())
  AND (SELECT role FROM users WHERE id = auth.uid()) = 'admin'
);

-- 4. PRODUCTS - Isolamento por farmácia
-- =====================================================

CREATE POLICY "Users can view products from own pharmacy"
ON products FOR SELECT
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can insert products in own pharmacy"
ON products FOR INSERT
WITH CHECK (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can update products in own pharmacy"
ON products FOR UPDATE
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can delete products from own pharmacy"
ON products FOR DELETE
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

-- 5. CUSTOMERS - Isolamento por farmácia
-- =====================================================

CREATE POLICY "Users can view customers from own pharmacy"
ON customers FOR SELECT
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can insert customers in own pharmacy"
ON customers FOR INSERT
WITH CHECK (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can update customers in own pharmacy"
ON customers FOR UPDATE
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can delete customers from own pharmacy"
ON customers FOR DELETE
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

-- 6. SALES - Isolamento por farmácia
-- =====================================================

CREATE POLICY "Users can view sales from own pharmacy"
ON sales FOR SELECT
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can insert sales in own pharmacy"
ON sales FOR INSERT
WITH CHECK (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can update sales in own pharmacy"
ON sales FOR UPDATE
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can delete sales from own pharmacy"
ON sales FOR DELETE
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

-- 7. SALE_ITEMS - Isolamento via sales
-- =====================================================

CREATE POLICY "Users can view sale items from own pharmacy"
ON sale_items FOR SELECT
USING (
  sale_id IN (
    SELECT id FROM sales
    WHERE pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid())
  )
);

CREATE POLICY "Users can insert sale items in own pharmacy"
ON sale_items FOR INSERT
WITH CHECK (
  sale_id IN (
    SELECT id FROM sales
    WHERE pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid())
  )
);

-- 8. REPURCHASE_PATTERNS - Isolamento por farmácia
-- =====================================================

CREATE POLICY "Users can view repurchase patterns from own pharmacy"
ON repurchase_patterns FOR SELECT
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "System can manage repurchase patterns"
ON repurchase_patterns FOR ALL
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

-- 9. CONVERSATIONS & MESSAGES - Isolamento por farmácia
-- =====================================================

CREATE POLICY "Users can view conversations from own pharmacy"
ON conversations FOR SELECT
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can manage conversations in own pharmacy"
ON conversations FOR ALL
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can view messages from own pharmacy"
ON messages FOR SELECT
USING (
  conversation_id IN (
    SELECT id FROM conversations
    WHERE pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid())
  )
);

CREATE POLICY "Users can manage messages in own pharmacy"
ON messages FOR ALL
USING (
  conversation_id IN (
    SELECT id FROM conversations
    WHERE pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid())
  )
);

-- 10. CHATBOT_CONFIGS & CHATBOT_FAQS - Isolamento por farmácia
-- =====================================================

CREATE POLICY "Users can view chatbot config from own pharmacy"
ON chatbot_configs FOR SELECT
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can update chatbot config in own pharmacy"
ON chatbot_configs FOR UPDATE
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can view chatbot FAQs from own pharmacy"
ON chatbot_faqs FOR SELECT
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can manage chatbot FAQs in own pharmacy"
ON chatbot_faqs FOR ALL
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

-- 11. SUBSCRIPTIONS & PAYMENTS - Isolamento por farmácia
-- =====================================================

CREATE POLICY "Users can view subscriptions from own pharmacy"
ON subscriptions FOR SELECT
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "System can manage subscriptions"
ON subscriptions FOR ALL
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can view payments from own pharmacy"
ON payments FOR SELECT
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

CREATE POLICY "System can manage payments"
ON payments FOR ALL
USING (pharmacy_id = (SELECT pharmacy_id FROM users WHERE id = auth.uid()));

-- =====================================================
-- FIM DAS POLÍTICAS RLS
-- =====================================================

-- Verificar políticas criadas:
-- SELECT schemaname, tablename, policyname
-- FROM pg_policies
-- WHERE schemaname = 'public'
-- ORDER BY tablename, policyname;
