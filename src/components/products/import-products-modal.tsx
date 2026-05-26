'use client'

import { useState } from 'react'
import * as XLSX from 'xlsx'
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

interface ImportProductsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

interface ImportResult {
  total: number
  sucesso: number
  erros: number
  detalhes?: { linha: number; erro: string }[]
}

export function ImportProductsModal({
  open,
  onOpenChange,
  onSuccess,
}: ImportProductsModalProps) {
  const { toast } = useToast()
  const [file, setFile] = useState<File | null>(null)
  const [parsedData, setParsedData] = useState<any[]>([])
  const [preview, setPreview] = useState<any[]>([])
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<ImportResult | null>(null)

  const requiredColumns = ['descricao']

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0]
    if (!selectedFile) return

    // Limpa estados anteriores
    setFile(selectedFile)
    setParsedData([])
    setPreview([])
    setResult(null)

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        
        const jsonData = XLSX.utils.sheet_to_json(worksheet) as any[];

        if (jsonData.length > 0) {
          const columns = Object.keys(jsonData[0]).map(c => c.toLowerCase());
          const missingColumns = requiredColumns.filter(
            (col) => !columns.includes(col.toLowerCase())
          );

          if (missingColumns.length > 0) {
            toast({
              title: 'Colunas obrigatórias faltando',
              description: `Faltam as colunas: ${missingColumns.join(', ')}`,
              variant: 'destructive',
            });
            setFile(null);
            return;
          }

          setParsedData(jsonData);
          setPreview(jsonData.slice(0, 5));
        }
      } catch (error) {
        toast({
          title: 'Erro ao processar arquivo',
          description: 'Não foi possível ler o arquivo Excel.',
          variant: 'destructive',
        });
      }
    };
    // O comando abaixo deve estar DENTRO da handleFileChange
    reader.readAsArrayBuffer(selectedFile);
  }; // Chave de fechamento correta

  const handleImport = async () => {
    if (!file || parsedData.length === 0) return

    setImporting(true)
    setProgress(0)
    setResult(null)

    const totalLines = parsedData.length
    const batchSize = 50 // Envia de 50 em 50 produtos
    let totalSucesso = 0
    let totalErros = 0
    let detalhesErros: { linha: number; erro: string }[] = []

    try {
      // Loop para processar os lotes
      for (let i = 0; i < totalLines; i += batchSize) {
        const batch = parsedData.slice(i, i + batchSize)
        
        const response = await fetch('/api/products/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ products: batch }), // Enviamos o JSON direto
        })

        if (!response.ok) throw new Error('Falha no lote de processamento')

        const data = await response.json()
        
        // Acumula os resultados do lote
        totalSucesso += data.sucesso
        totalErros += data.erros
        if (data.detalhes) detalhesErros = [...detalhesErros, ...data.detalhes]

        // Atualiza o progresso real baseado na posição do loop
        const currentProgress = Math.min(Math.round(((i + batchSize) / totalLines) * 100), 100)
        setProgress(currentProgress)
      }

      // Finaliza o estado do resultado com o acumulado de todos os lotes
      const finalResult: ImportResult = {
        total: totalLines,
        sucesso: totalSucesso,
        erros: totalErros,
        detalhes: detalhesErros
      }

      setResult(finalResult)

      if (totalSucesso > 0) {
        toast({
          title: 'Importação concluída!',
          description: `${totalSucesso} produtos importados com sucesso.`,
        })
        if (onSuccess) {
          setTimeout(() => {
            onSuccess()
            handleClose()
          }, 2000)
        }
      }

    } catch (error: any) {
      toast({
        title: 'Erro na importação',
        description: error.message,
        variant: 'destructive',
      })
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
    // 1. Dados estruturados para o Excel
    const data = [
      {
        "descricao": "Dipirona 500mg",
        "ean": "7891234567890",
        "categoria": "Medicamentos",
        "preco_venda": 15.90,
        "preco_custo": 8.50,
        "uso_continuo": "Não"
      },
      {
        "descricao": "Paracetamol 750mg",
        "ean": "7891234567891",
        "categoria": "Medicamentos",
        "preco_venda": 12.50,
        "preco_custo": 6.00,
        "uso_continuo": "Sim"
      }
    ];

    // 2. Cria a planilha (Worksheet)
    const worksheet = XLSX.utils.json_to_sheet(data);

    // 3. Força a coluna B (EAN) a ser Texto para o Excel não converter para 7.89E+12
    const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
    for (let R = range.s.r + 1; R <= range.e.r; ++R) {
      const cellAddress = XLSX.utils.encode_cell({ r: R, c: 1 }); // Coluna B
      if (worksheet[cellAddress]) {
        worksheet[cellAddress].t = 's'; // 's' define o tipo como String (Texto)
      }
    }

    // 4. Cria o Livro (Workbook), adiciona a planilha e faz o download
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Produtos");
    
    // O writeFile já cuida de criar o link e disparar o clique automaticamente
    XLSX.writeFile(workbook, "modelo-importacao.xlsx");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          {/* Alterado de CSV para Excel */}
          <DialogTitle>Importar Produtos via Excel</DialogTitle> 
          <DialogDescription>
            Faça upload de um ficheiro Excel (.xlsx) ou CSV com os dados dos produtos
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Download Template */}
          <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg border border-blue-200">
            <div className="flex items-center gap-2">
              <Download className="h-5 w-5 text-blue-600" />
              <div>
                <p className="text-sm font-medium text-blue-900">
                  Baixe o modelo Excel {/* Alterado de CSV para Excel */}
                </p>
                <p className="text-xs text-blue-700">
                  Formato otimizado para evitar erros de EAN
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
              Ficheiro Excel ou CSV {/* Texto atualizado */}
            </label>
            <Input
              id="csv-upload"
              type="file"
              // Crucial: Adicionado suporte a .xlsx e .xls
              accept=".xlsx, .xls, .csv" 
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
                      <th className="p-2 text-left">Descrição</th>
                      <th className="p-2 text-left">EAN</th>
                      <th className="p-2 text-left">Categoria</th>
                      <th className="p-2 text-right">Preço Venda</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((product, index) => (
                      <tr key={index} className="border-t">
                        <td className="p-2">{product.descricao}</td>
                        <td className="p-2 font-mono text-xs">{product.ean || '-'}</td>
                        <td className="p-2">{product.categoria || '-'}</td>
                        <td className="p-2 text-right">
                          {product.preco_venda ? 
                            Number(product.preco_venda).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) 
                            : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Progress */}
          {importing && (
            <div className="space-y-3 p-4 bg-blue-50/50 rounded-lg border border-blue-100 animate-in fade-in">
              <div className="flex justify-between items-end">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-blue-900">Importando produtos...</p>
                  <p className="text-xs text-blue-700">
                    Não feche esta janela. Processando lote de {parsedData.length} itens.
                  </p>
                </div>
                <span className="text-sm font-bold text-blue-600">{progress}%</span>
              </div>
              
              <Progress value={progress} className="h-2 bg-blue-200" />
              
              <div className="flex gap-4 text-[11px] font-medium uppercase tracking-wider text-blue-500">
                <span>Aguarde o processamento final...</span>
              </div>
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
                  Importar {parsedData.length} produto(s)
                </>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
