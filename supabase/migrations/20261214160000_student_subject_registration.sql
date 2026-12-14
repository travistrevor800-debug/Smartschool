-- Track the subjects each learner is registered to take.
-- Existing result records provide a safe backfill for historical enrolments.

create table if not exists public.student_subjects (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint student_subjects_student_subject_key unique (student_id, subject_id)
);

alter table public.student_subjects enable row level security;
grant select, insert, delete on public.student_subjects to authenticated;

drop policy if exists student_subjects_select on public.student_subjects;
create policy student_subjects_select on public.student_subjects
for select to authenticated
using (private.can_see_result(student_id, subject_id));

drop policy if exists student_subjects_manage_insert on public.student_subjects;
create policy student_subjects_manage_insert on public.student_subjects
for insert to authenticated
with check (private.can_manage_student_class(student_id));

drop policy if exists student_subjects_manage_delete on public.student_subjects;
create policy student_subjects_manage_delete on public.student_subjects
for delete to authenticated
using (private.can_manage_student_class(student_id));

insert into public.student_subjects (student_id, subject_id)
select distinct r.student_id, r.subject_id
from public.results r
on conflict (student_id, subject_id) do nothing;

create index if not exists student_subjects_subject_id_idx
on public.student_subjects(subject_id);
