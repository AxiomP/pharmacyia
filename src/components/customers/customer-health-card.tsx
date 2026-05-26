'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Loader2, Plus, X, Heart, Bot, User } from 'lucide-react'

interface HealthProfile {
  id: string
  condition_type: string
  condition_details: Record<string, unknown>
  detected_from: string
  created_at: string
}

const CONDITION_LABELS: Record<string, string> = {
  diabetes: 'Diabetes',
  hipertensao: 'Hipertensao',
  colesterol: 'Colesterol Alto',
  alergia: 'Alergia',
  asma: 'Asma',
  artrite: 'Artrite',
  depressao: 'Depressao',
  ansiedade: 'Ansiedade',
  tireoide: 'Tireoide',
  gastrite: 'Gastrite',
  enxaqueca: 'Enxaqueca',
  insonia: 'Insonia',
  gravidez: 'Gravidez',
  menopausa: 'Menopausa',
  osteoporose: 'Osteoporose',
}

interface Props {
  customerId: string
}

export function CustomerHealthCard({ customerId }: Props) {
  const queryClient = useQueryClient()
  const [showAddForm, setShowAddForm] = useState(false)
  const [newCondition, setNewCondition] = useState('')
  const [newDetails, setNewDetails] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['health-profiles', customerId],
    queryFn: async () => {
      const res = await fetch(`/api/customers/health-profiles?customerId=${customerId}`)
      if (!res.ok) throw new Error('Erro ao carregar')
      return res.json() as Promise<{ data: HealthProfile[] }>
    },
  })

  const addMutation = useMutation({
    mutationFn: async (body: { customerId: string; conditionType: string; details?: string }) => {
      const res = await fetch('/api/customers/health-profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error('Erro ao adicionar')
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['health-profiles', customerId] })
      setShowAddForm(false)
      setNewCondition('')
      setNewDetails('')
    },
  })

  const removeMutation = useMutation({
    mutationFn: async (profileId: string) => {
      const res = await fetch(`/api/customers/health-profiles?id=${profileId}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error('Erro ao remover')
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['health-profiles', customerId] })
    },
  })

  const profiles = data?.data || []
  const existingConditions = profiles.map(p => p.condition_type)
  const availableConditions = Object.entries(CONDITION_LABELS)
    .filter(([key]) => !existingConditions.includes(key))

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-lg border-b pb-2 flex items-center gap-2">
          <Heart className="h-5 w-5 text-red-500" />
          Perfil de Saude
        </h3>
        {!showAddForm && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowAddForm(true)}
          >
            <Plus className="h-4 w-4 mr-1" />
            Adicionar
          </Button>
        )}
      </div>

      {isLoading && (
        <div className="flex items-center gap-2 text-muted-foreground text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          Carregando...
        </div>
      )}

      {!isLoading && profiles.length === 0 && !showAddForm && (
        <p className="text-sm text-muted-foreground">
          Nenhuma condicao de saude registrada. Condicoes podem ser detectadas automaticamente via WhatsApp.
        </p>
      )}

      {profiles.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {profiles.map((profile) => (
            <div
              key={profile.id}
              className="flex items-center gap-1.5 bg-blue-50 border border-blue-200 rounded-full px-3 py-1.5 text-sm"
            >
              {profile.detected_from === 'ai_extraction' ? (
                <Bot className="h-3.5 w-3.5 text-blue-500" />
              ) : (
                <User className="h-3.5 w-3.5 text-gray-500" />
              )}
              <span className="font-medium">
                {CONDITION_LABELS[profile.condition_type] || profile.condition_type}
              </span>
              {typeof profile.condition_details?.details === 'string' && (
                <span className="text-muted-foreground">
                  ({String(profile.condition_details.details)})
                </span>
              )}
              <button
                type="button"
                onClick={() => removeMutation.mutate(profile.id)}
                className="ml-1 text-gray-400 hover:text-red-500 transition-colors"
                disabled={removeMutation.isPending}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {showAddForm && (
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Select value={newCondition} onValueChange={setNewCondition}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione a condicao" />
              </SelectTrigger>
              <SelectContent>
                {availableConditions.map(([key, label]) => (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1">
            <Input
              placeholder="Detalhes (opcional)"
              value={newDetails}
              onChange={(e) => setNewDetails(e.target.value)}
            />
          </div>
          <Button
            type="button"
            size="sm"
            disabled={!newCondition || addMutation.isPending}
            onClick={() => {
              addMutation.mutate({
                customerId,
                conditionType: newCondition,
                details: newDetails || undefined,
              })
            }}
          >
            {addMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              'Salvar'
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setShowAddForm(false)
              setNewCondition('')
              setNewDetails('')
            }}
          >
            Cancelar
          </Button>
        </div>
      )}
    </div>
  )
}
