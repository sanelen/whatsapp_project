'use client';

import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { sourceCheckState } from '@/lib/bank-import-automation';
import Link from 'next/link';
import type { ReconciliationRunView } from '@/lib/bank-import-reconciliation';

function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat('en-ZA', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Johannesburg',
  }).format(new Date(value));
}

export function ReconciliationControl({ initialRun, scheduledRun }: { initialRun: ReconciliationRunView | null; scheduledRun?: ReconciliationRunView | null }) {
  const [run, setRun] = useState(initialRun);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sourceRun = run ?? scheduledRun ?? null;

  async function checkNow() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/monthly-payments/import/reconcile', { method: 'POST' });
      const payload = (await response.json()) as { success?: boolean; queued?: boolean; run?: ReconciliationRunView; error?: string };
      if (!response.ok || !payload.success) throw new Error(payload.error || 'Reconciliation failed');
      if (payload.run) {
        setRun(payload.run);
        return;
      }
      if (!payload.queued) throw new Error('Reconciliation did not start');

      const previousRunId = run?.id ?? null;
      for (let attempt = 0; attempt < 120; attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 3000));
        const statusResponse = await fetch('/api/monthly-payments/import/reconcile?status=true', { cache: 'no-store' });
        const statusPayload = (await statusResponse.json()) as { success?: boolean; data?: ReconciliationRunView; error?: string };
        if (!statusResponse.ok || !statusPayload.success) {
          throw new Error(statusPayload.error || 'Failed to read reconciliation status');
        }
        if (!statusPayload.data || statusPayload.data.id === previousRunId) continue;
        setRun(statusPayload.data);
        if (statusPayload.data.status !== 'running') return;
      }
      throw new Error('Reconciliation is still running. Refresh this page to check its latest status.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Reconciliation failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 rounded-[12px] border border-sky-200 bg-sky-50/70 p-3.5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.08em] text-sky-800">
            <RefreshCw size={14} className={busy ? 'animate-spin' : ''} /> Daily source check
          </p>
          {run ? (
            <p className="mt-1 text-[12px] text-slate-700">
              Last run {formatTimestamp(run.startedAt)} · <span className="font-bold">{run.status}</span>
              {run.summary.comparisonReady
                ? ` · ${run.summary.missingFromDestination} source files missing from the destination inbox`
                : ' · connected business inbox and archive'}
            </p>
          ) : (
            <p className="mt-1 text-[12px] text-slate-700">No reconciliation run has been recorded yet.</p>
          )}
        </div>
        <button type="button" disabled={busy} onClick={checkNow} className="h-9 rounded-[9px] bg-slate-950 px-3.5 text-[11.5px] font-bold text-white disabled:cursor-wait disabled:opacity-60">
          {busy ? 'Checking…' : 'Check now'}
        </button>
      </div>
      <div className="mt-3 text-sm text-slate-700" role="status">
        <p>Automatic Gmail + Drive check: daily 07:00 and 15:00 SAST (start may vary within the hour). A clean manual check satisfies its current slot. Imports continue when this page is closed. Financial sign-off stays manual.</p>
        <p className="mt-1 font-semibold">Latest source status: {sourceCheckState(sourceRun ?? null).replaceAll('_', ' ')}{sourceRun ? ` · ${formatTimestamp(sourceRun.startedAt)}` : ''}</p>
        {sourceRun?.summary.currentCycle && <p>Current cycle exceptions: {sourceRun.summary.currentCycle.failedOrPendingFiles} files · {sourceRun.summary.currentCycle.entriesMissingPaymentReference} receipts missing. Historical/global file backlog: {sourceRun.summary.failedOrPendingFiles}.</p>}
        {sourceRun?.summary.managementAlert && <p>Management briefing: {sourceRun.summary.managementAlert.state === 'sent' ? 'provider accepted (delivery tracked separately)' : sourceRun.summary.managementAlert.state.replaceAll('_', ' ')}.</p>}
        <Link className="mt-1 inline-block font-semibold text-sky-800 underline" href={`/monthly-payments/follow-up?period=${sourceRun?.summary.currentCycle?.period ?? ''}&filter=pending`}>Review payments awaiting sign-off</Link>
      </div>
      {error || run?.errorMessage ? (
        <p className="mt-2 rounded-[8px] border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-800">
          {error || run?.errorMessage}
        </p>
      ) : null}
    </div>
  );
}
