/**
 * Phone number normalization utilities for WhatsApp integration
 *
 * WhatsApp uses different JID (Jabber ID) formats:
 * - @s.whatsapp.net: Individual contacts (most common)
 * - @g.us: Group chats
 * - @lid: Linked ID (internal WhatsApp ID, not a real phone number)
 * - @broadcast: Broadcast lists
 */

/**
 * Valida se uma string de dígitos é um telefone real ou um ID interno (LID)
 * Retorna true apenas para números com formato de telefone (10 a 13 dígitos)
 */
export function isRealPhoneNumber(phone: string | null | undefined): boolean {
  if (!phone) return false;
  const digits = phone.replace(/\D/g, '');
  // IDs de LID costumam ter 15+ dígitos. 
  // Telefones (DDI + DDD + Número) variam entre 10 e 13.
  return digits.length >= 10 && digits.length <= 13;
}

/**
 * Verifica se um JID é um LID (Linked ID interno do WhatsApp)
 * LIDs têm 15+ dígitos e terminam com @lid
 * LIDs não podem ser usados para identificar contatos - precisamos do sender
 */
export function isLidJid(jid: string): boolean {
  if (!jid) return false

  // Verifica se termina com @lid
  if (jid.endsWith('@lid')) return true

  // Verifica se é número muito longo (15+ dígitos) sem sufixo conhecido
  const withoutSuffix = jid.replace(/@.*$/, '')
  return withoutSuffix.length >= 15 && /^\d+$/.test(withoutSuffix)
}

/**
 * Normalizes a WhatsApp JID to a clean phone number
 * Handles: @s.whatsapp.net, @g.us, @lid, and raw numbers
 *
 * IMPORTANTE: Esta função NÃO valida LIDs - use isLidJid() separadamente
 * para verificar se o JID é um LID antes de usar o número resultante.
 *
 * Examples:
 * - "5511999999999@s.whatsapp.net" → "5511999999999"
 * - "5511999999999@g.us" → "5511999999999"
 * - "5511999999999" → "5511999999999"
 * - "+55 (11) 99999-9999" → "5511999999999"
 */
export function normalizePhoneFromJid(jid: string): string {
  if (!jid) return ''

  // Remove all JID suffixes: @s.whatsapp.net, @g.us, @lid, @broadcast, etc.
  const withoutSuffix = jid.replace(/@.*$/, '')

  // Remove all non-digit characters (handles formatted phone numbers)
  return withoutSuffix.replace(/\D/g, '')
}

/**
 * Converts a phone number to WhatsApp JID format for sending messages
 * Adds Brazil country code (55) if missing
 *
 * Examples:
 * - "11999999999" → "5511999999999@s.whatsapp.net"
 * - "5511999999999" → "5511999999999@s.whatsapp.net"
 * - "+55 (11) 99999-9999" → "5511999999999@s.whatsapp.net"
 */
/**
 * Converts a phone number to WhatsApp JID format for sending messages
 */
export function phoneToJid(phone: string): string {
  // Se já for um JID completo (contém @), retorna ele mesmo
  if (phone.includes('@')) return phone;

  // Se o "telefone" for na verdade um LID (15+ dígitos),
  // ele deve ser enviado com o sufixo @lid para funcionar
  const normalized = phone.replace(/\D/g, '');
  
  if (normalized.length >= 15) {
    return `${normalized}@lid`;
  }

  // Lógica padrão para números de chip
  let finalPhone = normalized;
  if (finalPhone.length <= 11) {
    finalPhone = `55${finalPhone}`;
  }

  return `${finalPhone}@s.whatsapp.net`;
}


/**
 * Checks if two phone numbers are the same (after normalization)
 * Useful for matching incoming messages to existing conversations
 */
export function phoneNumbersMatch(phone1: string, phone2: string): boolean {
  return normalizePhoneFromJid(phone1) === normalizePhoneFromJid(phone2)
}

/**
 * Normaliza número para formato brasileiro padrão
 * SEMPRE inclui o 9º dígito para celulares (garante consistência)
 *
 * Problema resolvido: WhatsApp às vezes retorna números sem o 9º dígito:
 * - Enviado para:    5584988014242@s.whatsapp.net (COM o 9)
 * - WhatsApp retorna: 558488014242@s.whatsapp.net (SEM o 9!)
 *
 * Ao normalizar SEMPRE com o 9º dígito, garantimos que buscas no banco
 * encontrem a conversa correta independente do formato recebido.
 *
 * Formato final: 55 + DDD(2) + 9 + número(8) = 13 dígitos
 * Exemplo: 5584988014242
 *
 * @returns Número normalizado (13 dígitos) ou null se inválido
 */
export function normalizeBrazilianPhone(phone: string | null | undefined): string | null {
  if (!phone) return null

  // Remove tudo exceto dígitos
  let digits = phone.replace(/\D/g, '')

  if (!digits || digits.length < 10) return null

  // Se começa com 0, remove (DDD com zero)
  if (digits.startsWith('0')) {
    digits = digits.substring(1)
  }

  // Se tem 10-11 dígitos, é número local - adiciona 55
  if (digits.length >= 10 && digits.length <= 11) {
    digits = '55' + digits
  }

  // Agora deve ter 12 ou 13 dígitos
  if (digits.length < 12 || digits.length > 13) {
    return null
  }

  // Verifica se começa com 55 (Brasil)
  if (!digits.startsWith('55')) {
    return null
  }

  // CORREÇÃO DO 9º DÍGITO:
  // Se tem 12 dígitos (55 + DDD + 8 dígitos), adiciona o 9
  // Celulares brasileiros têm 9 dígitos após o DDD desde 2016
  if (digits.length === 12) {
    // Formato: 55 + XX + XXXXXXXX (falta o 9)
    // Transforma em: 55 + XX + 9 + XXXXXXXX
    const countryCode = digits.substring(0, 2)  // 55
    const ddd = digits.substring(2, 4)           // XX
    const number = digits.substring(4)           // XXXXXXXX (8 dígitos)
    digits = countryCode + ddd + '9' + number    // 55XX9XXXXXXXX
  }

  return digits
}
