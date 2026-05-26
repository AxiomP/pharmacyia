import type { AIProvider } from './provider'
import { GeminiProvider } from './gemini-provider'

export type {
  AIProvider,
  ChatMessage,
  ChatCompletionOptions,
  ChatCompletionWithToolsOptions,
  ChatCompletionResult,
  ToolCall,
  ToolDefinition,
  ToolParameterSchema,
} from './provider'

let providerInstance: AIProvider | null = null

export function getAIProvider(): AIProvider {
  if (providerInstance) {
    return providerInstance
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY nao configurada nas variaveis de ambiente')
  }

  providerInstance = new GeminiProvider(apiKey)
  return providerInstance
}
