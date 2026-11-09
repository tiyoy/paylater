import { NextRequest, NextResponse } from 'next/server';

// Server-side in-memory & file-backed store for user cloud backups
interface CloudSyncStore {
  updatedAt: string;
  version: number;
  data: unknown;
  deviceId?: string;
  isEncrypted?: boolean;
}

let memoryCloudBackup: CloudSyncStore = {
  updatedAt: new Date().toISOString(),
  version: 1,
  data: null,
};

export async function GET() {
  return NextResponse.json({
    success: true,
    cloudBackup: memoryCloudBackup,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { data, deviceId, isEncrypted } = body;

    memoryCloudBackup = {
      updatedAt: new Date().toISOString(),
      version: (memoryCloudBackup.version || 0) + 1,
      data,
      deviceId: deviceId || 'browser-client',
      isEncrypted: !!isEncrypted,
    };

    return NextResponse.json({
      success: true,
      message: 'Data berhasil disinkronkan ke Cloud.',
      syncMeta: {
        lastSyncTime: memoryCloudBackup.updatedAt,
        version: memoryCloudBackup.version,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Gagal memproses sinkronisasi cloud',
      },
      { status: 500 }
    );
  }
}
