import 'server-only'
import fs from 'fs'
import path from 'path'
import { Prisma } from '@prisma/client'
import { prisma } from '@/server/db/client'
import { isBlockedModel, isSensitiveField, safeJson } from './redact'

export interface ToolDef {
  name: string
  description: string
  parameters: Record<string, unknown>
}

export const TOOL_DEFS: ToolDef[] = [
  {
    name: 'list_models',
    description:
      'Daftar semua tabel/data di sistem Salfanet Radius beserta kolomnya (pelanggan, paket, tagihan, router, OLT, teknisi, dsb). Panggil ini dulu untuk tahu nama tabel.',
    parameters: { type: 'object', properties: { search: { type: 'string', description: 'Filter nama tabel (opsional)' } } },
  },
  {
    name: 'query_table',
    description:
      'Baca baris dari satu tabel (hanya baca). filter: objek {kolom: nilai} untuk kecocokan persis, atau {kolom: {contains: "teks"}}, {gte/lte: nilai}. Maksimal 50 baris.',
    parameters: {
      type: 'object',
      properties: {
        model: { type: 'string' },
        filter: { type: 'object' },
        select: { type: 'array', items: { type: 'string' }, description: 'Kolom yang dibutuhkan (opsional)' },
        orderBy: { type: 'string' },
        direction: { type: 'string', enum: ['asc', 'desc'] },
        limit: { type: 'number' },
      },
      required: ['model'],
    },
  },
  {
    name: 'count_rows',
    description: 'Hitung jumlah baris pada satu tabel dengan filter yang sama seperti query_table.',
    parameters: { type: 'object', properties: { model: { type: 'string' }, filter: { type: 'object' } }, required: ['model'] },
  },
  {
    name: 'search_guides',
    description: 'Cari panduan/dokumentasi penggunaan Salfanet Radius (cara pakai fitur, langkah konfigurasi).',
    parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
  },
]

function models() {
  return Prisma.dmmf.datamodel.models.filter((m) => !isBlockedModel(m.name))
}

function findModel(name: string) {
  return models().find((m) => m.name === name)
}

function lowerFirst(s: string) {
  return s.charAt(0).toLowerCase() + s.slice(1)
}

function scalarFields(model: { fields: readonly { name: string; kind: string; type: string }[] }) {
  return model.fields.filter((f) => f.kind === 'scalar' || f.kind === 'enum')
}

function buildWhere(model: NonNullable<ReturnType<typeof findModel>>, filter: unknown) {
  const where: Record<string, unknown> = {}
  if (!filter || typeof filter !== 'object') return where
  const fields = scalarFields(model)
  for (const [key, raw] of Object.entries(filter as Record<string, unknown>)) {
    const f = fields.find((x) => x.name === key)
    if (!f) throw new Error(`Kolom "${key}" tidak ada di ${model.name}`)
    if (isSensitiveField(key)) throw new Error(`Kolom "${key}" tidak boleh dibaca`)
    const conv = (v: unknown) => {
      if (f.type === 'DateTime' && typeof v === 'string') return new Date(v)
      if (f.type === 'BigInt' && (typeof v === 'string' || typeof v === 'number')) return BigInt(v)
      return v
    }
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const o = raw as Record<string, unknown>
      const cond: Record<string, unknown> = {}
      if (typeof o.contains === 'string' && f.type === 'String') cond.contains = o.contains
      for (const op of ['gte', 'lte', 'gt', 'lt', 'not']) if (op in o) cond[op] = conv(o[op])
      where[key] = cond
    } else {
      where[key] = conv(raw)
    }
  }
  return where
}

function guidesText(): string {
  const candidates = [
    path.resolve(process.cwd(), '../frontend/src/lib/guides/admin-guides.ts'),
    path.resolve(process.cwd(), 'frontend/src/lib/guides/admin-guides.ts'),
  ]
  for (const p of candidates) {
    try {
      return fs.readFileSync(p, 'utf8')
    } catch {
      /* try next */
    }
  }
  return ''
}

export async function runTool(name: string, args: Record<string, any>): Promise<string> {
  try {
    if (name === 'list_models') {
      const q = String(args.search || '').toLowerCase()
      const out = models()
        .filter((m) => !q || m.name.toLowerCase().includes(q))
        .map((m) => ({
          model: m.name,
          columns: scalarFields(m).filter((f) => !isSensitiveField(f.name)).map((f) => `${f.name}:${f.type}`),
        }))
      return safeJson(q ? out : out.map((m) => ({ model: m.model, columns: m.columns.length })))
    }

    if (name === 'query_table' || name === 'count_rows') {
      const model = findModel(String(args.model))
      if (!model) throw new Error(`Tabel "${args.model}" tidak ada atau tidak boleh dibaca`)
      const delegate = (prisma as any)[lowerFirst(model.name)]
      const where = buildWhere(model, args.filter)
      if (name === 'count_rows') return safeJson({ count: await delegate.count({ where }) })

      const allowed = scalarFields(model).map((f) => f.name).filter((n) => !isSensitiveField(n))
      const wanted: string[] = Array.isArray(args.select) && args.select.length ? args.select.filter((c: string) => allowed.includes(c)) : allowed
      const select = Object.fromEntries((wanted.length ? wanted : allowed).map((c) => [c, true]))
      const limit = Math.min(Math.max(Number(args.limit) || 20, 1), 50)
      const orderBy = args.orderBy && allowed.includes(args.orderBy) ? { [args.orderBy]: args.direction === 'asc' ? 'asc' : 'desc' } : undefined
      const rows = await delegate.findMany({ where, select, take: limit, ...(orderBy ? { orderBy } : {}) })
      return safeJson({ rows, returned: rows.length })
    }

    if (name === 'search_guides') {
      const text = guidesText()
      if (!text) return safeJson({ results: [], note: 'Panduan tidak ditemukan di server ini.' })
      const terms = String(args.query || '').toLowerCase().split(/\s+/).filter(Boolean)
      const chunks = text.split(/\n\s*\n/)
      const hits = chunks
        .map((c) => ({ c, score: terms.filter((t) => c.toLowerCase().includes(t)).length }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
        .map((x) => x.c.slice(0, 1200))
      return safeJson({ results: hits })
    }

    return safeJson({ error: `Alat "${name}" tidak dikenal` })
  } catch (e) {
    return safeJson({ error: e instanceof Error ? e.message : 'Gagal menjalankan alat' })
  }
}
