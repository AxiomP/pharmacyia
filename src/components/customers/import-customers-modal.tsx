'use client'

import { useState } from 'react'
import Papa from 'papaparse'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { useToast } from '@/hooks/use-toast'
import { Download, Upload, CheckCircle, XCircle, AlertCircle } from 'lucide-react'

interface ImportCustomersModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

interface ParsedCustomer {
  nome_completo: string
  cpf: string
  email?: string
  telefone?: string
  whatsapp?: string
  endereco?: string
  numero?: string
  bairro?: string
  cidade?: string
  estado?: string
  cep?: string
}

interface ImportResult {
  total: number
  sucesso: number
  erros: number
  detalhes?: { linha: number; erro: string }[]
}

export function ImportCustomersModal({
  open,
  onOpenChange,
  onSuccess,
}: ImportCustomersModalProps) {
  const { toast } = useToast()
  const [file, setFile] = useState<File | null>(null)
  const [parsedData, setParsedData] = useState<ParsedCustomer[]>([])
  const [preview, setPreview] = useState<ParsedCustomer[]>([])
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<ImportResult | null>(null)

  const requiredColumns = ['nome_completo', 'cpf']

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0]
    if (!selectedFile) return

    if (!selectedFile.name.endsWith('.csv')) {
      toast({
        title: 'Arquivo inválido',
        description: 'Por favor, selecione um arquivo CSV',
        variant: 'destructive',
      })
      return
    }

    setFile(selectedFile)
    setResult(null)

    // Parse CSV
    Papa.parse(selectedFile, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const data = results.data as ParsedCustomer[]

        // Validar colunas obrigatórias
        if (data.length > 0) {
          const columns = Object.keys(data[0])
          const missingColumns = requiredColumns.filter(
            (col) => !columns.includes(col)
          )

          if (missingColumns.length > 0) {
            toast({
              title: 'Colunas obrigatórias faltando',
              description: `Faltam as colunas: ${missingColumns.join(', ')}`,
              variant: 'destructive',
            })
            setFile(null)
            return
          }
        }

        setParsedData(data)
        setPreview(data.slice(0, 5)) // Preview das primeiras 5 linhas
      },
      error: (error) => {
        toast({
          title: 'Erro ao processar arquivo',
          description: error.message,
          variant: 'destructive',
        })
        setFile(null)
      },
    })
  }

  const handleImport = async () => {
    if (!file || parsedData.length === 0) return

    setImporting(true)
    setProgress(0)
    setResult(null)

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch('/api/customers/import', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Erro ao importar clientes')
      }

      const data: ImportResult = await response.json()
      setResult(data)
      setProgress(100)

      if (data.sucesso > 0) {
        toast({
          title: 'Importação concluída!',
          description: `${data.sucesso} de ${data.total} clientes importados com sucesso.`,
        })

        if (onSuccess) {
          setTimeout(() => {
            onSuccess()
            handleClose()
          }, 2000)
        }
      }

      if (data.erros > 0) {
        toast({
          title: 'Atenção',
          description: `${data.erros} registros não foram importados devido a erros.`,
          variant: 'destructive',
        })
      }
    } catch (error: any) {
      toast({
        title: 'Erro na importação',
        description: error.message,
        variant: 'destructive',
      })
      setProgress(0)
    } finally {
      setImporting(false)
    }
  }

  const handleClose = () => {
    setFile(null)
    setParsedData([])
    setPreview([])
    setResult(null)
    setProgress(0)
    onOpenChange(false)
  }

  const downloadTemplate = () => {
    const template = `nome_completo,cpf,email,telefone,whatsapp,endereco,numero,bairro,cidade,estado,cep
João Silva,12345678901,joao@email.com,11999999999,11999999999,Rua Exemplo,123,Centro,São Paulo,SP,01234567
Maria Santos,98765432109,maria@email.com,11888888888,11888888888,Av. Teste,456,Vila Nova,Rio de Janeiro,RJ,20000000`

    const blob = new Blob([template], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'modelo-clientes.csv'
    link.click()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Importar Clientes via CSV</DialogTitle>
          <DialogDescription>
            Faça upload de um arquivo CSV com os dados dos clientes
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Download Template */}
          <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg border border-blue-200">
            <div className="flex items-center gap-2">
              <Download className="h-5 w-5 text-blue-600" />
              <div>
                <p className="text-sm font-medium text-blue-900">
                  Baixe o modelo CSV
                </p>
                <p className="text-xs text-blue-700">
                  Use este arquivo como exemplo
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={downloadTemplate}
              disabled={importing}
            >
              Baixar Modelo
            </Button>
          </div>

          {/* File Upload */}
          <div className="space-y-2">
            <label
              htmlFor="csv-upload"
              className="block text-sm font-medium text-gray-700"
            >
              Arquivo CSV
            </label>
            <Input
              id="csv-upload"
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              disabled={importing}
            />
            {file && (
              <p className="text-sm text-gray-600">
                Arquivo selecionado: <strong>{file.name}</strong> ({parsedData.length}{' '}
                registros)
              </p>
            )}
          </div>

          {/* Preview */}
          {preview.length > 0 && !result && (
            <div className="space-y-2">
              <h4 className="text-sm font-medium text-gray-700">
                Preview (primeiras 5 linhas)
              </h4>
              <div className="overflow-x-auto border rounded-lg">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="p-2 text-left">Nome</th>
                      <th className="p-2 text-left">CPF</th>
                      <th className="p-2 text-left">Email</th>
                      <th className="p-2 text-left">Telefone</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((customer, index) => (
                      <tr key={index} className="border-t">
                        <td className="p-2">{customer.nome_completo}</td>
                        <td className="p-2 font-mono text-xs">{customer.cpf}</td>
                        <td className="p-2">{customer.email || '-'}</td>
                        <td className="p-2">{customer.telefone || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Progress */}
          {importing && (
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Importando clientes...</p>
              <Progress value={progress} max={100} />
            </div>
          )}

          {/* Result */}
          {result && (
            <div className="space-y-2 p-4 bg-gray-50 rounded-lg border">
              <h4 className="text-sm font-semibold text-gray-900">
                Resultado da Importação
              </h4>
              <div className="grid grid-cols-3 gap-4">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-blue-600" />
                  <div>
                    <p className="text-xs text-gray-600">Total</p>
                    <p className="text-lg font-bold">{result.total}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <div>
                    <p className="text-xs text-gray-600">Sucesso</p>
                    <p className="text-lg font-bold text-green-600">
                      {result.sucesso}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <XCircle className="h-4 w-4 text-red-600" />
                  <div>
                    <p className="text-xs text-gray-600">Erros</p>
                    <p className="text-lg font-bold text-red-600">{result.erros}</p>
                  </div>
                </div>
              </div>

              {result.detalhes && result.detalhes.length > 0 && (
                <details className="mt-2">
                  <summary className="text-sm font-medium text-gray-700 cursor-pointer">
                    Ver detalhes dos erros ({result.detalhes.length})
                  </summary>
                  <div className="mt-2 max-h-40 overflow-y-auto">
                    {result.detalhes.map((detalhe, index) => (
                      <div
                        key={index}
                        className="text-xs text-red-600 py-1 border-b last:border-0"
                      >
                        Linha {detalhe.linha}: {detalhe.erro}
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={importing}>
            {result ? 'Fechar' : 'Cancelar'}
          </Button>
          {!result && (
            <Button
              onClick={handleImport}
              disabled={!file || parsedData.length === 0 || importing}
            >
              {importing ? (
                <>Importando...</>
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  Importar {parsedData.length} cliente(s)
                </>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
