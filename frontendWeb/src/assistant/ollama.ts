export type AssistantLanguage = 'fr' | 'ar'
export type ChatTurn = { role: 'user' | 'assistant'; content: string }

const OLLAMA_CHAT_URL = 'http://127.0.0.1:11434/api/chat'
const OLLAMA_MODEL = 'llama3.2'
const MAX_HISTORY_TURNS = 6

type OllamaChatResponse = {
  message?: { content?: string }
  error?: string
}

/**
 * Appelle le modèle local avec le protocole /api/chat d'Ollama.
 * Aucun jeton n'est joint : Ollama est un service local distinct de /api/v1.
 */
export async function askOllama(input: {
  system: string
  question: string
  history: ChatTurn[]
  language: AssistantLanguage
  signal?: AbortSignal
  responseFormat?: 'json'
  maxTokens?: number
  temperature?: number
}): Promise<string> {
  const languageRule = input.responseFormat === 'json'
    ? 'Réponds uniquement avec le JSON demandé, sans texte autour, sans balise et sans commentaire.'
    : input.language === 'ar'
      ? 'Réponds entièrement en arabe. N’utilise pas de texte anglais visible.'
      : 'Réponds entièrement en français. N’utilise pas de texte anglais visible.'

  const messages = [
    { role: 'system', content: `${input.system}\n\n${languageRule}` },
    ...input.history.slice(-MAX_HISTORY_TURNS).map((turn) => ({ role: turn.role, content: turn.content })),
    { role: 'user', content: input.question },
  ]

  const response = await fetch(OLLAMA_CHAT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      stream: false,
      messages,
      options: { temperature: input.temperature ?? 0.2, num_predict: input.maxTokens ?? 320 },
      ...(input.responseFormat === 'json' ? { format: 'json' } : {}),
    }),
    signal: input.signal,
  })

  const body = await response.json().catch(() => undefined) as OllamaChatResponse | undefined
  if (!response.ok) throw new Error(body?.error || `Ollama a répondu avec le statut ${response.status}.`)

  const content = body?.message?.content?.trim()
  if (!content) throw new Error('Le modèle Ollama n’a renvoyé aucune réponse.')
  return content
}
