
-- Keep the original owner account private and reserve administrator creation
-- for the Developer account. The Developer identity remains role=admin for
-- compatibility with existing school-management policies.
drop policy if exists profiles_admin_all on public.profiles;
drop policy if exists profiles_select on public.profiles;
create policy profiles_select
on public.profiles
for select
to authenticated
using (
  id = (select auth.uid())
  or (
    private.is_staff()
    and id <> 'e3f62671-1e15-41a3-aa79-2d8539cacb25'::uuid
  )
);

drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update
on public.profiles
for update
to authenticated
using (
  private.is_admin()
  and id <> 'e3f62671-1e15-41a3-aa79-2d8539cacb25'::uuid
  and role <> 'admin'
)
with check (
  private.is_admin()
  and id <> 'e3f62671-1e15-41a3-aa79-2d8539cacb25'::uuid
  and role <> 'admin'
);

drop policy if exists profiles_admin_delete on public.profiles;
create policy profiles_admin_delete
on public.profiles
for delete
to authenticated
using (
  private.is_admin()
  and id <> 'e3f62671-1e15-41a3-aa79-2d8539cacb25'::uuid
  and role <> 'admin'
);

update public.profiles
set full_name = 'Developer'
where id = 'e3f62671-1e15-41a3-aa79-2d8539cacb25'::uuid
  and role = 'admin';
