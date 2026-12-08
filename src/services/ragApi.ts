import type { RagAskRequest, RagAskResponse, RagHistoryResponse } from '../types'
import { t } from '../composables/useLocale'

const apiPrefix = (import.meta.env.VITE_API_PREFIX as string | undefined)?.replace(/\/$/, '') || '/api'

export class RagApiError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message)
    this.name = 'RagApiError'
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${apiPrefix}${path}`, {
      cache: 'no-store',
      ...init,
      headers: { Accept: 'application/json', ...init?.headers },
    })
  } catch {
    throw new RagApiError(t('无法连接模型服务，请确认后端服务（rag_round.py 或 rag_backend.py）正在运行。', 'Cannot reach the model service. Please make sure the backend (rag_round.py or rag_backend.py) is running.'))
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new RagApiError(t('后端返回了无法解析的内容，请查看 Python 服务日志。', 'The backend returned an unparseable response. Please check the Python service logs.'), response.status)
  }

  if (!response.ok) {
    const message = typeof payload === 'object' && payload !== null && 'error' in payload
      ? String(payload.error)
      : t(`请求失败（HTTP ${response.status}）`, `Request failed (HTTP ${response.status})`)
    throw new RagApiError(message, response.status)
  }
  return payload as T
}

export function askLegalQuestion(body: RagAskRequest, signal?: AbortSignal): Promise<RagAskResponse> {
  return requestJson<RagAskResponse>('/ask', {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export function loadConversationHistory(sessionId: string, signal?: AbortSignal): Promise<RagHistoryResponse> {
  return requestJson<RagHistoryResponse>(`/history?session_id=${encodeURIComponent(sessionId)}`, { signal })
}
