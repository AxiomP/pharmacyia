/**
 * POST /api/products/backfill-quantity
 *
 * Percorre os produtos da farmacia que estao com quantidade_comprimidos
 * vazia e tenta popular a partir da descricao. Usado apos importacoes
 * antigas que nao traziam esse campo no CSV.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { extractQuantityFromDescription } from '@/lib/products/extract-quantity'

export const runtime = 'nodejs'
export const maxDuration = 60

const BATCH_SIZE = 500

export async function POST(_request: NextRequest) {
  try {
    const supabase = await createClient()

    const {
      data: { user: authUser },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !authUser) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    const { data: user } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', authUser.id)
      .single()

    if (!user) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id

    let processed = 0
    let updated = 0
    let lastId: string | null = null

    // Paginar por id para nao estourar limite de paginacao
    while (true) {
      let query = supabase
        .from('products')
        .select('id, descricao, quantidade_comprimidos')
        .eq('pharmacy_id', pharmacyId)
        .is('quantidade_comprimidos', null)
        .is('deleted_at', null)
        .order('id', { ascending: true })
        .limit(BATCH_SIZE)

      if (lastId) {
        query = query.gt('id', lastId)
      }

      const { data: batch, error } = await query
      if (error) {
        console.error('[Backfill] Erro ao buscar lote:', error)
        return NextResponse.json(
          { error: 'Erro ao buscar produtos', details: error.message },
          { status: 500 }
        )
      }

      if (!batch || batch.length === 0) break

      const rows = batch as unknown as Array<{ id: string; descricao: string | null }>

      for (const row of rows) {
        processed++
        lastId = row.id
        const qty = extractQuantityFromDescription(row.descricao)
        if (!qty) continue

        const { error: updateError } = await supabase
          .from('products')
          .update({ quantidade_comprimidos: qty } as never)
          .eq('id', row.id)

        if (updateError) {
          console.error(`[Backfill] Erro ao atualizar produto ${row.id}:`, updateError)
          continue
        }
        updated++
      }

      if (rows.length < BATCH_SIZE) break
    }

    return NextResponse.json({ success: true, processed, updated })
  } catch (error) {
    console.error('[Backfill] Erro crítico:', error)
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    )
  }
}
