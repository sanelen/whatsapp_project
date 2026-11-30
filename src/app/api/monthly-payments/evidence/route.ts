import { NextRequest, NextResponse } from 'next/server';
import { getApiUser } from '@/lib/auth/dal';
import { EvidenceError, paymentEvidenceBytes, paymentEvidenceMetadata } from '@/lib/payment-evidence';
export const runtime = 'nodejs';
export const maxDuration = 60;
const privateHeaders = { 'Cache-Control': 'private, no-store', 'Vary': 'Cookie', 'X-Content-Type-Options': 'nosniff' };
export async function GET(request: NextRequest) {
  // Ordinary approved staff only; deployment-check credentials cannot export bank documents.
  if (!await getApiUser()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: privateHeaders });
  const id = request.nextUrl.searchParams.get('referenceId') ?? '';
  const mode = request.nextUrl.searchParams.get('mode') ?? 'metadata';
  if (!/^[a-f0-9-]{36}$/i.test(id) || !['metadata', 'preview', 'page', 'original'].includes(mode)) {
    return NextResponse.json({ error: 'Valid payment reference and evidence mode required' }, { status: 400, headers: privateHeaders });
  }
  try {
    if (mode === 'metadata') return NextResponse.json({ data: await paymentEvidenceMetadata(id) }, { headers: privateHeaders });
    const bytes = await paymentEvidenceBytes(id, mode as 'preview' | 'page' | 'original', request.nextUrl.searchParams.get('temporary') === 'true');
    return new NextResponse(new Uint8Array(bytes), { headers: { ...privateHeaders,
      'Content-Type': mode === 'original' ? 'application/pdf' : 'image/webp',
      'Content-Disposition': `inline; filename="payment-evidence.${mode === 'original' ? 'pdf' : 'webp'}"`,
      'Content-Security-Policy': "frame-ancestors 'self'", 'X-Frame-Options': 'SAMEORIGIN',
    } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof EvidenceError ? error.message : 'Evidence could not be loaded. Retry or review its source.' },
      { status: error instanceof EvidenceError ? error.status : 503, headers: privateHeaders });
  }
}
