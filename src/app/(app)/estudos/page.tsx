// Estudos em abas: o Painel (dash de todos os estudos) e uma aba por curso (?c=<id>).
// No banco: curso = study_projects, módulo = study_disciplines.
import Link from "next/link";
import { ehId, hojeISO, SEMANA_CURTA } from "@/lib/datas";
import { constancia, metaDoProjeto, nomeDaAula, type ProjetoEstudo } from "@/lib/trilhas";
import { createClient } from "@/lib/supabase/server";
import { AulaDoDia, CriarAreas, EditarArea, EditarProjeto, LembreteEstudo, MoverFila, NovaArea, NovaDisciplina, NovoCurso, OrdemDaFila, RolarAbaAtual } from "@/components/Trilhas";
import { LinhaDoCurso, RoadmapEstudos } from "@/components/RoadmapEstudos";
import { carregarEstudos } from "./dados";

export const metadata = { title: "Estudos" };

const dm = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
const horas = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, "0") : ""}` : `${min} min`);
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const juntos = (a: { modules_at_once: number; daily_lessons: number; parallel_mode: string }) => { const k = Math.min(a.modules_at_once, a.daily_lessons); return k <= 1 ? "um módulo por vez" : `${k} ${a.parallel_mode === "curso" ? "cursos" : "módulos"} juntos`; };
const dias = (w: number[]) => {
  const s = [...w].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  return s.join() === "1,2,3,4,5" ? "seg a sex" : s.join() === "1,2,3,4,5,6" ? "seg a sáb" : s.length === 7 ? "todo dia" : s.map((d) => SEMANA_CURTA[d]).join(", ");
};

type Dados = Awaited<ReturnType<typeof carregarEstudos>>;

/** O resumo de um curso: módulos, aulas, horas, quando termina e o que está em andamento */
function resumoDoCurso(d: Dados, p: ProjetoEstudo, hoje: string) {
  const area = d.porArea.find((x) => x.area.id === p.area_id);
  const linhas = area?.roadmap.filter((r) => r.p.id === p.id) ?? [];
  const mods = d.disciplinas.filter((x) => x.project_id === p.id).sort((a, b) => a.position - b.position);
  const aulas = mods.flatMap((m) => d.aulasDe(m.id));
  const feitas = aulas.filter((a) => a.done_on).length;
  const minutos = aulas.reduce((t, a) => t + (a.done_on ? a.minutes ?? 0 : 0), 0);
  const fim = linhas.length && linhas.every((r) => r.fim || r.total === 0) ? linhas.map((r) => r.fim).filter((x): x is string => !!x).sort().pop() ?? null : null;
  const concluidos = linhas.filter((r) => r.total > 0 && r.feitas >= r.total).length;
  const andamento = linhas.filter((r) => r.feitas < r.total && r.inicio && r.inicio <= hoje);
  const meta = area && !p.archived ? metaDoProjeto(area.area, area.fila, d.aulasDe, hoje, p) : null;
  return { area, linhas, mods, total: aulas.length, feitas, minutos, fim, concluidos, andamento, meta };
}

function Meta({ meta, area }: { meta: NonNullable<ReturnType<typeof resumoDoCurso>["meta"]>; area: string }) {
  return (
    <p className={`estudo-meta estudo-meta--${meta.cabe ? "ok" : "nao"}`}>
      <b>Meta {dm(meta.alvo)}: {meta.cabe ? "cabe" : "não cabe"}</b>
      <span>{meta.fim ? `No ritmo atual termina em ${dm(meta.fim)}.` : "Sem previsão (a área está sem aulas por dia)."}{!meta.cabe && meta.aulasPorDia ? ` Com ${meta.aulasPorDia.n} aulas por dia em ${area}, termina em ${dm(meta.aulasPorDia.fim)}.` : ""}{!meta.cabe && meta.primeiro ? ` Se for o primeiro da fila, termina em ${dm(meta.primeiro)}${meta.primeiro <= meta.alvo ? " e cabe" : ""}.` : ""}{!meta.cabe && !meta.aulasPorDia && !(meta.primeiro && meta.primeiro <= meta.alvo) ? " Nem com 12 aulas por dia: vale mudar a data." : ""}</span>
    </p>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  const hoje = hojeISO();
  const supabase = await createClient();
  const [d, { data: perfil }] = await Promise.all([carregarEstudos(hoje), supabase.from("profiles").select("study_reminder").maybeSingle()]);
  const { areas, projetos, porArea } = d;
  // Abas: os cursos na ordem das áreas e da fila; os pausados no fim
  const ordemArea = new Map(areas.map((a, i) => [a.id, i]));
  const cursos = [...projetos].sort((a, b) => Number(a.archived) - Number(b.archived) || (ordemArea.get(a.area_id) ?? 99) - (ordemArea.get(b.area_id) ?? 99) || a.position - b.position);
  const curso = c && ehId(c) ? cursos.find((p) => p.id === c) ?? null : null;
  const deHoje = porArea.flatMap((x) => x.hoje);

  return (
    <div className="page page--wide">
      <div className="page__head">
        <div><h1 className="page__t">Estudos</h1></div>
        {areas.length > 0 && <div className="page__actions"><LembreteEstudo hora={perfil?.study_reminder ?? null} /></div>}
      </div>

      {!areas.length ? (
        <section className="bloco"><p className="bloco__vazio">Profissional com 2 aulas por dia e Intelectual com 1, de segunda a sexta.</p><div style={{ padding: "0 8px 12px" }}><CriarAreas /></div></section>
      ) : (
        <>
          <nav className="tabs tabs--cursos" aria-label="Cursos">
            <Link href="/estudos" aria-current={!curso ? "page" : undefined}>Painel</Link>
            {[...areas.map((a) => ({ id: a.id, nome: a.name })), { id: "", nome: "Sem área" }].map((g) => {
              const doGrupo = cursos.filter((p) => (g.id ? p.area_id === g.id : !ordemArea.has(p.area_id)));
              if (!doGrupo.length) return null;
              return (
                <span key={g.id || "sem"} className="tabs__grupo" role="group" aria-label={g.nome}>
                  <small>{g.nome}</small>
                  {doGrupo.map((p) => {
                    const n = deHoje.filter((x) => x.p.id === p.id && !x.feita).length;
                    return (
                      <Link key={p.id} href={`/estudos?c=${p.id}`} aria-current={curso?.id === p.id ? "page" : undefined} className={p.archived ? "is-pausado" : undefined}>
                        <i style={{ background: p.color }} aria-hidden />{p.name}{n > 0 && <em title={`${n} ${n === 1 ? "aula" : "aulas"} hoje`}>{n}</em>}
                      </Link>
                    );
                  })}
                </span>
              );
            })}
            <NovoCurso areas={areas} />
          </nav>
          <RolarAbaAtual chave={curso?.id ?? "painel"} />
          {curso ? <AbaCurso d={d} p={curso} hoje={hoje} /> : <AbaPainel d={d} cursos={cursos} hoje={hoje} />}
        </>
      )}
    </div>
  );
}

// ---------- Painel: tudo junto ----------

function AbaPainel({ d, cursos, hoje }: { d: Dados; cursos: ProjetoEstudo[]; hoje: string }) {
  const { aulas, porArea, disciplinas } = d;
  const c = constancia(aulas, hoje, 22);
  const metaSemana = porArea.reduce((t, x) => t + x.area.daily_lessons * x.area.weekdays.length, 0);
  const maiorSemana = Math.max(metaSemana * 60, ...c.porSemana.slice(-8).map((x) => x.min), 60);
  const ativos = cursos.filter((p) => !p.archived);
  const nModulos = disciplinas.filter((x) => ativos.some((p) => p.id === x.project_id)).length;
  const total = aulas.length, feitas = aulas.filter((a) => a.done_on).length;
  const minutos = aulas.reduce((t, a) => t + (a.done_on ? a.minutes ?? 0 : 0), 0);
  const fimDeTudo = porArea.flatMap((x) => x.roadmap.map((r) => r.fim)).filter((f): f is string => !!f).sort().pop();
  const semana = aulas.filter((a) => a.done_on && a.done_on > new Date(Date.parse(`${hoje}T12:00:00Z`) - 7 * 86400000).toISOString().slice(0, 10)).length;
  const deHoje = porArea.flatMap((x) => x.hoje);

  return (
    <>
      <div className="nums">
        <div><small>Cursos</small><b>{ativos.length}</b><span>{plural(nModulos, "módulo", "módulos")} · {total} aulas</span></div>
        <div><small>Aulas feitas</small><b className="pos">{feitas}</b><span>de {total} · {pct(feitas, total)}% · faltam {total - feitas}</span></div>
        <div><small>Horas estudadas</small><b>{horas(minutos)}</b><span>{plural(semana, "aula", "aulas")} nos últimos 7 dias</span></div>
        <div><small>Termina tudo em</small><b className="nums__texto">{fimDeTudo ? dm(fimDeTudo) : "—"}</b><span>No ritmo das aulas por dia</span></div>
      </div>

      <div className="agora-areas">
        {porArea.map((x) => <AgoraESeguir key={x.area.id} x={x} cursos={cursos} hoje={hoje} />)}
      </div>

      {deHoje.length > 0 && (
        <section className="bloco" style={{ marginBottom: 16 }}>
          <h2 className="sec__h">Aulas de hoje<em>{deHoje.filter((x) => !x.feita).length}</em></h2>
          <ul className="aulas-dia">
            {deHoje.map(({ d: m, p, aula, feita }) => <AulaDoDia key={aula.id} aula={aula} titulo={nomeDaAula(m, aula)} projeto={p.name} cor={p.color} feita={feita} />)}
          </ul>
        </section>
      )}

      <h2 className="estudo-titulo">Cursos</h2>
      {cursos.length ? (
        <div className="cursos">
          {cursos.map((p) => {
            const r = resumoDoCurso(d, p, hoje);
            return (
              <Link key={p.id} href={`/estudos?c=${p.id}`} className={`curso-card${p.archived ? " is-pausado" : ""}`} style={{ "--c": p.color } as React.CSSProperties}>
                <span className="curso-card__topo"><b>{p.name}</b><small>{r.area?.area.name ?? ""}{p.archived ? " · pausado" : ""}</small></span>
                <span className="curso-card__pct">{pct(r.feitas, r.total)}%</span>
                <span className="curso-card__barra"><i style={{ width: `${pct(r.feitas, r.total)}%` }} /></span>
                <span className="curso-card__linha">{plural(r.mods.length, "módulo", "módulos")} · {r.feitas}/{r.total} aulas{r.minutos ? ` · ${horas(r.minutos)}` : ""}</span>
                <span className="curso-card__linha">{p.archived ? "Fora da fila" : r.andamento.length ? `Agora: ${r.andamento.map((x) => x.d.name).join(", ")}` : r.total && r.feitas >= r.total ? "Concluído" : r.linhas[0]?.inicio ? `Começa em ${dm(r.linhas.map((x) => x.inicio!).filter(Boolean).sort()[0])}` : "Sem módulos"}</span>
                {!p.archived && (r.fim || r.meta) && <span className="curso-card__fim">{r.fim ? `Termina em ${dm(r.fim)}` : ""}{r.meta && <em className={r.meta.cabe ? "ok" : "nao"}>Meta {dm(r.meta.alvo)}{r.meta.cabe ? " ✓" : " · não cabe"}</em>}</span>}
              </Link>
            );
          })}
        </div>
      ) : <p className="bloco__vazio">Nenhum curso ainda: toque no + das abas.</p>}

      {aulas.some((a) => a.done_on) && (
        <div className="estudo-ritmo">
          <section className="bloco">
            <h2 className="sec__h">Constância<span className="sec__act">{c.ultimos30} {c.ultimos30 === 1 ? "dia" : "dias"} de estudo nos últimos 30</span></h2>
            <div className="mapa" role="img" aria-label={`${c.ultimos30} dias de estudo nos últimos 30`}>
              {c.dias.map((x) => <i key={x.dia} data-n={x.futuro ? undefined : Math.min(4, x.aulas)} className={x.futuro ? "is-futuro" : undefined} title={`${dm(x.dia)}${x.aulas ? ` · ${x.aulas} ${x.aulas === 1 ? "aula" : "aulas"}${x.min ? ` · ${horas(x.min)}` : ""}` : ""}`} />)}
            </div>
            <p className="mapa__leg"><span>Menos</span>{[0, 1, 2, 3, 4].map((n) => <i key={n} data-n={n} />)}<span>Mais</span></p>
          </section>
          <section className="bloco">
            <h2 className="sec__h">Horas por semana<span className="sec__act">plano: {metaSemana}h</span></h2>
            <div className="colunas">
              {metaSemana > 0 && <i className="colunas__meta" style={{ bottom: `calc(26px + (100% - 48px) * ${(metaSemana * 60) / maiorSemana})` }} />}
              {c.porSemana.slice(-8).map((s) => (
                <div key={s.ini} className={s.atual ? "is-atual" : undefined} title={`${s.aulas} ${s.aulas === 1 ? "aula" : "aulas"} · ${horas(s.min)}`}>
                  <span style={{ height: `${(s.min / maiorSemana) * 100}%` }}>{s.min > 0 && <em>{horas(s.min)}</em>}</span>
                  <small>{dm(s.ini).slice(0, 5)}</small>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      <div className="estudo-nova-area"><NovaArea /></div>
    </>
  );
}

/** Uma área no Painel: o módulo de agora e os próximos, com as datas; o roadmap completo fica recolhido */
function AgoraESeguir({ x, cursos, hoje }: { x: Dados["porArea"][number]; cursos: ProjetoEstudo[]; hoje: string }) {
  const { area, roadmap, ritmo } = x;
  const tot = roadmap.reduce((t, r) => t + r.total, 0), fe = roadmap.reduce((t, r) => t + r.feitas, 0);
  const fim = roadmap.map((r) => r.fim).filter((f): f is string => !!f).sort().pop();
  const nCursos = cursos.filter((p) => p.area_id === area.id && !p.archived).length;
  const abertos = roadmap.filter((r) => r.total > 0 && r.feitas < r.total && r.inicio).sort((a, b) => a.inicio!.localeCompare(b.inicio!));
  const emCurso = abertos.filter((r) => r.inicio! <= hoje);
  const agora = emCurso.length ? emCurso : abertos.slice(0, 1);
  const seguir = abertos.filter((r) => !agora.includes(r));
  const proximos = seguir.slice(0, 3);
  const resto = seguir.length - proximos.length;
  const cursosDaArea = cursos.filter((p) => p.area_id === area.id).sort((a, b) => a.position - b.position);
  const resumo = (id: string) => {
    const ls = roadmap.filter((r) => r.p.id === id);
    const f = ls.map((r) => r.fim).filter((x): x is string => !!x).sort();
    return `${plural(ls.length, "módulo", "módulos")} · ${ls.reduce((t, r) => t + r.total, 0)} aulas${f.length ? ` · termina ${dm(f[f.length - 1])}` : ""}`;
  };
  return (
    <section className="bloco agora">
      <header className="agora__cab">
        <div>
          <h2>{area.name}</h2>
          <small>{area.daily_lessons} {area.daily_lessons === 1 ? "aula" : "aulas"} por dia{area.daily_lessons > 1 ? `, ${juntos(area)}` : ""}, {dias(area.weekdays)} · {plural(nCursos, "curso", "cursos")} · {fe}/{tot} aulas</small>
          {ritmo && <span className={`ritmo ritmo--${ritmo.diferenca < 0 ? "atras" : ritmo.diferenca > 0 ? "frente" : "em-dia"}`}>{ritmo.diferenca < 0 ? `${-ritmo.diferenca} ${ritmo.diferenca === -1 ? "aula atrasada" : "aulas atrasadas"}` : ritmo.diferenca > 0 ? `${ritmo.diferenca} ${ritmo.diferenca === 1 ? "aula adiantada" : "aulas adiantadas"}` : "No ritmo"}<small> · desde {dm(ritmo.desde)}: {ritmo.feitas} de {ritmo.esperado} até ontem</small></span>}
        </div>
        <span className="agora__botoes">
          {cursosDaArea.length > 1 && <OrdemDaFila titulo={`Ordem dos cursos · ${area.name}`} tabela="study_projects" paiId={area.id} itens={cursosDaArea.map((p) => ({ id: p.id, nome: p.name, cor: p.color, pausado: p.archived, detalhe: p.archived ? "Pausado" : resumo(p.id) }))} ativos={area.parallel_mode === "curso" ? Math.min(area.modules_at_once, area.daily_lessons) : 0} />}
          <EditarArea area={area} />
        </span>
      </header>

      {agora.length ? (
        <>
          <p className="agora__rot">{emCurso.length ? "Agora" : `Começa ${dm(agora[0].inicio!).slice(0, 5)}`}</p>
          {agora.map((r) => (
            <Link key={r.d.id} href={`/estudos/d/${r.d.id}`} className="agora__atual" style={{ "--c": r.p.color } as React.CSSProperties}>
              <small><i aria-hidden />{r.p.name}</small>
              <b>{r.d.name}</b>
              <span className="agora__barra"><i style={{ width: `${pct(r.feitas, r.total)}%` }} /></span>
              <span className="agora__info"><span>{r.feitas}/{r.total} aulas · faltam {r.total - r.feitas}</span>{r.fim && <span>termina {dm(r.fim).slice(0, 5)}</span>}</span>
            </Link>
          ))}
          {proximos.length > 0 && (
            <>
              <p className="agora__rot">A seguir</p>
              <ol className="agora__lista">
                {proximos.map((r) => (
                  <li key={r.d.id}>
                    <Link href={`/estudos/d/${r.d.id}`}>
                      <time>{dm(r.inicio!).slice(0, 5)}</time>
                      <i style={{ background: r.p.color }} aria-hidden />
                      <span><b>{r.d.name}</b><small>{r.p.name}</small></span>
                      <em>{plural(r.total - r.feitas, "aula", "aulas")}</em>
                    </Link>
                  </li>
                ))}
              </ol>
            </>
          )}
          <p className="agora__fim">{resto > 0 ? `+ ${plural(resto, "módulo", "módulos")} depois · ` : ""}{fim ? <>tudo termina em <b>{dm(fim)}</b></> : ""}</p>
        </>
      ) : <p className="bloco__vazio">{tot && fe >= tot ? "Tudo concluído nesta área." : "Nenhum módulo na fila."}</p>}

      {roadmap.length > 0 && (
        <details className="agora__roadmap">
          <summary>Ver roadmap completo</summary>
          <RoadmapEstudos linhas={roadmap} hoje={hoje} />
        </details>
      )}
    </section>
  );
}

// ---------- A aba de um curso ----------

function AbaCurso({ d, p, hoje }: { d: Dados; p: ProjetoEstudo; hoje: string }) {
  const r = resumoDoCurso(d, p, hoje);
  const ativos = d.projetos.filter((x) => x.area_id === p.area_id && !x.archived).sort((a, b) => a.position - b.position);
  const deHoje = (r.area?.hoje ?? []).filter((x) => x.p.id === p.id);
  const porModulo = new Map(r.linhas.map((x) => [x.d.id, x]));
  return (
    <>
      <header className="curso-cab" style={{ "--c": p.color } as React.CSSProperties}>
        <i aria-hidden />
        <div>
          <h2>{p.name}</h2>
          <small>{r.area?.area.name ?? "Sem área"}{p.archived ? " · pausado (fora da fila)" : ativos.length > 1 ? ` · ${ativos.indexOf(p) + 1}º na fila da área` : ""}</small>
        </div>
        {!p.archived && ativos.length > 1 && <MoverFila tabela="study_projects" id={p.id} primeiro={ativos.indexOf(p) === 0} ultimo={ativos.indexOf(p) === ativos.length - 1} />}
        <EditarProjeto projeto={p} areas={d.areas} />
      </header>

      <div className="nums">
        <div><small>Módulos</small><b>{r.mods.length}</b><span>{r.concluidos ? `${r.concluidos} concluído${r.concluidos === 1 ? "" : "s"} · ` : ""}{r.andamento.length} em andamento</span></div>
        <div><small>Aulas feitas</small><b className="pos">{r.feitas}</b><span>de {r.total} · {pct(r.feitas, r.total)}% · faltam {r.total - r.feitas}</span></div>
        <div><small>Horas estudadas</small><b>{horas(r.minutos)}</b><span>Nas aulas com o relógio</span></div>
        <div><small>Termina em</small><b className="nums__texto">{p.archived ? "Pausado" : r.fim ? dm(r.fim) : "—"}</b><span>{r.meta ? `Meta: ${dm(r.meta.alvo)}` : "No ritmo das aulas por dia"}</span></div>
      </div>
      {!p.archived && r.linhas.length > 0 ? (
        <section className="bloco" style={{ marginBottom: 16 }}>
          <h2 className="sec__h">Roadmap<span className="sec__act">{r.area ? `${r.area.area.daily_lessons} ${r.area.area.daily_lessons === 1 ? "aula" : "aulas"} por dia${r.area.area.daily_lessons > 1 ? `, ${juntos(r.area.area)}` : ""}` : ""}</span></h2>
          <LinhaDoCurso linhas={r.linhas} hoje={hoje} cor={p.color} />
        </section>
      ) : <span className="curso-barra" style={{ "--c": p.color } as React.CSSProperties}><i style={{ width: `${pct(r.feitas, r.total)}%` }} /></span>}
      {r.meta && !r.meta.cabe && <Meta meta={r.meta} area={r.area?.area.name ?? ""} />}

      {deHoje.length > 0 && (
        <section className="bloco" style={{ marginBottom: 16 }}>
          <h2 className="sec__h">Hoje<em>{deHoje.filter((x) => !x.feita).length}</em></h2>
          <ul className="aulas-dia">
            {deHoje.map(({ d: m, aula, feita }) => <AulaDoDia key={aula.id} aula={aula} titulo={nomeDaAula(m, aula)} projeto={p.name} cor={p.color} feita={feita} />)}
          </ul>
        </section>
      )}

      <section className="bloco">
        <h2 className="sec__h">Módulos<em>{r.mods.length}</em>{r.mods.length > 1 && <span className="sec__act"><OrdemDaFila titulo={`Ordem dos módulos · ${p.name}`} tabela="study_disciplines" paiId={p.id} itens={r.mods.map((m) => { const a = d.aulasDe(m.id); return { id: m.id, nome: m.name, cor: p.color, detalhe: `${a.filter((x) => x.done_on).length}/${a.length} aulas` }; })} /></span>}</h2>
        {r.mods.length ? (
          <ul className="modulos">
            {r.mods.map((m, k) => {
              const aulasM = d.aulasDe(m.id);
              const fe = aulasM.filter((a) => a.done_on).length, to = aulasM.length;
              const linha = porModulo.get(m.id);
              const status = to && fe >= to ? { t: "Concluído", c: "ok" } : linha?.inicio && linha.inicio <= hoje ? { t: "Em andamento", c: "vai" } : p.archived ? { t: "Pausado", c: "fila" } : { t: "Na fila", c: "fila" };
              return (
                <li key={m.id}>
                  <Link href={`/estudos/d/${m.id}`} className="modulo">
                    <span className="modulo__n">{k + 1}</span>
                    <span className="modulo__t"><b>{m.name}</b><small>{fe}/{to} aulas{status.c === "ok" ? "" : linha?.fim ? ` · ${status.c === "vai" ? "termina" : `começa ${dm(linha.inicio!)}, termina`} ${dm(linha.fim)}` : ""}</small></span>
                    <span className={`modulo__status modulo__status--${status.c}`}>{status.t}</span>
                    <span className="modulo__barra"><i style={{ width: `${pct(fe, to)}%`, background: p.color }} /></span>
                  </Link>
                  <MoverFila tabela="study_disciplines" id={m.id} primeiro={k === 0} ultimo={k === r.mods.length - 1} />
                </li>
              );
            })}
          </ul>
        ) : <p className="bloco__vazio">Nenhum módulo ainda.</p>}
        <div className="modulos__novo"><NovaDisciplina projetoId={p.id} /></div>
      </section>

    </>
  );
}
