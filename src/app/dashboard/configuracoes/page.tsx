import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PharmacySettings } from '@/components/settings/pharmacy-settings'
import { WhatsAppSettings } from '@/components/settings/whatsapp-settings'
import { ChatbotSettings } from '@/components/settings/chatbot-settings'
import { SubscriptionSettings } from '@/components/settings/subscription-settings'
import { ProfileSettings } from '@/components/settings/profile-settings'

export default function ConfiguracoesPage() {
  return (
    <div className="container mx-auto py-6 px-4">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-white">Configurações</h1>
        <p className="text-white mt-1">
          Gerencie as configurações da sua farmácia e perfil
        </p>
      </div>

      <Tabs defaultValue="farmacia" className="w-full">
        <TabsList className="grid w-full grid-cols-5 mb-6">
          <TabsTrigger value="farmacia">Farmácia</TabsTrigger>
          <TabsTrigger value="whatsapp">WhatsApp</TabsTrigger>
          <TabsTrigger value="chatbot">Chatbot</TabsTrigger>
          <TabsTrigger value="assinatura">Assinatura</TabsTrigger>
          <TabsTrigger value="perfil">Perfil</TabsTrigger>
        </TabsList>

        <TabsContent value="farmacia">
          <PharmacySettings />
        </TabsContent>

        <TabsContent value="whatsapp">
          <WhatsAppSettings />
        </TabsContent>

        <TabsContent value="chatbot">
          <ChatbotSettings />
        </TabsContent>

        <TabsContent value="assinatura">
          <SubscriptionSettings />
        </TabsContent>

        <TabsContent value="perfil">
          <ProfileSettings />
        </TabsContent>
      </Tabs>
    </div>
  )
}
