alter table public.results
  add column if not exists is_test_data boolean not null default false;

create index if not exists results_test_data_idx
  on public.results (is_test_data)
  where is_test_data = true;
