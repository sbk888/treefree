-- Run once, after day5.sql. Do not rerun day5.sql after making decisions.
create policy officer_rules on rules for select using (is_officer());
create policy officer_inspections on inspections for select using (is_officer());
create policy own_decisions on history for select using (
  action in ('approve','reject','return','acknowledge')
  and application_id in (select id from applications where applicant_id = my_id()));

create function add_inspection(p_app bigint, p_lat float8, p_lng float8, p_findings text, p_rec text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_officer() then raise exception 'Officers only'; end if;
  if nullif(trim(p_findings), '') is null then raise exception 'Enter the findings'; end if;
  update applications set status = 'review'
    where id = p_app and status in ('submitted','inspection','review');
  if not found then raise exception 'This case is not open for inspection'; end if;
  insert into inspections (application_id, officer_id, location, findings, recommendation)
    values (p_app, my_id(), st_point(p_lng, p_lat)::geography, p_findings, p_rec);
  insert into history (application_id, user_id, action, remarks) values (p_app, my_id(), 'inspection', p_findings);
end $$;

create function decide(p_app bigint, p_action text, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare a applications; o text;
begin
  if not is_officer() then raise exception 'Officers only'; end if;
  if nullif(trim(p_reason), '') is null then raise exception 'Enter a reason'; end if;
  if p_action not in ('approve','reject','return','acknowledge') or p_action is null then raise exception 'Unknown action'; end if;
  select * into a from applications where id = p_app for update;
  if a.id is null or a.status not in ('submitted','inspection','review') then raise exception 'This case is not open for a decision'; end if;
  select outcome into o from rules where id = a.rule_id;
  if p_action in ('approve','reject') then
    if o is distinct from 'permission' then raise exception 'Run the rule check first. Only permission cases can be approved or rejected'; end if;
    if not exists (select 1 from inspections where application_id = p_app) then raise exception 'Record an inspection first'; end if;
  end if;
  if p_action = 'acknowledge' and (o is null or o not in ('intimation','none')) then
    raise exception 'Only intimation or no-permission cases can be acknowledged'; end if;
  update applications set status = case p_action when 'approve' then 'approved' when 'reject' then 'rejected'
    when 'return' then 'returned' else 'closed' end where id = p_app;
  insert into history (application_id, user_id, action, remarks) values (p_app, my_id(), p_action, p_reason);
end $$;

create function lock_rule() returns trigger language plpgsql as $$
begin
  if old.status in ('approved','rejected','removed','closed')
     and (new.land_type, new.rule_id) is distinct from (old.land_type, old.rule_id)
  then raise exception 'Case already decided'; end if;
  return new;
end $$;
create trigger lock_rule before update on applications for each row execute function lock_rule();
