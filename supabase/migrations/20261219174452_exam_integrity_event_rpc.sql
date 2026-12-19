create or replace function public.record_exam_integrity_event(
  p_attempt uuid,
  p_event_type text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  sid uuid;
begin
  if p_event_type not in (
    'copy_blocked',
    'cut_blocked',
    'paste_blocked',
    'context_menu_blocked',
    'shortcut_blocked',
    'print_screen_key',
    'fullscreen_exit',
    'tab_hidden',
    'page_exit'
  ) then
    raise exception 'invalid examination integrity event';
  end if;

  sid := private.my_student_id();
  if sid is null then
    raise exception 'student account required';
  end if;

  if not exists (
    select 1
    from public.attempts a
    where a.id = p_attempt
      and a.student_id = sid
  ) then
    raise exception 'examination attempt not found';
  end if;

  insert into public.integrity_events (attempt_id, student_id, event_type)
  values (p_attempt, sid, p_event_type);
end;
$$;

revoke all on function public.record_exam_integrity_event(uuid, text) from public, anon;
grant execute on function public.record_exam_integrity_event(uuid, text) to authenticated;
