alter table public.student_subjects
  add column if not exists is_test_data boolean not null default false;

insert into public.subjects (name, code)
select 'Mathematics', 'MAT'
where not exists (
  select 1 from public.subjects where lower(name) = 'mathematics' or code = 'MAT'
);
