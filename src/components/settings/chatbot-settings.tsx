'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Plus, Trash2, Pencil, Loader2, AlertCircle } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { useChatbotConfig, useUpdateChatbotConfig } from '@/hooks/use-chatbot-config'
import {
  useChatbotFaqs,
  useCreateChatbotFaq,
  useUpdateChatbotFaq,
  useDeleteChatbotFaq,
  type ChatbotFaq,
} from '@/hooks/use-chatbot-faqs'
import { FAQ_CATEGORIES } from '@/lib/validations/chatbot'

export function ChatbotSettings() {
  const { toast } = useToast()

  // Configurações
  const { data: configData, isLoading: isLoadingConfig } = useChatbotConfig()
  const updateConfigMutation = useUpdateChatbotConfig()

  // FAQs
  const { data: faqsData, isLoading: isLoadingFaqs } = useChatbotFaqs()
  const createFaqMutation = useCreateChatbotFaq()
  const updateFaqMutation = useUpdateChatbotFaq()
  const deleteFaqMutation = useDeleteChatbotFaq()

  // Estados locais para os campos de mensagem
  const [welcomeMessage, setWelcomeMessage] = useState('')
  const [awayMessage, setAwayMessage] = useState('')

  // Estado do modal de FAQ
  const [faqModalOpen, setFaqModalOpen] = useState(false)
  const [editingFaq, setEditingFaq] = useState<ChatbotFaq | null>(null)
  const [faqForm, setFaqForm] = useState({
    question: '',
    answer: '',
    category: '',
    keywords: '',
  })

  // Estado do modal de confirmação de exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [faqToDelete, setFaqToDelete] = useState<ChatbotFaq | null>(null)

  // Preencher campos quando os dados carregarem
  useEffect(() => {
    if (configData?.config) {
      setWelcomeMessage(configData.config.welcome_message || '')
      setAwayMessage(configData.config.away_message || '')
    }
  }, [configData])

  // Salvar mensagens
  const handleSaveMessages = async () => {
    try {
      await updateConfigMutation.mutateAsync({
        welcome_message: welcomeMessage,
        away_message: awayMessage,
      })
      toast({
        title: 'Mensagens salvas',
        description: 'As mensagens automáticas foram atualizadas com sucesso.',
      })
    } catch (error) {
      toast({
        title: 'Erro ao salvar',
        description: error instanceof Error ? error.message : 'Erro desconhecido',
        variant: 'destructive',
      })
    }
  }

  // Abrir modal para criar FAQ
  const handleOpenCreateFaq = () => {
    setEditingFaq(null)
    setFaqForm({ question: '', answer: '', category: '', keywords: '' })
    setFaqModalOpen(true)
  }

  // Abrir modal para editar FAQ
  const handleOpenEditFaq = (faq: ChatbotFaq) => {
    setEditingFaq(faq)
    setFaqForm({
      question: faq.question,
      answer: faq.answer,
      category: faq.category || '',
      keywords: faq.keywords?.join(', ') || '',
    })
    setFaqModalOpen(true)
  }

  // Salvar FAQ (criar ou editar)
  const handleSaveFaq = async () => {
    const keywords = faqForm.keywords
      .split(',')
      .map((k) => k.trim())
      .filter((k) => k.length > 0)

    try {
      if (editingFaq) {
        await updateFaqMutation.mutateAsync({
          id: editingFaq.id,
          data: {
            question: faqForm.question,
            answer: faqForm.answer,
            category: faqForm.category || undefined,
            keywords: keywords.length > 0 ? keywords : undefined,
          },
        })
        toast({
          title: 'FAQ atualizada',
          description: 'A pergunta frequente foi atualizada com sucesso.',
        })
      } else {
        await createFaqMutation.mutateAsync({
          question: faqForm.question,
          answer: faqForm.answer,
          category: faqForm.category || undefined,
          keywords: keywords.length > 0 ? keywords : undefined,
          is_active: true,
          display_order: 0,
        })
        toast({
          title: 'FAQ criada',
          description: 'A nova pergunta frequente foi adicionada com sucesso.',
        })
      }
      setFaqModalOpen(false)
    } catch (error) {
      toast({
        title: 'Erro ao salvar FAQ',
        description: error instanceof Error ? error.message : 'Erro desconhecido',
        variant: 'destructive',
      })
    }
  }

  // Confirmar exclusão de FAQ
  const handleConfirmDelete = (faq: ChatbotFaq) => {
    setFaqToDelete(faq)
    setDeleteModalOpen(true)
  }

  // Executar exclusão
  const handleDeleteFaq = async () => {
    if (!faqToDelete) return

    try {
      await deleteFaqMutation.mutateAsync(faqToDelete.id)
      toast({
        title: 'FAQ excluída',
        description: 'A pergunta frequente foi removida com sucesso.',
      })
      setDeleteModalOpen(false)
      setFaqToDelete(null)
    } catch (error) {
      toast({
        title: 'Erro ao excluir FAQ',
        description: error instanceof Error ? error.message : 'Erro desconhecido',
        variant: 'destructive',
      })
    }
  }

  // Obter label da categoria
  const getCategoryLabel = (value: string | null) => {
    if (!value) return null
    const category = FAQ_CATEGORIES.find((c) => c.value === value)
    return category?.label || value
  }

  // Obter cor da categoria
  const getCategoryColor = (value: string | null) => {
    const colors: Record<string, string> = {
      horario: 'bg-blue-100 text-blue-800',
      entrega: 'bg-green-100 text-green-800',
      pagamento: 'bg-yellow-100 text-yellow-800',
      produtos: 'bg-purple-100 text-purple-800',
      localizacao: 'bg-orange-100 text-orange-800',
      outro: 'bg-gray-100 text-gray-800',
    }
    return colors[value || ''] || 'bg-gray-100 text-gray-800'
  }

  const isLoading = isLoadingConfig || isLoadingFaqs
  const isSavingMessages = updateConfigMutation.isPending
  const isSavingFaq = createFaqMutation.isPending || updateFaqMutation.isPending
  const isDeletingFaq = deleteFaqMutation.isPending

  return (
    <div className="space-y-6">
      {/* Mensagens Automáticas */}
      <Card>
        <CardHeader>
          <CardTitle>Mensagens Automáticas</CardTitle>
          <CardDescription>
            Configure as mensagens enviadas automaticamente pelo chatbot
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoadingConfig ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="welcome_message">Mensagem de Boas-vindas</Label>
                <textarea
                  id="welcome_message"
                  rows={3}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  placeholder="Olá! Bem-vindo à Farmácia ABC. Como posso ajudá-lo hoje?"
                  value={welcomeMessage}
                  onChange={(e) => setWelcomeMessage(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="away_message">Mensagem Fora do Horário</Label>
                <textarea
                  id="away_message"
                  rows={3}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  placeholder="Obrigado pela mensagem! Estamos fora do horário de atendimento..."
                  value={awayMessage}
                  onChange={(e) => setAwayMessage(e.target.value)}
                />
              </div>

              <Button onClick={handleSaveMessages} disabled={isSavingMessages}>
                {isSavingMessages && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Salvar Mensagens
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {/* FAQs */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>FAQs - Perguntas Frequentes</CardTitle>
              <CardDescription>
                Adicione perguntas e respostas para o chatbot responder automaticamente
              </CardDescription>
            </div>
            <Button size="sm" onClick={handleOpenCreateFaq}>
              <Plus className="h-4 w-4 mr-2" />
              Adicionar FAQ
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoadingFaqs ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
            </div>
          ) : faqsData?.faqs && faqsData.faqs.length > 0 ? (
            <div className="space-y-4">
              {faqsData.faqs.map((faq) => (
                <div key={faq.id} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-medium mb-2">{faq.question}</p>
                      <p className="text-sm text-gray-600">{faq.answer}</p>
                      {faq.category && (
                        <div className="mt-2">
                          <span
                            className={`text-xs px-2 py-1 rounded ${getCategoryColor(faq.category)}`}
                          >
                            {getCategoryLabel(faq.category)}
                          </span>
                        </div>
                      )}
                      {faq.keywords && faq.keywords.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {faq.keywords.map((keyword, idx) => (
                            <span
                              key={idx}
                              className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded"
                            >
                              {keyword}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex gap-1 ml-4">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleOpenEditFaq(faq)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-red-600 hover:text-red-700"
                        onClick={() => handleConfirmDelete(faq)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <p className="text-sm">Nenhuma FAQ cadastrada ainda.</p>
              <p className="text-sm mt-1">
                Adicione perguntas frequentes para melhorar o atendimento automático.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal de Criar/Editar FAQ */}
      <Dialog open={faqModalOpen} onOpenChange={setFaqModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingFaq ? 'Editar FAQ' : 'Nova FAQ'}</DialogTitle>
            <DialogDescription>
              {editingFaq
                ? 'Edite a pergunta e resposta abaixo.'
                : 'Adicione uma nova pergunta frequente para o chatbot responder automaticamente.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="faq_question">Pergunta</Label>
              <Input
                id="faq_question"
                placeholder="Ex: Qual o horário de funcionamento?"
                value={faqForm.question}
                onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="faq_answer">Resposta</Label>
              <textarea
                id="faq_answer"
                rows={4}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                placeholder="Ex: Estamos abertos de segunda a sexta das 8h às 18h..."
                value={faqForm.answer}
                onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="faq_category">Categoria (opcional)</Label>
              <select
                id="faq_category"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={faqForm.category}
                onChange={(e) => setFaqForm({ ...faqForm, category: e.target.value })}
              >
                <option value="">Selecione uma categoria</option>
                {FAQ_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="faq_keywords">Palavras-chave (opcional)</Label>
              <Input
                id="faq_keywords"
                placeholder="Ex: horário, aberto, funciona (separadas por vírgula)"
                value={faqForm.keywords}
                onChange={(e) => setFaqForm({ ...faqForm, keywords: e.target.value })}
              />
              <p className="text-xs text-gray-500">
                Separe as palavras-chave por vírgula. Elas ajudam o chatbot a identificar esta
                pergunta.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setFaqModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleSaveFaq}
              disabled={isSavingFaq || !faqForm.question || !faqForm.answer}
            >
              {isSavingFaq && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingFaq ? 'Salvar Alterações' : 'Criar FAQ'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Confirmação de Exclusão */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-red-600" />
              Confirmar Exclusão
            </DialogTitle>
            <DialogDescription>
              Tem certeza que deseja excluir esta FAQ? Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>

          {faqToDelete && (
            <div className="py-4">
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="font-medium text-sm">{faqToDelete.question}</p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteModalOpen(false)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleDeleteFaq} disabled={isDeletingFaq}>
              {isDeletingFaq && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Excluir FAQ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
