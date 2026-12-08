import type {LeaseDraft} from '@/lib/lease-generator';
export function tenantFullName(draft:LeaseDraft){return [draft.tenantName,draft.tenantSurname].filter(Boolean).join(' ').trim();}
