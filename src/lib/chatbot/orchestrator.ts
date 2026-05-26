/**
 * Orquestrador de IA com tool calling.
 *
 * A IA recebe a mensagem do cliente e decide se chama uma tool ou
 * responde direto. Devolve a resposta final pronta pra enviar.
 *
 * Substitui os interceptors de regex (PIX, condicao de saude, greeting,
 * horario, etc.) por decisoes do modelo. Regex permanece SO em:
 * - resposta de botao pos-lembrete (button-handler)
 * - EAN puro 13 digitos (em search_products)
 */

import { getAIProvider } from '@/lib/ai'
import type { ChatMessage, ToolCall, ToolDefinition } from '@/lib/ai'
import { generateSystemPrompt } from './ai-client'
import {
  searchProductsForChatbot,
  type ProductSearchResult,
} from './tools'
import { formatProductListResponse, type PharmacyContext } from './response-generator'
import { saveHealthConditions } from '@/lib/crm/health-extractor'
import { PATHOLOGY_CONFIRMATION_MESSAGE } from '@/lib/reminders/templates'

/**
 * Aceita tanto o cliente server quanto o admin do Supabase, evitando
 * conflitos de tipos genericos entre os dois.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type OrchestratorSupabase = any

const MAX_TOOL_ITERATIONS = 4

export interface OrchestratorOptions {
  supabase: OrchestratorSupabase
  pharmacyId: string
  pharmacyContext: PharmacyContext
  conversationHistory?: ChatMessage[]
  userMessage: string
  customerId?: string | null
  conversationId?: string | null
}

export interface OrchestratorResult {
  /** Texto final pronto pra enviar ao cliente */
  text: string
  /** Produtos retornados pela tool de busca, se houver */
  productsSearched?: ProductSearchResult[]
  /** Condicoes de saude que a IA decidiu salvar */
  healthConditionsSaved?: string[]
  /** Se a IA acionou tool de PIX */
  pixRequested?: boolean
}

const TOOLS: ToolDefinition[] = [
  {
    name: 'search_products',
    description:
      'Busca produtos no catalogo da farmacia. Use sempre que o cliente perguntar se a farmacia tem um medicamento, qual o preco de um produto, ou pedir para comprar algo.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description:
            'Nome do produto ou termo de busca (ex: "atenolol 50mg", "dipirona", "omeprazol"). Extraia apenas o nome do medicamento, sem saudacoes ou perguntas.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_pix_key',
    description:
      'Retorna a chave PIX oficial da farmacia para pagamento. Use quando o cliente pedir PIX, QR code, ou quiser pagar/finalizar pedido. Retorna a chave EXATA - nunca invente valores.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'save_health_profile',
    description:
      'Salva uma condicao de saude que o cliente mencionou estar tendo (auto-relato como "tenho diabetes", "sou hipertenso"). Use quando o cliente compartilhar uma condicao propria, NAO quando perguntar sobre uma condicao em geral. Pode salvar varias de uma vez.',
    parameters: {
      type: 'object',
      properties: {
        conditions: {
          type: 'string',
          description:
            'Lista de condicoes separadas por virgula. Use SOMENTE estes valores: diabetes, hipertensao, colesterol, alergia, asma, artrite, depressao, ansiedade, tireoide, gastrite, enxaqueca, insonia, gravidez, menopausa, osteoporose. Ex: "diabetes,hipertensao".',
        },
      },
      required: ['conditions'],
    },
  },
  {
    name: 'get_pharmacy_info',
    description:
      'Retorna informacoes da farmacia (endereco, telefone, horario de funcionamento, formas de pagamento, nome). Use quando o cliente perguntar sobre algum desses dados.',
    parameters: {
      type: 'object',
      properties: {
        field: {
          type: 'string',
          description:
            'Qual informacao retornar. Valores aceitos: address, phone, hours, payment_methods, name, all',
        },
      },
      required: ['field'],
    },
  },
]

interface ToolExecutionResult {
  result: string
  products?: ProductSearchResult[]
  conditionsSaved?: string[]
  pixRequested?: boolean
}

const VALID_HEALTH_CONDITIONS = new Set([
  'diabetes',
  'hipertensao',
  'colesterol',
  'alergia',
  'asma',
  'artrite',
  'depressao',
  'ansiedade',
  'tireoide',
  'gastrite',
  'enxaqueca',
  'insonia',
  'gravidez',
  'menopausa',
  'osteoporose',
])

async function executeTool(
  call: ToolCall,
  ctx: OrchestratorOptions
): Promise<ToolExecutionResult> {
  if (call.name === 'search_products') {
    const query = String(call.args.query || '').trim()
    if (!query) return { result: 'Termo de busca vazio.' }

    const products = await searchProductsForChatbot(ctx.supabase, ctx.pharmacyId, query)
    if (products.length === 0) {
      return { result: `Nenhum produto encontrado para "${query}".`, products: [] }
    }

    const formatted = products
      .map((p, i) => {
        const price = p.preco_venda ? `R$ ${p.preco_venda.toFixed(2)}` : 'preco a consultar'
        const stock = p.ativo ? 'disponivel' : 'indisponivel'
        return `${i + 1}. ${p.descricao} - ${price} (${stock})`
      })
      .join('\n')

    return { result: `Produtos encontrados:\n${formatted}`, products }
  }

  if (call.name === 'get_pix_key') {
    const pixKey = ctx.pharmacyContext.pixKey
    if (!pixKey) {
      return {
        result:
          'A farmacia nao tem chave PIX configurada. Informar ao cliente que um atendente entrara em contato.',
        pixRequested: true,
      }
    }
    return {
      result: `Chave PIX oficial da ${ctx.pharmacyContext.name}: ${pixKey}. Entregue EXATAMENTE essa chave ao cliente.`,
      pixRequested: true,
    }
  }

  if (call.name === 'save_health_profile') {
    if (!ctx.customerId) {
      return {
        result: 'Cliente nao identificado, nao foi possivel salvar a condicao.',
      }
    }

    const raw = String(call.args.conditions || '')
    const conditions = raw
      .split(/[,;]/)
      .map((c) => c.trim().toLowerCase())
      .filter((c) => VALID_HEALTH_CONDITIONS.has(c))

    if (conditions.length === 0) {
      return { result: 'Nenhuma condicao valida informada.' }
    }

    await saveHealthConditions(
      ctx.pharmacyId,
      ctx.customerId,
      conditions.map((c) => ({ condition_type: c, confidence: 0.95 })),
      ctx.conversationId || undefined
    )

    return {
      result: `Condicoes salvas: ${conditions.join(', ')}. Responda confirmando ao cliente: "${PATHOLOGY_CONFIRMATION_MESSAGE}"`,
      conditionsSaved: conditions,
    }
  }

  if (call.name === 'get_pharmacy_info') {
    const field = String(call.args.field || 'all').toLowerCase()
    const p = ctx.pharmacyContext

    const payload: Record<string, string> = {}
    if (field === 'address' || field === 'all') payload.address = p.address || 'nao informado'
    if (field === 'phone' || field === 'all')
      payload.phone = p.phone || p.whatsappPhone || 'nao informado'
    if (field === 'hours' || field === 'all') payload.hours = p.openingHours || 'nao informado'
    if (field === 'payment_methods' || field === 'all') {
      payload.payment_methods = (p.paymentMethods || ['Dinheiro', 'Cartao', 'PIX']).join(', ')
    }
    if (field === 'name' || field === 'all') payload.name = p.name

    const result = Object.entries(payload)
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n')

    return { result }
  }

  return { result: `Tool desconhecida: ${call.name}` }
}

export async function orchestrateChatbotResponse(
  options: OrchestratorOptions
): Promise<OrchestratorResult> {
  const provider = getAIProvider()
  const systemPrompt = generateSystemPrompt(options.pharmacyContext)

  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...(options.conversationHistory || []).slice(-5),
    { role: 'user', content: options.userMessage },
  ]

  const allProducts: ProductSearchResult[] = []
  const allConditions: string[] = []
  let pixRequested = false

  for (let i = 0; i < MAX_TOOL_ITERATIONS; i++) {
    const result = await provider.generateWithTools({
      messages,
      tools: TOOLS,
      temperature: 0.4,
    })

    if (result.type === 'text') {
      return {
        text: result.text,
        productsSearched: allProducts.length > 0 ? allProducts : undefined,
        healthConditionsSaved: allConditions.length > 0 ? allConditions : undefined,
        pixRequested: pixRequested || undefined,
      }
    }

    for (const call of result.toolCalls) {
      const exec = await executeTool(call, options)
      if (exec.products) allProducts.push(...exec.products)
      if (exec.conditionsSaved) allConditions.push(...exec.conditionsSaved)
      if (exec.pixRequested) pixRequested = true
      messages.push({ role: 'tool', content: exec.result, toolName: call.name })
    }
  }

  // Limite atingido - fallback educado
  if (allProducts.length > 0) {
    return {
      text: formatProductListResponse(
        allProducts.map((p) => ({
          name: p.descricao,
          price: p.preco_venda || undefined,
          availability: p.ativo,
        }))
      ),
      productsSearched: allProducts,
    }
  }

  return {
    text: 'Desculpe, tive um problema ao processar sua mensagem. Pode reformular?',
  }
}
