import { NextRequest,NextResponse } from 'next/server';
import { start } from 'workflow/api';
import { getApiUser } from '@/lib/auth/dal';
import { bankEvidenceMaintenanceWorkflow } from '@/workflows/bank-evidence-maintenance';
export const maxDuration=60;
export async function GET(request:NextRequest) {
  const secret=process.env.BANK_IMPORT_CRON_SECRET?.trim()||process.env.CRON_SECRET?.trim();
  const cron=Boolean(secret&&request.headers.get('authorization')===`Bearer ${secret}`);
  if(!cron&&!await getApiUser()) return NextResponse.json({error:'Unauthorized'},{status:401});
  const run=await start(bankEvidenceMaintenanceWorkflow,[]);
  return NextResponse.json({queued:true,workflowRunId:run.runId},{status:202,headers:{'Cache-Control':'private, no-store'}});
}
