-- Dedicated signing records. Browser roles have no direct access.
create table public.lease_signing_agreements (
 id uuid primary key,
 tenancy uuid not null,
 version integer not null check (version > 0),
 record jsonb not null,
 created_at timestamptz not null default now(),
 token_hash text generated always as (record #>> '{link,hash}') stored,
 unique (tenancy,version),
 check (record->>'id'=id::text),
 check (record->>'tenancyId'=tenancy::text),
 check ((record->>'version')::integer=version)
);
create unique index lease_signing_token_hash on public.lease_signing_agreements(token_hash) where token_hash is not null;
create table public.lease_signing_artifacts (
 agreement uuid not null references public.lease_signing_agreements(id),
 stage text not null check (stage in ('tenant','completed')),
 pdf bytea not null,
 primary key (agreement,stage)
);
alter table public.lease_signing_agreements enable row level security;
alter table public.lease_signing_artifacts enable row level security;
revoke all on public.lease_signing_agreements, public.lease_signing_artifacts from public,anon,authenticated;
grant select,insert,update,delete on public.lease_signing_agreements, public.lease_signing_artifacts to service_role;
-- Compare-and-swap plus artifact insert is one transaction. An expiry or link
-- change during PDF rendering cannot commit a tenant signature.
create function public.lease_signing_commit(p_id uuid,p_expected jsonb,p_record jsonb,p_stage text default null,p_pdf text default null)
returns boolean language plpgsql security invoker set search_path='' as $$
declare current_record jsonb;
begin
 select record into current_record from public.lease_signing_agreements where id=p_id for update;
 if current_record is null or current_record<>p_expected then return false; end if;
 if (current_record - array['link','status','tenant','hamba','archive']) <> (p_record - array['link','status','tenant','hamba','archive']) then raise exception 'Immutable agreement'; end if;
 if current_record ? 'tenant' and current_record->'tenant' is distinct from p_record->'tenant' then raise exception 'Immutable tenant signature'; end if;
 if current_record ? 'hamba' and current_record->'hamba' is distinct from p_record->'hamba' then raise exception 'Immutable Hamba signature'; end if;
 if p_stage='tenant' then
  if current_record->>'status'<>'Awaiting tenant' or p_record->>'status'<>'Awaiting Hamba' or not(p_record ? 'tenant') then raise exception 'Invalid signing transition'; end if;
  if coalesce((current_record#>>'{link,revoked}')::boolean,true) or (current_record#>>'{link,expiresAt}')::timestamptz<=clock_timestamp() then return false; end if;
 elsif p_stage='completed' then
  if current_record->>'status'<>'Awaiting Hamba' or p_record->>'status'<>'Completed' or not(p_record ? 'hamba') then raise exception 'Invalid signing transition'; end if;
 elsif current_record->>'status' is distinct from p_record->>'status' or current_record->'tenant' is distinct from p_record->'tenant' or current_record->'hamba' is distinct from p_record->'hamba' then raise exception 'Signature requires PDF';
 end if;
 if p_stage is not null then
  if p_pdf is null or length(p_pdf)<100 then raise exception 'PDF required'; end if;
  insert into public.lease_signing_artifacts(agreement,stage,pdf) values(p_id,p_stage,decode(p_pdf,'base64'));
 end if;
 update public.lease_signing_agreements set record=p_record where id=p_id;
 return true;
end $$;
revoke all on function public.lease_signing_commit(uuid,jsonb,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.lease_signing_commit(uuid,jsonb,jsonb,text,text) to service_role;
