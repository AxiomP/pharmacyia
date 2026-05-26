export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  /** Quando role === 'tool', identifica a tool que produziu o resultado */
  toolName?: string
}

export interface ToolParameterSchema {
  type: 'string' | 'number' | 'boolean'
  description?: string
}

export interface ToolDefinition {
  name: string
  description: string
  parameters: {
    type: 'object'
    properties: Record<string, ToolParameterSchema>
    required?: string[]
  }
}

export interface ToolCall {
  name: string
  args: Record<string, unknown>
}

export type ChatCompletionResult =
  | { type: 'text'; text: string }
  | { type: 'tool_call'; toolCalls: ToolCall[] }

export interface ChatCompletionOptions {
  messages: ChatMessage[]
  temperature?: number
  maxTokens?: number
}

export interface ChatCompletionWithToolsOptions extends ChatCompletionOptions {
  tools: ToolDefinition[]
}

export interface AIProvider {
  generateChatCompletion(options: ChatCompletionOptions): Promise<string>
  generateWithTools(
    options: ChatCompletionWithToolsOptions
  ): Promise<ChatCompletionResult>
}
