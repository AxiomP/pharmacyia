-- PHARMACY.IA - Schema Completo do Banco de Dados
-- PostgreSQL 14+ / Supabase

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ========================================================================
-- 1. TABELA: pharmacies (Tenant principal)
-- ========================================================================
CREATE TABLE pharmacies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cnpj VARCHAR(18) UNIQUE NOT NULL,
  razao_social VARCHAR(255) NOT NULL,
  nome_fantasia VARCHAR(255),
  email VARCHAR(255) UNIQUE NOT NULL,
  telefone VARCHAR(20),

  -- Endereço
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

-- ========================================================================
-- 2. TABELA: users
-- ========================================================================
CREATE TABLE users (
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

CREATE INDEX idx_users_pharmacy ON users(pharmacy_id);
CREATE INDEX idx_users_email ON users(email);

-- ========================================================================
-- 3. TABELA: products
-- ========================================================================
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,

  ean VARCHAR(13),
  descricao TEXT NOT NULL,

  -- Informações farmacêuticas
  quantidade_comprimidos INTEGER,
  dosagem_ml DECIMAL(10,2),
  dosagem_unidade VARCHAR(10),
  uso_continuo BOOLEAN DEFAULT FALSE,

  -- Categorização
  categoria VARCHAR(50),
  subcategoria VARCHAR(100),

  -- Precificação
  preco_venda DECIMAL(10,2),
  preco_custo DECIMAL(10,2),

  -- Controle
  ativo BOOLEAN DEFAULT TRUE,

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  deleted_at TIMESTAMP
);

CREATE INDEX idx_products_pharmacy ON products(pharmacy_id);
CREATE INDEX idx_products_ean ON products(ean);
CREATE INDEX idx_products_descricao ON products USING gin(to_tsvector('portuguese', descricao));
CREATE INDEX idx_products_uso_continuo ON products(pharmacy_id, uso_continuo) WHERE uso_continuo = TRUE;

-- ========================================================================
-- 4. TABELA: customers
-- ========================================================================
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,

  -- Dados pessoais
  nome_completo VARCHAR(255) NOT NULL,
  cpf VARCHAR(14) UNIQUE NOT NULL,
  email VARCHAR(255),
  telefone VARCHAR(20),

  -- Endereço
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

CREATE INDEX idx_customers_pharmacy ON customers(pharmacy_id);
CREATE INDEX idx_customers_cpf ON customers(cpf);
CREATE INDEX idx_customers_whatsapp ON customers(whatsapp);
CREATE INDEX idx_customers_nome ON customers USING gin(to_tsvector('portuguese', nome_completo));

-- ========================================================================
-- 5. TABELA: sales
-- ========================================================================
CREATE TABLE sales (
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

CREATE INDEX idx_sales_pharmacy ON sales(pharmacy_id);
CREATE INDEX idx_sales_customer ON sales(customer_id);
CREATE INDEX idx_sales_data ON sales(data_venda);

-- ========================================================================
-- 6. TABELA: sale_items
-- ========================================================================
CREATE TABLE sale_items (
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

CREATE INDEX idx_sale_items_sale ON sale_items(sale_id);
CREATE INDEX idx_sale_items_product ON sale_items(product_id);

-- ========================================================================
-- 7. TABELA: repurchase_patterns (IA)
-- ========================================================================
CREATE TABLE repurchase_patterns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,

  -- Estatísticas
  total_compras INTEGER DEFAULT 1,
  primeira_compra_at TIMESTAMP NOT NULL,
  ultima_compra_at TIMESTAMP NOT NULL,

  -- Cálculos de IA
  dias_medio_entre_compras INTEGER,
  proxima_compra_prevista_at TIMESTAMP,
  desvio_padrao_dias INTEGER,

  -- Status
  uso_continuo_detectado BOOLEAN DEFAULT FALSE,
  alerta_enviado BOOLEAN DEFAULT FALSE,
  alerta_enviado_at TIMESTAMP,

  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_repurchase_unique ON repurchase_patterns(customer_id, product_id);
CREATE INDEX idx_repurchase_proxima_compra ON repurchase_patterns(proxima_compra_prevista_at) WHERE alerta_enviado = FALSE;

-- ========================================================================
-- 8. TABELA: conversations (WhatsApp)
-- ========================================================================
CREATE TABLE conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,

  whatsapp_number VARCHAR(20) NOT NULL,
  customer_name VARCHAR(255),

  status VARCHAR(20) DEFAULT 'active',
  assigned_to UUID REFERENCES users(id),

  started_at TIMESTAMP DEFAULT NOW(),
  last_message_at TIMESTAMP DEFAULT NOW(),
  resolved_at TIMESTAMP
);

CREATE INDEX idx_conversations_pharmacy ON conversations(pharmacy_id);
CREATE INDEX idx_conversations_customer ON conversations(customer_id);

-- ========================================================================
-- 9. TABELA: messages
-- ========================================================================
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,

  sender VARCHAR(20) NOT NULL,
  message_type VARCHAR(20) DEFAULT 'text',
  content TEXT,
  media_url TEXT,

  metadata JSONB,

  sent_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_messages_conversation ON messages(conversation_id);

-- ========================================================================
-- 10. TABELA: chatbot_faqs
-- ========================================================================
CREATE TABLE chatbot_faqs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,

  pergunta TEXT NOT NULL,
  resposta TEXT NOT NULL,

  ordem INTEGER DEFAULT 0,
  ativo BOOLEAN DEFAULT TRUE,

  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ========================================================================
-- 11. TABELA: chatbot_configs
-- ========================================================================
CREATE TABLE chatbot_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID REFERENCES pharmacies(id) ON DELETE CASCADE,

  mensagem_boas_vindas TEXT,
  mensagem_horario_fechado TEXT,
  mensagem_transferir_humano TEXT,

  auto_resposta_ativa BOOLEAN DEFAULT TRUE,
  horario_funcionamento JSONB,

  updated_at TIMESTAMP DEFAULT NOW()
);

-- ========================================================================
-- 12. TABELA: subscriptions
-- ========================================================================
CREATE TABLE subscriptions (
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

CREATE INDEX idx_subscriptions_pharmacy ON subscriptions(pharmacy_id);

-- ========================================================================
-- 13. TABELA: payments
-- ========================================================================
CREATE TABLE payments (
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

CREATE INDEX idx_payments_pharmacy ON payments(pharmacy_id);
CREATE INDEX idx_payments_status ON payments(status, due_date);

-- ========================================================================
-- 14. TABELA: imports
-- ========================================================================
CREATE TABLE imports (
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

-- ========================================================================
-- 15. TABELA: audit_logs
-- ========================================================================
CREATE TABLE audit_logs (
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

CREATE INDEX idx_audit_pharmacy ON audit_logs(pharmacy_id);
CREATE INDEX idx_audit_created ON audit_logs(created_at);

-- ========================================================================
-- TRIGGERS
-- ========================================================================

-- Trigger: Atualizar updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_pharmacies_updated_at BEFORE UPDATE ON pharmacies
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON customers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Trigger: Atualizar Datas de Compra do Cliente
CREATE OR REPLACE FUNCTION update_customer_purchase_dates()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE customers
  SET
    primeira_compra_at = COALESCE(primeira_compra_at, NEW.data_venda),
    ultima_compra_at = NEW.data_venda
  WHERE id = NEW.customer_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_customer_dates AFTER INSERT ON sales
  FOR EACH ROW EXECUTE FUNCTION update_customer_purchase_dates();

-- ========================================================================
-- ROW LEVEL SECURITY (RLS)
-- ========================================================================

-- Enable RLS on all tables
ALTER TABLE pharmacies ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE repurchase_patterns ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- ========================================================================
-- VIEW MATERIALIZADA: monthly_metrics
-- ========================================================================

CREATE MATERIALIZED VIEW monthly_metrics AS
SELECT
  s.pharmacy_id,
  DATE_TRUNC('month', s.data_venda) as mes,
  COUNT(DISTINCT s.id) as total_vendas,
  COUNT(DISTINCT s.customer_id) as total_clientes,
  SUM(s.valor_total) as receita_total,
  AVG(s.valor_total) as ticket_medio,
  COUNT(DISTINCT CASE
    WHEN c.primeira_compra_at < DATE_TRUNC('month', s.data_venda)
    THEN s.customer_id
  END) as clientes_recorrentes
FROM sales s
LEFT JOIN customers c ON s.customer_id = c.id
WHERE s.status = 'completed'
GROUP BY s.pharmacy_id, DATE_TRUNC('month', s.data_venda);

CREATE UNIQUE INDEX idx_monthly_metrics ON monthly_metrics(pharmacy_id, mes);

-- Função para atualizar a view
CREATE OR REPLACE FUNCTION refresh_monthly_metrics()
RETURNS void AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY monthly_metrics;
END;
$$ LANGUAGE plpgsql;
