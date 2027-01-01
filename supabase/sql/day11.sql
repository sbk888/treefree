-- Run once
create function confirm_species(p_app bigint, p_species text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_officer() then raise exception 'Officers only'; end if;
  if p_species is null or p_species not in ('Teak','Rosewood','Blackwood','Ebony','Sandalwood','Red sanders','Silver oak','Other','Not sure')
  then raise exception 'Unknown species'; end if;
  update applications set land_type = 'unknown', rule_id = null
    where id = p_app and status in ('submitted','inspection','review');
  if not found then raise exception 'Case is not open'; end if;
  update trees set species = p_species where application_id = p_app;
  insert into history (application_id, user_id, action, remarks)
    values (p_app, my_id(), 'species_confirmed', p_species);
end $$;
