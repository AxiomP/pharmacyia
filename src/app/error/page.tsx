import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertCircle } from 'lucide-react'

export default async function ErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const params = await searchParams
  const errorType = params.error || 'unknown'

  const errorMessages: Record<string, { title: string; description: string }> = {
    unauthorized: {
      title: 'Não autorizado',
      description: 'Você precisa fazer login para acessar esta página.',
    },
    forbidden: {
      title: 'Acesso negado',
      description: 'Você não tem permissão para acessar este recurso.',
    },
    not_found: {
      title: 'Página não encontrada',
      description: 'A página que você está procurando não existe.',
    },
    server_error: {
      title: 'Erro no servidor',
      description: 'Ocorreu um erro inesperado. Por favor, tente novamente.',
    },
    unknown: {
      title: 'Erro',
      description: 'Ocorreu um erro inesperado.',
    },
  }

  const error = errorMessages[errorType] || errorMessages.unknown

  return (
    <div className="min-h-screen bg-gradient-primary flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
            <AlertCircle className="h-6 w-6 text-red-600" />
          </div>
          <CardTitle className="text-2xl">{error.title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-center text-gray-600">{error.description}</p>

          <div className="flex flex-col gap-3">
            <Button asChild className="w-full">
              <Link href="/dashboard">Ir para o Dashboard</Link>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link href="/">Ir para a Página Inicial</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
