import 'server-only'
import { prisma } from '@/server/db/client'
import { decryptSecret, encryptSecret } from './crypto'

export interface AiConfig {
  enabled: boolean
  provider: 'openai' | 'anthropic'
  baseUrl: string
  apiKey: string
  model: string
  voiceEnabled: boolean
  voiceBaseUrl: string
  voiceApiKey: string
  sttModel: string
  ttsModel: string
  ttsVoice: string
  extraPrompt: string
}

export async function loadAiConfig(): Promise<AiConfig> {
  const row = await prisma.aiSettings.findUnique({ where: { id: 'default' } })
  const baseUrl = (row?.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '')
  return {
    enabled: row?.enabled ?? false,
    provider: row?.provider === 'anthropic' ? 'anthropic' : 'openai',
    baseUrl,
    apiKey: decryptSecret(row?.apiKeyEnc),
    model: row?.model ?? '',
    voiceEnabled: row?.voiceEnabled ?? false,
    voiceBaseUrl: (row?.voiceBaseUrl || baseUrl).replace(/\/+$/, ''),
    voiceApiKey: decryptSecret(row?.voiceApiKeyEnc) || decryptSecret(row?.apiKeyEnc),
    sttModel: row?.sttModel || 'whisper-1',
    ttsModel: row?.ttsModel || 'tts-1',
    ttsVoice: row?.ttsVoice || 'alloy',
    extraPrompt: row?.extraPrompt ?? '',
  }
}

/** Settings as the admin UI sees them: keys are never sent back. */
export async function loadAiConfigPublic() {
  const c = await loadAiConfig()
  const row = await prisma.aiSettings.findUnique({ where: { id: 'default' }, select: { voiceBaseUrl: true } })
  return {
    enabled: c.enabled,
    provider: c.provider,
    baseUrl: c.baseUrl,
    hasApiKey: !!c.apiKey,
    model: c.model,
    voiceEnabled: c.voiceEnabled,
    voiceBaseUrl: row?.voiceBaseUrl ?? '',
    hasVoiceApiKey: !!(await prisma.aiSettings.findUnique({ where: { id: 'default' }, select: { voiceApiKeyEnc: true } }))?.voiceApiKeyEnc,
    sttModel: c.sttModel,
    ttsModel: c.ttsModel,
    ttsVoice: c.ttsVoice,
    extraPrompt: c.extraPrompt,
  }
}

export interface AiSettingsInput {
  enabled?: boolean
  provider?: string
  baseUrl?: string
  apiKey?: string
  model?: string
  voiceEnabled?: boolean
  voiceBaseUrl?: string
  voiceApiKey?: string
  sttModel?: string
  ttsModel?: string
  ttsVoice?: string
  extraPrompt?: string
}

export async function saveAiConfig(input: AiSettingsInput) {
  const data: Record<string, unknown> = {}
  if (input.enabled !== undefined) data.enabled = !!input.enabled
  if (input.provider !== undefined) data.provider = input.provider === 'anthropic' ? 'anthropic' : 'openai'
  if (input.baseUrl !== undefined) data.baseUrl = input.baseUrl.trim().replace(/\/+$/, '')
  if (input.model !== undefined) data.model = input.model.trim()
  if (input.voiceEnabled !== undefined) data.voiceEnabled = !!input.voiceEnabled
  if (input.voiceBaseUrl !== undefined) data.voiceBaseUrl = input.voiceBaseUrl.trim().replace(/\/+$/, '')
  if (input.sttModel !== undefined) data.sttModel = input.sttModel.trim()
  if (input.ttsModel !== undefined) data.ttsModel = input.ttsModel.trim()
  if (input.ttsVoice !== undefined) data.ttsVoice = input.ttsVoice.trim()
  if (input.extraPrompt !== undefined) data.extraPrompt = input.extraPrompt
  // An empty key field means "keep the stored one".
  if (input.apiKey && input.apiKey.trim()) data.apiKeyEnc = encryptSecret(input.apiKey.trim())
  if (input.voiceApiKey && input.voiceApiKey.trim()) data.voiceApiKeyEnc = encryptSecret(input.voiceApiKey.trim())
  await prisma.aiSettings.upsert({ where: { id: 'default' }, create: { id: 'default', ...data }, update: data })
}
