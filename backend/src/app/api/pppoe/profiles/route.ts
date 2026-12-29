import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { changePPPoERateLimit } from '@/server/services/mikrotik/rate-limit';
import { requirePermission } from '@/server/middleware/api-auth';
import { cacheAside, invalidateKey, CACHE_KEYS, CACHE_TTL } from '@/server/cache/redis';
import { mikrotikRate } from '@/server/services/mikrotik/speed-order';

// GET - List all PPPoE profiles with user count
/** APK lama mengirim rate limit sederhana dengan urutan download/upload. */
function fixLegacyOrder(rateLimit: string | undefined, download: number | string, upload: number | string) {
  return rateLimit === `${download}M/${upload}M` ? mikrotikRate(download, upload) : rateLimit;
}

/** Kuota kosong = FUP mati. null berarti isian tidak lengkap. */
function fupData(quota: unknown, download: unknown, upload: unknown) {
  if (!quota) return { fupQuotaGb: null, fupDownload: null, fupUpload: null };
  const values = [quota, download, upload].map(Number);
  if (!values.every((n) => Number.isInteger(n) && n > 0)) return null;
  return { fupQuotaGb: values[0], fupDownload: values[1], fupUpload: values[2] };
}

const FUP_ERROR = 'Isi kuota serta kecepatan FUP download dan upload dengan angka bulat lebih dari 0';

export async function GET() {
  try {
    const authCheck = await requirePermission('customers.view');
    if (!authCheck.authorized) return authCheck.response;

    const profilesWithCount = await cacheAside(
      CACHE_KEYS.profiles,
      CACHE_TTL.static,
      async () => {
        const profiles = await prisma.pppoeProfile.findMany({
          orderBy: { createdAt: 'desc' },
          include: {
            _count: {
              select: { users: true }
            }
          }
        });

        return profiles.map(profile => ({
          ...profile,
          userCount: profile._count?.users || 0,
          _count: undefined,
        }));
      }
    );

    return NextResponse.json({
      profiles: profilesWithCount,
      count: profilesWithCount.length,
    });
  } catch (error) {
    console.error('Get PPPoE profiles error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST - Create new PPPoE profile
export async function POST(request: NextRequest) {
  try {
    const authCheck = await requirePermission('customers.edit');
    if (!authCheck.authorized) return authCheck.response;
    const body = await request.json();
    const {
      name,
      description,
      groupName,
      mikrotikProfileName: _mikrotikProfileName,
      ipPoolName,
      radiusPoolName,
      price,
      downloadSpeed: rawDownloadSpeed,
      uploadSpeed: rawUploadSpeed,
      rateLimit,
      validityValue,
      validityUnit,
      allowMultiDevice,
      fupQuotaGb,
      fupDownload,
      fupUpload,
      hpp,
      ppnActive,
      ppnRate,
      hiddenFromPublic,
    } = body;

    // Parse rateLimit if provided (format: "10M/5M" or full MikroTik format)
    let downloadSpeed = rawDownloadSpeed;
    let uploadSpeed = rawUploadSpeed;

    if (rateLimit && !downloadSpeed && !uploadSpeed) {
      // Bagian pertama rateLimit: upload/download
      const speedPart = rateLimit.split(' ')[0]; // e.g., "10M/5M" from "10M/5M 0/0 0/0 8 0/0"
      const [ul, dl] = speedPart.split('/');
      if (dl && ul) {
        // Remove 'M', 'k', etc. suffix and parse
        downloadSpeed = parseInt(dl.replace(/[^0-9]/g, '')) || 0;
        uploadSpeed = parseInt(ul.replace(/[^0-9]/g, '')) || 0;
        // Handle 'k' suffix (kilobits) - convert to Mbps
        if (dl.toLowerCase().includes('k')) downloadSpeed = Math.ceil(downloadSpeed / 1000);
        if (ul.toLowerCase().includes('k')) uploadSpeed = Math.ceil(uploadSpeed / 1000);
      }
    }

    if (!name || !groupName || !price || !downloadSpeed || !uploadSpeed || !validityValue || !validityUnit) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const fup = fupData(fupQuotaGb, fupDownload, fupUpload);
    if (!fup) return NextResponse.json({ error: FUP_ERROR }, { status: 400 });

    const finalGroupName = String(groupName).trim();
    const finalMikrotikProfileName = finalGroupName;
    const finalIpPoolName = typeof ipPoolName === 'string' ? ipPoolName.trim() || null : null;

    const profile = await prisma.pppoeProfile.create({
      data: {
        id: crypto.randomUUID(),
        name,
        description: description || null,
        groupName: finalGroupName,
        mikrotikProfileName: finalMikrotikProfileName,
        ipPoolName: finalIpPoolName,
        radiusPoolName: radiusPoolName || null,
        price: parseInt(price),
        downloadSpeed: parseInt(downloadSpeed),
        uploadSpeed: parseInt(uploadSpeed),
        rateLimit: fixLegacyOrder(rateLimit, downloadSpeed, uploadSpeed) || mikrotikRate(downloadSpeed, uploadSpeed),
        limitVersion: 1,
        ...fup,
        validityValue: parseInt(validityValue),
        validityUnit,
        sharedUser: allowMultiDevice === true,
        isActive: true,
        hpp: hpp !== undefined ? parseInt(hpp) || null : null,
        ppnActive: ppnActive === true,
        hiddenFromPublic: hiddenFromPublic === true,
        ppnRate: ppnRate !== undefined && ppnRate !== null ? (parseInt(ppnRate) || 11) : 11,
      },
    });

    // Sync to FreeRADIUS in background — don't block the HTTP response
    void (async () => {
      try {
        const finalRateLimit = profile.rateLimit!;
        const existingGroup = await prisma.radgroupreply.findFirst({
          where: { groupname: finalGroupName, attribute: 'Mikrotik-Group' },
        });
        if (!existingGroup) {
          await prisma.radgroupreply.createMany({
            data: [
              { groupname: finalGroupName, attribute: 'Mikrotik-Group', op: ':=', value: finalMikrotikProfileName },
              { groupname: finalGroupName, attribute: 'Mikrotik-Rate-Limit', op: ':=', value: finalRateLimit },
            ],
          });
          if (allowMultiDevice !== true) {
            await prisma.radgroupcheck.create({
              data: { groupname: finalGroupName, attribute: 'Simultaneous-Use', op: ':=', value: '1' },
            });
          }
        }
        await prisma.pppoeProfile.update({
          where: { id: profile.id },
          data: { syncedToRadius: true, lastSyncAt: new Date() },
        });
      } catch (e) {
        console.error('[BG] RADIUS sync error (create):', e);
      }
    })();

    // Invalidate profiles cache
    await invalidateKey(CACHE_KEYS.profiles);

    return NextResponse.json({
      success: true,
      profile: { ...profile, syncedToRadius: true },
    }, { status: 201 });
  } catch (error) {
    console.error('Create PPPoE profile error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PUT - Update PPPoE profile
export async function PUT(request: NextRequest) {
  try {
    const authCheck = await requirePermission('customers.edit');
    if (!authCheck.authorized) return authCheck.response;

    const body = await request.json();
    const {
      id,
      name,
      description,
      groupName,
      mikrotikProfileName: _mikrotikProfileName,
      ipPoolName,
      radiusPoolName,
      price,
      downloadSpeed: rawDownloadSpeed,
      uploadSpeed: rawUploadSpeed,
      rateLimit: bodyRateLimit,
      validityValue,
      validityUnit,
      allowMultiDevice,
      fupQuotaGb,
      fupDownload,
      fupUpload,
      isActive,
      hiddenFromPublic,
      hpp,
      ppnActive,
      ppnRate,
    } = body;

    if (!id) {
      return NextResponse.json({ error: 'Profile ID is required' }, { status: 400 });
    }

    const currentProfile = await prisma.pppoeProfile.findUnique({ where: { id } });
    if (!currentProfile) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    // Only parse rateLimit if explicit speeds were NOT provided by client
    let downloadSpeed = rawDownloadSpeed;
    let uploadSpeed = rawUploadSpeed;
    let parsedFromRateLimit = false;

    // Only extract speeds from rateLimit if downloadSpeed or uploadSpeed not provided
    if (bodyRateLimit && (!rawDownloadSpeed || !rawUploadSpeed)) {
      const speedPart = bodyRateLimit.split(' ')[0];
      const [ul, dl] = speedPart.split('/');
      if (dl && ul) {
        if (!rawDownloadSpeed) {
          downloadSpeed = parseInt(dl.replace(/[^0-9]/g, '')) || 0;
          if (dl.toLowerCase().includes('k')) downloadSpeed = Math.ceil(downloadSpeed / 1000);
        }
        if (!rawUploadSpeed) {
          uploadSpeed = parseInt(ul.replace(/[^0-9]/g, '')) || 0;
          if (ul.toLowerCase().includes('k')) uploadSpeed = Math.ceil(uploadSpeed / 1000);
        }
        parsedFromRateLimit = true;
      }
    }

    const normalizedGroupName = typeof groupName === 'string' ? groupName.trim() : undefined;
    const normalizedMikrotikProfileName = undefined;
    const normalizedIpPoolName = typeof ipPoolName === 'string'
      ? ipPoolName.trim() || null
      : undefined;

    if (normalizedGroupName && normalizedGroupName !== currentProfile.groupName) {
      const existingProfile = await prisma.pppoeProfile.findFirst({
        where: { groupName: normalizedGroupName },
      });

      if (existingProfile) {
        return NextResponse.json(
          { error: `Group name "${normalizedGroupName}" already exists.` },
          { status: 400 }
        );
      }
    }

    // Prepare update data
    const updateData: any = {};
    if (name) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (normalizedGroupName) updateData.groupName = normalizedGroupName;
    if (normalizedGroupName) updateData.mikrotikProfileName = normalizedGroupName;
    if (normalizedIpPoolName !== undefined) updateData.ipPoolName = normalizedIpPoolName;
    if (radiusPoolName !== undefined) updateData.radiusPoolName = radiusPoolName || null;
    if (price) updateData.price = parseInt(price);
    if (downloadSpeed !== undefined) updateData.downloadSpeed = parseInt(downloadSpeed.toString());
    if (uploadSpeed !== undefined) updateData.uploadSpeed = parseInt(uploadSpeed.toString());
    if (bodyRateLimit !== undefined) {
      updateData.rateLimit = fixLegacyOrder(bodyRateLimit, downloadSpeed ?? currentProfile.downloadSpeed, uploadSpeed ?? currentProfile.uploadSpeed);
    }
    updateData.limitVersion = 1;
    // Klien yang tidak mengirim fupQuotaGb (APK) tidak mengubah FUP.
    if (fupQuotaGb !== undefined) {
      const fup = fupData(fupQuotaGb, fupDownload, fupUpload);
      if (!fup) return NextResponse.json({ error: FUP_ERROR }, { status: 400 });
      Object.assign(updateData, fup);
    }
    if (validityValue) updateData.validityValue = parseInt(validityValue);
    if (validityUnit) updateData.validityUnit = validityUnit;
    if (allowMultiDevice !== undefined) updateData.sharedUser = allowMultiDevice === true;
    if (isActive !== undefined) updateData.isActive = isActive;
    if (hiddenFromPublic !== undefined) updateData.hiddenFromPublic = hiddenFromPublic === true;
    if (hpp !== undefined) updateData.hpp = hpp !== null ? (parseInt(hpp) || null) : null;
    if (ppnActive !== undefined) updateData.ppnActive = ppnActive === true;
    if (ppnRate !== undefined) updateData.ppnRate = ppnRate !== null ? (parseInt(ppnRate) || 11) : 11;

    const profile = await prisma.pppoeProfile.update({
      where: { id },
      data: updateData,
    });

    // Return immediately — RADIUS re-sync + MikroTik CoA run in background
    if (normalizedGroupName || normalizedMikrotikProfileName !== undefined || parsedFromRateLimit || bodyRateLimit || allowMultiDevice !== undefined) {
      void (async () => {
        try {
          const oldGroupName = currentProfile.groupName;
          const newGroupName = normalizedGroupName || currentProfile.groupName;
          const newMikrotikProfileName = newGroupName;
          const newDownload = downloadSpeed !== undefined ? downloadSpeed : currentProfile.downloadSpeed;
          const newUpload = uploadSpeed !== undefined ? uploadSpeed : currentProfile.uploadSpeed;
          const rateLimit = profile.rateLimit || mikrotikRate(newDownload, newUpload);

          await prisma.radgroupreply.deleteMany({ where: { groupname: oldGroupName } });
          await prisma.radgroupcheck.deleteMany({ where: { groupname: oldGroupName, attribute: 'Simultaneous-Use' } });
          await prisma.radgroupreply.createMany({
            data: [
              { groupname: newGroupName, attribute: 'Mikrotik-Group', op: ':=', value: newMikrotikProfileName },
              { groupname: newGroupName, attribute: 'Mikrotik-Rate-Limit', op: ':=', value: rateLimit },
            ],
          });
          if (!profile.sharedUser) {
            await prisma.radgroupcheck.create({
              data: { groupname: newGroupName, attribute: 'Simultaneous-Use', op: ':=', value: '1' },
            });
          }
          await prisma.pppoeProfile.update({
            where: { id },
            data: { syncedToRadius: true, lastSyncAt: new Date() },
          });

          // Apply rate limit change to active sessions
          if (parsedFromRateLimit || bodyRateLimit) {
            const usersWithProfile = await prisma.pppoeUser.findMany({
              where: { profileId: id },
              select: { username: true },
            });
            for (const user of usersWithProfile) {
              try {
                const activeSession = await prisma.radacct.findFirst({
                  where: { username: user.username, acctstoptime: null },
                  select: { acctsessionid: true, nasipaddress: true, framedipaddress: true },
                });
                if (!activeSession) continue;
                const routerRow = await prisma.router.findFirst({
                  where: { OR: [{ nasname: activeSession.nasipaddress ?? '' }, { ipAddress: activeSession.nasipaddress ?? '' }] },
                  select: { ipAddress: true, nasname: true, port: true, username: true, password: true, secret: true },
                }) || await prisma.router.findFirst({
                  where: { isActive: true },
                  select: { ipAddress: true, nasname: true, port: true, username: true, password: true, secret: true },
                });
                if (routerRow) {
                  await changePPPoERateLimit(
                    { ipAddress: routerRow.ipAddress, nasname: routerRow.nasname, port: routerRow.port, username: routerRow.username || '', password: routerRow.password || '', secret: routerRow.secret },
                    user.username,
                    rateLimit,
                    { acctSessionId: activeSession.acctsessionid || undefined, nasIpAddress: routerRow.ipAddress, framedIpAddress: activeSession.framedipaddress || undefined },
                    { allowDisconnect: true }
                  );
                }
              } catch (coaErr) {
                console.error(`[BG] CoA error for user ${user.username}:`, coaErr);
              }
            }
          }
        } catch (syncError) {
          console.error('[BG] RADIUS re-sync error (update):', syncError);
        }
      })();
    }

    // Invalidate profiles cache
    await invalidateKey(CACHE_KEYS.profiles);

    return NextResponse.json({ success: true, profile });
  } catch (error) {
    console.error('Update PPPoE profile error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE - Remove PPPoE profile
export async function DELETE(request: NextRequest) {
  try {
    const authCheck = await requirePermission('customers.delete');
    if (!authCheck.authorized) return authCheck.response;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Profile ID is required' }, { status: 400 });
    }

    const profile = await prisma.pppoeProfile.findUnique({ where: { id } });
    if (!profile) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    const userCount = await prisma.pppoeUser.count({
      where: { profileId: id },
    });

    if (userCount > 0) {
      return NextResponse.json(
        { error: `Cannot delete profile. ${userCount} user(s) are using this profile.` },
        { status: 400 }
      );
    }

    // Check if profile is referenced by any registration requests
    const regCount = await prisma.registrationRequest.count({
      where: { profileId: id },
    });

    if (regCount > 0) {
      return NextResponse.json(
        { error: `Cannot delete profile. ${regCount} registration request(s) are linked to this profile. Please process or delete those registrations first.` },
        { status: 400 }
      );
    }

    try {
      await prisma.radgroupreply.deleteMany({
        where: { groupname: profile.groupName },
      });
    } catch (syncError) {
      console.error('RADIUS cleanup error:', syncError);
    }

    await prisma.pppoeProfile.delete({ where: { id } });

    // Invalidate profiles cache
    await invalidateKey(CACHE_KEYS.profiles);

    return NextResponse.json({
      success: true,
      message: 'Profile deleted successfully',
    });
  } catch (error) {
    console.error('Delete PPPoE profile error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
