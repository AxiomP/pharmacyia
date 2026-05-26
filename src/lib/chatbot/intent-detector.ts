/**
 * Intent detection enxuto.
 *
 * A maioria das decisoes do chatbot (busca de produto, PIX, perfil de saude,
 * info da farmacia, saudacoes etc.) ficou a cargo da IA com tool calling.
 *
 * Aqui sobraram apenas os casos onde precisamos de roteamento deterministico
 * antes do orchestrator: escalacao para humano (TALK_TO_HUMAN, COMPLAINT)
 * e criacao manual de lembrete (SET_REMINDER).
 */

export enum Intent {
  GREETING = 'greeting',
  HELP = 'help',
  HOURS = 'hours',
  LOCATION = 'location',
  CONTACT = 'contact',
  PRODUCT_INQUIRY = 'product_inquiry',
  PRICE_CHECK = 'price_check',
  AVAILABILITY = 'availability',
  PAYMENT_INFO = 'payment_info',
  REQUEST_PIX = 'request_pix',
  TALK_TO_HUMAN = 'talk_to_human',
  COMPLAINT = 'complaint',
  CHECKOUT = 'checkout',
  HEALTH_CONDITION = 'health_condition',
  UNKNOWN = 'unknown',
  FAREWELL = 'farewell',
  SET_REMINDER = 'set_reminder',
}

export interface IntentDetectionResult {
  intent: Intent
  confidence: number
}

const ESCALATION_PATTERNS: RegExp[] = [
  /falar com (atendente|humano|pessoa|operador)/i,
  /quero (atendente|humano|operador)/i,
  /reclama(c|ç)(a|ã)o/i,
  /\binsatisfeit[oa]\b/i,
]

const SET_REMINDER_PATTERNS: RegExp[] = [
  /me lembre/i,
  /me avise/i,
  /agendar lembrete/i,
  /quero ser lembrad[oa]/i,
  /aviso de recompra/i,
  /lembrar de comprar/i,
]

/**
 * Detecta intencoes que precisam de roteamento deterministico antes da IA.
 * Para qualquer outro caso retorna UNKNOWN, e a IA cuida via tools.
 */
export function detectIntent(message: string): IntentDetectionResult {
  const normalized = message.toLowerCase().trim()

  if (ESCALATION_PATTERNS.some((p) => p.test(normalized))) {
    return { intent: Intent.TALK_TO_HUMAN, confidence: 0.85 }
  }

  if (SET_REMINDER_PATTERNS.some((p) => p.test(normalized))) {
    return { intent: Intent.SET_REMINDER, confidence: 0.85 }
  }

  return { intent: Intent.UNKNOWN, confidence: 0.3 }
}

export function shouldEscalateToHuman(intent: Intent): boolean {
  return intent === Intent.TALK_TO_HUMAN || intent === Intent.COMPLAINT
}
