# Diagnóstico e Correção do Schema - Pharmacy.IA

## O Problema

Você está recebendo o erro: **"column 'pharmacy_id' does not exist"** ao executar `schema.sql`

## O Que Descobri

Após análise detalhada do código, identifiquei:

### ✅ O que está CORRETO:

1. **schema.sql** - Define corretamente todas as 15 tabelas com `pharmacy_id` (onde apropriado)
2. **Código da aplicação** - Usa corretamente nomes em português (`nome_completo`, `endereco`, `valor_total`, etc.)
3. **RLS policies** - Existem duas versões:
   - `rls-policies.sql` (original, pode ter recursão)
   - `rls-policies-fixed.sql` (corrigida, usa função helper) ← **USAR ESTA**

### ❌ O que está ERRADO:

1. **database.types.ts** - Completamente desatualizado:
   - Usa nomes em inglês (`name`, `total`, `quantity`)
   - Deveria usar português (`nome`, `valor_total`, `quantidade`)
   - **MAS** o código TypeScript ignora este arquivo e funciona mesmo assim

2. **Estado do banco** - Não sabemos ainda, por isso precisamos do diagnóstico

## Possíveis Causas do Erro

Há 4 cenários possíveis:

### Cenário 1: Ordem Errada de Execução
- Migrations foram executadas ANTES do schema.sql
- Resultado: Tabelas tentam referenciar `pharmacies(id)` que não existe

### Cenário 2: Execução Parcial
- schema.sql começou a executar mas falhou no meio
- Resultado: Algumas tabelas criadas, outras não

### Cenário 3: Schema com Nomes Errados
- Banco foi criado com nomes em inglês (old version)
- Código espera português
- Resultado: Conflito de nomes de colunas

### Cenário 4: Problema com RLS Policies
- RLS policies criadas antes das tabelas
- Ou usando versão com recursão infinita
- Resultado: Queries falham ao tentar acessar pharmacy_id

## Como Resolver

### PASSO 1: Executar Diagnóstico ⚡ FAÇA AGORA

1. Abra o Supabase Dashboard
2. Vá em **SQL Editor**
3. Abra o arquivo: **`supabase/DIAGNOSTICO.sql`**
4. **Copie TODO o conteúdo**
5. **Cole no SQL Editor**
6. **Execute** (botão "Run")
7. **Copie TODOS os resultados** (todas as seções)
8. **Compartilhe os resultados comigo**

⏱️ Tempo estimado: 2 minutos

### PASSO 2: Análise dos Resultados (EU FAÇO)

Com base nos resultados do diagnóstico, vou:
- Identificar qual cenário você está
- Criar script de correção específico
- Te guiar na execução

### PASSO 3: Aplicar Correção (VOCÊ FAZ)

Dependendo do cenário, você vai executar:

**Se Cenário 1 ou 2 (banco incompleto):**
```sql
-- 1. Limpar banco
-- 2. Executar schema.sql
-- 3. Executar fix-users-table.sql
-- 4. Executar rls-policies-fixed.sql
-- 5. Executar migrations
```

**Se Cenário 3 (nomes errados):**
```sql
-- 1. Renomear colunas
-- 2. Atualizar constraints
-- 3. Recriar índices
```

**Se Cenário 4 (RLS com problema):**
```sql
-- 1. Drop policies existentes
-- 2. Executar rls-policies-fixed.sql
```

### PASSO 4: Regenerar database.types.ts

```bash
npx supabase gen types typescript --project-id <SEU_PROJECT_ID> > src/lib/database.types.ts
```

### PASSO 5: Validação

Testar as APIs:
- GET /api/customers
- GET /api/products
- POST /api/customers (criar teste)

## Arquivos Importantes

### 📁 Scripts SQL (em ordem de execução)
```
supabase/
├── DIAGNOSTICO.sql              ← COMECE AQUI
├── schema.sql                   ← Schema base (15 tabelas)
├── fix-users-table.sql          ← Remove DEFAULT do users.id
├── rls-policies-fixed.sql       ← Políticas RLS (versão correta)
├── drop-policies.sql            ← Limpar políticas antigas
└── migrations/
    ├── 001_notifications_table.sql
    ├── 002_whatsapp_conversations_messages.sql
    └── 003_whatsapp_complete_setup.sql
```

### 🔧 Arquivos de Código
```
src/
├── lib/
│   ├── database.types.ts        ← DESATUALIZADO (vai ser regenerado)
│   └── supabase/
│       ├── client.ts            ← Supabase client (browser)
│       ├── server.ts            ← Supabase server
│       └── admin.ts             ← Supabase admin (bypass RLS)
└── app/api/
    ├── customers/route.ts       ← Usa nomes PT corretos
    ├── products/route.ts        ← Usa nomes PT corretos
    └── pharmacy/create/route.ts ← Usa nomes PT corretos
```

## Informações Técnicas

### Tabelas que DEVEM ter pharmacy_id:
✅ users, products, customers, sales, repurchase_patterns, conversations, chatbot_faqs, chatbot_configs, subscriptions, payments, imports, audit_logs, notifications

### Tabelas que NÃO TÊM pharmacy_id:
✅ **pharmacies** (é a raiz, não precisa)
✅ **sale_items** (usa sale_id → sales.pharmacy_id)
✅ **messages** (usa conversation_id → conversations.pharmacy_id)

### Nomes de Colunas Corretos:

| Tabela | Schema.sql (CORRETO) | database.types.ts (ERRADO) |
|--------|---------------------|---------------------------|
| users | `nome` | `name` |
| customers | `nome_completo`, `endereco` | `nome`, `logradouro` |
| pharmacies | `endereco` | `logradouro` |
| sales | `valor_total`, `data_venda`, `origem`, `status` | `total`, `payment_method`, `notes` |
| sale_items | `quantidade`, `preco_unitario`, `preco_total` | `quantity`, `unit_price`, `subtotal` |

## ⚠️ Avisos Importantes

- ❌ **NUNCA** execute `rls-policies.sql` (versão antiga com recursão)
- ✅ **SEMPRE** use `rls-policies-fixed.sql` (versão com função helper)
- ❌ **NUNCA** re-execute `schema.sql` sobre banco existente sem fazer DROP antes
- ✅ **SEMPRE** execute na ordem: schema.sql → fix-users-table.sql → rls-policies-fixed.sql → migrations
- ⚠️ O código TypeScript JÁ ESTÁ CORRETO, não precisa mudar nada no código

## Próximos Passos IMEDIATOS

1. ⚡ **EXECUTE DIAGNOSTICO.sql no Supabase SQL Editor**
2. 📋 **COPIE todos os resultados**
3. 💬 **COMPARTILHE comigo**
4. ⏳ **AGUARDE** minha análise e script de correção personalizado

---

**Dúvidas?** Pergunte antes de executar qualquer comando SQL que modifique o banco!
