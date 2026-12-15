alter table public.students
  add column if not exists kcpe_is_test_data boolean not null default false;

comment on column public.students.kcpe_is_test_data is
  'True only for temporary KCPE baseline scores generated for testing; clear test-data tools reset these scores without touching verified baselines.';
