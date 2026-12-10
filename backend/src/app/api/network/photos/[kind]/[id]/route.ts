import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/server/middleware/api-auth';
import { isKind, isNodeId, listPhotos, savePhoto, MAX_PHOTOS } from '@/server/services/network/node-photos.service';

type Ctx = { params: Promise<{ kind: string; id: string }> };

/** GET /api/network/photos/:kind/:id — photos of an OTB/ODC/ODP/JC (kind: otb|odc|odp|jc). */
export async function GET(_req: NextRequest, { params }: Ctx) {
  const authCheck = await requirePermission('network.view');
  if (!authCheck.authorized) return authCheck.response;
  const { kind, id } = await params;
  if (!isKind(kind) || !isNodeId(id)) return NextResponse.json({ success: false, error: 'Node tidak valid' }, { status: 400 });
  return NextResponse.json({ success: true, data: listPhotos(kind, id), max: MAX_PHOTOS });
}

/** POST multipart field "file" — adds a photo. */
export async function POST(request: NextRequest, { params }: Ctx) {
  const authCheck = await requirePermission('network.edit');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { kind, id } = await params;
    if (!isKind(kind) || !isNodeId(id)) return NextResponse.json({ success: false, error: 'Node tidak valid' }, { status: 400 });
    const file = (await request.formData()).get('file');
    if (!(file instanceof File)) return NextResponse.json({ success: false, error: 'File tidak ada' }, { status: 400 });
    const res = await savePhoto(kind, id, Buffer.from(await file.arrayBuffer()));
    if (res.error) return NextResponse.json({ success: false, error: res.error }, { status: 400 });
    return NextResponse.json({ success: true, data: listPhotos(kind, id) });
  } catch (error) {
    console.error('Node photo upload error:', error);
    return NextResponse.json({ success: false, error: 'Gagal mengunggah foto' }, { status: 500 });
  }
}
