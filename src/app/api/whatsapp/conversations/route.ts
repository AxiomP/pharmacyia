import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getConversationsByPharmacyDB } from '@/lib/whatsapp/db'

/**
 * GET /api/whatsapp/conversations
 * Returns all WhatsApp conversations for the pharmacy (from database)
 */
export async function GET(request: NextRequest) {
  try {
    // 1. Get authenticated user
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. Get user's pharmacy_id
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', user.id)
      .single()

    if (userError || !userData) {
      return NextResponse.json(
        { error: 'User data not found' },
        { status: 404 }
      )
    }

    const pharmacyId = (userData as { pharmacy_id: string }).pharmacy_id

    // 3. Get conversations from database
    const conversations = await getConversationsByPharmacyDB(pharmacyId)

    // Return conversations (already in correct format from database)
    return NextResponse.json({ conversations })
  } catch (error) {
    console.error('Error in conversations API:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
