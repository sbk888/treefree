-- DEMO zones: made-up rectangles, NOT real boundaries. Run once.
create table zones (
  id bigint generated always as identity primary key,
  name text not null,
  land_type text not null,
  area geometry(polygon, 4326) not null
);
alter table zones enable row level security;
create policy zones_read on zones for select to authenticated using (true);

insert into zones (name, land_type, area) values
('Sample hill area', 'notified_hill', st_makeenvelope(77.36, 8.26, 77.46, 8.36, 4326)),
('Sample patta area', 'private_patta', st_makeenvelope(77.28, 8.225, 77.34, 8.26, 4326)),
('Sample panchayat road area', 'panchayat_road', st_makeenvelope(77.28, 8.20, 77.34, 8.22, 4326));

create function suggest_land(p_app bigint) returns table (land_type text, name text)
language sql stable security invoker as $$
  select z.land_type, z.name from applications a
  join zones z on st_intersects(z.area, a.location::geometry)
  where a.id = p_app
$$;

create function zone_shapes() returns table (name text, shape json)
language sql stable security invoker as $$
  select z.name, st_asgeojson(z.area)::json from zones z
$$;
