-- Store verified KCPE entry marks for 8-4-4 Value-Added Progress calculations.
alter table public.students
  add column if not exists kcpe_score numeric(5,2);

alter table public.students
  drop constraint if exists students_kcpe_score_range;

alter table public.students
  add constraint students_kcpe_score_range
  check (kcpe_score is null or (kcpe_score >= 0 and kcpe_score <= 500));

comment on column public.students.kcpe_score is
  'Verified KCPE aggregate score out of 500; used as the baseline for Form Four VAP.';
