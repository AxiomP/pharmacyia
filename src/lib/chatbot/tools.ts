import { SupabaseClient } from '@supabase/supabase-js'

export interface ProductSearchResult {
  descricao: string
  ean: string | null
  preco_venda: number | null
  ativo: boolean
}

/**
 * Abreviacoes comuns de farmacia -> termo de busca expandido
 */
const PHARMACY_ABBREVIATIONS: Record<string, string> = {
  abs: 'absorvente',
  caps: 'capsula',
  pom: 'pomada',
  comp: 'comprimido',
  xpe: 'xarope',
  sol: 'solucao',
  susp: 'suspensao',
  inj: 'injetavel',
  crem: 'creme',
  gel: 'gel',
  gts: 'gotas',
  env: 'envelope',
  sach: 'sache',
  amp: 'ampola',
  bis: 'bisnaga',
  drg: 'dragea',
  past: 'pastilha',
  sup: 'supositorio',
  spr: 'spray',
  lot: 'locao',
  shp: 'shampoo',
}

/**
 * Expande abreviacoes de farmacia no termo de busca
 */
function expandAbbreviations(term: string): string[] {
  const lower = term.toLowerCase().trim()
  const terms = [lower]

  // Verificar se o termo inteiro e uma abreviacao
  if (PHARMACY_ABBREVIATIONS[lower]) {
    terms.push(PHARMACY_ABBREVIATIONS[lower])
  }

  // Verificar cada palavra do termo
  const words = lower.split(/\s+/)
  if (words.length > 1) {
    const expanded = words.map(w => PHARMACY_ABBREVIATIONS[w] || w).join(' ')
    if (expanded !== lower) {
      terms.push(expanded)
    }
  }

  return [...new Set(terms)]
}

/**
 * Search products for chatbot responses
 * Supports abbreviations, fuzzy word matching, and large databases (60k+ items)
 */
export async function searchProductsForChatbot(
  supabase: SupabaseClient,
  pharmacyId: string,
  searchTerm: string,
  limit = 5
): Promise<ProductSearchResult[]> {
  if (!searchTerm || searchTerm.length < 2) {
    return []
  }

  const cleanTerm = searchTerm.trim()

  // 1. Try exact EAN match first (fastest path)
  if (/^\d{8,13}$/.test(cleanTerm)) {
    console.log(`[Tools] Searching by EAN: ${cleanTerm}`)
    const { data: eanMatch, error } = await supabase
      .from('products')
      .select('descricao, ean, preco_venda, ativo')
      .eq('pharmacy_id', pharmacyId)
      .eq('ean', cleanTerm)
      .eq('ativo', true)
      .is('deleted_at', null)
      .limit(1)

    if (error) {
      console.error('[Tools] EAN search error:', error)
    }

    if (eanMatch?.length) {
      console.log(`[Tools] EAN match found: ${eanMatch[0].descricao}`)
      return eanMatch as ProductSearchResult[]
    }
  }

  // 2. Expand abbreviations and search each variant
  const searchVariants = expandAbbreviations(cleanTerm)
  console.log(`[Tools] Searching variants: ${JSON.stringify(searchVariants)}`)

  for (const variant of searchVariants) {
    const { data, error } = await supabase
      .from('products')
      .select('descricao, ean, preco_venda, ativo')
      .eq('pharmacy_id', pharmacyId)
      .eq('ativo', true)
      .is('deleted_at', null)
      .ilike('descricao', `%${variant}%`)
      .order('descricao')
      .limit(limit)

    if (error) {
      console.error('[Tools] Description search error:', error)
      continue
    }

    if (data && data.length > 0) {
      console.log(`[Tools] Found ${data.length} products for variant: "${variant}"`)
      return data as ProductSearchResult[]
    }
  }

  // 3. Fallback: search by individual words (for multi-word terms),
  // ignorando palavras genericas que produzem matches aleatorios.
  const words = cleanTerm
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !FILLER_WORDS.has(w))
  if (words.length > 1) {
    for (const word of words) {
      const expandedWords = expandAbbreviations(word)
      for (const ew of expandedWords) {
        const { data } = await supabase
          .from('products')
          .select('descricao, ean, preco_venda, ativo')
          .eq('pharmacy_id', pharmacyId)
          .eq('ativo', true)
          .is('deleted_at', null)
          .ilike('descricao', `%${ew}%`)
          .order('descricao')
          .limit(limit)

        if (data && data.length > 0) {
          console.log(`[Tools] Found ${data.length} products for word: "${ew}"`)
          return data as ProductSearchResult[]
        }
      }
    }
  }

  console.log(`[Tools] No products found for: "${cleanTerm}"`)
  return []
}

/**
 * Palavras comuns que nao agregam na busca de produto e podem ser removidas
 * para extrair apenas o termo relevante de frases longas.
 * Ex: "bom dia tudo bem voce tem atenolol 50mg" -> "atenolol 50mg"
 */
const FILLER_WORDS = new Set([
  'oi', 'ola', 'olá', 'bom', 'dia', 'boa', 'tarde', 'noite', 'tudo', 'bem',
  'voce', 'você', 'voces', 'vocês', 'vcs', 'vc', 'tem', 'tens', 'teria',
  'vende', 'vendem', 'vendeu', 'vendo', 'vendido', 'venderia',
  'a', 'o', 'as', 'os', 'um', 'uma', 'uns', 'umas',
  'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na', 'nos', 'nas',
  'por', 'favor', 'pf', 'pfv', 'pls', 'please',
  'gostaria', 'queria', 'quero', 'procuro', 'procurando', 'preciso',
  'comprar', 'adquirir', 'conseguir',
  'saber', 'ver', 'verificar', 'consultar',
  'quanto', 'custa', 'custaria', 'valor', 'preço', 'preco',
  'qual', 'quais', 'qualquer',
  'se', 'que', 'pra', 'para', 'ate', 'até',
  'disponivel', 'disponível', 'estoque', 'aí', 'ai', 'aqui',
  'ola,', 'oi,', 'tudo,',
])

/**
 * Tokeniza e filtra fillers, mantendo palavras uteis e numeros com unidade
 * (ex: "50mg", "500", "10ml").
 */
function filterFillerWords(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/[?!.,;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  return cleaned
    .split(' ')
    .map(w => w.trim())
    .filter(w => w.length > 0 && !FILLER_WORDS.has(w))
}

/**
 * Extract product search term from user message.
 * Retorna string vazia quando a mensagem so contem fillers/saudacoes,
 * para evitar busca aleatoria.
 */
export function extractProductSearchTerm(message: string): string {
  // 1. Check for EAN (barcode) - 8 or 13 digits
  const eanMatch = message.match(/\b\d{8,13}\b/)
  if (eanMatch) {
    return eanMatch[0]
  }

  // 2. Remove filler words de saudacao/pergunta, mantendo so o termo util.
  // Ex: "bom dia tudo bem voce tem atenolol 50mg" -> "atenolol 50mg"
  const meaningfulWords = filterFillerWords(message)
  if (meaningfulWords.length === 0) return ''

  // Exigir pelo menos uma palavra com 3+ chars para considerar uma busca real
  // (evita "ai", "pf" etc. virarem busca).
  const hasSubstantive = meaningfulWords.some((w) => w.length >= 3)
  if (!hasSubstantive) return ''

  return meaningfulWords.join(' ')
}
