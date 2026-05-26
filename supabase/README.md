# Supabase Schema - Pharmacy.IA

Este diretorio contem o schema do banco de dados para o projeto Pharmacy.IA.

## Arquivo Principal

**`SCHEMA_COMPLETO.sql`** - Este e o UNICO arquivo necessario para configurar o banco de dados. Ele contem:

- 16 tabelas completas
- Funcoes e triggers
- Row Level Security (RLS) policies
- Indices otimizados

## Como Usar

### Novo Projeto Supabase

1. Crie um novo projeto no [Supabase Dashboard](https://supabase.com/dashboard)
2. Va para **SQL Editor**
3. Cole todo o conteudo de `SCHEMA_COMPLETO.sql`
4. Execute o script

### Banco Existente (Migracao)

Se voce ja tem tabelas criadas com o schema antigo (colunas em portugues):

1. **Faca backup dos dados** (importante!)
2. Drope as tabelas conflitantes (conversations, messages, chatbot_faqs, chatbot_configs)
3. Execute `SCHEMA_COMPLETO.sql`
4. Restaure os dados adaptando os nomes das colunas

## Estrutura das Tabelas

| Tabela | Descricao |
|--------|-----------|
| `pharmacies` | Tenant principal - dados da farmacia |
| `users` | Usuarios do sistema |
| `products` | Catalogo de produtos |
| `customers` | Clientes da farmacia |
| `sales` | Cabecalho das vendas |
| `sale_items` | Itens de cada venda |
| `repurchase_patterns` | Padroes de recompra (IA) |
| `notifications` | Notificacoes in-app |
| `conversations` | Conversas WhatsApp |
| `messages` | Mensagens WhatsApp |
| `chatbot_configs` | Configuracoes do chatbot |
| `chatbot_faqs` | FAQs do chatbot |
| `subscriptions` | Assinaturas |
| `payments` | Pagamentos |
| `imports` | Historico de importacoes |
| `audit_logs` | Logs de auditoria |

## Arquitetura Multi-Tenant

- Todas as tabelas possuem `pharmacy_id` como chave de isolamento
- RLS (Row Level Security) garante que cada farmacia so acessa seus dados
- A funcao `get_user_pharmacy_id()` e usada em todas as policies

## Pasta Arquivados

A pasta `Arquivados/` contem arquivos SQL antigos que nao sao mais necessarios:
- `schema.sql` - Schema original (colunas em portugues)
- `migrations/` - Migrations fragmentadas

**NAO USE** esses arquivos - use apenas `SCHEMA_COMPLETO.sql`.

## Compatibilidade com TypeScript

O schema e 100% compativel com os tipos definidos em:
`src/types/database.ts`

### Principais Diferencas do Schema Antigo

| Tabela | Antigo (PT) | Novo (EN) |
|--------|-------------|-----------|
| conversations | whatsapp_number | phone_number |
| conversations | - | unread_count |
| conversations | - | last_message |
| messages | - | pharmacy_id |
| messages | - | direction |
| messages | - | whatsapp_message_id |
| chatbot_faqs | pergunta | question |
| chatbot_faqs | resposta | answer |
| chatbot_faqs | ordem | display_order |
| chatbot_faqs | ativo | is_active |
| chatbot_faqs | - | keywords |
| chatbot_faqs | - | category |
| chatbot_configs | mensagem_boas_vindas | welcome_message |
| chatbot_configs | mensagem_horario_fechado | away_message |
| chatbot_configs | mensagem_transferir_humano | transfer_message |
| chatbot_configs | auto_resposta_ativa | is_active |
| chatbot_configs | - | delay_seconds |
| chatbot_configs | - | max_unknown_before_escalate |
