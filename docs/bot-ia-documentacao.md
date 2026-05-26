# Documentação: Bot IA e Comandos de Teste

## 1. Tecnologias de Bot/IA Utilizadas

### 1.1 Chatbot com OpenAI (GPT)

| Item | Valor |
|------|-------|
| **Provider** | OpenAI (compatível com Groq/Ollama) |
| **SDK** | `openai` v4.26.0 |
| **Modelo Padrão** | `gpt-3.5-turbo` |
| **Temperatura** | 0.7 |
| **Max Tokens** | 500 |

**Arquivos principais:**
- `src/lib/chatbot/openai-client.ts` - Cliente OpenAI
- `src/lib/chatbot/response-generator.ts` - Gerador de respostas
- `src/lib/chatbot/intent-detector.ts` - Detector de intenções

### 1.2 Evolution API (WhatsApp)

| Item | Valor |
|------|-------|
| **Plataforma** | Evolution API v2 |
| **Integração** | WHATSAPP-BAILEYS |
| **URL Atual** | `http://api.pharmacyia.com.br/` |

**Arquivos principais:**
- `src/lib/evolution/client.ts` - Cliente Evolution API
- `src/app/api/whatsapp/webhook/route.ts` - Webhook handler

---

## 2. Requisitos para Conexão

### 2.1 Variáveis de Ambiente Obrigatórias

```env
# OpenAI / LLM
OPENAI_API_KEY=sk-your_openai_key_here
OPENAI_MODEL=gpt-3.5-turbo

# Alternativas (opcional)
OPENAI_API_BASE_URL=https://api.groq.com/openai/v1  # Para usar Groq
# OPENAI_API_BASE_URL=http://localhost:11434/v1     # Para usar Ollama

# Evolution API (WhatsApp)
EVOLUTION_API_URL=http://api.pharmacyia.com.br/
EVOLUTION_API_KEY=429683C4C977415CAAFCCE10F7D57E11
EVOLUTION_INSTANCE_NAME=pharmacy
EVOLUTION_WEBHOOK_URL=https://seu-dominio.com

# Cron Jobs (Lembretes)
CRON_SECRET=sua_chave_secreta_aqui
```

### 2.2 Checklist de Conexão

- [ ] **OpenAI API Key** válida (ou Groq/Ollama configurado)
- [ ] **Evolution API** rodando e acessível
- [ ] **Instância WhatsApp** criada na Evolution API
- [ ] **QR Code** escaneado e sessão ativa
- [ ] **Webhook URL** configurado e acessível publicamente
- [ ] **Supabase** conectado com tabelas criadas

### 2.3 Fluxo de Conexão WhatsApp

```
1. Acessar dashboard → WhatsApp
2. Clicar "Conectar WhatsApp"
3. Escanear QR Code com WhatsApp Business
4. Aguardar status "Conectado"
5. Verificar webhook configurado
```

---

## 3. Comandos de Teste

### 3.1 Verificar Status dos Serviços

```bash
# Definir URL base (desenvolvimento ou produção)
BASE_URL="http://localhost:3000"          # Desenvolvimento
# BASE_URL="https://app.pharmacyia.com.br"  # Produção

# Status do webhook
curl $BASE_URL/api/whatsapp/webhook

# Status da conexão WhatsApp
curl $BASE_URL/api/whatsapp/status

# Status do endpoint de lembretes
curl $BASE_URL/api/reminders/process
curl $BASE_URL/api/reminders/generate
```

### 3.2 Testar Conexão Evolution API

```bash
# Verificar instância
curl -X GET "http://api.pharmacyia.com.br/instance/fetchInstances?instanceName=pharmacy" \
  -H "apikey: 429683C4C977415CAAFCCE10F7D57E11"

# Verificar estado da conexão
curl -X GET "http://api.pharmacyia.com.br/instance/connectionState/pharmacy" \
  -H "apikey: 429683C4C977415CAAFCCE10F7D57E11"

# Gerar QR Code (se desconectado)
curl -X GET "http://api.pharmacyia.com.br/instance/connect/pharmacy" \
  -H "apikey: 429683C4C977415CAAFCCE10F7D57E11"
```

### 3.3 Testar Envio de Mensagem

```bash
# Enviar mensagem direta via Evolution API
curl -X POST "http://api.pharmacyia.com.br/message/sendText/pharmacy" \
  -H "Content-Type: application/json" \
  -H "apikey: 429683C4C977415CAAFCCE10F7D57E11" \
  -d '{
    "number": "5511999999999@s.whatsapp.net",
    "text": "Mensagem de teste"
  }'

# Enviar via API do sistema (requer autenticação)
curl -X POST http://localhost:3000/api/whatsapp/messages \
  -H "Content-Type: application/json" \
  -H "Cookie: sua-sessao-aqui" \
  -d '{
    "conversationId": "uuid-da-conversa",
    "content": "Olá! Teste de mensagem."
  }'
```

### 3.4 Testar Chatbot

```bash
# Testar resposta do chatbot (requer autenticação)
curl -X POST http://localhost:3000/api/chatbot/chat \
  -H "Content-Type: application/json" \
  -H "Cookie: sua-sessao-aqui" \
  -d '{
    "message": "Qual o horário de funcionamento?",
    "conversationId": "uuid-da-conversa"
  }'

# Listar FAQs cadastradas
curl http://localhost:3000/api/chatbot/faqs \
  -H "Cookie: sua-sessao-aqui"

# Ver configuração do chatbot
curl http://localhost:3000/api/chatbot/config \
  -H "Cookie: sua-sessao-aqui"
```

### 3.5 Testar Sistema de Lembretes

```bash
# Enviar lembrete de teste (requer autenticação)
curl -X POST http://localhost:3000/api/reminders/test \
  -H "Content-Type: application/json" \
  -H "Cookie: sua-sessao-aqui" \
  -d '{
    "phone": "5511999999999",
    "product_name": "Losartana 50mg"
  }'

# Gerar lembretes manualmente (requer CRON_SECRET)
curl -X POST http://localhost:3000/api/reminders/generate \
  -H "Authorization: Bearer SEU_CRON_SECRET"

# Processar lembretes pendentes (requer CRON_SECRET)
curl -X POST http://localhost:3000/api/reminders/process \
  -H "Authorization: Bearer SEU_CRON_SECRET"
```

### 3.6 Testar Webhook Manualmente

```bash
# Simular mensagem recebida
curl -X POST http://localhost:3000/api/whatsapp/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "event": "messages.upsert",
    "instance": "pharmacy",
    "data": {
      "key": {
        "remoteJid": "5511999999999@s.whatsapp.net",
        "fromMe": false,
        "id": "test-message-id-123"
      },
      "pushName": "Cliente Teste",
      "message": {
        "conversation": "Olá, qual o horário de funcionamento?"
      },
      "messageType": "conversation"
    }
  }'
```

---

## 4. Fluxo de Processamento de Mensagens

```
┌─────────────────────────────────────────────────────────────┐
│                    MENSAGEM RECEBIDA                        │
│                   (WhatsApp → Evolution)                    │
└─────────────────────┬───────────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────────┐
│              WEBHOOK /api/whatsapp/webhook                  │
│  • Valida payload                                           │
│  • Identifica pharmacy_id pela instância                    │
│  • Salva mensagem no banco                                  │
└─────────────────────┬───────────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────────┐
│              DETECÇÃO DE INTENÇÃO                           │
│  • GREETING: "oi", "olá", "bom dia"                         │
│  • HOURS: "horário", "abre", "fecha"                        │
│  • PRODUCT_INQUIRY: "tem", "produto", "remédio"             │
│  • PRICE_CHECK: "preço", "quanto custa"                     │
│  • TALK_TO_HUMAN: "atendente", "falar com alguém"           │
└─────────────────────┬───────────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────────┐
│              GERAÇÃO DE RESPOSTA                            │
│  1. Verifica FAQ (similaridade de keywords)                 │
│  2. Resposta automática (intenções simples)                 │
│  3. Busca produto (PRODUCT_INQUIRY)                         │
│  4. OpenAI/GPT (fallback para perguntas complexas)          │
└─────────────────────┬───────────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────────┐
│              ENVIO DA RESPOSTA                              │
│  • Evolution API sendTextMessage                            │
│  • Retry com backoff exponencial (max 5 tentativas)         │
│  • Salva resposta no banco                                  │
└─────────────────────────────────────────────────────────────┘
```

---

## 5. Tabelas do Banco de Dados

| Tabela | Descrição |
|--------|-----------|
| `conversations` | Conversas do WhatsApp |
| `messages` | Histórico de mensagens |
| `chatbot_configs` | Configuração do chatbot por farmácia |
| `chatbot_faqs` | Perguntas frequentes |
| `scheduled_reminders` | Lembretes agendados |

---

## 6. Troubleshooting

### Problema: WhatsApp não conecta
```bash
# 1. Verificar se Evolution API está rodando
curl http://api.pharmacyia.com.br/

# 2. Verificar instância
curl -X GET "http://api.pharmacyia.com.br/instance/fetchInstances" \
  -H "apikey: 429683C4C977415CAAFCCE10F7D57E11"

# 3. Recriar instância se necessário
curl -X POST "http://api.pharmacyia.com.br/instance/create" \
  -H "Content-Type: application/json" \
  -H "apikey: 429683C4C977415CAAFCCE10F7D57E11" \
  -d '{"instanceName": "pharmacy", "qrcode": true}'
```

### Problema: Chatbot não responde
```bash
# 1. Verificar logs do servidor
npm run dev  # Observar console

# 2. Verificar se OpenAI key está válida
curl https://api.openai.com/v1/models \
  -H "Authorization: Bearer $OPENAI_API_KEY"

# 3. Testar webhook isoladamente
curl http://localhost:3000/api/whatsapp/webhook
```

### Problema: Lembretes não são enviados
```bash
# 1. Verificar lembretes pendentes no banco
# (via Supabase dashboard ou SQL)
SELECT * FROM scheduled_reminders WHERE status = 'pending';

# 2. Processar manualmente
curl -X POST http://localhost:3000/api/reminders/process \
  -H "Authorization: Bearer SEU_CRON_SECRET"

# 3. Verificar logs de erro
```

---

## 7. Deploy em VPS Hostinger (Produção)

### 7.1 Pré-requisitos
- VPS com Ubuntu 22.04+ ou similar
- Node.js 18+ instalado
- PM2 instalado globalmente (`npm install -g pm2`)
- Nginx como reverse proxy (opcional, recomendado)

### 7.2 Configuração do Servidor

```bash
# 1. Clonar repositório
cd /var/www
git clone <repo-url> pharmacyia
cd pharmacyia

# 2. Instalar dependências
npm ci --production

# 3. Build de produção
npm run build

# 4. Criar diretório de logs
sudo mkdir -p /var/log/pharmacyia
sudo chown $USER:$USER /var/log/pharmacyia

# 5. Configurar variáveis de ambiente
cp .env.example .env
nano .env  # Editar com valores de produção
```

### 7.3 Iniciar com PM2

```bash
# Iniciar aplicação em cluster mode
pm2 start ecosystem.config.js --env production

# Salvar configuração para auto-restart
pm2 save

# Configurar PM2 para iniciar no boot
pm2 startup
```

### 7.4 Configurar Cron Jobs

```bash
# Dar permissão de execução aos scripts
chmod +x scripts/cron-generate.sh
chmod +x scripts/cron-process.sh

# Editar crontab
crontab -e

# Adicionar as seguintes linhas:
# Gerar lembretes às 6h
0 6 * * * CRON_SECRET=seu_token_aqui NEXT_PUBLIC_APP_URL=https://app.pharmacyia.com.br /var/www/pharmacyia/scripts/cron-generate.sh

# Processar lembretes a cada 15min (9h-18h)
*/15 9-18 * * * CRON_SECRET=seu_token_aqui NEXT_PUBLIC_APP_URL=https://app.pharmacyia.com.br /var/www/pharmacyia/scripts/cron-process.sh
```

### 7.5 Comandos PM2 Úteis

```bash
# Ver status
pm2 status

# Ver logs em tempo real
pm2 logs pharmacyia

# Reiniciar aplicação
pm2 restart pharmacyia

# Reload sem downtime (zero-downtime)
pm2 reload pharmacyia

# Parar aplicação
pm2 stop pharmacyia

# Ver métricas de memória/CPU
pm2 monit
```

### 7.6 Testes de Produção

```bash
# Testar aplicação
curl https://app.pharmacyia.com.br/api/health

# Testar webhook WhatsApp
curl -X POST https://app.pharmacyia.com.br/api/whatsapp/webhook \
  -H "Content-Type: application/json" \
  -d '{"event":"connection.update","instance":"pharmacy"}'

# Testar cron de lembretes
curl -X POST https://app.pharmacyia.com.br/api/reminders/generate \
  -H "Authorization: Bearer $CRON_SECRET"

# Verificar PM2
pm2 status
pm2 logs pharmacyia --lines 50
```

### 7.7 Variáveis de Ambiente de Produção

```env
# Obrigatórias
NODE_ENV=production
PORT=3000
NEXT_PUBLIC_APP_URL=https://app.pharmacyia.com.br

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# OpenAI
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-3.5-turbo

# Evolution API
EVOLUTION_API_URL=http://api.pharmacyia.com.br/
EVOLUTION_API_KEY=429683C4C977415CAAFCCE10F7D57E11
EVOLUTION_INSTANCE_NAME=pharmacy
EVOLUTION_WEBHOOK_URL=https://app.pharmacyia.com.br

# Cron
CRON_SECRET=<gerar-token-seguro-32-chars>
```

---

## 8. Próximos Passos

1. **Aplicar migration** `20250123_scheduled_reminders.sql` no Supabase
2. **Configurar CRON_SECRET** no `.env`
3. **Deploy no VPS** seguindo seção 7
4. **Configurar crontab** com os scripts de lembretes
5. **Testar fluxo completo** de lembretes

---

## 9. Arquivos Implementados

### Chatbot
- `src/lib/chatbot/openai-client.ts` - Cliente OpenAI com suporte a Groq/Ollama
- `src/lib/chatbot/intent-detector.ts` - Detecção de intenções por regex
- `src/lib/chatbot/response-generator.ts` - Geração de respostas com FAQ + IA

### WhatsApp/Evolution API
- `src/lib/evolution/client.ts` - Cliente completo com retry e multi-tenancy
- `src/app/api/whatsapp/webhook/route.ts` - Handler de eventos
- `src/app/api/whatsapp/status/route.ts` - Status da conexão
- `src/app/api/whatsapp/connect/route.ts` - Conectar instância
- `src/app/api/whatsapp/messages/route.ts` - Envio de mensagens

### Sistema de Lembretes
- `src/lib/reminders/templates.ts` - Templates de mensagens
- `src/lib/reminders/calculate-repurchase.ts` - Cálculo de recompra
- `src/app/api/reminders/generate/route.ts` - Gerar lembretes
- `src/app/api/reminders/process/route.ts` - Processar lembretes
- `src/app/api/reminders/test/route.ts` - Teste de lembrete

### Configuração VPS
- `ecosystem.config.js` - Configuração PM2 (cluster mode)
- `scripts/cron-generate.sh` - Script cron para gerar lembretes (6h)
- `scripts/cron-process.sh` - Script cron para processar lembretes (a cada 15min)
- `supabase/migrations/20250123_scheduled_reminders.sql` - Tabela de lembretes
