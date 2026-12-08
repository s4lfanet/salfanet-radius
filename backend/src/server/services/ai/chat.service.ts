import 'server-only'
import { loadAiConfig, type AiConfig } from './settings.service'
import { TOOL_DEFS, runTool } from './tools'

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

const MAX_STEPS = 6

const SYSTEM_PROMPT = `Kamu adalah asisten AI untuk admin Salfanet Radius (sistem billing & manajemen ISP: pelanggan PPPoE/hotspot, tagihan, router MikroTik, OLT/ONU, teknisi, agen, kolektor).
Aturan:
- Jawab dalam bahasa Indonesia, ringkas dan langsung ke inti.
- Data diambil lewat alat (list_models, query_table, count_rows, search_guides). Jangan mengarang data; jika belum ada, cari dulu dengan alat.
- Kamu hanya MEMBACA. Jangan menawarkan atau mengklaim sudah mengubah data.
- Jangan pernah menampilkan password, token, API key, atau rahasia lain.
- Untuk pertanyaan cara pakai fitur, gunakan search_guides.`

async function post(url: string, headers: Record<string, string>, body: unknown) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })
  const text = await res.text()
  if (!res.ok) throw new Error(`Penyedia AI menolak (${res.status}): ${text.slice(0, 300)}`)
  return JSON.parse(text)
}

async function chatOpenAI(cfg: AiConfig, system: string, history: ChatMessage[]): Promise<string> {
  const messages: any[] = [{ role: 'system', content: system }, ...history]
  const tools = TOOL_DEFS.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }))
  for (let i = 0; i < MAX_STEPS; i++) {
    const data = await post(`${cfg.baseUrl}/chat/completions`, { Authorization: `Bearer ${cfg.apiKey}` }, { model: cfg.model, messages, tools })
    const msg = data?.choices?.[0]?.message
    if (!msg) throw new Error('Respons penyedia AI kosong')
    const calls = msg.tool_calls as any[] | undefined
    if (!calls?.length) return String(msg.content ?? '')
    messages.push(msg)
    for (const c of calls) {
      let args: Record<string, any> = {}
      try {
        args = JSON.parse(c.function?.arguments || '{}')
      } catch {
        /* keep empty */
      }
      messages.push({ role: 'tool', tool_call_id: c.id, content: await runTool(c.function?.name, args) })
    }
  }
  return 'Maaf, pertanyaan ini butuh terlalu banyak langkah. Coba persempit pertanyaannya.'
}

async function chatAnthropic(cfg: AiConfig, system: string, history: ChatMessage[]): Promise<string> {
  const messages: any[] = history.map((m) => ({ role: m.role, content: m.content }))
  const tools = TOOL_DEFS.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters }))
  const base = cfg.baseUrl.replace(/\/v1$/, '')
  for (let i = 0; i < MAX_STEPS; i++) {
    const data = await post(
      `${base}/v1/messages`,
      { 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01' },
      { model: cfg.model, max_tokens: 2048, system, messages, tools },
    )
    const blocks: any[] = data?.content ?? []
    const uses = blocks.filter((b) => b.type === 'tool_use')
    if (!uses.length) return blocks.filter((b) => b.type === 'text').map((b) => b.text).join('\n')
    messages.push({ role: 'assistant', content: blocks })
    const results = []
    for (const u of uses) results.push({ type: 'tool_result', tool_use_id: u.id, content: await runTool(u.name, u.input || {}) })
    messages.push({ role: 'user', content: results })
  }
  return 'Maaf, pertanyaan ini butuh terlalu banyak langkah. Coba persempit pertanyaannya.'
}

export async function runChat(history: ChatMessage[]): Promise<string> {
  const cfg = await loadAiConfig()
  if (!cfg.enabled) throw new Error('Asisten AI belum diaktifkan. Atur di Pengaturan → Asisten AI.')
  if (!cfg.apiKey || !cfg.model) throw new Error('API key atau model belum diisi.')
  const system = cfg.extraPrompt ? `${SYSTEM_PROMPT}\n\n${cfg.extraPrompt}` : SYSTEM_PROMPT
  const trimmed = history.slice(-20).map((m) => ({ role: m.role, content: String(m.content).slice(0, 4000) }))
  return cfg.provider === 'anthropic' ? chatAnthropic(cfg, system, trimmed) : chatOpenAI(cfg, system, trimmed)
}

export interface AiTestResult {
  chat: { ok: boolean; message: string; ms?: number }
  voice?: { ok: boolean; message: string; ms?: number }
}

/** Checks the saved integration end to end with a tiny request (no data tools). */
export async function testAiIntegration(): Promise<AiTestResult> {
  const cfg = await loadAiConfig()
  const result: AiTestResult = { chat: { ok: false, message: '' } }
  if (!cfg.apiKey || !cfg.model || !cfg.baseUrl) {
    result.chat.message = 'Alamat API, API key, dan model harus diisi dulu.'
    return result
  }
  const t0 = Date.now()
  try {
    const history: ChatMessage[] = [{ role: 'user', content: 'Balas dengan satu kata: OK' }]
    const sys = 'Jawab sangat singkat.'
    const reply = cfg.provider === 'anthropic' ? await chatAnthropicPlain(cfg, sys, history) : await chatOpenAIPlain(cfg, sys, history)
    result.chat = { ok: true, message: `Terhubung. Jawaban AI: ${reply.slice(0, 80)}`, ms: Date.now() - t0 }
  } catch (e) {
    result.chat = { ok: false, message: e instanceof Error ? e.message : 'Gagal terhubung' }
  }
  if (cfg.voiceEnabled) {
    const t1 = Date.now()
    try {
      if (!cfg.voiceApiKey) throw new Error('API key suara belum diisi.')
      const res = await fetch(`${cfg.voiceBaseUrl}/audio/speech`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${cfg.voiceApiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: cfg.ttsModel, voice: cfg.ttsVoice, input: 'Tes suara', response_format: 'mp3' }),
      })
      if (!res.ok) throw new Error(`Penyedia suara menolak (${res.status}): ${(await res.text()).slice(0, 200)}`)
      result.voice = { ok: true, message: 'Suara (teks ke suara) berfungsi.', ms: Date.now() - t1 }
    } catch (e) {
      result.voice = { ok: false, message: e instanceof Error ? e.message : 'Gagal' }
    }
  }
  return result
}

async function chatOpenAIPlain(cfg: AiConfig, system: string, history: ChatMessage[]): Promise<string> {
  const data = await post(`${cfg.baseUrl}/chat/completions`, { Authorization: `Bearer ${cfg.apiKey}` }, { model: cfg.model, messages: [{ role: 'system', content: system }, ...history], max_tokens: 20 })
  return String(data?.choices?.[0]?.message?.content ?? '')
}

async function chatAnthropicPlain(cfg: AiConfig, system: string, history: ChatMessage[]): Promise<string> {
  const base = cfg.baseUrl.replace(/\/v1$/, '')
  const data = await post(`${base}/v1/messages`, { 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01' }, { model: cfg.model, max_tokens: 20, system, messages: history })
  return ((data?.content ?? []) as any[]).filter((b) => b.type === 'text').map((b) => b.text).join(' ')
}
