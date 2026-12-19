-- Issue narrowly scoped JaaS meeting access only to the active exam participant
-- or a staff member assigned to supervise the assessment.
create or replace function public.get_exam_proctor_access(
  p_assessment uuid,
  p_attempt uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  exam public.assessments;
  profile_row public.profiles;
  student_row public.students;
  is_moderator boolean := false;
  is_student boolean := false;
  display_label text;
begin
  if auth.uid() is null or not private.is_account_ready() then
    raise exception 'authenticated school account required';
  end if;

  select * into exam
  from public.assessments
  where id = p_assessment
  for share;

  if not found or exam.proctor_room_name is null then
    raise exception 'examination room not found';
  end if;

  if now() < exam.starts_at - interval '15 minutes'
     or now() > exam.starts_at + (exam.duration_minutes * interval '1 minute') + interval '5 minutes' then
    raise exception 'examination supervision window is closed';
  end if;

  select * into profile_row
  from public.profiles
  where id = auth.uid();

  if not found then
    raise exception 'school profile not found';
  end if;

  display_label := coalesce(profile_row.full_name, 'Smartschool participant');

  if profile_row.role = 'admin' then
    is_moderator := true;
  elsif profile_row.role = 'teacher' then
    is_moderator := exists (
      select 1 from public.teacher_assignments ta
      where ta.teacher_id = auth.uid()
        and ta.class_id = exam.class_id
        and ta.subject_id = exam.subject_id
    );
  elsif profile_row.role = 'class_teacher' then
    is_moderator := exists (
      select 1 from public.classes c
      where c.id = exam.class_id
        and c.class_teacher_id = auth.uid()
    );
  elsif profile_row.role = 'student' then
    select * into student_row
    from public.students
    where profile_id = auth.uid();

    is_student := student_row.id is not null
      and p_attempt is not null
      and exists (
        select 1 from public.attempts a
        where a.id = p_attempt
          and a.assessment_id = exam.id
          and a.student_id = student_row.id
          and a.submitted_at is null
          and a.deadline_at > now()
      )
      and exam.is_published;

    if is_student then
      display_label := coalesce(student_row.full_name, display_label);
    end if;
  end if;

  if not is_moderator and not is_student then
    raise exception 'not authorized for this examination room';
  end if;

  return jsonb_build_object(
    'room_name', exam.proctor_room_name,
    'display_name', display_label,
    'moderator', is_moderator
  );
end;
$$;

revoke all on function public.get_exam_proctor_access(uuid, uuid) from public, anon;
grant execute on function public.get_exam_proctor_access(uuid, uuid) to authenticated;
