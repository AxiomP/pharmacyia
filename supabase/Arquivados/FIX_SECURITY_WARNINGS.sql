-- ============================================================================
-- PHARMACY.IA - Correção de Avisos de Segurança
-- Execute APÓS o SCHEMA_COMPLETO.sql
-- ============================================================================

-- Corrige: function_search_path_mutable
-- Adiciona search_path seguro para evitar ataques de injeção de schema

-- 1. Função update_updated_at_column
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

-- 2. Função update_customer_purchase_dates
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

-- 3. Função get_user_pharmacy_id (usada em RLS policies)
CREATE OR REPLACE FUNCTION get_user_pharmacy_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT pharmacy_id FROM public.users WHERE id = auth.uid()
$$;

-- 4. Função refresh_monthly_metrics (se existir)
CREATE OR REPLACE FUNCTION refresh_monthly_metrics()
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.monthly_metrics;
END;
$$;

-- ============================================================================
-- OPCIONAL: Remover materialized view da API pública
-- Descomente se quiser remover acesso anônimo à view monthly_metrics
-- ============================================================================

-- REVOKE SELECT ON public.monthly_metrics FROM anon;
-- REVOKE SELECT ON public.monthly_metrics FROM authenticated;

-- ============================================================================
-- Verificação
-- Execute esta query para confirmar que os avisos foram corrigidos:
-- ============================================================================

-- SELECT
--   p.proname as function_name,
--   p.proconfig as config
-- FROM pg_proc p
-- JOIN pg_namespace n ON p.pronamespace = n.oid
-- WHERE n.nspname = 'public'
-- AND p.proname IN (
--   'update_updated_at_column',
--   'update_customer_purchase_dates',
--   'get_user_pharmacy_id',
--   'refresh_monthly_metrics'
-- );
