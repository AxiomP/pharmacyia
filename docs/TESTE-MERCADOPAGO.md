# Guia de Testes - MercadoPago

Este documento contém instruções completas para testar o fluxo de cadastro com assinatura MercadoPago.

---

## IMPORTANTE: Limitacao de PreApproval

O MercadoPago **NAO permite** criar assinaturas (PreApproval) com credenciais de teste (`TEST-`).

```
Erro: 401 Unauthorized - "Unauthorized access to resource"
```

**Solucao**: Usar **credenciais de PRODUCAO** (`APP_USR-`) com **usuarios de teste** do MercadoPago.

Isso permite:
- Criar assinaturas reais no ambiente de producao
- Usar usuarios de teste para fazer pagamentos simulados
- Nenhum dinheiro real e movimentado

---

## 1. Configuracao do Ambiente

### Passo 1: Ativar Credenciais de Producao

1. Acesse o [Painel de Desenvolvedores do MercadoPago](https://www.mercadopago.com.br/developers/panel)
2. Selecione sua aplicacao
3. Va em **Credenciais** > **Credenciais de producao**
4. Complete o processo de ativacao (pode exigir verificacao de dados)
5. Copie o `Access Token` de producao (comeca com `APP_USR-`)

### Passo 2: Criar Usuarios de Teste

1. No painel de desenvolvedores, va em **Contas de teste**
2. Clique em **Criar conta de teste**
3. Crie dois usuarios:

| Tipo | Descricao | Para que serve |
|------|-----------|----------------|
| **Vendedor** | Representa sua aplicacao | Receber pagamentos |
| **Comprador** | Usuario que faz pagamentos | Testar checkout |

4. Anote os dados do **comprador**:
   - Email
   - Senha
   - CPF (gerado automaticamente)

### Passo 3: Atualizar Variaveis de Ambiente

Modifique seu `.env.local`:

```bash
# MercadoPago - Credenciais de PRODUCAO
# IMPORTANTE: Use usuarios de teste para pagamentos!
MERCADOPAGO_ACCESS_TOKEN=APP_USR-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
MERCADOPAGO_WEBHOOK_SECRET=seu_webhook_secret_de_producao
```

### Passo 4: Reiniciar o Servidor

Apos modificar as variaveis de ambiente, reinicie o servidor de desenvolvimento.

---

## 2. Cartoes de Teste do MercadoPago

Estes cartoes funcionam **apenas quando logado como usuario de teste** no checkout.

### Cartoes para Pagamento APROVADO

| Bandeira   | Numero do Cartao     | CVV | Validade | Titular           |
|------------|----------------------|-----|----------|-------------------|
| Mastercard | 5031 4332 1540 6351  | 123 | 11/25    | APRO              |
| Visa       | 4235 6477 2802 5682  | 123 | 11/25    | APRO              |
| American Express | 3753 651535 56885 | 1234 | 11/25 | APRO            |

### Cartoes para Pagamento REJEITADO

| Cenario                    | Numero do Cartao     | Titular     |
|----------------------------|----------------------|-------------|
| Saldo insuficiente         | 5031 4332 1540 6351  | FUND        |
| Cartao recusado            | 5031 4332 1540 6351  | SECU        |
| Dados invalidos            | 5031 4332 1540 6351  | CALL        |
| Formulario invalido        | 5031 4332 1540 6351  | FORM        |
| Erro geral                 | 5031 4332 1540 6351  | OTHE        |

### Cartoes para Status PENDENTE

| Cenario                    | Numero do Cartao     | Titular     |
|----------------------------|----------------------|-------------|
| Pagamento pendente         | 5031 4332 1540 6351  | CONT        |

> **Dica**: O nome do titular controla o resultado do pagamento:
> - `APRO` = Aprovado
> - `FUND` = Rejeitado por saldo insuficiente
> - `SECU` = Rejeitado por seguranca
> - `CONT` = Pendente de revisao

---

## 3. Dados de Teste

### Usuario de Teste (App)

```
Email: teste.farmacia@email.com (pode ser qualquer email ficticio)
Senha: SenhaSegura123!
```

### CPFs Validos para Teste

Use CPFs validos (algoritmo) mas ficticios:

```
529.982.247-25
123.456.789-09
987.654.321-00
111.444.777-35
```

**OU** use o CPF do usuario de teste comprador criado no MercadoPago.

### Dados da Farmacia

```
Nome Fantasia: Farmacia Teste
Razao Social: Farmacia Teste LTDA
CNPJ: 12.345.678/0001-95
Telefone: (11) 99999-9999
Endereco: Rua Teste, 123
CEP: 01310-100
Cidade: Sao Paulo
Estado: SP
```

---

## 4. Fluxo de Teste Completo

### Passo 1: Criar Conta de Usuario

1. Acesse `http://localhost:3000/cadastro/passo-1`
2. Preencha:
   - Email: `teste.farmacia@email.com`
   - Senha: `SenhaSegura123!`
   - Confirmar senha: `SenhaSegura123!`
3. Clique em "Continuar"

### Passo 2: Preencher Dados da Farmacia

1. Voce sera redirecionado para `/cadastro/passo-2`
2. Preencha os dados da farmacia (veja secao anterior)
3. Clique em "Continuar"

### Passo 3: Selecionar Plano

Os planos disponiveis sao:

| Plano          | Preco      | Recursos                                    |
|----------------|------------|---------------------------------------------|
| **Basico**     | R$ 97/mes  | 1.000 clientes, WhatsApp, Chatbot basico    |
| **Pharmacy.AI**| R$ 129,90/mes | Ilimitado, IA recompra, Relatorios avancados|

1. Selecione o plano desejado
2. Clique em "Assinar"

### Passo 4: Pagar no Checkout MercadoPago

**IMPORTANTE**: Este e o passo critico!

1. Voce sera redirecionado para o checkout do MercadoPago
2. **Faca login como USUARIO DE TESTE COMPRADOR**:
   - Use o email/senha do usuario de teste criado no painel
   - NAO use sua conta real do MercadoPago
3. Escolha "Cartao de credito"
4. Preencha com os dados do cartao de teste:
   - Numero: `5031 4332 1540 6351`
   - Validade: `11/25`
   - CVV: `123`
   - Nome: `APRO` (para aprovar)
5. Use o CPF do usuario de teste comprador
6. Finalize o pagamento

### Passo 5: Verificar Callback e Ativacao

1. Apos pagamento aprovado, voce sera redirecionado para `/cadastro/callback`
2. O sistema processara o pagamento e ativara a farmacia
3. Voce sera redirecionado para o dashboard `/dashboard`

#### Verificar no Banco de Dados

```sql
-- Verificar status da farmacia
SELECT id, name, status, subscription_plan, subscription_id, subscription_ends_at
FROM pharmacies
WHERE id = 'pharmacy_id';

-- Verificar registro de assinatura
SELECT *
FROM subscriptions
WHERE pharmacy_id = 'pharmacy_id'
ORDER BY created_at DESC;
```

---

## 5. Testando Webhooks Localmente

### Configurar ngrok

1. Instale o ngrok: `npm install -g ngrok` ou baixe em [ngrok.com](https://ngrok.com)

2. Inicie o tunel:
   ```bash
   ngrok http 3000
   ```

3. Copie a URL HTTPS gerada (ex: `https://abc123.ngrok-free.app`)

4. Configure no MercadoPago:
   - Acesse [Painel de Desenvolvedores](https://www.mercadopago.com.br/developers/panel)
   - Va em **Webhooks** > **Configurar**
   - Adicione a URL: `https://abc123.ngrok-free.app/api/webhooks/mercadopago`
   - Selecione os eventos:
     - `payment`
     - `subscription_preapproval`
     - `subscription_authorized_payment`

### Tipos de Webhooks

| Evento                           | Descricao                              |
|----------------------------------|----------------------------------------|
| `payment`                        | Pagamento realizado ou atualizado      |
| `subscription_preapproval`       | Status da assinatura alterado          |
| `subscription_authorized_payment`| Cobranca recorrente processada         |

### Exemplo de Payload do Webhook

```json
{
  "action": "payment.created",
  "api_version": "v1",
  "data": {
    "id": "1234567890"
  },
  "date_created": "2025-01-24T12:00:00.000-03:00",
  "id": "webhook-uuid",
  "live_mode": true,
  "type": "payment",
  "user_id": "803883468"
}
```

> **Nota**: Com credenciais de producao, `live_mode` sera `true` mesmo usando usuarios de teste.

### Simular Webhooks Manualmente

Para testes locais sem ngrok, simule webhooks com curl:

```bash
curl -X POST http://localhost:3000/api/webhooks/mercadopago \
  -H "Content-Type: application/json" \
  -d '{
    "action": "payment.created",
    "data": { "id": "TEST-PAYMENT-ID" },
    "type": "payment",
    "live_mode": true
  }'
```

---

## 6. Cenarios de Teste

### Cenario 1: Pagamento Aprovado
1. Complete o fluxo com cartao APRO (logado como usuario de teste)
2. **Resultado esperado**: Farmacia ativada, status = `active`

### Cenario 2: Pagamento Rejeitado
1. Complete o fluxo com titular `FUND`
2. **Resultado esperado**: Erro exibido, farmacia permanece em trial

### Cenario 3: Pagamento Pendente
1. Complete o fluxo com titular `CONT`
2. **Resultado esperado**: Farmacia em status pendente, aguardando webhook

### Cenario 4: Cancelamento de Assinatura
1. Simule webhook de cancelamento
2. **Resultado esperado**: Status da farmacia = `cancelled`

### Cenario 5: Renovacao Automatica
1. Aguarde webhook de `subscription_authorized_payment`
2. **Resultado esperado**: `subscription_ends_at` atualizado

---

## 7. Troubleshooting

### Erro: 401 Unauthorized (PreApproval)

**Causa**: Usando credenciais de teste (`TEST-`) para criar assinaturas.

**Solucao**:
1. Obtenha credenciais de producao (`APP_USR-`) no painel
2. Atualize `.env.local` com a nova credencial
3. Reinicie o servidor
4. Use usuarios de teste para pagamentos

### Erro: "MERCADOPAGO_ACCESS_TOKEN nao configurado"

**Causa**: Variavel de ambiente nao definida ou servidor nao reiniciado.

**Solucao**:
1. Verifique o `.env.local`
2. Reinicie o servidor de desenvolvimento

### Erro: "Falha ao criar assinatura no Mercado Pago"

**Causa**: Credenciais invalidas ou problema de rede.

**Solucao**:
1. Verifique se a credencial comeca com `APP_USR-`
2. Teste a conectividade com a API do MercadoPago
3. Verifique os logs do servidor

### Checkout nao aceita cartao de teste

**Causa**: Nao esta logado como usuario de teste.

**Solucao**:
1. No checkout do MercadoPago, clique em "Entrar"
2. Faca login com email/senha do usuario de teste comprador
3. Agora os cartoes de teste serao aceitos

### Webhook nao esta sendo recebido

**Causas comuns**:
1. URL do ngrok expirou
2. Webhook nao configurado no painel
3. Firewall bloqueando requisicoes

**Solucao**:
1. Reinicie o ngrok e atualize a URL no painel
2. Verifique os logs do ngrok: `http://localhost:4040`
3. Verifique logs do Next.js para erros na rota

### Pagamento aprovado mas farmacia nao ativada

**Causas comuns**:
1. Webhook nao processado
2. Erro no callback
3. Problema no banco de dados

**Solucao**:
1. Verifique logs do webhook
2. Verifique o status manualmente via API:
   ```bash
   curl -X GET "https://api.mercadopago.com/preapproval/SUBSCRIPTION_ID" \
     -H "Authorization: Bearer APP_USR-xxxx"
   ```
3. Ative manualmente no banco se necessario (apenas para testes)

### Erro de CORS no checkout

**Causa**: Configuracao incorreta de dominios.

**Solucao**: Em testes locais, o checkout abre em nova aba. Nao ha CORS para redirecionamentos.

---

## 8. Checklist de Testes

Antes de ir para producao, verifique:

- [ ] Credenciais de producao (APP_USR-) configuradas
- [ ] Usuarios de teste criados (vendedor e comprador)
- [ ] Servidor reiniciado apos alterar .env.local
- [ ] Fluxo de cadastro completo funciona
- [ ] Pagamento aprovado ativa a farmacia
- [ ] Pagamento rejeitado mostra erro adequado
- [ ] Webhooks sao recebidos e processados
- [ ] Cancelamento funciona corretamente
- [ ] Renovacao automatica atualiza datas
- [ ] Emails de confirmacao sao enviados (se configurado)
- [ ] Logs de pagamento sao registrados

---

## 9. Resumo: Credenciais de Teste vs Producao

| Aspecto | Credenciais TEST- | Credenciais APP_USR- |
|---------|-------------------|----------------------|
| Checkout API (pagamento unico) | Funciona | Funciona |
| **PreApproval (assinaturas)** | **NAO funciona** | **Funciona** |
| Usuarios de teste | Suportado | Suportado |
| Cartoes de teste | Suportado | Suportado |
| Dinheiro real | Nao | Sim (exceto usuarios de teste) |

**Conclusao**: Para testar assinaturas, use credenciais de producao + usuarios de teste.

---

## Referencias

- [Documentacao MercadoPago - Assinaturas](https://www.mercadopago.com.br/developers/pt/docs/subscriptions)
- [Cartoes de Teste](https://www.mercadopago.com.br/developers/pt/docs/checkout-api/integration-test/test-cards)
- [Usuarios de Teste](https://www.mercadopago.com.br/developers/pt/docs/checkout-api/integration-test/test-accounts)
- [Webhooks](https://www.mercadopago.com.br/developers/pt/docs/subscriptions/webhooks)
- [Painel de Desenvolvedores](https://www.mercadopago.com.br/developers/panel)
