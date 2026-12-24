import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { nanoid } from 'nanoid';
import { requirePermission } from '@/server/middleware/api-auth';

import { decryptStoredSecret, encryptStoredSecret } from '@/lib/stored-secret';
import { normalizeAcsHost } from '@/lib/genieacs/host';

// GET - Get GenieACS settings
export async function GET() {
  const authCheck = await requirePermission('settings.genieacs');
  if (!authCheck.authorized) return authCheck.response;
  try {

    const settings = await prisma.genieacsSettings.findFirst();

    if (!settings) {
      return NextResponse.json({ settings: null });
    }

    // Return without decrypting password for security
    return NextResponse.json({
      settings: {
        id: settings.id,
        host: settings.host,
        username: settings.username,
        isActive: settings.isActive,
        hasPassword: !!settings.password,
        provider: settings.provider === 'native' ? 'native' : 'genieacs',
        nbiSecurityAcknowledged: settings.nbiSecurityAcknowledged,
      },
    });
  } catch (error) {
    console.error('Error fetching GenieACS settings:', error);
    return NextResponse.json(
      { error: 'Failed to fetch settings' },
      { status: 500 }
    );
  }
}

// POST - Create or update GenieACS settings
export async function POST(request: NextRequest) {
  const authCheck = await requirePermission('settings.genieacs');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const body = await request.json();
    const { host, username, password, nbiSecurityAcknowledged } = body;
    const provider: 'genieacs' | 'native' | undefined =
      body.provider === 'native' ? 'native' : body.provider === 'genieacs' ? 'genieacs' : undefined;

    // Check if settings exist first — password is only required when there's
    // no existing one to fall back to (a fresh setup). On an update, omitting
    // it means "keep the current password" (matches the frontend's "Password
    // tidak berubah" placeholder, which never sends the field when unchanged).
    const existingSettings = await prisma.genieacsSettings.findFirst();

    if (!host || !username || (!password && !existingSettings)) {
      return NextResponse.json(
        { error: 'Host, username, and password are required' },
        { status: 400 }
      );
    }

    const effectiveProvider: 'genieacs' | 'native' = provider ?? (existingSettings?.provider === 'native' ? 'native' : 'genieacs');
    const normalized = normalizeAcsHost(host, effectiveProvider);
    if ('error' in normalized) {
      return NextResponse.json({ error: normalized.error }, { status: 400 });
    }

    let settings;
    if (existingSettings) {
      // Update existing — never reset nbiSecurityAcknowledged to false on an
      // unrelated field change; only set it true when explicitly passed.
      settings = await prisma.genieacsSettings.update({
        where: { id: existingSettings.id },
        data: {
          host: normalized.host,
          username,
          ...(password && { password: encryptStoredSecret(password) }),
          ...(provider && { provider }),
          ...(nbiSecurityAcknowledged === true && { nbiSecurityAcknowledged: true }),
        },
      });
    } else {
      settings = await prisma.genieacsSettings.create({
        data: {
          id: nanoid(),
          host: normalized.host,
          username,
          password: encryptStoredSecret(password),
          isActive: true,
          provider: provider ?? 'genieacs',
          nbiSecurityAcknowledged: nbiSecurityAcknowledged === true,
        },
      });
    }

    return NextResponse.json({
      success: true,
      note: normalized.note,
      settings: {
        id: settings.id,
        host: settings.host,
        username: settings.username,
        isActive: settings.isActive,
        provider: settings.provider === 'native' ? 'native' : 'genieacs',
        nbiSecurityAcknowledged: settings.nbiSecurityAcknowledged,
      },
    });
  } catch (error) {
    console.error('Error saving GenieACS settings:', error);
    // Pesan galat kripto/DB tidak memuat rahasia; tampilkan agar admin tahu apa yang harus dibenahi.
    // Galat Prisma berbaris-baris; baris terakhir memuat sebabnya.
    const reason = error instanceof Error ? error.message.trim().split('\n').pop()!.trim() : '';
    return NextResponse.json(
      { error: reason ? `Gagal menyimpan pengaturan: ${reason}` : 'Failed to save settings' },
      { status: 500 }
    );
  }
}

// PATCH - Acknowledge the NBI security warning without touching host/username/password.
// Used when a settings row already exists; if none exists yet, the frontend
// just dismisses the warning locally and the eventual first POST persists it.
export async function PATCH(request: NextRequest) {
  const authCheck = await requirePermission('settings.genieacs');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const body = await request.json();
    if (body.nbiSecurityAcknowledged !== true) {
      return NextResponse.json({ error: 'nbiSecurityAcknowledged must be true' }, { status: 400 });
    }

    const existingSettings = await prisma.genieacsSettings.findFirst();
    if (!existingSettings) {
      return NextResponse.json({ error: 'No GenieACS settings configured yet' }, { status: 404 });
    }

    await prisma.genieacsSettings.update({
      where: { id: existingSettings.id },
      data: { nbiSecurityAcknowledged: true },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error acknowledging GenieACS NBI security warning:', error);
    return NextResponse.json(
      { error: 'Failed to save acknowledgment' },
      { status: 500 }
    );
  }
}

// Helper function to get decrypted credentials (for internal use only)
export async function getGenieACSCredentials() {
  try {
    const settings = await prisma.genieacsSettings.findFirst();

    if (!settings || !settings.host) {
      return null;
    }

    // Kata sandi lama yang tersimpan sebagai teks biasa tetap dipakai apa adanya.
    const decryptedPassword = decryptStoredSecret(settings.password) ?? settings.password;

    return {
      host: settings.host.trim().replace(/\/+$/, ''),
      username: settings.username,
      password: decryptedPassword,
      provider: (settings.provider === 'native' ? 'native' : 'genieacs') as 'genieacs' | 'native',
    };
  } catch (error) {
    console.error('Error getting GenieACS credentials:', error);
    return null;
  }
}
