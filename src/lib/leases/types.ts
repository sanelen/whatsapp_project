import type { LeaseDraft } from '../lease-generator';
export type Point = [number, number];
export type Ink = Point[][];
export type Signature = { name: string; idNumber?: string; ink: Ink; at: string; consent: string; actor: string; documentHash: string };
export type Agreement = {
  id: string; tenancyId: string; version: number; draft: LeaseDraft; reference: string;
  presentationVersion?: 2;
  sourceAgreementId?: string;
  amendmentNotes?: string;
  html: string; documentHash: string; createdAt: string; createdBy: string;
  status: 'Awaiting tenant' | 'Awaiting Hamba' | 'Completed';
  tenant?: Signature; hamba?: Signature;
  link?: { hash: string; expiresAt: string; revoked: boolean; durationHours?: number };
  archive: { status: 'Not connected'; attempts: number; lastAttempt?: string; error: string; filename?: string; folder: string };
};
export const TENANT_CONSENT = 'I have read the full frozen agreement, agree to its terms and consent to signing this version electronically.';
export const HAMBA_CONSENT = 'I have reviewed this exact tenant-signed agreement and confirm I am authorised to sign this version for Hamba Trading.';

export type EndedTenancy={tenancyId:string;endedAt:string;endedBy:string};
