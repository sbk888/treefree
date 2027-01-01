# TreeGuard (KKH-42)
Tree-cutting permission and sapling survival tracking. Prototype with demo data.

## Run
1. `npm install`
2. Copy `.env.example` to `.env` and add your Supabase URL and anon (publishable) key
3. `npm run dev`

## Database (new Supabase project only)
Run each script in `supabase/sql` once, in this order:
treeguard_schema, day3, day4, day5, day6, day8, day9, day11, day13, day14_roles, day15, day16.

`make_officer.sql` is run only after creating an officer account. Edit the email first.
Use role `forest` for a forest officer and `sub_collector` for the Sub-Collector.

## AI
Deploy `supabase/functions/identify` and add the `PLANTNET_KEY` secret.

## Limits
Draft rules and sample zones are not official.
