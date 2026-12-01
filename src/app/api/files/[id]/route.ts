import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';

interface StoredFileRecord {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes?: number;
  size?: string;
  base64: string;
}

let cachedFiles: StoredFileRecord[] | null = null;
let cachedMtime = 0;

function loadStoredFiles(): StoredFileRecord[] {
  const runtimePath = path.join(process.cwd(), '.runtime_data', 'samko_files.json');
  const seedPath = path.join(process.cwd(), 'src', 'data', 'samko_files.json');
  const targetPath = fs.existsSync(runtimePath)
    ? runtimePath
    : fs.existsSync(seedPath)
      ? seedPath
      : null;

  if (!targetPath) return [];

  try {
    const stat = fs.statSync(targetPath);
    if (cachedFiles && stat.mtimeMs === cachedMtime) {
      return cachedFiles;
    }
    const parsed = JSON.parse(fs.readFileSync(targetPath, 'utf-8'));
    if (Array.isArray(parsed)) {
      cachedFiles = parsed;
      cachedMtime = stat.mtimeMs;
      return cachedFiles;
    }
  } catch (err) {
    console.warn('[api/files] Failed to load samko_files.json:', err);
  }
  return [];
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id || '').trim().toLowerCase();
  if (!decodedId) {
    return NextResponse.json({ success: false, error: 'Missing file ID' }, { status: 400 });
  }

  const files = loadStoredFiles();
  const fileRecord = files.find(
    (f) =>
      String(f.id || '').toLowerCase().trim() === decodedId ||
      String(f.name || '').toLowerCase().trim() === decodedId
  );

  if (!fileRecord || !fileRecord.base64) {
    return NextResponse.json({ success: false, error: 'File not found' }, { status: 404 });
  }

  const buffer = Buffer.from(String(fileRecord.base64), 'base64');
  const mimeType = String(fileRecord.mimeType || 'application/octet-stream');
  const fileName = String(fileRecord.name || decodedId).replace(/["\r\n]/g, '_');
  const forceDownload = req.nextUrl.searchParams.get('download') === '1';

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': mimeType,
      'Content-Length': String(buffer.byteLength),
      'Content-Disposition': `${forceDownload ? 'attachment' : 'inline'}; filename="${fileName}"`,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
