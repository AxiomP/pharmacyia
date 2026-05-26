import { NextApiRequest, NextApiResponse } from 'next'
import { validateWebhookSignature } from '@/lib/mercadopago'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // GET teste
  if (req.method === 'GET') {
    return res.status(200).json({ status: 'ok', message: 'Webhook ativo' })
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const body = req.body
    console.log('🪝 MP Webhook:', body.type, body.data?.id)

    const subscriptionId = body.data?.id

    if (body.type === 'subscription_preapproval' && subscriptionId) {
      // CHAMA seu endpoint verify-payment existente!
      const verifyResponse = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'https://pharmacyia.com.br'}/api/cadastro/verify-payment`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          // Adiciona auth se seu endpoint exige
          // 'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_TOKEN}`
        },
        body: JSON.stringify({ 
          preapprovalId: subscriptionId,
          paymentStatus: 'approved',  // Simula aprovação
          checkPharmacyStatus: false
        })
      })

      const verifyResult = await verifyResponse.json()
      
      console.log('✅ Verify-payment chamado:', verifyResult.status || 'OK')

      // Seu verify-payment atualiza status = 'active'!
    }

    // MP exige 200 SEMPRE
    res.status(200).json({ 
      received: true, 
      delegated_to: '/api/cadastro/verify-payment',
      subscription_id: subscriptionId 
    })

  } catch (error: any) {
    console.error('Webhook erro:', error.message)
    // 200 MESMO em erro (MP para reenviar)
    res.status(200).json({ received: true, error: error.message })
  }
}