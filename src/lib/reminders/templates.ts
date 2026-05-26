/**
 * Templates de Mensagens para Lembretes Automáticos
 */

export type ReminderType = 'repurchase' | 'appointment' | 'custom'
export type UrgencyLevel = 'low' | 'medium' | 'high'

export interface ReminderVariables {
  customer_name: string
  product_name?: string
  pharmacy_name?: string
  assistant_name?: string
  days_since_purchase?: number
  expected_days?: number
}

/**
 * Textos dos botoes de interacao (carrossel) usados nas mensagens.
 */
export const REPURCHASE_BUTTONS = {
  yes: { id: 'repurchase_yes', text: 'Sim, por favor!' },
  no: { id: 'repurchase_no', text: 'Não, ainda tenho. Obrigado(a)!' },
} as const

export const CROSS_SELL_BUTTONS = {
  yes: { id: 'crosssell_yes', text: 'Sim, por favor!' },
  no: { id: 'crosssell_no', text: 'Não, obrigado(a)!' },
} as const

/**
 * Anexa as opcoes de resposta numeradas a uma mensagem. A Evolution API v2
 * descontinuou o envio de botoes nativos, entao mandamos texto e o
 * cliente responde com 1, 2 ou as palavras "sim"/"nao".
 */
export function appendRepurchaseOptions(message: string): string {
  return `${message}\n\nResponda *1* para *${REPURCHASE_BUTTONS.yes.text}*\nou *2* para *${REPURCHASE_BUTTONS.no.text}*`
}

export function appendCrossSellOptions(message: string): string {
  return `${message}\n\nResponda *1* para *${CROSS_SELL_BUTTONS.yes.text}*\nou *2* para *${CROSS_SELL_BUTTONS.no.text}*`
}

/**
 * Retorna saudação baseada no horário atual
 */
function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Bom dia'
  if (hour < 18) return 'Boa tarde'
  return 'Boa noite'
}

/**
 * Substitui variáveis no template
 */
export function interpolateTemplate(
  template: string,
  variables: ReminderVariables
): string {
  let result = template
    .replace(/\{greeting\}/g, getGreeting())
    .replace(/\{customer_name\}/g, variables.customer_name || 'Cliente')
    .replace(/\{assistant_name\}/g, variables.assistant_name || 'Fabi')

  if (variables.product_name) {
    result = result.replace(/\{product_name\}/g, variables.product_name)
  }
  if (variables.pharmacy_name) {
    result = result.replace(/\{pharmacy_name\}/g, variables.pharmacy_name)
  }
  if (variables.days_since_purchase !== undefined) {
    result = result.replace(
      /\{days_since_purchase\}/g,
      String(variables.days_since_purchase)
    )
  }
  if (variables.expected_days !== undefined) {
    result = result.replace(/\{expected_days\}/g, String(variables.expected_days))
  }

  return result
}

/**
 * Template padrao de recompra (formato Igor / Fabi).
 * Mesma estrutura para qualquer urgencia.
 */
const REPURCHASE_TEMPLATE_BASE = `Olá, {customer_name}!

Me chamo {assistant_name}, sou a assistente virtual da {pharmacy_name}.

Notei que sua última compra de *{product_name}* foi há *{days_since_purchase} dias*.
Se você está seguindo corretamente o tratamento, o seu medicamento pode estar próximo de acabar.

Posso agilizar o pedido para você com opção de retirada ou entrega no seu endereço.

Quer que eu providencie?`

export const REPURCHASE_TEMPLATES = {
  high: REPURCHASE_TEMPLATE_BASE,
  medium: REPURCHASE_TEMPLATE_BASE,
  low: REPURCHASE_TEMPLATE_BASE,
} as const

/**
 * Cross-sell enviado apos o cliente clicar "Sim, por favor!".
 * purchase_history e product_suggestions sao interpolados dinamicamente
 * no handler (nao pelo interpolateTemplate).
 */
export const CROSS_SELL_TEMPLATE = `{customer_name},

Aproveitando, gostaria de saber se deseja incluir mais algum produto no seu pedido?
Posso te ajudar com isso!`

/**
 * Mensagem de confirmacao apos o cliente clicar "Não, ainda tenho".
 */
export const REPURCHASE_DECLINE_MESSAGE = `Tudo bem, {customer_name}! Qualquer coisa é só chamar. 😊`

/**
 * Mensagem de confirmacao quando o sistema registra uma condicao de saude.
 */
export const PATHOLOGY_CONFIRMATION_MESSAGE =
  'Obrigado por nos avisar. Essa informação nos ajuda a oferecer um atendimento mais atento e personalizado para você.'

/**
 * Mensagem de boas-vindas padrao (primeira interacao do cliente).
 */
export const WELCOME_MESSAGE_TEMPLATE =
  'Olá! Bem-vindo(a) à {pharmacy_name}!\n\nComo posso te ajudar hoje?'

/**
 * Templates para lembretes de consulta
 */
export const APPOINTMENT_TEMPLATES = {
  reminder: `{greeting} {customer_name}!

Lembrete: você tem um compromisso agendado.

Se precisar de algum medicamento, estamos à disposição!`,
} as const

/**
 * Gera mensagem de lembrete de recompra
 */
export function generateRepurchaseMessage(
  variables: ReminderVariables,
  urgency: UrgencyLevel = 'medium'
): string {
  const template = REPURCHASE_TEMPLATES[urgency]
  return interpolateTemplate(template, variables)
}

/**
 * Gera mensagem de lembrete de consulta
 */
export function generateAppointmentMessage(
  variables: ReminderVariables
): string {
  return interpolateTemplate(APPOINTMENT_TEMPLATES.reminder, variables)
}

/**
 * Obtém o template base por tipo e urgência
 */
export function getTemplate(
  type: ReminderType,
  urgency: UrgencyLevel = 'medium'
): string {
  switch (type) {
    case 'repurchase':
      return REPURCHASE_TEMPLATES[urgency]
    case 'appointment':
      return APPOINTMENT_TEMPLATES.reminder
    case 'custom':
      return '' // Templates customizados são definidos pelo usuário
    default:
      return REPURCHASE_TEMPLATES.medium
  }
}

/**
 * Valida se todas as variáveis necessárias estão presentes
 */
export function validateVariables(
  template: string,
  variables: ReminderVariables
): { valid: boolean; missing: string[] } {
  const placeholderRegex = /\{(\w+)\}/g
  const missing: string[] = []
  let match

  while ((match = placeholderRegex.exec(template)) !== null) {
    const key = match[1]
    if (key === 'greeting') continue // Gerado automaticamente

    if (!(key in variables) || variables[key as keyof ReminderVariables] === undefined) {
      missing.push(key)
    }
  }

  return {
    valid: missing.length === 0,
    missing,
  }
}
