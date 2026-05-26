/**
 * Evolution API - Multi-tenancy helpers
 * Maps pharmacy_id <-> instance_name
 */

import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Get instance name for a pharmacy (pharmacy_id -> instance_name)
 */
export async function getInstanceNameForPharmacy(
  pharmacyId: string
): Promise<string | null> {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('pharmacies')
    .select('whatsapp_instance_name')
    .eq('id', pharmacyId)
    .single()

  if (error) {
    console.error('[Evolution] Error fetching instance name:', error)
    return null
  }

  return data?.whatsapp_instance_name || null
}

/**
 * Get pharmacy_id for an instance name (instance_name -> pharmacy_id)
 * Used in webhook handler to map incoming events to correct pharmacy
 */
export async function getPharmacyIdForInstance(
  instanceName: string
): Promise<string | null> {
  console.log(`[Evolution] Looking for pharmacy with instance: "${instanceName}"`)

  const supabase = createAdminClient()

  const { data: allPharmacies, error: listError } = await supabase
    .from('pharmacies')
    .select('id, nome_fantasia, whatsapp_instance_name')
    .limit(10)

  console.log(`[Evolution] All pharmacies (debug):`, JSON.stringify(allPharmacies, null, 2))
  if (listError) {
    console.error('[Evolution] Error listing pharmacies:', listError)
  }

  const { data, error } = await supabase
    .from('pharmacies')
    .select('id, whatsapp_instance_name')
    .eq('whatsapp_instance_name', instanceName)
    .single()

  console.log(`[Evolution] Query result for "${instanceName}":`, { data, error })

  if (error) {
    console.error('[Evolution] Error fetching pharmacy ID:', error)
    return null
  }

  if (!data?.id) {
    console.error(`[Evolution] No pharmacy found for instance "${instanceName}"`)
    return null
  }

  console.log(`[Evolution] Found pharmacy ID: ${data.id} for instance: ${instanceName}`)
  return data.id
}

/**
 * Generate unique instance name for pharmacy
 * Format: pharmacy-{first 8 chars of UUID}
 */
export function generateInstanceName(pharmacyId: string): string {
  return `pharmacy-${pharmacyId.slice(0, 8)}`
}
