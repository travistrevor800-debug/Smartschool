insert into public.subjects (name, code)
select 'Kiswahili', 'KSW'
where not exists (
  select 1 from public.subjects where lower(name) = 'kiswahili' or code = 'KSW'
);
