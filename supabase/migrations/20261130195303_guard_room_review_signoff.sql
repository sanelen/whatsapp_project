-- Staff-only review versions and atomic confirmation. No receipt rows are changed by migration.
create or replace function public.payment_review_version(reference_id uuid)
returns text language sql stable security invoker set search_path = '' as $$
  select md5(jsonb_build_object(
    'reference', to_jsonb(r), 'period', to_jsonb(p), 'unit', to_jsonb(u),
    'receipts', (select jsonb_agg(to_jsonb(x) order by x.id) from public.payment_references x where x.unit_payment_period_id = p.id),
    'deposits', (select jsonb_agg(to_jsonb(d) order by d.id) from public.deposit_contributions d where d.payment_reference_id in (select id from public.payment_references where unit_payment_period_id = p.id) and d.reversed_at is null),
    'credits', (select jsonb_agg(to_jsonb(c) order by c.id) from public.unit_credits c where c.payment_reference_id in (select id from public.payment_references where unit_payment_period_id = p.id) and c.reversed_at is null),
    'applied', (select jsonb_agg(to_jsonb(a) order by a.id) from public.unit_credit_allocations a where a.target_period_id = p.id and a.reversed_at is null)
  )::text)
  from public.payment_references r
  join public.unit_payment_periods p on p.id = r.unit_payment_period_id
  join public.property_units u on u.id = r.unit_id and p.unit_id = u.id
  where r.id = reference_id;
$$;
revoke all on function public.payment_review_version(uuid) from public, anon, authenticated;
grant execute on function public.payment_review_version(uuid) to service_role;

create or replace function public.confirm_reviewed_payment(reference_id uuid, review_version text, staff_actor text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  receipt public.payment_references%rowtype;
  period public.unit_payment_periods%rowtype;
  unit public.property_units%rowtype;
  total_rent numeric;
  applied numeric;
  pending integer;
  next_status text;
begin
  if nullif(staff_actor, '') is null or review_version is null then raise exception 'A current staff review is required'; end if;
  select * into receipt from public.payment_references where id = reference_id;
  if not found or receipt.unit_payment_period_id is null or receipt.unit_id is null then raise exception 'Payment must be allocated before confirmation'; end if;
  select * into period from public.unit_payment_periods where id = receipt.unit_payment_period_id for update;
  perform id from public.payment_references where unit_payment_period_id = period.id order by id for update;
  select * into receipt from public.payment_references where id = reference_id for update;
  select * into unit from public.property_units where id = receipt.unit_id for update;
  if receipt.signed_off then raise exception 'Payment is already signed off. Refresh the review'; end if;
  if receipt.unit_payment_period_id is distinct from period.id or unit.id is distinct from period.unit_id
    or receipt.property_id is distinct from unit.property_id then raise exception 'Allocation changed. Refresh the review'; end if;
  if period.is_blocked or unit.is_blocked or unit.occupancy_status = 'vacant' or period.expected_amount <= 0 then
    raise exception 'This room is blocked or has no rent charge. Review its allocation first';
  end if;
  if public.payment_review_version(reference_id) is distinct from review_version then raise exception 'Payment or allocation changed. Refresh the review before confirming'; end if;
  select coalesce(sum(amount),0) into applied from public.unit_credit_allocations
    where target_period_id = period.id and destination in ('arrears','advance') and reversed_at is null;
  select coalesce(sum(greatest(0, r.amount
    - coalesce((select sum(d.amount) from public.deposit_contributions d where d.payment_reference_id=r.id and d.reversed_at is null),0)
    - coalesce((select sum(c.amount) from public.unit_credits c where c.payment_reference_id=r.id and c.reversed_at is null),0))),0) + applied
    into total_rent from public.payment_references r where r.unit_payment_period_id=period.id;
  if total_rent > period.expected_amount + 0.001 then raise exception 'Excess payment needs allocation review before confirmation'; end if;
  update public.payment_references set signed_off=true, signed_off_at=now(), signed_off_by=staff_actor where id=reference_id;
  select count(*) into pending from public.payment_references where unit_payment_period_id=period.id and not signed_off;
  next_status := case when abs(total_rent-period.expected_amount)<0.001 then case when pending=0 then 'paid' else 'unpaid' end
    when total_rent>0 then 'partial'
    when period.due_date < (now() at time zone 'Africa/Johannesburg')::date then 'overdue' else 'unpaid' end;
  update public.unit_payment_periods set status=next_status where id=period.id;
  insert into public.payment_match_events(organization_id,property_id,unit_id,unit_payment_period_id,payment_reference_id,event_type,actor,reference_text,amount,expected_amount,previous_status,new_status)
    values(receipt.organization_id,receipt.property_id,receipt.unit_id,period.id,receipt.id,'signed_off',staff_actor,receipt.reference,receipt.amount,period.expected_amount,period.status,next_status);
  return jsonb_build_object('signedOff',true,'persistedStatus',next_status);
end;
$$;
revoke all on function public.confirm_reviewed_payment(uuid,text,text) from public, anon, authenticated;
grant execute on function public.confirm_reviewed_payment(uuid,text,text) to service_role;
