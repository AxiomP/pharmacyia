const TIMEZONE = 'America/Sao_Paulo'

/**
 * Formata uma data para exibição no formato brasileiro (dd/mm/yyyy)
 * Usa o fuso horário de São Paulo
 */
export function formatDateBR(date: Date | string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(date))
}

/**
 * Formata data e hora para exibição no formato brasileiro (dd/mm/yyyy HH:mm)
 * Usa o fuso horário de São Paulo
 */
export function formatDateTimeBR(date: Date | string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date))
}

/**
 * Formata apenas a hora no formato brasileiro (HH:mm)
 * Usa o fuso horário de São Paulo
 */
export function formatTimeBR(date: Date | string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date))
}

/**
 * Retorna a data atual no fuso horário de São Paulo
 */
export function nowBrazil(): Date {
  return new Date(new Date().toLocaleString('en-US', { timeZone: TIMEZONE }))
}

/**
 * Verifica se duas datas são do mesmo dia (no fuso de SP)
 */
export function isSameDay(date1: Date | string, date2: Date | string): boolean {
  const d1 = new Date(date1)
  const d2 = new Date(date2)

  const format = (d: Date) => new Intl.DateTimeFormat('pt-BR', {
    timeZone: TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d)

  return format(d1) === format(d2)
}

/**
 * Verifica se a data é hoje (no fuso de SP)
 */
export function isToday(date: Date | string): boolean {
  return isSameDay(new Date(date), new Date())
}

export { TIMEZONE }

/**
 * Supabase retorna timestamps sem sufixo de timezone (ex: "2026-03-10 16:33:07.372").
 * Quando `new Date(str)` recebe esse formato, o browser interpreta como hora LOCAL
 * em vez de UTC, causando deslocamento de 3h no Brasil (UTC-3).
 *
 * Esta função força o parse como UTC adicionando 'Z' quando não há offset explícito.
 */
export function parseDBDate(str: string | null | undefined): Date {
  if (!str) return new Date(NaN)
  const iso = str.includes('T') ? str : str.replace(' ', 'T')
  return new Date(iso.endsWith('Z') || iso.includes('+') ? iso : iso + 'Z')
}
