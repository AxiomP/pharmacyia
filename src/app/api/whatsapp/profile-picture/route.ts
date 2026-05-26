import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { fetchProfilePicture, getInstanceNameForPharmacy } from '@/lib/evolution'

export async function GET(request: NextRequest) {
  const phone = request.nextUrl.searchParams.get('phone')
  if (!phone) {
    return NextResponse.json({ error: 'Phone required' }, { status: 400 })
  }

  // Auth check
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Get pharmacy instance
  const { data: userData, error: userError } = await supabase
    .from('users')
    .select('pharmacy_id')
    .eq('id', user.id)
    .single()

  if (userError || !userData) {
    return NextResponse.json({ error: 'Pharmacy not found' }, { status: 404 })
  }

  const pharmacyId = (userData as { pharmacy_id: string }).pharmacy_id
  const instanceName = await getInstanceNameForPharmacy(pharmacyId)
  if (!instanceName) {
    return NextResponse.json({ url: null }) // Sem instância configurada
  }

  // Fetch from Evolution API
  const result = await fetchProfilePicture(phone, instanceName)

  if (result.success && result.data?.profilePictureUrl) {
    return NextResponse.json({ url: result.data.profilePictureUrl })
  }

  return NextResponse.json({ url: null })
}
