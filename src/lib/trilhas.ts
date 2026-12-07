// Estudos: Área (Profissional, Intelectual) > Projeto > Disciplina > Aulas numeradas.
// Cada área tem N aulas por dia (1 aula = 1 hora) em certos dias da semana e K módulos ao mesmo tempo (modules_at_once);
// com parallel_mode "curso", são K cursos ao mesmo tempo, cada um no seu módulo da vez (dois cursos juntos):
// a cada dia, as N aulas se dividem entre os K primeiros módulos da fila que ainda têm aula (K = 1: um módulo por vez,
// todas as aulas do dia são dele). Quando um acaba, mesmo no meio do dia, o próximo da fila entra.
// O roadmap é recalculado a partir de hoje com o que falta: se faltar um dia, as datas andam sozinhas.
import { diaDaSemana, somarDias } from "./datas";

export type Area = { id: string; name: string; daily_lessons: number; modules_at_once: number; parallel_mode: "modulo" | "curso"; weekdays: number[]; position: number };
export type ProjetoEstudo = { id: string; area_id: string; name: string; color: string; position: number; archived: boolean; target_on?: string | null };
export type Disciplina = { id: string; project_id: string; name: string; position: number };
export type Aula = { id: string; discipline_id: string; number: number; title: string | null; done_on: string | null; minutes: number | null; note: string | null };

export const CAMPOS_AREA = "id, name, daily_lessons, modules_at_once, parallel_mode, weekdays, position";
export const CAMPOS_PROJETO_ESTUDO = "id, area_id, name, color, position, archived, target_on";
export const CAMPOS_DISCIPLINA = "id, project_id, name, position";
export const CAMPOS_AULA = "id, discipline_id, number, title, done_on, minutes, note";
export const CORES_PROJETO = ["#6C4ED9", "#2a78d6", "#1baf7a", "#eb6834", "#e87ba4", "#eda100", "#008300", "#e34948"];

export const normalizarArea = (a: Record<string, unknown>): Area => ({
  ...(a as Area), daily_lessons: Number(a.daily_lessons ?? 0), modules_at_once: Math.max(1, Number(a.modules_at_once ?? 1)), parallel_mode: a.parallel_mode === "curso" ? "curso" : "modulo", position: Number(a.position ?? 0),
  weekdays: (Array.isArray(a.weekdays) ? a.weekdays : [1, 2, 3, 4, 5]).map(Number).filter((d) => d >= 0 && d <= 6),
});

/** Nome da aula: "Psicologia do Consumidor · Aula 3" (com o título, se tiver) */
export const nomeDaAula = (d: Pick<Disciplina, "name">, a: Pick<Aula, "number" | "title">) => `${d.name} · Aula ${a.number}${a.title ? `: ${a.title}` : ""}`;

/** A fila de uma área: as disciplinas na ordem dos projetos (não arquivados) e, dentro deles, na ordem das disciplinas */
export function filaDaArea(area: Area, projetos: ProjetoEstudo[], disciplinas: Disciplina[]) {
  const doArea = projetos.filter((p) => p.area_id === area.id && !p.archived).sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
  return doArea.flatMap((p) => disciplinas.filter((d) => d.project_id === p.id).sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)).map((d) => ({ d, p })));
}

export type Situacao = {
  total: number; feitas: number; restantes: number; minutos: number;
  proxima: Aula | null; feitaHoje: Aula | null; inicio: string | null; fim: string | null; ultimaFeita: string | null;
};

/** A situação de cada disciplina: quantas aulas, quantas feitas, a próxima e a feita hoje */
export function situacaoDisciplina(aulas: Aula[], hoje: string): Omit<Situacao, "inicio" | "fim"> {
  const ordem = [...aulas].sort((a, b) => a.number - b.number);
  const feitas = ordem.filter((a) => a.done_on);
  const datas = feitas.map((a) => a.done_on!).sort();
  return {
    total: ordem.length, feitas: feitas.length, restantes: ordem.length - feitas.length,
    minutos: feitas.reduce((t, a) => t + (a.minutes ?? 0), 0),
    proxima: ordem.find((a) => !a.done_on) ?? null,
    feitaHoje: [...feitas].reverse().find((a) => a.done_on === hoje) ?? null,
    ultimaFeita: datas[datas.length - 1] ?? null,
  };
}

/** É dia de estudar nessa área? */
export const diaDeEstudo = (area: Pick<Area, "weekdays">, dia: string) => area.weekdays.includes(diaDaSemana(dia));

/**
 * As aulas de um dia de estudo: quantas cada módulo dá. As N vagas vão para os K primeiros módulos da fila com aula,
 * uma de cada vez para quem deu menos no dia; se um acaba, o próximo da fila entra. Hoje, as aulas já feitas ocupam as vagas delas.
 */
export function aulasDoDia(area: Pick<Area, "daily_lessons" | "modules_at_once"> & { parallel_mode?: Area["parallel_mode"] }, fila: string[], restantes: (id: string) => number, feitasHoje: Map<string, number> = new Map(), cursoDe: (id: string) => string = (id) => id) {
  const uso = new Map<string, number>();
  let vagas = Math.max(0, area.daily_lessons);
  for (const [id, n] of feitasHoje) if (n > 0) { uso.set(id, n); vagas -= n; }
  const k = Math.max(1, Math.min(area.modules_at_once, area.daily_lessons || 1));
  const novas = new Map<string, number>();
  const sobra = (id: string) => restantes(id) - (novas.get(id) ?? 0);
  // Na roda: quem já deu aula hoje e os primeiros da fila com aula, até K módulos (ou, por curso, o módulo da vez de K cursos)
  const porCurso = area.parallel_mode === "curso";
  const roda = fila.filter((id) => uso.has(id));
  const linhas = () => new Set(roda.map((id) => (porCurso ? cursoDe(id) : id)));
  for (const id of fila) if (linhas().size < k && !roda.includes(id) && sobra(id) > 0 && !(porCurso && linhas().has(cursoDe(id)))) roda.push(id);
  const noDia = (id: string) => (uso.get(id) ?? 0) + (novas.get(id) ?? 0);
  while (vagas > 0) {
    // A vaga vai para quem da roda deu menos aulas no dia (empate: o primeiro da fila)
    const alvo = roda.filter((id) => sobra(id) > 0).sort((x, y) => noDia(x) - noDia(y))[0];
    if (alvo) { novas.set(alvo, (novas.get(alvo) ?? 0) + 1); vagas--; continue; }
    // Todos da roda acabaram: entra o próximo da fila (por curso: o próximo módulo de um curso da roda; se o curso acabou, o próximo curso)
    const livre = (id: string) => !roda.includes(id) && sobra(id) > 0 && !(porCurso && roda.some((r) => sobra(r) > 0 && cursoDe(r) === cursoDe(id)));
    const prox = (porCurso ? fila.find((id) => livre(id) && roda.some((r) => cursoDe(r) === cursoDe(id))) : undefined) ?? fila.find(livre);
    if (!prox) break;
    roda.push(prox);
  }
  return { feitas: uso, novas };
}

/**
 * O roadmap da área a partir de hoje: em que dia cada disciplina começa e termina.
 * Hoje conta: as aulas já feitas hoje ocupam as vagas delas; as outras vagas de hoje ainda podem ser feitas.
 */
export function roadmapDaArea(area: Area, fila: { d: Disciplina; p: ProjetoEstudo }[], aulasDe: (id: string) => Aula[], hoje: string) {
  const sit = new Map(fila.map(({ d }) => [d.id, situacaoDisciplina(aulasDe(d.id), hoje)]));
  const restantes = new Map(fila.map(({ d }) => [d.id, sit.get(d.id)!.restantes]));
  const inicio = new Map<string, string>(), fim = new Map<string, string>();
  // O que já aconteceu: começou na primeira aula feita; se já acabou, terminou na última
  for (const { d } of fila) {
    const aulas = aulasDe(d.id).filter((a) => a.done_on).map((a) => a.done_on!).sort();
    if (aulas.length) inicio.set(d.id, aulas[0]);
    if (sit.get(d.id)!.restantes === 0 && sit.get(d.id)!.total > 0) fim.set(d.id, aulas[aulas.length - 1] ?? hoje);
  }
  const ids = fila.map(({ d }) => d.id);
  const cursoDe = (id: string) => fila.find((x) => x.d.id === id)?.p.id ?? id;
  if (area.daily_lessons > 0 && area.weekdays.length) {
    let dia = hoje;
    for (let passo = 0; passo < 5000 && [...restantes.values()].some((r) => r > 0); passo++, dia = somarDias(dia, 1)) {
      if (!diaDeEstudo(area, dia)) continue;
      const feitasHoje = dia === hoje ? new Map(ids.map((id) => [id, aulasDe(id).filter((a) => a.done_on === hoje).length])) : undefined;
      const { novas } = aulasDoDia(area, ids, (id) => restantes.get(id)!, feitasHoje, cursoDe);
      for (const [id, n] of novas) {
        if (!inicio.has(id)) inicio.set(id, dia);
        const r = restantes.get(id)! - n;
        restantes.set(id, r);
        if (r === 0) fim.set(id, dia);
      }
    }
  }
  return fila.map(({ d, p }) => ({ d, p, ...sit.get(d.id)!, inicio: inicio.get(d.id) ?? null, fim: fim.get(d.id) ?? null }));
}

/** As aulas de hoje numa área, aula por aula: as feitas hoje e as próximas de cada módulo na roda */
export function aulasDeHoje(area: Area, fila: { d: Disciplina; p: ProjetoEstudo }[], aulasDe: (id: string) => Aula[], hoje: string) {
  if (!diaDeEstudo(area, hoje) || area.daily_lessons <= 0) return [];
  const ids = fila.map(({ d }) => d.id);
  const ordem = (id: string) => [...aulasDe(id)].sort((a, b) => a.number - b.number);
  const feitasHoje = new Map(ids.map((id) => [id, aulasDe(id).filter((a) => a.done_on === hoje).length]));
  const cursoDe = (id: string) => fila.find((x) => x.d.id === id)?.p.id ?? id;
  const { novas } = aulasDoDia(area, ids, (id) => aulasDe(id).filter((a) => !a.done_on).length, feitasHoje, cursoDe);
  return fila.flatMap(({ d, p }) => {
    const todas = ordem(d.id);
    const feitas = todas.filter((a) => a.done_on === hoje).map((aula) => ({ d, p, aula, feita: true }));
    const proximas = todas.filter((a) => !a.done_on).slice(0, novas.get(d.id) ?? 0).map((aula) => ({ d, p, aula, feita: false }));
    return [...feitas, ...proximas];
  });
}

// ---------- ritmo, constância e meta de data ----------

/** Dias de estudo da área entre duas datas (inclusive) */
function diasDeEstudoEntre(area: Pick<Area, "weekdays">, de: string, ate: string) {
  let n = 0;
  for (let d = de, k = 0; d <= ate && k < 4000; d = somarDias(d, 1), k++) if (diaDeEstudo(area, d)) n++;
  return n;
}

/** Adiantado ou atrasado: desde a primeira aula feita na área, quantas aulas o plano pedia até ontem × quantas foram feitas até ontem */
export function ritmoDaArea(area: Area, fila: { d: Disciplina }[], aulasDe: (id: string) => Aula[], hoje: string) {
  const feitas = fila.flatMap(({ d }) => aulasDe(d.id)).filter((a) => a.done_on).map((a) => a.done_on!).sort();
  if (!feitas.length || area.daily_lessons <= 0) return null;
  const total = fila.reduce((t, { d }) => t + aulasDe(d.id).length, 0);
  const ontem = somarDias(hoje, -1);
  const esperado = Math.min(total, diasDeEstudoEntre(area, feitas[0], ontem) * area.daily_lessons);
  const feitasAteOntem = feitas.filter((d) => d <= ontem).length;
  return { desde: feitas[0], esperado, feitas: feitasAteOntem, diferenca: feitasAteOntem - esperado };
}

/** Constância: aulas e minutos por dia nas últimas N semanas (de segunda a domingo) e por semana */
export function constancia(aulas: Aula[], hoje: string, semanas = 18) {
  const segunda = somarDias(hoje, -((diaDaSemana(hoje) + 6) % 7));
  const ini = somarDias(segunda, -(semanas - 1) * 7);
  const porDia = new Map<string, { aulas: number; min: number }>();
  for (const a of aulas) if (a.done_on && a.done_on >= ini && a.done_on <= hoje) {
    const x = porDia.get(a.done_on) ?? { aulas: 0, min: 0 };
    porDia.set(a.done_on, { aulas: x.aulas + 1, min: x.min + (a.minutes ?? 0) });
  }
  const dias = Array.from({ length: semanas * 7 }, (_, i) => somarDias(ini, i)).map((dia) => ({ dia, futuro: dia > hoje, ...(porDia.get(dia) ?? { aulas: 0, min: 0 }) }));
  const porSemana = Array.from({ length: semanas }, (_, k) => {
    const s = dias.slice(k * 7, k * 7 + 7);
    return { ini: s[0].dia, aulas: s.reduce((t, d) => t + d.aulas, 0), min: s.reduce((t, d) => t + d.min, 0), atual: k === semanas - 1 };
  });
  const ultimos30 = dias.filter((d) => !d.futuro && d.dia > somarDias(hoje, -30) && d.aulas > 0).length;
  return { dias, porSemana, ultimos30 };
}

/** A meta de data de um projeto: cabe no ritmo? Se não, com quantas aulas por dia na área, ou com o projeto primeiro na fila */
export function metaDoProjeto(area: Area, fila: { d: Disciplina; p: ProjetoEstudo }[], aulasDe: (id: string) => Aula[], hoje: string, projeto: ProjetoEstudo) {
  if (!projeto.target_on) return null;
  const fimCom = (a: Area, f: typeof fila) => {
    const r = roadmapDaArea(a, f, aulasDe, hoje).filter((x) => x.p.id === projeto.id);
    if (!r.length || r.some((x) => x.total > 0 && !x.fim)) return null;
    return r.map((x) => x.fim!).sort().pop() ?? null;
  };
  const fim = fimCom(area, fila);
  const cabe = !!fim && fim <= projeto.target_on;
  let aulasPorDia: { n: number; fim: string } | null = null;
  let primeiro: string | null = null;
  if (!cabe) {
    for (let n = area.daily_lessons + 1; n <= 12; n++) {
      const f = fimCom({ ...area, daily_lessons: n }, fila);
      if (f && f <= projeto.target_on) { aulasPorDia = { n, fim: f }; break; }
    }
    const naFrente = [...fila.filter((x) => x.p.id === projeto.id), ...fila.filter((x) => x.p.id !== projeto.id)];
    if (fila[0]?.p.id !== projeto.id) primeiro = fimCom(area, naFrente);
  }
  return { alvo: projeto.target_on, fim, cabe, aulasPorDia, primeiro };
}
