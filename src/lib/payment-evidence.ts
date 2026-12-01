import 'server-only';
import { createHash } from 'node:crypto';
import { getSupabaseAdmin } from './supabase';
import { evidencePreviewKey } from './room-review';
import type { PreviewImages } from './pdf-preview';
import { previewExpired } from './evidence-lifecycle';

export class EvidenceError extends Error {
  constructor(message: string, public status = 404) { super(message); }
}
const fileColumns = 'id,file_name,mime_type,file_size_bytes,file_sha256,storage_path,drive_file_id,raw_metadata,bank_import_messages!inner(gmail_message_id,mailbox_id,bank_import_mailboxes!inner(organization_id))';
type EvidenceFile = { id: string; file_name: string; mime_type: string; file_size_bytes: number; file_sha256: string; storage_path: string | null; drive_file_id: string | null; raw_metadata: Record<string, unknown>; bank_import_messages: { gmail_message_id: string; mailbox_id: string; bank_import_mailboxes: { organization_id: string } } };

/** The approved-staff server boundary resolves IDs; callers never supply a storage path or Drive URL. */
export async function resolvePaymentEvidence(referenceId: string) {
  const admin = getSupabaseAdmin();
  const { data: reference, error } = await admin.from('payment_references')
    .select('id,organization_id,property_id,unit_id,unit_payment_period_id,bank_import_entry_id,reference,amount,signed_off,signed_off_at,signed_off_by')
    .eq('id', referenceId).maybeSingle();
  if (error) throw new EvidenceError('Could not load payment evidence', 503);
  if (!reference) throw new EvidenceError('Payment not found');
  if (!reference.bank_import_entry_id) return { reference, file: null, page: 1, accountSuffix: null };
  const { data: entry, error: entryError } = await admin.from('bank_import_entries')
    .select('id,organization_id,file_id,source_page,destination_account_suffix').eq('id', reference.bank_import_entry_id).maybeSingle();
  if (entryError) throw new EvidenceError('Could not load payment source', 503);
  if (!entry || entry.organization_id !== reference.organization_id) throw new EvidenceError('Payment source is not available');
  const { data: original, error: fileError } = await admin.from('bank_import_files').select(fileColumns).eq('id', entry.file_id).maybeSingle();
  if (fileError) throw new EvidenceError('Could not load source file', 503);
  let file = original as unknown as EvidenceFile | null;
  // Canonical overlap links can supply a PDF where the first source was CSV. Never infer from a filename.
  if (!file || file.mime_type !== 'application/pdf') {
    const alternate = await admin.from('bank_import_files').select(fileColumns)
      .contains('raw_metadata', { canonicalEntryIds: [entry.id] }).eq('mime_type', 'application/pdf').order('created_at').limit(20);
    if (alternate.error) throw new EvidenceError('Could not load linked evidence', 503);
    file = (alternate.data as unknown as EvidenceFile[]).find(item => item.bank_import_messages.bank_import_mailboxes.organization_id === reference.organization_id) ?? file;
  }
  if (file && file.bank_import_messages.bank_import_mailboxes.organization_id !== reference.organization_id) throw new EvidenceError('Payment source is not available');
  return { reference, file, page: file?.id === entry.file_id ? Math.max(1, entry.source_page || 1) : 1, accountSuffix: entry.destination_account_suffix };
}

export async function paymentEvidenceMetadata(referenceId: string) {
  const admin = getSupabaseAdmin();
  const before = await admin.rpc('payment_review_version', { reference_id: referenceId });
  if (before.error) throw new EvidenceError('Payment review could not be refreshed. Try again.', 503);
  const [source, deposits, credits] = await Promise.all([
    resolvePaymentEvidence(referenceId),
    admin.from('deposit_contributions').select('amount').eq('payment_reference_id', referenceId).is('reversed_at', null),
    admin.from('unit_credits').select('amount').eq('payment_reference_id', referenceId).is('reversed_at', null),
  ]);
  const { reference, file } = source;
  if (deposits.error || credits.error) throw new EvidenceError('Payment allocation could not be loaded', 503);
  const deposit = (deposits.data ?? []).reduce((total, item) => total + Number(item.amount), 0);
  const credit = (credits.data ?? []).reduce((total, item) => total + Number(item.amount), 0);
  const needsVersion = reference.unit_payment_period_id && reference.unit_id && !reference.signed_off;
  const [after, expiresAt] = await Promise.all([
    needsVersion ? admin.rpc('payment_review_version', { reference_id: reference.id }) : Promise.resolve(null),
    file ? evidenceExpiry(file.id) : Promise.resolve(null),
  ]);
  if (after?.error) throw new EvidenceError('Payment review could not be refreshed. Try again.', 503);
  if (after && after.data !== before.data) throw new EvidenceError('Payment changed while loading. Refresh the review.', 409);
  const reviewVersion: string | null = after?.data ?? null;
  return {
    amount: Number(reference.amount), reference: reference.reference, allocation: { rent: Math.max(0, Number(reference.amount) - deposit - credit), deposit, credit },
    referenceId: reference.id, propertyId: reference.property_id, unitId: reference.unit_id, periodId: reference.unit_payment_period_id,
    signedOff: reference.signed_off, signedOffAt: reference.signed_off_at, signedOffBy: reference.signed_off_by,
    reviewVersion, accountSuffix: source.accountSuffix,
    file: file ? { id: file.id, name: file.file_name, isPdf: file.mime_type === 'application/pdf',
      page: source.page, sourceMessageId: file.bank_import_messages.gmail_message_id,
      archived: Boolean(file.drive_file_id), sha256: file.file_sha256, bytes: file.file_size_bytes, expiresAt, previewExpired: previewExpired(expiresAt) } : null,
  };
}
export type PaymentEvidenceMetadata = Awaited<ReturnType<typeof paymentEvidenceMetadata>>;

async function originalBytes(source: Awaited<ReturnType<typeof resolvePaymentEvidence>>) {
  const { file, reference } = source;
  if (!file || file.mime_type !== 'application/pdf') throw new EvidenceError('No original PDF is linked to this payment');
  if (file.file_size_bytes > 20 * 1024 * 1024) throw new EvidenceError('This document is too large for the inline viewer', 422);
  let bytes: Buffer | null = null;
  if (file.storage_path) {
    const stored = await getSupabaseAdmin().storage.from('uploads').download(file.storage_path);
    if (stored.data) bytes = Buffer.from(await stored.data.arrayBuffer());
  }
  if (!bytes && file.drive_file_id) {
    const { downloadArchivedBankEvidence } = await import('./bank-import');
    bytes = await downloadArchivedBankEvidence(file.drive_file_id, reference.organization_id);
  }
  if (!bytes) throw new EvidenceError('The original PDF is unavailable. Its source link is retained.');
  if (bytes.length > 20 * 1024 * 1024 || createHash('sha256').update(bytes).digest('hex') !== file.file_sha256) {
    throw new EvidenceError('Original evidence integrity check failed', 409);
  }
  return bytes;
}
async function evidenceExpiry(fileId:string): Promise<string> {
  const result=await getSupabaseAdmin().rpc('bank_evidence_expiry',{source_file_id:fileId});
  if(result.error||!result.data) throw new EvidenceError('Image retention could not be checked',503);
  return result.data;
}
const rendering = new Map<string, Promise<PreviewImages>>();
export async function paymentEvidenceBytes(referenceId: string, mode: 'preview' | 'page' | 'original', temporary = false) {
  const source = await resolvePaymentEvidence(referenceId);
  if (!source.file || source.file.mime_type !== 'application/pdf') throw new EvidenceError('No original PDF is linked to this payment');
  if (mode === 'original') return originalBytes(source);
  const expiresAt=await evidenceExpiry(source.file.id);
  const expired=previewExpired(expiresAt);
  if(expired&&!temporary) throw new EvidenceError('The saved image expired after three months. Open the original or request a temporary image.',410);
  const variant=mode==='page'?'page':'detail';
  const key = evidencePreviewKey(source.reference.organization_id, source.file.file_sha256, source.page,variant);
  const bucket = getSupabaseAdmin().storage.from('uploads');
  if(!expired) {
    const cached = await bucket.download(key);
    if (cached.data) return Buffer.from(await cached.data.arrayBuffer());
  }
  const renderKey=evidencePreviewKey(source.reference.organization_id,source.file.file_sha256,source.page);
  let pending = rendering.get(renderKey);
  if (!pending) {
    pending = (async () => {
      const bytes = await originalBytes(source);
      const password = source.accountSuffix === '4079' ? process.env.BANK_STATEMENT_4079_PASSWORD : undefined;
      let images:PreviewImages;
      try { const { renderEvidencePreview } = await import('./pdf-preview'); images=await renderEvidencePreview(bytes,source.page,password); }
      catch { throw new EvidenceError('The source image is unavailable or incomplete. Open the original PDF to check this payment.',422); }
      // Recheck after rendering. Viewing/regeneration never resets the first-import expiry.
      if(!previewExpired(expiresAt)) {
        for(const variant of ['detail','page'] as const) {
          const saved=await bucket.upload(evidencePreviewKey(source.reference.organization_id,source.file!.file_sha256,source.page,variant),images[variant],{contentType:'image/webp',cacheControl:'0',upsert:false});
          if(saved.error&&!/already exists|duplicate/i.test(saved.error.message)) throw new EvidenceError('Could not save source image. Retry or open the original.',503);
        }
      }
      return images;
    })().finally(() => rendering.delete(renderKey));
    rendering.set(renderKey, pending);
  }
  return (await pending)[variant];
}
