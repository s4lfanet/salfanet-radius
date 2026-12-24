import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/server/middleware/api-auth';
import { normalizeAcsHost } from '@/lib/genieacs/host';
import { getGenieACSCredentials } from '../route';

// POST - Test GenieACS connection
export async function POST(request: NextRequest) {
  const authCheck = await requirePermission('settings.genieacs');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const body = await request.json();
    const { host, username } = body;
    const provider: 'genieacs' | 'native' = body.provider === 'native' ? 'native' : 'genieacs';
    // Kata sandi yang sudah tersimpan tidak dikirim ulang oleh form; pakai yang tersimpan bila kosong.
    const password: string | undefined = body.password || (await getGenieACSCredentials())?.password;

    if (!host || !username || !password) {
      return NextResponse.json(
        {
          success: false,
          error: 'Host, username, and password are required'
        },
        { status: 400 }
      );
    }

    const normalized = normalizeAcsHost(host, provider);
    if ('error' in normalized) {
      return NextResponse.json({ success: false, error: normalized.error }, { status: 400 });
    }
    const validatedHost = normalized.host;

    // Test connection by fetching devices with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 second timeout

    try {
      const response = await fetch(`${validatedHost}/devices?limit=1`, {
        method: 'GET',
        headers: {
          'Authorization': 'Basic ' + Buffer.from(`${username}:${password}`).toString('base64'),
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        if (response.status === 401) {
          return NextResponse.json(
            { 
              success: false,
              error: 'Authentication failed. Invalid username or password.' 
            },
            { status: 200 } // Return 200 so frontend can handle properly
          );
        }
        if (response.status === 404) {
          return NextResponse.json(
            {
              success: false,
              error: provider === 'native'
                ? 'Alamat tidak ditemukan (404). Alamat Native ACS berbentuk https://host/nbi. Pastikan NBI sudah diaktifkan dan kata sandi NBI sudah diisi di halaman Pengaturan Native ACS.'
                : 'Alamat tidak ditemukan (404). Pastikan alamat NBI GenieACS benar, biasanya http://host:7557.'
            },
            { status: 200 }
          );
        }
        throw new Error(`GenieACS returned status ${response.status}`);
      }

      let data: unknown;
      try {
        data = await response.json();
      } catch {
        return NextResponse.json(
          {
            success: false,
            error: 'Server menjawab tetapi bukan JSON NBI. Periksa alamat (Native ACS: tambahkan /nbi di belakang alamat).'
          },
          { status: 200 }
        );
      }
      const deviceCount = Array.isArray(data) ? data.length : 0;

      return NextResponse.json({
        success: true,
        message: `Connection successful! Found ${deviceCount} device(s).`,
        deviceCount,
        host: validatedHost
      });
    } catch (fetchError: any) {
      clearTimeout(timeoutId);
      
      if (fetchError.name === 'AbortError') {
        return NextResponse.json(
          { 
            success: false,
            error: 'Connection timeout. Please check if GenieACS server is running and accessible.' 
          },
          { status: 200 }
        );
      }
      throw fetchError;
    }
  } catch (error: any) {
    console.error('Error testing GenieACS connection:', error);
    
    let errorMessage = 'Connection failed. Please check your settings.';
    
    if (error.message?.includes('fetch failed') || error.cause?.code === 'ECONNREFUSED') {
      errorMessage = 'Unable to connect to GenieACS server. Please check:\n- The host URL is correct\n- GenieACS server is running\n- Network/firewall allows the connection';
    } else if (error.message?.includes('ENOTFOUND')) {
      errorMessage = 'Host not found. Please check the host URL.';
    } else if (error.message?.includes('ETIMEDOUT')) {
      errorMessage = 'Connection timed out. Please check if the server is accessible.';
    } else if (error.message) {
      errorMessage = error.message;
    }

    return NextResponse.json(
      { 
        success: false,
        error: errorMessage,
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      },
      { status: 200 } // Return 200 so frontend can handle gracefully
    );
  }
}
