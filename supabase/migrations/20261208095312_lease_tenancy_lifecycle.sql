-- Ending a lease tenancy never changes the rent ledger or room occupancy.
create table public.lease_signing_ended_tenancies (
 tenancy uuid primary key,
 ended_at timestamptz not null default now(),
 ended_by text not null
);
alter table public.lease_signing_ended_tenancies enable row level security;
revoke all on public.lease_signing_ended_tenancies from public,anon,authenticated;
grant select,insert,delete on public.lease_signing_ended_tenancies to service_role;

-- Serialise version creation and tenancy closure, including races between tabs.
create function public.lease_signing_create(p_record jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare t uuid := (p_record->>'tenancyId')::uuid; prior public.lease_signing_agreements;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(t::text,0));
 if exists(select 1 from public.lease_signing_ended_tenancies where tenancy=t) then return false; end if;
 select * into prior from public.lease_signing_agreements where tenancy=t order by version desc limit 1;
 if prior.id is null then
  if (p_record->>'version')::integer<>1 or p_record ? 'sourceAgreementId' then return false; end if;
 else
  if (p_record->>'version')::integer<>prior.version+1 or p_record->>'sourceAgreementId' is distinct from prior.id::text then return false; end if;
 end if;
 if p_record->>'status'<>'Awaiting tenant' or p_record ? 'tenant' or p_record ? 'hamba' then return false; end if;
 insert into public.lease_signing_agreements(id,tenancy,version,record)
 values((p_record->>'id')::uuid,t,(p_record->>'version')::integer,p_record);
 return true;
end $$;

create function public.lease_signing_end_tenancy(p_tenancy uuid,p_actor text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenancy::text,0));
 if not exists(select 1 from public.lease_signing_agreements where tenancy=p_tenancy) then return false; end if;
 insert into public.lease_signing_ended_tenancies(tenancy,ended_by) values(p_tenancy,p_actor) on conflict(tenancy) do nothing;
 update public.lease_signing_agreements set record=jsonb_set(record,'{link,revoked}','true'::jsonb)
 where tenancy=p_tenancy and record ? 'link';
 return true;
end $$;
revoke all on function public.lease_signing_create(jsonb),public.lease_signing_end_tenancy(uuid,text) from public,anon,authenticated;
grant execute on function public.lease_signing_create(jsonb),public.lease_signing_end_tenancy(uuid,text) to service_role;

-- Signature and link writes also fail closed after closure.
create or replace function public.lease_signing_commit(p_id uuid,p_expected jsonb,p_record jsonb,p_stage text default null,p_pdf text default null)
returns boolean language plpgsql security invoker set search_path='' as $$
declare current_record jsonb; tenancy_id uuid;
begin
 select tenancy into tenancy_id from public.lease_signing_agreements where id=p_id;
 if tenancy_id is null then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(tenancy_id::text,0));
 select record into current_record from public.lease_signing_agreements where id=p_id for update;
 if current_record is null or current_record<>p_expected then return false; end if;
 if exists(select 1 from public.lease_signing_ended_tenancies where tenancy=(current_record->>'tenancyId')::uuid) then return false; end if;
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
