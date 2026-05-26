/**
 * Product recommendations based on customer health conditions
 */

const CONDITION_RECOMMENDATIONS: Record<string, string[]> = {
  diabetes: [
    'Vitamina B12',
    'Medidor de glicose',
    'Tiras de teste glicemia',
    'Omega 3',
    'Cromo',
  ],
  hipertensao: [
    'Vitamina E',
    'Omega 3',
    'Coenzima Q10',
    'Magnesio',
    'Monitor de pressao',
  ],
  colesterol: [
    'Omega 3',
    'Fitosterois',
    'Vitamina E',
    'Fibras soluveis',
  ],
  alergia: [
    'Anti-histaminico',
    'Soro fisiologico nasal',
    'Collirio antialergico',
  ],
  asma: [
    'Espaçador para inalador',
    'Soro fisiologico',
    'Vitamina D',
  ],
  tireoide: [
    'Selenio',
    'Vitamina D',
    'Zinco',
  ],
  gastrite: [
    'Probioticos',
    'Cha de camomila',
    'Omega 3',
  ],
  insonia: [
    'Melatonina',
    'Magnesio',
    'Cha de camomila',
    'Valeriana',
  ],
  gravidez: [
    'Acido folico',
    'Ferro',
    'Vitamina D',
    'Omega 3 DHA',
    'Calcio',
  ],
  osteoporose: [
    'Calcio',
    'Vitamina D',
    'Magnesio',
    'Vitamina K2',
  ],
  depressao: [
    'Vitamina D',
    'Omega 3',
    'Magnesio',
    'Complexo B',
  ],
  ansiedade: [
    'Magnesio',
    'Valeriana',
    'Passiflora',
    'Vitamina B6',
  ],
  enxaqueca: [
    'Magnesio',
    'Coenzima Q10',
    'Vitamina B2',
  ],
  menopausa: [
    'Calcio',
    'Vitamina D',
    'Isoflavona de soja',
    'Omega 3',
  ],
  artrite: [
    'Glucosamina',
    'Condroitina',
    'Omega 3',
    'Curcumina',
  ],
}

/**
 * Retorna recomendacoes de produtos baseadas nas condicoes de saude
 */
export function getRecommendationsForConditions(
  conditionTypes: string[]
): { condition: string; products: string[] }[] {
  return conditionTypes
    .filter(c => CONDITION_RECOMMENDATIONS[c])
    .map(c => ({
      condition: c,
      products: CONDITION_RECOMMENDATIONS[c],
    }))
}

/**
 * Formata condicoes de saude para inclusao no prompt da IA
 */
export function formatHealthContextForPrompt(
  conditions: { condition_type: string; details?: string }[]
): string {
  if (conditions.length === 0) return ''

  const conditionList = conditions
    .map(c => {
      const detail = c.details ? ` (${c.details})` : ''
      return `- ${c.condition_type}${detail}`
    })
    .join('\n')

  const recommendations = getRecommendationsForConditions(
    conditions.map(c => c.condition_type)
  )

  const recList = recommendations
    .map(r => `  ${r.condition}: ${r.products.slice(0, 3).join(', ')}`)
    .join('\n')

  return `\n\nPerfil de saude deste cliente:\n${conditionList}\n\nProdutos recomendados para este perfil:\n${recList}\n\nUse essas informacoes para personalizar sugestoes quando relevante, mas NAO mencione condicoes de saude espontaneamente. Apenas sugira produtos complementares quando o contexto permitir.`
}
