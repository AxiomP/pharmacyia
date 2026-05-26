-- ============================================================================
-- PHARMACY.IA - Schema Consolidado do Banco de Dados
-- PostgreSQL 14+ / Supabase
--
-- Este arquivo contém o schema COMPLETO e atualizado, compativel com o codigo
-- TypeScript em src/types/database.ts
--
-- USO: Execute todo este arquivo no SQL Editor do Supabase
-- ============================================================================

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- FUNCAO AUXILIAR: update_updated_at_column
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 1. TABELA: pharmacies (Tenant principal)
-- ============================================================================
CREATE TABLE IF NOT EXISTS pharmacies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cnpj VARCHAR(18) UNIQUE NOT NULL,
  razao_social VARCHAR(255) NOT NULL,
  nome_fantasia VARCHAR(255),
  email VARCHAR(255) UNIQUE NOT NULL,
  telefone VARCHAR(20),

  -- Endereco
  endereco VARCHAR(255),
  numero VARCHAR(10),
  complemento VARCHAR(100),
  bairro VARCHAR(100),
  cidade VARCHAR(100),
  estado CHAR(2),
  cep VARCHAR(9),

  -- Dados de pagamento PIX
  pix_key VARCHAR(255),
  pix_qrcode_url TEXT,

  -- Status da conta
  status VARCHAR(20) DEFAULT 'trial',
  trial_ends_at TIMESTAMP,
  subscription_plan VARCHAR(50),
  subscription_starts_at TIMESTAMP,
  subscription_ends_at TIMESTAMP,

  -- WhatsApp
  whatsapp_connected BOOLEAN DEFAULT FALSE,
  whatsapp_phone VARCHAR(20),
  whatsapp_session_data JSONB,

  -- Timestamps
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  deleted_at TIMESTAMP
);

-- ============================================================================
-- 2. TABELA: users
-- ============================================================================
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,

  nome VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,

  role VARCHAR(20) DEFAULT 'admin',
  is_active BOOLEAN DEFAULT TRUE,

  last_login_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_pharmacy ON users(pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- ============================================================================
-- 3. TABELA: products
-- ============================================================================
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,

  ean VARCHAR(13),
  descricao TEXT NOT NULL,

  -- Informacoes farmaceuticas
  quantidade_comprimidos INTEGER,
  dosagem_ml DECIMAL(10,2),
  dosagem_unidade VARCHAR(10),
  uso_continuo BOOLEAN DEFAULT FALSE,

  -- Categorizacao
  categoria VARCHAR(50),
  subcategoria VARCHAR(100),

  -- Precificacao
  preco_venda DECIMAL(10,2),
  preco_custo DECIMAL(10,2),

  -- Controle
  ativo BOOLEAN DEFAULT TRUE,

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  deleted_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_products_pharmacy ON products(pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_products_ean ON products(ean);
CREATE INDEX IF NOT EXISTS idx_products_uso_continuo ON products(pharmacy_id, uso_continuo) WHERE uso_continuo = TRUE;

-- ============================================================================
-- 4. TABELA: customers
-- ============================================================================
CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,

  -- Dados pessoais
  nome_completo VARCHAR(255) NOT NULL,
  cpf VARCHAR(14) UNIQUE NOT NULL,
  email VARCHAR(255),
  telefone VARCHAR(20),

  -- Endereco
  endereco VARCHAR(255),
  numero VARCHAR(10),
  complemento VARCHAR(100),
  bairro VARCHAR(100),
  cidade VARCHAR(100),
  estado CHAR(2),
  cep VARCHAR(9),

  -- WhatsApp
  whatsapp VARCHAR(20),
  whatsapp_opt_in BOOLEAN DEFAULT TRUE,

  -- Perfil
  tags TEXT[],
  observacoes TEXT,

  -- Timestamps
  primeira_compra_at TIMESTAMP,
  ultima_compra_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  deleted_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_customers_pharmacy ON customers(pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_customers_cpf ON customers(cpf);
CREATE INDEX IF NOT EXISTS idx_customers_whatsapp ON customers(whatsapp);

-- ============================================================================
-- 5. TABELA: sales
-- ============================================================================
CREATE TABLE IF NOT EXISTS sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,

  data_venda TIMESTAMP NOT NULL DEFAULT NOW(),
  valor_total DECIMAL(10,2),

  origem VARCHAR(20) DEFAULT 'loja',
  status VARCHAR(20) DEFAULT 'completed',

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sales_pharmacy ON sales(pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_sales_customer ON sales(customer_id);
CREATE INDEX IF NOT EXISTS idx_sales_data ON sales(data_venda);

-- ============================================================================
-- 6. TABELA: sale_items
-- ============================================================================
CREATE TABLE IF NOT EXISTS sale_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id UUID REFERENCES sales(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,

  -- Snapshot do produto
  product_descricao TEXT NOT NULL,
  product_ean VARCHAR(13),
  quantidade_comprimidos INTEGER,
  dosagem_ml DECIMAL(10,2),

  -- Quantidade vendida
  quantidade INTEGER NOT NULL DEFAULT 1,
  preco_unitario DECIMAL(10,2),
  preco_total DECIMAL(10,2),

  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sale_items_sale ON sale_items(sale_id);
CREATE INDEX IF NOT EXISTS idx_sale_items_product ON sale_items(product_id);

-- ============================================================================
-- 7. TABELA: repurchase_patterns (IA)
-- ============================================================================
CREATE TABLE IF NOT EXISTS repurchase_patterns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,

  -- Estatisticas
  total_compras INTEGER DEFAULT 1,
  primeira_compra_at TIMESTAMP NOT NULL,
  ultima_compra_at TIMESTAMP NOT NULL,

  -- Calculos de IA
  dias_medio_entre_compras INTEGER,
  proxima_compra_prevista_at TIMESTAMP,
  desvio_padrao_dias INTEGER,

  -- Status
  uso_continuo_detectado BOOLEAN DEFAULT FALSE,
  alerta_enviado BOOLEAN DEFAULT FALSE,
  alerta_enviado_at TIMESTAMP,

  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_repurchase_unique ON repurchase_patterns(customer_id, product_id);
CREATE INDEX IF NOT EXISTS idx_repurchase_proxima_compra ON repurchase_patterns(proxima_compra_prevista_at) WHERE alerta_enviado = FALSE;

-- ============================================================================
-- 8. TABELA: notifications (In-App Notifications)
-- ============================================================================
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,

  type VARCHAR(50) NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  link VARCHAR(500),

  read BOOLEAN DEFAULT FALSE,

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_pharmacy ON notifications(pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(pharmacy_id, read) WHERE read = FALSE;

-- ============================================================================
-- 9. TABELA: conversations (WhatsApp)
-- Compativel com database.ts - usa phone_number, last_message, unread_count
-- ============================================================================
CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,

  phone_number VARCHAR(20) NOT NULL,
  customer_name VARCHAR(255),

  last_message TEXT,
  last_message_at TIMESTAMP,
  unread_count INTEGER DEFAULT 0,

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_conversations_pharmacy ON conversations(pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_conversations_customer ON conversations(customer_id);
CREATE INDEX IF NOT EXISTS idx_conversations_phone ON conversations(phone_number);

-- ============================================================================
-- 10. TABELA: messages (WhatsApp)
-- Compativel com database.ts - inclui pharmacy_id, direction, whatsapp_message_id
-- ============================================================================
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,

  sender VARCHAR(50) NOT NULL,
  content TEXT NOT NULL,
  message_type VARCHAR(20) DEFAULT 'text',
  direction VARCHAR(20) NOT NULL, -- 'incoming' ou 'outgoing'

  whatsapp_message_id VARCHAR(255),

  sent_at TIMESTAMP DEFAULT NOW(),
  read_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_pharmacy ON messages(pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_whatsapp_id ON messages(whatsapp_message_id);

-- ============================================================================
-- 11. TABELA: chatbot_configs
-- Compativel com database.ts - usa nomes em ingles
-- ============================================================================
CREATE TABLE IF NOT EXISTS chatbot_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,

  welcome_message TEXT,
  away_message TEXT,
  transfer_message TEXT,

  is_active BOOLEAN DEFAULT TRUE,
  delay_seconds INTEGER DEFAULT 2,
  max_unknown_before_escalate INTEGER DEFAULT 3,

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_chatbot_configs_pharmacy ON chatbot_configs(pharmacy_id);

-- ============================================================================
-- 12. TABELA: chatbot_faqs
-- Compativel com database.ts - usa question, answer, keywords, display_order
-- ============================================================================
CREATE TABLE IF NOT EXISTS chatbot_faqs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,

  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  keywords TEXT[],
  category VARCHAR(50),

  is_active BOOLEAN DEFAULT TRUE,
  display_order INTEGER DEFAULT 0,

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chatbot_faqs_pharmacy ON chatbot_faqs(pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_chatbot_faqs_active ON chatbot_faqs(pharmacy_id, is_active) WHERE is_active = TRUE;

-- ============================================================================
-- 13. TABELA: subscriptions
-- ============================================================================
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,

  plan VARCHAR(50) NOT NULL,
  valor DECIMAL(10,2) NOT NULL,

  status VARCHAR(20) NOT NULL,

  started_at TIMESTAMP NOT NULL,
  ends_at TIMESTAMP,
  cancelled_at TIMESTAMP,

  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_pharmacy ON subscriptions(pharmacy_id);

-- ============================================================================
-- 14. TABELA: payments
-- ============================================================================
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES subscriptions(id),

  valor DECIMAL(10,2) NOT NULL,
  metodo VARCHAR(20),

  status VARCHAR(20) DEFAULT 'pending',

  due_date DATE NOT NULL,
  paid_at TIMESTAMP,

  external_payment_id VARCHAR(255),
  gateway VARCHAR(50),

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_pharmacy ON payments(pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status, due_date);

-- ============================================================================
-- 15. TABELA: imports
-- ============================================================================
CREATE TABLE IF NOT EXISTS imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id),

  tipo VARCHAR(20) NOT NULL,
  arquivo_original VARCHAR(255),
  arquivo_url TEXT,

  total_linhas INTEGER,
  linhas_sucesso INTEGER,
  linhas_erro INTEGER,

  status VARCHAR(20) DEFAULT 'processing',
  error_log JSONB,

  started_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_imports_pharmacy ON imports(pharmacy_id);

-- ============================================================================
-- 16. TABELA: audit_logs
-- ============================================================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id),

  action VARCHAR(50) NOT NULL,
  entity_type VARCHAR(50),
  entity_id UUID,

  old_values JSONB,
  new_values JSONB,

  ip_address INET,
  user_agent TEXT,

  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_pharmacy ON audit_logs(pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);

-- ============================================================================
-- TRIGGERS: Atualizar updated_at automaticamente
-- ============================================================================

-- Dropar triggers existentes para recriar
DROP TRIGGER IF EXISTS update_pharmacies_updated_at ON pharmacies;
DROP TRIGGER IF EXISTS update_users_updated_at ON users;
DROP TRIGGER IF EXISTS update_products_updated_at ON products;
DROP TRIGGER IF EXISTS update_customers_updated_at ON customers;
DROP TRIGGER IF EXISTS update_sales_updated_at ON sales;
DROP TRIGGER IF EXISTS update_notifications_updated_at ON notifications;
DROP TRIGGER IF EXISTS update_conversations_updated_at ON conversations;
DROP TRIGGER IF EXISTS update_chatbot_configs_updated_at ON chatbot_configs;
DROP TRIGGER IF EXISTS update_chatbot_faqs_updated_at ON chatbot_faqs;
DROP TRIGGER IF EXISTS update_payments_updated_at ON payments;

-- Criar triggers
CREATE TRIGGER update_pharmacies_updated_at BEFORE UPDATE ON pharmacies
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON customers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sales_updated_at BEFORE UPDATE ON sales
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_notifications_updated_at BEFORE UPDATE ON notifications
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_conversations_updated_at BEFORE UPDATE ON conversations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_chatbot_configs_updated_at BEFORE UPDATE ON chatbot_configs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_chatbot_faqs_updated_at BEFORE UPDATE ON chatbot_faqs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- TRIGGER: Atualizar datas de compra do cliente
-- ============================================================================
CREATE OR REPLACE FUNCTION update_customer_purchase_dates()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  UPDATE public.customers
  SET
    primeira_compra_at = COALESCE(primeira_compra_at, NEW.data_venda),
    ultima_compra_at = NEW.data_venda
  WHERE id = NEW.customer_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_customer_dates ON sales;
CREATE TRIGGER update_customer_dates AFTER INSERT ON sales
  FOR EACH ROW EXECUTE FUNCTION update_customer_purchase_dates();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

-- Habilitar RLS em todas as tabelas
ALTER TABLE pharmacies ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE repurchase_patterns ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- Funcao auxiliar para obter pharmacy_id do usuario autenticado
CREATE OR REPLACE FUNCTION get_user_pharmacy_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT pharmacy_id FROM public.users WHERE id = auth.uid()
$$;

-- Dropar policies existentes para recriar
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN (SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public') LOOP
    EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(r.policyname) || ' ON ' || quote_ident(r.tablename);
  END LOOP;
END $$;

-- PHARMACIES
CREATE POLICY "Users can view their own pharmacy"
  ON pharmacies FOR SELECT
  USING (id = get_user_pharmacy_id());

CREATE POLICY "Users can update their own pharmacy"
  ON pharmacies FOR UPDATE
  USING (id = get_user_pharmacy_id());

-- USERS
CREATE POLICY "Users can view users in their pharmacy"
  ON users FOR SELECT
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can update users in their pharmacy"
  ON users FOR UPDATE
  USING (pharmacy_id = get_user_pharmacy_id());

-- PRODUCTS
CREATE POLICY "Users can view products in their pharmacy"
  ON products FOR SELECT
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can insert products in their pharmacy"
  ON products FOR INSERT
  WITH CHECK (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can update products in their pharmacy"
  ON products FOR UPDATE
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can delete products in their pharmacy"
  ON products FOR DELETE
  USING (pharmacy_id = get_user_pharmacy_id());

-- CUSTOMERS
CREATE POLICY "Users can view customers in their pharmacy"
  ON customers FOR SELECT
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can insert customers in their pharmacy"
  ON customers FOR INSERT
  WITH CHECK (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can update customers in their pharmacy"
  ON customers FOR UPDATE
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can delete customers in their pharmacy"
  ON customers FOR DELETE
  USING (pharmacy_id = get_user_pharmacy_id());

-- SALES
CREATE POLICY "Users can view sales in their pharmacy"
  ON sales FOR SELECT
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can insert sales in their pharmacy"
  ON sales FOR INSERT
  WITH CHECK (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can update sales in their pharmacy"
  ON sales FOR UPDATE
  USING (pharmacy_id = get_user_pharmacy_id());

-- SALE_ITEMS (via sales)
CREATE POLICY "Users can view sale_items via sales"
  ON sale_items FOR SELECT
  USING (sale_id IN (SELECT id FROM sales WHERE pharmacy_id = get_user_pharmacy_id()));

CREATE POLICY "Users can insert sale_items via sales"
  ON sale_items FOR INSERT
  WITH CHECK (sale_id IN (SELECT id FROM sales WHERE pharmacy_id = get_user_pharmacy_id()));

-- REPURCHASE_PATTERNS
CREATE POLICY "Users can view repurchase_patterns in their pharmacy"
  ON repurchase_patterns FOR SELECT
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can insert repurchase_patterns in their pharmacy"
  ON repurchase_patterns FOR INSERT
  WITH CHECK (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can update repurchase_patterns in their pharmacy"
  ON repurchase_patterns FOR UPDATE
  USING (pharmacy_id = get_user_pharmacy_id());

-- NOTIFICATIONS
CREATE POLICY "Users can view notifications in their pharmacy"
  ON notifications FOR SELECT
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can insert notifications in their pharmacy"
  ON notifications FOR INSERT
  WITH CHECK (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can update notifications in their pharmacy"
  ON notifications FOR UPDATE
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can delete notifications in their pharmacy"
  ON notifications FOR DELETE
  USING (pharmacy_id = get_user_pharmacy_id());

-- CONVERSATIONS
CREATE POLICY "Users can view conversations in their pharmacy"
  ON conversations FOR SELECT
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can insert conversations in their pharmacy"
  ON conversations FOR INSERT
  WITH CHECK (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can update conversations in their pharmacy"
  ON conversations FOR UPDATE
  USING (pharmacy_id = get_user_pharmacy_id());

-- MESSAGES
CREATE POLICY "Users can view messages in their pharmacy"
  ON messages FOR SELECT
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can insert messages in their pharmacy"
  ON messages FOR INSERT
  WITH CHECK (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can update messages in their pharmacy"
  ON messages FOR UPDATE
  USING (pharmacy_id = get_user_pharmacy_id());

-- CHATBOT_CONFIGS
CREATE POLICY "Users can view chatbot_configs in their pharmacy"
  ON chatbot_configs FOR SELECT
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can insert chatbot_configs in their pharmacy"
  ON chatbot_configs FOR INSERT
  WITH CHECK (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can update chatbot_configs in their pharmacy"
  ON chatbot_configs FOR UPDATE
  USING (pharmacy_id = get_user_pharmacy_id());

-- CHATBOT_FAQS
CREATE POLICY "Users can view chatbot_faqs in their pharmacy"
  ON chatbot_faqs FOR SELECT
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can insert chatbot_faqs in their pharmacy"
  ON chatbot_faqs FOR INSERT
  WITH CHECK (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can update chatbot_faqs in their pharmacy"
  ON chatbot_faqs FOR UPDATE
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can delete chatbot_faqs in their pharmacy"
  ON chatbot_faqs FOR DELETE
  USING (pharmacy_id = get_user_pharmacy_id());

-- SUBSCRIPTIONS
CREATE POLICY "Users can view subscriptions in their pharmacy"
  ON subscriptions FOR SELECT
  USING (pharmacy_id = get_user_pharmacy_id());

-- PAYMENTS
CREATE POLICY "Users can view payments in their pharmacy"
  ON payments FOR SELECT
  USING (pharmacy_id = get_user_pharmacy_id());

-- IMPORTS
CREATE POLICY "Users can view imports in their pharmacy"
  ON imports FOR SELECT
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can insert imports in their pharmacy"
  ON imports FOR INSERT
  WITH CHECK (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can update imports in their pharmacy"
  ON imports FOR UPDATE
  USING (pharmacy_id = get_user_pharmacy_id());

-- AUDIT_LOGS
CREATE POLICY "Users can view audit_logs in their pharmacy"
  ON audit_logs FOR SELECT
  USING (pharmacy_id = get_user_pharmacy_id());

CREATE POLICY "Users can insert audit_logs in their pharmacy"
  ON audit_logs FOR INSERT
  WITH CHECK (pharmacy_id = get_user_pharmacy_id());

-- ============================================================================
-- FIM DO SCHEMA
-- ============================================================================
