import { NextRequest, NextResponse } from 'next/server';
import { getApiUser } from '@/lib/auth/dal';
import { readPropertyUnitsTable } from '@/lib/monthly-payments';
export async function GET(request: NextRequest) {
  if (!await getApiUser()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const property = request.nextUrl.searchParams.get('property') ?? '';
  const period = request.nextUrl.searchParams.get('period') ?? '';
  const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' };
  if (!/^[a-f0-9-]{36}$/i.test(property) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return NextResponse.json({ error: 'Building and billing month are required' }, { status: 400, headers });
  try { return NextResponse.json({ data: await readPropertyUnitsTable(property, period) }, { headers }); }
  catch { return NextResponse.json({ error: 'Room review could not be loaded. Please retry.' }, { status: 503, headers }); }
}
