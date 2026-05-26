import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { Database } from '@/lib/database.types'
import { extractQuantityFromDescription } from '@/lib/products/extract-quantity'

type ProductInsert = Database['public']['Tables']['products']['Insert']

// Função auxiliar para limpar o EAN
const cleanEan = (val: any) => {
  if (val === undefined || val === null || val === '') return null;
  let s = String(val).trim().replace(/'/g, '');
  const onlyNumbers = s.replace(/\D/g, '');
  return onlyNumbers || null;
};

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()

    if (authError || !authUser) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

    const { data: user } = await supabase.from('users').select('pharmacy_id').eq('id', authUser.id).single()
    if (!user) return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })

    const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id

    // --- NOVA LEITURA: RECEBE JSON DO FRONT-END ---
    const { products } = await request.json(); 
    
    if (!products || !Array.isArray(products)) {
      return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 })
    }

    const importErrors: any[] = [];
    let insertedCount = 0;

    // Processa o lote recebido
    const validProducts: ProductInsert[] = products.map((row: any) => {
      const cleanEanValue = cleanEan(row.ean || row.EAN);
      const descricao = row.descricao || row.Descricao;

      // Se quantidade_comprimidos nao veio no CSV, tenta extrair da descricao
      const rawQty = row.quantidade_comprimidos ?? row.Quantidade_Comprimidos
      const parsedQty = rawQty !== undefined && rawQty !== null && rawQty !== ''
        ? parseInt(String(rawQty), 10)
        : null
      const quantidade_comprimidos =
        parsedQty && !isNaN(parsedQty) && parsedQty > 0
          ? parsedQty
          : extractQuantityFromDescription(descricao)

      return {
        pharmacy_id: pharmacyId,
        descricao,
        ean: cleanEanValue,
        categoria: row.categoria || row.Categoria || null,
        quantidade_comprimidos,
        uso_continuo: String(row.uso_continuo).toLowerCase() === 'true' ||
                      row.uso_continuo === 1 ||
                      row.uso_continuo === 'Sim' ||
                      row.uso_continuo === 'true',
        preco_venda: row.preco_venda ? parseFloat(String(row.preco_venda).replace(',', '.')) : 0,
        preco_custo: row.preco_custo ? parseFloat(String(row.preco_custo).replace(',', '.')) : 0,
        ativo: true,
      }
    }).filter(p => p.ean !== null && p.descricao); // Garante EAN e Descrição

    if (validProducts.length > 0) {
      const { data: inserted, error: insertError } = await supabase
        .from('products')
        .upsert(validProducts as never, {
          onConflict: 'pharmacy_id,ean',
          ignoreDuplicates: false
        })
        .select();

      if (insertError) {
        let mensagemAmigavel = `Erro no banco de dados: ${insertError.message}`;
        if (insertError.code === '22003') mensagemAmigavel = "Valor de preço muito alto (overflow).";
        
        importErrors.push({ linha: "Lote atual", erro: mensagemAmigavel });
      } else {
        insertedCount = inserted?.length || 0;
      }
    }

    // Retorna o resultado deste lote específico
    return NextResponse.json({ 
      total: products.length, 
      sucesso: insertedCount, 
      erros: importErrors.length, 
      detalhes: importErrors 
    });

  } catch (error) {
    console.error('Erro crítico:', error);
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 });
  }
}