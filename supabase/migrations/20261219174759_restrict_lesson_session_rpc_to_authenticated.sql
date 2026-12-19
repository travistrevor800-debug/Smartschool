revoke all on function public.start_lesson_session(uuid) from public, anon;
grant execute on function public.start_lesson_session(uuid) to authenticated;
revoke all on function public.complete_lesson_session(uuid) from public, anon;
grant execute on function public.complete_lesson_session(uuid) to authenticated;
