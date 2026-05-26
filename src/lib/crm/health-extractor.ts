/**
 * Health condition extraction from WhatsApp messages
 * Uses Gemini AI to detect health conditions mentioned in conversations
 */

import { getAIProvider } from '@/lib/ai'
import { createAdminClient } from '@/lib/supabase/admin'

export interface HealthCondition {
  condition_type: string
  confidence: number
  details?: string
}

const EXTRACTION_PROMPT = `Voce e um assistente de farmacia. Analise a mensagem do cliente e extraia quaisquer condicoes de saude mencionadas ou sugeridas.

REGRAS CRITICAS:
- Responda SOMENTE com JSON valido, sem texto antes ou depois, sem markdown, sem blocos de codigo.
- Se nenhuma condicao for mencionada, retorne exatamente: []
- Nao invente condicoes que nao foram mencionadas pelo cliente.

Formato de saida (array de objetos):
[{"condition_type": "diabetes", "confidence": 0.9, "details": "tipo 2"}]

Condicoes validas (use exatamente esses nomes): diabetes, hipertensao, colesterol, alergia, asma, artrite, depressao, ansiedade, tireoide, gastrite, enxaqueca, insonia, gravidez, menopausa, osteoporose

Sinonimos comuns a mapear:
- "pressao alta", "hipertensa(o)", "presso alta" -> hipertensao
- "acucar alto", "glicemia alta", "diabetico(a)", "diabete" -> diabetes
- "colesterol alto" -> colesterol
- "gravida", "gestante" -> gravidez

Mensagem do cliente:`

/**
 * Remove markdown code fences (```json ... ```) da resposta da IA
 */
function stripJsonFence(raw: string): string {
  const trimmed = raw.trim()
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  if (fenceMatch) return fenceMatch[1].trim()
  return trimmed
}

/**
 * Extrai condicoes de saude de uma mensagem via IA
 */
export async function extractHealthConditions(
  message: string
): Promise<HealthCondition[]> {
  const provider = getAIProvider()
  let response: string

  try {
    response = await provider.generateChatCompletion({
      messages: [
        { role: 'system', content: EXTRACTION_PROMPT },
        { role: 'user', content: message },
      ],
      temperature: 0.1,
      maxTokens: 300,
    })
  } catch (err) {
    console.error('[CRM] Falha ao chamar IA para extrair condicoes:', err)
    return []
  }

  const cleaned = stripJsonFence(response)

  let parsed: unknown
  try {
    parsed = JSON.parse(cleaned)
  } catch (err) {
    console.error(
      '[CRM] Resposta da IA nao e JSON valido:',
      cleaned.slice(0, 500),
      err
    )
    return []
  }

  if (!Array.isArray(parsed)) {
    console.warn('[CRM] Resposta da IA nao e um array:', parsed)
    return []
  }

  // Filtrar por confianca >= 0.8
  return (parsed as HealthCondition[]).filter(
    (c) =>
      c &&
      typeof c.condition_type === 'string' &&
      typeof c.confidence === 'number' &&
      c.confidence >= 0.8
  )
}

/**
 * Salva condicoes de saude extraidas no banco
 */
export async function saveHealthConditions(
  pharmacyId: string,
  customerId: string,
  conditions: HealthCondition[],
  conversationId?: string
): Promise<void> {
  if (conditions.length === 0) return

  const supabase = createAdminClient()

  for (const condition of conditions) {
    const { error } = await supabase
      .from('customer_health_profiles' as any)
      .upsert(
        {
          pharmacy_id: pharmacyId,
          customer_id: customerId,
          condition_type: condition.condition_type,
          condition_details: { details: condition.details, confidence: condition.confidence },
          detected_from: 'ai_extraction',
          source_conversation_id: conversationId || null,
          is_active: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'pharmacy_id,customer_id,condition_type' }
      )

    if (error) {
      console.error(`[CRM] Erro ao salvar condicao ${condition.condition_type}:`, error)
    } else {
      console.log(`[CRM] Condicao salva: ${condition.condition_type} para cliente ${customerId}`)
    }
  }
}

/**
 * Busca perfil de saude de um cliente
 */
export async function getCustomerHealthProfile(
  pharmacyId: string,
  customerId: string
): Promise<HealthCondition[]> {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('customer_health_profiles' as any)
    .select('condition_type, condition_details, is_active')
    .eq('pharmacy_id', pharmacyId)
    .eq('customer_id', customerId)
    .eq('is_active', true)

  if (error) {
    console.error('[CRM] Erro ao buscar perfil de saude:', error)
    return []
  }

  const rows = (data || []) as unknown as Array<{
    condition_type: string
    condition_details: Record<string, unknown>
    is_active: boolean
  }>

  return rows.map(row => ({
    condition_type: row.condition_type,
    confidence: row.condition_details?.confidence as number || 1,
    details: row.condition_details?.details as string || undefined,
  }))
}
