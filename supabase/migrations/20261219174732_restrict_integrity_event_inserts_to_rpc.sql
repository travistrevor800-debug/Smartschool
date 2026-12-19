drop policy if exists ie_self_ins on public.integrity_events;
revoke insert on public.integrity_events from public, anon, authenticated;
