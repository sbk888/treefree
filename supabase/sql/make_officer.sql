-- Create the account in the app first, then change the email and run this
insert into users (auth_id, name, role)
select id, 'Demo Officer', 'sub_collector' from auth.users where email = 'officer@example.com'
on conflict (auth_id) do update set role = excluded.role, name = excluded.name;
