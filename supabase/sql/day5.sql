-- DEMO rules: all confirmed = false until the department verifies them. Safe to run again.
update applications set rule_id = null;
delete from rules;
insert into rules (land_type, species, outcome, route_to, source) values
('private_patta','Teak','permission','Forest Department','Draft: TN Forest Act s.40-G'),
('private_patta','Sandalwood','permission','Forest Department','Draft: TN Forest Act s.40-G'),
('private_patta','Blackwood','permission','Forest Department','Draft: TN Forest Act s.40-G'),
('private_patta','Ebony','permission','Forest Department','Draft: TN Forest Act s.40-G'),
('private_patta','Rosewood','intimation','Forest Department','Unverified team notes; restrictions may apply'),
('private_patta','Red sanders','intimation','Forest Department','Unverified team notes; restrictions may apply'),
('private_patta','Silver oak','intimation','Forest Department','Unverified team notes: 15 days notice'),
('private_patta','Other','none',null,'Unverified team notes'),
('panchayat_road',null,'permission','Panchayat, then Sub-Collector (RDO)','Draft: for dangerous live trees, Panchayat rules 2001'),
('notified_hill',null,'permission','District Committee (Collector)','Draft: Hill Areas (Preservation of Trees) Act 1955');

create or replace function check_rule(p_app bigint, p_land text)
returns table (outcome text, route_to text, source text, confirmed boolean)
language plpgsql security definer set search_path = public as $$
declare r rules; sp text;
begin
  if not is_officer() then raise exception 'Officers only'; end if;
  select t.species into sp from trees t where t.application_id = p_app limit 1;
  select * into r from rules x
    where x.land_type = p_land and (x.species is null or x.species = sp) limit 1;
  update applications a set land_type = p_land, rule_id = r.id where a.id = p_app;
  insert into history (application_id, user_id, action, remarks)
    values (p_app, my_id(), 'rule_check', p_land || ': ' || coalesce(r.outcome, 'officer_check'));
  return query select coalesce(r.outcome, 'officer_check'), r.route_to,
    coalesce(r.source, 'No rule for this case'), coalesce(r.confirmed, false);
end $$;
