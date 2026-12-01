-- Estudos: quantos módulos andam ao mesmo tempo em cada área.
-- 1 = um módulo por vez: as aulas do dia são todas do mesmo módulo (decisão do Daniel, 01/12/2026).
alter table public.study_areas
  add column modules_at_once smallint not null default 1 check (modules_at_once between 1 and 12);
