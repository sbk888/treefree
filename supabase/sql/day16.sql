-- Run once
create function add_inspection_photo(p_app bigint, p_path text, p_lat float8, p_lng float8)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_officer() then raise exception 'Officers only'; end if;
  if split_part(p_path, '/', 1) is distinct from auth.uid()::text then raise exception 'Invalid file'; end if;
  perform 1 from applications where id = p_app and status in ('submitted','inspection','review');
  if not found then raise exception 'Case is not open'; end if;
  insert into photos (application_id, kind, file_url, location, taken_at)
    values (p_app, 'inspection', p_path, st_point(p_lng, p_lat)::geography, now());
end $$;

create function resubmit(p_app bigint, p_reason text, p_path text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if nullif(trim(p_reason), '') is null then raise exception 'Enter your clarification'; end if;
  update applications set status = 'submitted', reason = reason || ' | Clarification: ' || p_reason,
    due_at = now() + interval '15 days'
    where id = p_app and applicant_id = my_id() and status = 'returned';
  if not found then raise exception 'This application cannot be resubmitted'; end if;
  if p_path is not null then
    if split_part(p_path, '/', 1) is distinct from auth.uid()::text then raise exception 'Invalid file'; end if;
    update photos set file_url = p_path where application_id = p_app and kind = 'application';
  end if;
  insert into history (application_id, user_id, action, remarks) values (p_app, my_id(), 'resubmit', p_reason);
end $$;
