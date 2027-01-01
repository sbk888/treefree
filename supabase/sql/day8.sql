-- Run once, after day6.sql
create policy officer_saplings on saplings for select using (is_officer());
create policy own_saplings on saplings for select using (
  application_id in (select id from applications where applicant_id = my_id()));

create function add_removal_photo(p_app bigint, p_kind text, p_path text, p_hash text, p_lat float8, p_lng float8)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_officer() then raise exception 'Officers only'; end if;
  if p_kind is null or p_kind not in ('before','after') then raise exception 'Unknown photo type'; end if;
  if split_part(p_path, '/', 1) is distinct from auth.uid()::text then raise exception 'Invalid file'; end if;
  perform 1 from applications where id = p_app and status = 'approved' for update;
  if not found then raise exception 'Case must be approved and removal not yet verified'; end if;
  insert into photos (application_id, kind, file_url, image_hash, location, taken_at)
    values (p_app, p_kind, p_path, p_hash, st_point(p_lng, p_lat)::geography, now());
end $$;

create function verify_removal(p_app bigint, p_count int, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_officer() then raise exception 'Officers only'; end if;
  if p_count is null or p_count < 1 or p_count > 100 then raise exception 'Enter 1 to 100 saplings'; end if;
  perform 1 from applications where id = p_app and status = 'approved' for update;
  if not found then raise exception 'Case is not awaiting removal verification'; end if;
  if (select count(distinct kind) from photos where application_id = p_app and kind in ('before','after')) < 2
  then raise exception 'Add both before and after photos'; end if;
  update applications set status = 'removed' where id = p_app;
  insert into saplings (application_id) select p_app from generate_series(1, p_count);
  insert into history (application_id, user_id, action, remarks) values (p_app, my_id(), 'removal', p_note);
end $$;
