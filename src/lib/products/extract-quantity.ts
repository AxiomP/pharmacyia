/**
 * Extracao da quantidade de comprimidos/capsulas/unidades da descricao do produto.
 *
 * Produtos importados com frequencia tem a quantidade apenas na descricao
 * (ex: "Dipirona Nova Quimica 10 comprimidos"). Esse util le a descricao e
 * devolve o numero de unidades quando encontra um padrao confiavel.
 */

interface ExtractOptions {
  // Valor minimo aceitavel (evita pegar dosagens tipo "500mg")
  min?: number
  // Valor maximo aceitavel
  max?: number
}

const UNIT_KEYWORDS = [
  'comprimidos?',
  'compr\\.?',
  'cpr',
  'cps',
  'c[aá]psulas?',
  'caps?',
  'drageas?',
  'p[ií]lulas?',
  'tabletes?',
  'sachets?',
  'sach[eê]s?',
  'envelopes?',
  'unidades?',
  'und',
  'un',
  'doses?',
  'amp[oó]las?',
  'supositorios?',
  'gomas?',
].join('|')

// Numero (1-3 digitos) seguido opcionalmente de x/ou espacos + palavra de unidade.
// Ex: "30 comprimidos", "30cpr", "30 cps", "com 30 comprimidos", "30 caps"
const QUANTITY_REGEX = new RegExp(
  `(?:\\bcom\\s+)?(\\d{1,3})\\s*(?:${UNIT_KEYWORDS})\\b`,
  'i'
)

// Padroes a ignorar quando encontrados PERTO do numero (evita confundir
// dosagem com quantidade). Ex: "500mg comprimidos" -> 500 nao e quantidade.
const DOSAGE_BEFORE = /(\d+)\s*(mg|g|ml|mcg|ui|%)\s*$/i

/**
 * Extrai quantidade de unidades de uma descricao de produto.
 * Retorna null se nao encontrar padrao confiavel.
 */
export function extractQuantityFromDescription(
  description: string | null | undefined,
  options: ExtractOptions = {}
): number | null {
  if (!description) return null

  const { min = 1, max = 500 } = options
  const text = description.toLowerCase()

  const match = text.match(QUANTITY_REGEX)
  if (!match) return null

  const quantity = parseInt(match[1], 10)
  if (isNaN(quantity) || quantity < min || quantity > max) return null

  // Verificar o que esta imediatamente antes do numero. Se for dosagem
  // (ex: "500mg"), pode ser falso positivo. Nesse caso, exigimos que a
  // distancia entre a dosagem e o numero seja grande.
  const matchIndex = match.index ?? 0
  const before = text.slice(0, matchIndex).trim()
  if (DOSAGE_BEFORE.test(before)) {
    const dosageMatch = before.match(DOSAGE_BEFORE)
    const dosageEnd = (dosageMatch?.index ?? 0) + (dosageMatch?.[0].length ?? 0)
    const gap = before.length - dosageEnd
    // Se dosagem colada no numero de quantidade, descartar
    if (gap < 2) return null
  }

  return quantity
}
