alter table public.assessments
  add column if not exists proctor_room_name text
  not null
  default ('smartschool-exam-' || replace(gen_random_uuid()::text, '-', ''));

create unique index if not exists assessments_proctor_room_name_uidx
  on public.assessments (proctor_room_name);

comment on column public.assessments.proctor_room_name is
  'Opaque Jitsi room name for consent-based live exam supervision. Access is gated by assessment RLS; use authenticated Jitsi JWT rooms for production.';

create table if not exists public.exam_proctor_consents (
  attempt_id uuid primary key references public.attempts(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  consent_granted boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.exam_proctor_consents enable row level security;
revoke all on public.exam_proctor_consents from public, anon;
grant select on public.exam_proctor_consents to authenticated;

drop policy if exists exam_proctor_consents_staff_select on public.exam_proctor_consents;
create policy exam_proctor_consents_staff_select
on public.exam_proctor_consents
for select
to authenticated
using (
  private.is_admin()
  or exists (
    select 1
    from public.attempts a
    join public.assessments e on e.id = a.assessment_id
    where a.id = exam_proctor_consents.attempt_id
      and private.can_access_class_subject(e.class_id, e.subject_id)
  )
);

create or replace function public.set_exam_proctor_consent(
  p_attempt uuid,
  p_granted boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  sid uuid;
  att public.attempts;
begin
  sid := private.my_student_id();
  if sid is null then
    raise exception 'student account required';
  end if;

  select * into att
  from public.attempts
  where id = p_attempt
    and student_id = sid
  for update;

  if not found then
    raise exception 'examination attempt not found';
  end if;

  if p_granted and (att.submitted_at is not null or now() > att.deadline_at) then
    raise exception 'camera and microphone consent is only available during an active examination';
  end if;

  insert into public.exam_proctor_consents(attempt_id, student_id, consent_granted, updated_at)
  values (p_attempt, sid, p_granted, now())
  on conflict (attempt_id) do update
  set consent_granted = excluded.consent_granted,
      updated_at = now()
  where public.exam_proctor_consents.student_id = sid;
end;
$$;

revoke all on function public.set_exam_proctor_consent(uuid, boolean) from public, anon;
grant execute on function public.set_exam_proctor_consent(uuid, boolean) to authenticated;
