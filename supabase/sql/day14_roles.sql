-- Run once, after day6.sql
create function check_authority() returns trigger language plpgsql security definer set search_path = public as $$
declare route text; needed text; mine text;
begin
  if new.action not in ('approve','reject','acknowledge') then return new; end if;
  select r.route_to into route from applications a join rules r on r.id = a.rule_id where a.id = new.application_id;
  needed := case
    when route like 'Forest%' then 'forest'
    when route like 'District Committee%' then 'committee'
    when route like 'Panchayat%' then 'sub_collector'
  end;
  -- "no permission needed" cases have no authority, so any officer may acknowledge
  if needed is null then return new; end if;
  select role into mine from users where id = new.user_id;
  if mine is distinct from needed then
    raise exception 'Only the % role can decide this case. Your role: %', needed, mine;
  end if;
  return new;
end $$;

create trigger check_authority before insert on history
  for each row execute function check_authority();
