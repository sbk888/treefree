-- Run once, after day3.sql
create function is_officer() returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from users where auth_id = auth.uid() and role <> 'citizen') $$;

create policy officer_users on users for select using (is_officer());
create policy officer_apps on applications for select using (is_officer());

-- Officers may read trees and photos; only the applicant may add them
drop policy own_trees on trees;
drop policy own_photo_add on photos;
create policy tree_read on trees for select using (application_id in (select id from applications));
create policy tree_add on trees for insert
  with check (application_id in (select id from applications where applicant_id = my_id()));
create policy own_photo_add on photos for insert
  with check (application_id in (select id from applications where applicant_id = my_id()) and kind = 'application');

create policy officer_files on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.is_officer());

-- 15 days is a demo assumption, not a legal time limit
alter table applications alter column due_at set default now() + interval '15 days';
update applications set due_at = created_at + interval '15 days' where due_at is null;

create function officer_cases() returns table (
  id bigint, applicant text, survey_no text, species text, reason text,
  status text, due_at timestamptz, lat float8, lng float8, photo text
) language sql stable security invoker as $$
  select a.id, u.name, a.survey_no, t.species, a.reason, a.status, a.due_at,
         st_y(a.location::geometry), st_x(a.location::geometry), p.file_url
  from applications a
  join users u on u.id = a.applicant_id
  left join trees t on t.application_id = a.id
  left join photos p on p.application_id = a.id and p.kind = 'application'
  where is_officer()
  order by a.due_at
$$;
