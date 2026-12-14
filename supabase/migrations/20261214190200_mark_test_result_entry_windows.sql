alter table public.result_entry_windows
  add column if not exists is_test_data boolean not null default false;
