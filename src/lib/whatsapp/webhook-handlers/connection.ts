/**
 * Handles CONNECTION_UPDATE and QRCODE_UPDATED events
 */

import { createAdminClient } from '@/lib/supabase/admin'
import { getPharmacyIdForInstance, fetchInstance, setWebhook } from '@/lib/evolution'
import type { ConnectionUpdateData, QRCodeUpdateData } from './types'

export async function handleConnectionUpdate(
  instance: string,
  data: ConnectionUpdateData
): Promise<void> {
  console.log(`[Webhook] Connection update para ${instance}:`, data.state)

  const pharmacyId = await getPharmacyIdForInstance(instance)
  if (!pharmacyId) {
    console.error(`[Webhook] Unknown instance: ${instance}`)
    return
  }

  const supabase = createAdminClient()

  if (data.state === 'open') {
    let phoneNumber: string | null = null

    try {
      const instanceInfo = await fetchInstance(instance)
      if (instanceInfo?.success && instanceInfo?.data?.[0]?.instance?.owner) {
        const ownerRaw = instanceInfo.data[0].instance.owner ?? null
        phoneNumber = ownerRaw ? ownerRaw.split('@')[0] : null
        console.log(`[Webhook] Phone number retrieved: ${phoneNumber}`)
      }
    } catch (fetchError) {
      console.error('[Webhook] Error fetching instance info:', fetchError)
    }

    const { error } = await supabase
      .from('pharmacies')
      .update({
        whatsapp_connected: true,
        whatsapp_phone: phoneNumber,
        whatsapp_session_data: { state: 'open', lastUpdate: new Date().toISOString() },
      })
      .eq('id', pharmacyId)

    if (error) {
      console.error('[Webhook] Erro ao atualizar status de conexao:', error)
    } else {
      console.log(`[Webhook] Pharmacy ${pharmacyId} connected successfully with phone: ${phoneNumber}`)
    }

    // Reconfigurar webhook apos reconexao automatica
    const baseUrl = process.env.EVOLUTION_WEBHOOK_URL ||
                    process.env.NEXT_PUBLIC_APP_URL ||
                    'https://pharmacyia.com.br'
    const webhookUrl = `${baseUrl}/api/whatsapp/webhook`
    console.log(`[Webhook] Reconfigurando webhook apos conexao: ${webhookUrl}`)
    const webhookResult = await setWebhook(webhookUrl, instance)
    if (!webhookResult.success) {
      console.warn(`[Webhook] Falha ao reconfigurar webhook: ${webhookResult.error}`)
    }
  } else if (data.state === 'close') {
    const { error } = await supabase
      .from('pharmacies')
      .update({
        whatsapp_connected: false,
        whatsapp_session_data: { state: 'close', lastUpdate: new Date().toISOString() },
      })
      .eq('id', pharmacyId)

    if (error) {
      console.error('[Webhook] Erro ao atualizar status de desconexao:', error)
    } else {
      console.log(`[Webhook] Pharmacy ${pharmacyId} disconnected`)
    }
  }
}

export async function handleQRCodeUpdate(
  instance: string,
  _data: QRCodeUpdateData
): Promise<void> {
  console.log(`[Webhook] QR Code atualizado para ${instance}`)
}
