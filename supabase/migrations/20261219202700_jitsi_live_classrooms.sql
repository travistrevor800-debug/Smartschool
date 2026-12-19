alter table public.lessons
  add column if not exists live_room_name text
  not null
  default ('smartschool-' || replace(gen_random_uuid()::text, '-', ''));

create unique index if not exists lessons_live_room_name_uidx
  on public.lessons (live_room_name);

comment on column public.lessons.live_room_name is
  'Opaque Jitsi room identifier for the lesson live classroom. Access is gated by lesson RLS.';
