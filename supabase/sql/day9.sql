-- Run once, after day8.sql. The 90-day period is a demo assumption.
create function sapling_visit(p_id bigint, p_action text, p_date date, p_path text, p_hash text, p_lat float8, p_lng float8)
returns float8 language plpgsql security definer set search_path = public as $$
declare s saplings; last_date date; dist float8;
begin
  if not is_officer() then raise exception 'Officers only'; end if;
  if p_action is null or p_action not in ('plant','alive','dead','verify') then raise exception 'Unknown action'; end if;
  if p_date is null then raise exception 'Choose the visit date'; end if;
  if split_part(p_path, '/', 1) is distinct from auth.uid()::text then raise exception 'Invalid file'; end if;
  select * into s from saplings where id = p_id for update;
  if s.id is null then raise exception 'Sapling not found'; end if;
  select max(taken_at)::date into last_date from photos where sapling_id = p_id;
  if p_date < last_date then raise exception 'Date is before the last visit'; end if;

  if p_action = 'plant' then
    if s.status not in ('due','dead') then raise exception 'Already planted'; end if;
    update saplings set status = 'planted', planted_on = p_date, location = st_point(p_lng, p_lat)::geography where id = p_id;
  else
    if s.status not in ('planted','alive') then raise exception 'Plant the sapling first'; end if;
    dist := st_distance(s.location, st_point(p_lng, p_lat)::geography);
    if p_action = 'verify' then
      if s.status <> 'alive' then raise exception 'Record an alive visit first'; end if;
      if p_date - s.planted_on < 90 then raise exception 'Verify only 90 days after planting'; end if;
      update saplings set status = 'verified' where id = p_id;
    else
      update saplings set status = p_action where id = p_id;
    end if;
  end if;

  insert into photos (application_id, sapling_id, kind, file_url, image_hash, location, taken_at)
    values (s.application_id, p_id, 'sapling', p_path, p_hash, st_point(p_lng, p_lat)::geography, p_date);
  insert into history (application_id, user_id, action, remarks)
    values (s.application_id, my_id(), 'sapling', 'Sapling ' || p_id || ': ' || p_action || ' on ' || p_date);

  if not exists (select 1 from saplings where application_id = s.application_id and status <> 'verified') then
    update applications set status = 'closed' where id = s.application_id;
  end if;
  return dist;
end $$;
