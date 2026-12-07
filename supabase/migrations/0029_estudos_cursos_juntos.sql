-- Estudos: as vagas do dia se dividem entre módulos ('modulo', os K primeiros módulos da fila) ou entre cursos
-- ('curso', os K primeiros cursos da fila, cada um no seu módulo da vez). Pedido do Daniel, 07/12/2026: dois cursos juntos.
alter table public.study_areas
  add column parallel_mode text not null default 'modulo' check (parallel_mode in ('modulo', 'curso'));
