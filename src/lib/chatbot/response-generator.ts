import { type ChatMessage } from './ai-client'
import {
  detectIntent,
  shouldEscalateToHuman,
  Intent,
  type IntentDetectionResult,
} from './intent-detector'
import { orchestrateChatbotResponse, type OrchestratorSupabase } from './orchestrator'

export interface PharmacyContext {
  pharmacyId: string
  name: string
  address?: string
  phone?: string
  whatsappPhone?: string
  openingHours?: string
  paymentMethods?: string[]
  productCatalog?: string // Catálogo de produtos formatado para o prompt da IA
  pixKey?: string // Chave PIX da farmácia
  healthContext?: string // Contexto de saude do cliente (CRM)
}

export interface ConversationContext {
  previousMessages?: ChatMessage[]
  customerName?: string
}

export interface ResponseGenerationResult {
  response: string
  intent: Intent
  shouldEscalate: boolean
  /**
   * Acoes que o webhook pode precisar executar apos a resposta. Hoje so
   * usamos para criar lembretes manuais (set_reminder). PIX e perfil de
   * saude sao agora tratados pela IA via tools.
   */
  requiresAction?: 'create_reminder'
  matchedFaqId?: string
  /** Condicoes de saude que a IA salvou via tool save_health_profile */
  healthConditionsSaved?: string[]
  /** Se a IA chamou get_pix_key durante a resposta */
  pixRequested?: boolean
}

export interface ChatbotFaq {
  id: string
  question: string
  answer: string
  keywords: string[] | null
  category: string | null
  is_active: boolean
}

/**
 * Calcula a similaridade entre duas strings usando palavras em comum
 */
function calculateWordSimilarity(text1: string, text2: string): number {
  const words1 = text1.toLowerCase().split(/\s+/).filter(w => w.length > 2)
  const words2 = text2.toLowerCase().split(/\s+/).filter(w => w.length > 2)

  if (words1.length === 0 || words2.length === 0) return 0

  const commonWords = words1.filter(w => words2.includes(w))
  return commonWords.length / Math.max(words1.length, words2.length)
}

/**
 * Encontra a FAQ que melhor corresponde à mensagem do usuário
 */
export function findMatchingFaq(
  message: string,
  faqs: ChatbotFaq[]
): { faq: ChatbotFaq; confidence: number } | null {
  if (!faqs || faqs.length === 0) return null

  const normalizedMessage = message.toLowerCase().trim()
  const activeFaqs = faqs.filter(faq => faq.is_active)

  let bestMatch: { faq: ChatbotFaq; confidence: number } | null = null

  for (const faq of activeFaqs) {
    let confidence = 0

    // Verifica correspondência por palavras-chave (prioridade alta)
    if (faq.keywords && faq.keywords.length > 0) {
      const matchedKeywords = faq.keywords.filter(keyword =>
        normalizedMessage.includes(keyword.toLowerCase())
      )
      if (matchedKeywords.length > 0) {
        // Confiança baseada na proporção de keywords encontradas
        confidence = Math.max(confidence, 0.6 + (matchedKeywords.length / faq.keywords.length) * 0.3)
      }
    }

    // Verifica similaridade com a pergunta cadastrada
    const questionSimilarity = calculateWordSimilarity(normalizedMessage, faq.question)
    if (questionSimilarity > 0.3) {
      confidence = Math.max(confidence, questionSimilarity)
    }

    // Atualiza o melhor match se a confiança for maior
    if (confidence > 0.5 && (!bestMatch || confidence > bestMatch.confidence)) {
      bestMatch = { faq, confidence }
    }
  }

  return bestMatch
}

/**
 * Gera uma resposta do chatbot baseado na mensagem do usuário
 * @param userMessage - Mensagem do usuário
 * @param pharmacyContext - Contexto da farmácia
 * @param conversationContext - Contexto da conversa (mensagens anteriores)
 * @param faqs - FAQs cadastradas pela farmácia (opcional)
 */
export async function generateResponse(
  userMessage: string,
  pharmacyContext: PharmacyContext,
  conversationContext?: ConversationContext,
  faqs?: ChatbotFaq[],
  supabase?: OrchestratorSupabase,
  customerId?: string | null,
  conversationId?: string | null
): Promise<ResponseGenerationResult> {
  const intentResult: IntentDetectionResult = detectIntent(userMessage)

  // Escalation para humano (TALK_TO_HUMAN, COMPLAINT) - mantemos regex aqui
  // por ser uma decisao de roteamento que precisa ser deterministica.
  if (shouldEscalateToHuman(intentResult.intent)) {
    return {
      response:
        'Entendo que você gostaria de falar com um atendente. Vou transferir você agora. Por favor, aguarde um momento.',
      intent: intentResult.intent,
      shouldEscalate: true,
    }
  }

  // FAQ cadastradas pela farmacia tem prioridade sobre a IA - resposta exata.
  if (faqs && faqs.length > 0) {
    const faqMatch = findMatchingFaq(userMessage, faqs)
    if (faqMatch && faqMatch.confidence >= 0.5) {
      return {
        response: faqMatch.faq.answer,
        intent: intentResult.intent,
        shouldEscalate: false,
        matchedFaqId: faqMatch.faq.id,
      }
    }
  }

  // Lembrete manual (set_reminder explicito): mantem fast-path por simplicidade
  if (intentResult.intent === Intent.SET_REMINDER) {
    return {
      response: 'Com certeza! Vou agendar um lembrete de recompra para você. Um momento...',
      intent: intentResult.intent,
      shouldEscalate: false,
      requiresAction: 'create_reminder',
    }
  }

  // Tudo o resto: IA com tool calling decide o que fazer.
  if (!supabase) {
    return {
      response:
        'Desculpe, não consegui processar sua mensagem agora. Pode tentar novamente?',
      intent: Intent.UNKNOWN,
      shouldEscalate: false,
    }
  }

  try {
    const orchestrated = await orchestrateChatbotResponse({
      supabase,
      pharmacyId: pharmacyContext.pharmacyId,
      pharmacyContext,
      conversationHistory: conversationContext?.previousMessages,
      userMessage,
      customerId,
      conversationId,
    })

    return {
      response: orchestrated.text,
      intent: intentResult.intent,
      shouldEscalate: false,
      healthConditionsSaved: orchestrated.healthConditionsSaved,
      pixRequested: orchestrated.pixRequested,
    }
  } catch (error) {
    console.error('Erro no orchestrator:', error)
    return {
      response:
        'Desculpe, tive um problema ao processar sua mensagem. Você gostaria de falar com um atendente?',
      intent: Intent.UNKNOWN,
      shouldEscalate: false,
    }
  }
}

/**
 * Formata uma resposta com produtos encontrados
 */
export function formatProductListResponse(
  products: Array<{
    name: string
    ean?: string
    price?: number
    availability?: boolean
  }>
): string {
  if (products.length === 0) {
    return 'Não encontrei esse produto no nosso estoque atual. Posso ajudar com outra coisa?'
  }

  const productList = products
    .map((product, index) => {
      let info = `${index + 1} - ${product.name}`
      if (product.price) {
        info += `\n💰 R$ ${product.price.toFixed(2)}`
      }
      if (product.availability !== undefined) {
        info += product.availability ? '\n✅ Disponível' : '\n❌ Indisponível'
      }
      return info
    })
    .join('\n\n')

  return `Encontrei os seguintes produtos:\n\n${productList}\n\nPosso ajudar com mais alguma coisa?`
}
