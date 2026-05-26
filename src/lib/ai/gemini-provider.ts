import {
  GoogleGenerativeAI,
  SchemaType,
  type Content,
  type Schema,
  type Tool,
} from '@google/generative-ai'
import type {
  AIProvider,
  ChatCompletionOptions,
  ChatCompletionResult,
  ChatCompletionWithToolsOptions,
  ChatMessage,
  ToolDefinition,
} from './provider'

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-2.0-flash'

/**
 * Mapeia mensagens internas para o formato do Gemini.
 * Mensagens com role 'tool' viram functionResponse.
 */
function mapMessages(messages: ChatMessage[]): {
  systemInstruction: string
  contents: Content[]
} {
  const systemInstruction = messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n')

  const contents: Content[] = []
  for (const m of messages) {
    if (m.role === 'system') continue

    if (m.role === 'tool') {
      // Resultado de tool: empacota como functionResponse
      contents.push({
        role: 'function',
        parts: [
          {
            functionResponse: {
              name: m.toolName || 'unknown',
              response: { result: m.content },
            },
          },
        ],
      })
      continue
    }

    contents.push({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })
  }

  return { systemInstruction, contents }
}

function buildPropertySchema(type: 'string' | 'number' | 'boolean', description?: string): Schema {
  if (type === 'string') return { type: SchemaType.STRING, description }
  if (type === 'number') return { type: SchemaType.NUMBER, description }
  return { type: SchemaType.BOOLEAN, description }
}

function mapToolDefinitions(tools: ToolDefinition[]): Tool[] {
  return [
    {
      functionDeclarations: tools.map((t) => ({
        name: t.name,
        description: t.description,
        parameters: {
          type: SchemaType.OBJECT,
          properties: Object.fromEntries(
            Object.entries(t.parameters.properties).map(([key, schema]) => [
              key,
              buildPropertySchema(schema.type, schema.description),
            ])
          ),
          required: t.parameters.required,
        },
      })),
    },
  ]
}

export class GeminiProvider implements AIProvider {
  private readonly client: GoogleGenerativeAI

  constructor(apiKey: string) {
    this.client = new GoogleGenerativeAI(apiKey)
  }

  async generateChatCompletion(options: ChatCompletionOptions): Promise<string> {
    const { systemInstruction, contents } = mapMessages(options.messages)

    const model = this.client.getGenerativeModel({
      model: DEFAULT_MODEL,
      systemInstruction: systemInstruction || undefined,
      generationConfig: {
        temperature: options.temperature ?? 0.7,
        maxOutputTokens: options.maxTokens ?? 500,
      },
    })

    const result = await model.generateContent({ contents })
    const response = result.response.text()

    if (!response) {
      throw new Error('Gemini nao retornou resposta')
    }

    return response.trim()
  }

  async generateWithTools(
    options: ChatCompletionWithToolsOptions
  ): Promise<ChatCompletionResult> {
    const { systemInstruction, contents } = mapMessages(options.messages)

    const model = this.client.getGenerativeModel({
      model: DEFAULT_MODEL,
      systemInstruction: systemInstruction || undefined,
      tools: mapToolDefinitions(options.tools),
      generationConfig: {
        temperature: options.temperature ?? 0.4,
        maxOutputTokens: options.maxTokens ?? 600,
      },
    })

    const result = await model.generateContent({ contents })
    const response = result.response

    // Extrair function calls (se houver)
    const candidate = response.candidates?.[0]
    const parts = candidate?.content?.parts || []
    const functionCalls = parts
      .map((p) => p.functionCall)
      .filter((fc): fc is NonNullable<typeof fc> => Boolean(fc))

    if (functionCalls.length > 0) {
      return {
        type: 'tool_call',
        toolCalls: functionCalls.map((fc) => ({
          name: fc.name,
          args: (fc.args as Record<string, unknown>) || {},
        })),
      }
    }

    const text = response.text()?.trim()
    if (!text) {
      throw new Error('Gemini nao retornou resposta nem tool call')
    }

    return { type: 'text', text }
  }
}
