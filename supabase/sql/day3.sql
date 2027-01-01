-- Run once, after treeguard_schema.sql
alter table users add column auth_id uuid unique default auth.uid();

alter table users enable row level security;
alter table rules enable row level security;
alter table applications enable row level security;
alter table trees enable row level security;
alter table inspections enable row level security;
alter table history enable row level security;
alter table saplings enable row level security;
alter table photos enable row level security;

create function my_id() returns bigint language sql stable security definer set search_path = public
as $$ select id from users where auth_id = auth.uid() $$;

create policy own_user_read on users for select using (auth_id = auth.uid());
create policy own_user_add on users for insert with check (auth_id = auth.uid() and role = 'citizen');

create policy own_app_read on applications for select using (applicant_id = my_id());
create policy own_app_add on applications for insert
  with check (applicant_id = my_id() and status = 'submitted' and rule_id is null and land_type = 'unknown');

create policy own_trees on trees for all
  using (application_id in (select id from applications))
  with check (application_id in (select id from applications));
create policy own_photo_read on photos for select using (application_id in (select id from applications));
create policy own_photo_add on photos for insert
  with check (application_id in (select id from applications) and kind = 'application');

insert into storage.buckets (id, name, public) values ('photos', 'photos', false);
create policy own_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Saves user, application, tree and photo together: all succeed or none
create function submit_application(p_name text, p_survey text, p_species text, p_reason text,
  p_lat float8, p_lng float8, p_photo text) returns bigint language plpgsql security invoker as $$
declare app_id bigint;
begin
  insert into users (name, role) values (p_name, 'citizen') on conflict (auth_id) do nothing;
  insert into applications (applicant_id, survey_no, reason, location)
    values (my_id(), p_survey, p_reason, st_point(p_lng, p_lat)::geography) returning id into app_id;
  insert into trees (application_id, species) values (app_id, p_species);
  insert into photos (application_id, kind, file_url) values (app_id, 'application', p_photo);
  return app_id;
end $$;
