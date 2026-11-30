create table public.bank_evidence_previews (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  file_id uuid not null references public.bank_import_files(id),
  reference_id uuid not null references public.payment_references(id),
  file_sha256 text not null check(file_sha256 ~ '^[a-f0-9]{64}$'),
  page integer not null check(page between 1 and 500),
  version integer not null default 2 check(version=2),
  imported_at timestamptz not null,
  expires_at timestamptz not null,
  status text not null default 'pending' check(status in ('pending','processing','ready','failed','expired')),
  attempts integer not null default 0,
  error text,
  updated_at timestamptz not null default now(),
  unique(organization_id,file_sha256,page,version)
);
alter table public.bank_evidence_previews enable row level security;
revoke all on public.bank_evidence_previews from anon, authenticated;
grant all on public.bank_evidence_previews to service_role;
create index bank_evidence_previews_queue on public.bank_evidence_previews(status,expires_at);

-- First durable import of these exact bytes in this organization is the immutable retention anchor.
create function public.bank_evidence_expiry(source_file_id uuid) returns timestamptz
language sql stable security invoker set search_path='' as $$
  select ((min(f.created_at) at time zone 'Africa/Johannesburg') + interval '3 months') at time zone 'Africa/Johannesburg'
  from public.bank_import_files source
  join public.bank_import_messages sm on sm.id=source.message_id
  join public.bank_import_mailboxes sb on sb.id=sm.mailbox_id
  join public.bank_import_files f on f.file_sha256=source.file_sha256
  join public.bank_import_messages m on m.id=f.message_id
  join public.bank_import_mailboxes b on b.id=m.mailbox_id and b.organization_id=sb.organization_id
  where source.id=source_file_id;
$$;

create function public.enqueue_bank_evidence_previews() returns integer
language plpgsql security invoker set search_path='' as $$
declare added integer;
begin
  insert into public.bank_evidence_previews(organization_id,file_id,reference_id,file_sha256,page,imported_at,expires_at)
  select distinct on(b.organization_id,f.file_sha256,coalesce(e.source_page,1))
    b.organization_id,f.id,r.id,f.file_sha256,coalesce(e.source_page,1),f.created_at,public.bank_evidence_expiry(f.id)
  from public.bank_import_files f
  join public.bank_import_messages m on m.id=f.message_id
  join public.bank_import_mailboxes b on b.id=m.mailbox_id
  join public.bank_import_entries e on e.file_id=f.id
  join public.payment_references r on r.bank_import_entry_id=e.id and r.organization_id=b.organization_id
  where f.mime_type='application/pdf' and f.drive_archived_at is not null
    and public.bank_evidence_expiry(f.id)>now() and coalesce(e.source_page,1) between 1 and 500
  order by b.organization_id,f.file_sha256,coalesce(e.source_page,1),f.created_at
  on conflict(organization_id,file_sha256,page,version) do nothing;
  get diagnostics added=row_count;
  update public.bank_evidence_previews set status='pending',updated_at=now()
    where expires_at>now() and attempts<3 and
      ((status='processing' and updated_at<now()-interval '20 minutes') or (status='failed' and updated_at<now()-interval '1 day'));
  update public.bank_evidence_previews set status='expired',updated_at=now() where expires_at<=now() and status<>'expired';
  return added;
end;
$$;

-- Return exact derivative names only. Storage API performs deletion; originals cannot match this allowlist.
create function public.expired_bank_evidence_objects() returns table(name text)
language sql stable security invoker set search_path='' as $$
  select distinct o.name from storage.objects o
  join public.bank_import_files f on f.file_sha256=split_part(o.name,'/',3)
  join public.bank_import_messages m on m.id=f.message_id
  join public.bank_import_mailboxes b on b.id=m.mailbox_id and b.organization_id::text=split_part(o.name,'/',2)
  where o.bucket_id='uploads'
    and o.name ~ '^bank-evidence-previews/[a-f0-9-]{36}/[a-f0-9]{64}/(v1-page-[1-9][0-9]*-960[.]png|v2-(detail|page)-[1-9][0-9]*-960[.]webp)$'
    and (split_part(o.name,'/',4) like 'v1-%' or public.bank_evidence_expiry(f.id)<=now())
  limit 100;
$$;
revoke all on function public.bank_evidence_expiry(uuid),public.enqueue_bank_evidence_previews(),public.expired_bank_evidence_objects() from public,anon,authenticated;
grant execute on function public.bank_evidence_expiry(uuid),public.enqueue_bank_evidence_previews(),public.expired_bank_evidence_objects() to service_role;
