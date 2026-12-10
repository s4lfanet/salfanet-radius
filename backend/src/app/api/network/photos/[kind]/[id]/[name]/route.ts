import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/server/middleware/api-auth';
import { deletePhoto, isKind, isNodeId, mimeOf, readPhoto } from '@/server/services/network/node-photos.service';

type Ctx = { params: Promise<{ kind: string; id: string; name: string }> };

/** GET — the image itself, only for logged-in staff with network.view. */
export async function GET(_req: NextRequest, { params }: Ctx) {
  const authCheck = await requirePermission('network.view');
  if (!authCheck.authorized) return authCheck.response;
  const { kind, id, name } = await params;
  if (!isKind(kind) || !isNodeId(id)) return NextResponse.json({ success: false, error: 'Node tidak valid' }, { status: 400 });
  const data = await readPhoto(kind, id, name);
  if (!data) return NextResponse.json({ success: false, error: 'Foto tidak ditemukan' }, { status: 404 });
  return new NextResponse(new Uint8Array(data), {
    headers: { 'Content-Type': mimeOf(name), 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' },
  });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const authCheck = await requirePermission('network.edit');
  if (!authCheck.authorized) return authCheck.response;
  const { kind, id, name } = await params;
  if (!isKind(kind) || !isNodeId(id)) return NextResponse.json({ success: false, error: 'Node tidak valid' }, { status: 400 });
  const ok = await deletePhoto(kind, id, name);
  if (!ok) return NextResponse.json({ success: false, error: 'Foto tidak ditemukan' }, { status: 404 });
  return NextResponse.json({ success: true });
}
