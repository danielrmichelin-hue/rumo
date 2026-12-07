// Estudos: à esquerda (no celular, em cima) a lista de cursos por área; à direita o Painel ou o curso aberto (?c=<id>).
// Painel: números, aulas de hoje, "Agora e a seguir" por área, o roadmap dos cursos numa linha cada e a constância.
// Curso: números, a linha do tempo dos módulos, as aulas de hoje e a lista compacta dos módulos.
// No banco: curso = study_projects, módulo = study_disciplines.
import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
import { ehId, hojeISO, SEMANA_CURTA } from "@/lib/datas";
import { constancia, metaDoProjeto, nomeDaAula, type ProjetoEstudo } from "@/lib/trilhas";
import { createClient } from "@/lib/supabase/server";
import { AulaDoDia, CriarAreas, EditarArea, EditarProjeto, LembreteEstudo, NovaArea, NovaDisciplina, NovoCurso, OrdemDaFila, RolarAbaAtual } from "@/components/Trilhas";
import { LinhaDoCurso, RoadmapCursos } from "@/components/RoadmapEstudos";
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

/** O resumo de um curso: módulos, aulas, horas, quando começa e termina e o que está em andamento */
function resumoDoCurso(d: Dados, p: ProjetoEstudo, hoje: string) {
  const area = d.porArea.find((x) => x.area.id === p.area_id);
  const linhas = area?.roadmap.filter((r) => r.p.id === p.id) ?? [];
  const mods = d.disciplinas.filter((x) => x.project_id === p.id).sort((a, b) => a.position - b.position);
  const aulas = mods.flatMap((m) => d.aulasDe(m.id));
  const feitas = aulas.filter((a) => a.done_on).length;
  const minutos = aulas.reduce((t, a) => t + (a.done_on ? a.minutes ?? 0 : 0), 0);
  const fim = linhas.length && linhas.every((r) => r.fim || r.total === 0) ? linhas.map((r) => r.fim).filter((x): x is string => !!x).sort().pop() ?? null : null;
  const inicio = linhas.map((r) => r.inicio).filter((x): x is string => !!x).sort()[0] ?? null;
  const concluidos = linhas.filter((r) => r.total > 0 && r.feitas >= r.total).length;
  const andamento = linhas.filter((r) => r.feitas < r.total && r.inicio && r.inicio <= hoje);
  const meta = area && !p.archived ? metaDoProjeto(area.area, area.fila, d.aulasDe, hoje, p) : null;
  return { area, linhas, mods, total: aulas.length, feitas, minutos, inicio, fim, concluidos, andamento, meta };
}

function Ritmo({ ritmo }: { ritmo: NonNullable<Dados["porArea"][number]["ritmo"]> }) {
  const d = ritmo.diferenca;
  return <span className={`ritmo ritmo--${d < 0 ? "atras" : d > 0 ? "frente" : "em-dia"}`} title={`Desde ${dm(ritmo.desde)}: ${ritmo.feitas} de ${ritmo.esperado} aulas até ontem`}>{d < 0 ? `${-d} ${d === -1 ? "aula atrasada" : "aulas atrasadas"}` : d > 0 ? `${d} ${d === 1 ? "aula adiantada" : "aulas adiantadas"}` : "No ritmo"}</span>;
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
  const ordemArea = new Map(areas.map((a, i) => [a.id, i]));
  const cursos = [...projetos].sort((a, b) => Number(a.archived) - Number(b.archived) || (ordemArea.get(a.area_id) ?? 99) - (ordemArea.get(b.area_id) ?? 99) || a.position - b.position);
  const curso = c && ehId(c) ? cursos.find((p) => p.id === c) ?? null : null;
  const deHoje = porArea.flatMap((x) => x.hoje);
  const grupos = [...areas.map((a) => ({ id: a.id, nome: a.name })), { id: "", nome: "Sem área" }]
    .map((g) => ({ ...g, cursos: cursos.filter((p) => (g.id ? p.area_id === g.id : !ordemArea.has(p.area_id))) }))
    .filter((g) => g.cursos.length);

  return (
    <div className="page page--wide">
      <div className="page__head">
        <div><h1 className="page__t">Estudos</h1></div>
        {areas.length > 0 && <div className="page__actions"><LembreteEstudo hora={perfil?.study_reminder ?? null} /></div>}
      </div>

      {!areas.length ? (
        <section className="bloco"><p className="bloco__vazio">Profissional com 2 aulas por dia e Intelectual com 1, de segunda a sexta.</p><div style={{ padding: "0 8px 12px" }}><CriarAreas /></div></section>
      ) : (
        <div className="estudos">
          <nav className="estudos-nav" aria-label="Cursos">
            <div className="estudos-nav__lista">
              <Link href="/estudos" className="estudos-nav__item estudos-nav__painel" aria-current={!curso ? "page" : undefined}><LayoutDashboard aria-hidden /><span>Painel</span></Link>
              {grupos.map((g) => (
                <div key={g.id || "sem"} className="estudos-nav__grupo" role="group" aria-label={g.nome}>
                  <small>{g.nome}</small>
                  {g.cursos.map((p) => {
                    const r = resumoDoCurso(d, p, hoje);
                    const n = deHoje.filter((x) => x.p.id === p.id && !x.feita).length;
                    return (
                      <Link key={p.id} href={`/estudos?c=${p.id}`} className={`estudos-nav__item${p.archived ? " is-pausado" : ""}`} aria-current={curso?.id === p.id ? "page" : undefined} style={{ "--c": p.color, "--p": `${pct(r.feitas, r.total)}%` } as React.CSSProperties}>
                        <i aria-hidden />
                        <span>{p.name}</span>
                        {n > 0 ? <em title={`${n} ${n === 1 ? "aula" : "aulas"} hoje`}>{n}</em> : <b>{p.archived ? "pausado" : `${pct(r.feitas, r.total)}%`}</b>}
                      </Link>
                    );
                  })}
                </div>
              ))}
            </div>
            <NovoCurso areas={areas} />
          </nav>
          <RolarAbaAtual chave={curso?.id ?? "painel"} />
          <div className="estudos__conteudo">
            {curso ? <AbaCurso d={d} p={curso} hoje={hoje} /> : <AbaPainel d={d} cursos={cursos} hoje={hoje} />}
          </div>
        </div>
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
  // O roadmap dos cursos: uma linha por curso (na ordem da fila de cada área), com os módulos marcados
  const gruposRoadmap = porArea.map(({ area, roadmap }) => ({
    area: area.name,
    cursos: ativos.filter((p) => p.area_id === area.id).sort((a, b) => a.position - b.position).map((p) => {
      const ls = roadmap.filter((r) => r.p.id === p.id);
      return { id: p.id, nome: p.name, cor: p.color, total: ls.reduce((t, r) => t + r.total, 0), feitas: ls.reduce((t, r) => t + r.feitas, 0), modulos: ls.filter((r) => r.inicio && r.fim).map((r) => ({ inicio: r.inicio!, fim: r.fim!, nome: r.d.name })) };
    }).filter((x) => x.total > 0),
  })).filter((g) => g.cursos.length);
  const pausados = cursos.filter((p) => p.archived);

  return (
    <>
      <div className="nums">
        <div><small>Cursos</small><b>{ativos.length}</b><span>{plural(nModulos, "módulo", "módulos")} · {total} aulas</span></div>
        <div><small>Aulas feitas</small><b className="pos">{feitas}</b><span>de {total} · {pct(feitas, total)}%</span></div>
        <div><small>Horas estudadas</small><b>{horas(minutos)}</b><span>{plural(semana, "aula", "aulas")} em 7 dias</span></div>
        <div><small>Termina tudo em</small><b className="nums__texto">{fimDeTudo ? dm(fimDeTudo) : "—"}</b><span>No ritmo de hoje</span></div>
      </div>

      {deHoje.length > 0 && (
        <section className="bloco estudos__bloco">
          <h2 className="sec__h">Aulas de hoje<em>{deHoje.filter((x) => !x.feita).length}</em></h2>
          <ul className="aulas-dia">
            {deHoje.map(({ d: m, p, aula, feita }) => <AulaDoDia key={aula.id} aula={aula} titulo={nomeDaAula(m, aula)} projeto={p.name} cor={p.color} feita={feita} />)}
          </ul>
        </section>
      )}

      <div className="agora-areas">
        {porArea.map((x) => <AgoraESeguir key={x.area.id} x={x} cursos={cursos} hoje={hoje} />)}
      </div>

      {gruposRoadmap.length > 0 && (
        <section className="bloco estudos__bloco">
          <h2 className="sec__h">Roadmap dos cursos<span className="sec__act">{fimDeTudo ? `tudo até ${dm(fimDeTudo)}` : ""}</span></h2>
          <RoadmapCursos grupos={gruposRoadmap} hoje={hoje} />
          {pausados.length > 0 && <p className="rc__pausados">Pausados: {pausados.map((p) => p.name).join(", ")}</p>}
        </section>
      )}

      {aulas.some((a) => a.done_on) && (
        <div className="estudo-ritmo">
          <section className="bloco">
            <h2 className="sec__h">Constância<span className="sec__act">{c.ultimos30} {c.ultimos30 === 1 ? "dia" : "dias"} nos últimos 30</span></h2>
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

      <details className="estudos__nova-area">
        <summary>Nova área de estudo</summary>
        <NovaArea />
      </details>
    </>
  );
}

/** Uma área no Painel: o que está em andamento agora e os próximos módulos, com as datas */
function AgoraESeguir({ x, cursos, hoje }: { x: Dados["porArea"][number]; cursos: ProjetoEstudo[]; hoje: string }) {
  const { area, roadmap, ritmo } = x;
  const tot = roadmap.reduce((t, r) => t + r.total, 0), fe = roadmap.reduce((t, r) => t + r.feitas, 0);
  const fim = roadmap.map((r) => r.fim).filter((f): f is string => !!f).sort().pop();
  const abertos = roadmap.filter((r) => r.total > 0 && r.feitas < r.total && r.inicio).sort((a, b) => a.inicio!.localeCompare(b.inicio!));
  const emCurso = abertos.filter((r) => r.inicio! <= hoje);
  const agora = emCurso.length ? emCurso : abertos.slice(0, 1);
  const seguir = abertos.filter((r) => !agora.includes(r));
  const proximos = seguir.slice(0, 3);
  const resto = seguir.length - proximos.length;
  const cursosDaArea = cursos.filter((p) => p.area_id === area.id).sort((a, b) => a.position - b.position);
  const resumo = (id: string) => {
    const ls = roadmap.filter((r) => r.p.id === id);
    const f = ls.map((r) => r.fim).filter((y): y is string => !!y).sort();
    return `${plural(ls.length, "módulo", "módulos")} · ${ls.reduce((t, r) => t + r.total, 0)} aulas${f.length ? ` · termina ${dm(f[f.length - 1])}` : ""}`;
  };
  return (
    <section className="bloco agora">
      <header className="agora__cab">
        <div>
          <h2>{area.name}</h2>
          <small>{area.daily_lessons} {area.daily_lessons === 1 ? "aula" : "aulas"} por dia{area.daily_lessons > 1 ? ` · ${juntos(area)}` : ""} · {dias(area.weekdays)}</small>
          <small>{fe}/{tot} aulas{fim ? ` · termina ${dm(fim)}` : ""}</small>
          {ritmo && <Ritmo ritmo={ritmo} />}
        </div>
        <span className="agora__botoes">
          {cursosDaArea.length > 1 && <OrdemDaFila titulo={`Ordem dos cursos · ${area.name}`} tabela="study_projects" paiId={area.id} itens={cursosDaArea.map((p) => ({ id: p.id, nome: p.name, cor: p.color, pausado: p.archived, detalhe: p.archived ? "Pausado" : resumo(p.id) }))} ativos={area.parallel_mode === "curso" ? Math.min(area.modules_at_once, area.daily_lessons) : 0} />}
          <EditarArea area={area} />
        </span>
      </header>

      {agora.length ? (
        <>
          <p className="agora__rot">{emCurso.length ? "Agora" : `Começa ${dm(agora[0].inicio!).slice(0, 5)}`}</p>
          <div className="agora__atuais">
            {agora.map((r) => (
              <Link key={r.d.id} href={`/estudos/d/${r.d.id}`} className="agora__atual" style={{ "--c": r.p.color } as React.CSSProperties}>
                <small><i aria-hidden />{r.p.name}</small>
                <b>{r.d.name}</b>
                <span className="agora__barra"><i style={{ width: `${pct(r.feitas, r.total)}%` }} /></span>
                <span className="agora__info"><span>{r.feitas}/{r.total} aulas</span>{r.fim && <span>até {dm(r.fim).slice(0, 5)}</span>}</span>
              </Link>
            ))}
          </div>
          {proximos.length > 0 && (
            <>
              <p className="agora__rot">A seguir</p>
              <ol className="agora__lista">
                {proximos.map((r) => (
                  <li key={r.d.id}>
                    <Link href={`/estudos/d/${r.d.id}`}>
                      <time>{dm(r.inicio!).slice(0, 5)}</time>
                      <i style={{ background: r.p.color }} aria-hidden />
                      <span><b>{r.d.name}</b><small>{r.p.name} · {plural(r.total - r.feitas, "aula", "aulas")}</small></span>
                    </Link>
                  </li>
                ))}
              </ol>
            </>
          )}
          {resto > 0 && <p className="agora__fim">+ {plural(resto, "módulo", "módulos")} depois</p>}
        </>
      ) : <p className="bloco__vazio">{tot && fe >= tot ? "Tudo concluído nesta área." : "Nenhum módulo na fila."}</p>}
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
          <small>{r.area?.area.name ?? "Sem área"}{p.archived ? " · pausado (fora da fila)" : ativos.length > 1 ? ` · ${ativos.indexOf(p) + 1}º na fila` : ""}</small>
        </div>
        <EditarProjeto projeto={p} areas={d.areas} />
      </header>

      <div className="nums">
        <div><small>Aulas feitas</small><b className="pos">{r.feitas}<span className="nums__de">/{r.total}</span></b><span>{pct(r.feitas, r.total)}% · faltam {r.total - r.feitas}</span></div>
        <div><small>Módulos</small><b>{r.mods.length}</b><span>{r.concluidos} {r.concluidos === 1 ? "concluído" : "concluídos"}</span></div>
        <div><small>Horas estudadas</small><b>{horas(r.minutos)}</b><span>No relógio</span></div>
        <div><small>Termina em</small><b className="nums__texto">{p.archived ? "Pausado" : r.fim ? dm(r.fim) : "—"}</b><span>{r.meta ? `Meta: ${dm(r.meta.alvo)}` : r.inicio && r.inicio > hoje ? `Começa ${dm(r.inicio)}` : "No ritmo de hoje"}</span></div>
      </div>
      {r.meta && !r.meta.cabe && <Meta meta={r.meta} area={r.area?.area.name ?? ""} />}

      {!p.archived && r.linhas.length > 0 && (
        <section className="bloco estudos__bloco">
          <h2 className="sec__h">Linha do tempo<span className="sec__act hide-mobile">{r.area ? `${r.area.area.daily_lessons} ${r.area.area.daily_lessons === 1 ? "aula" : "aulas"} por dia${r.area.area.daily_lessons > 1 ? ` · ${juntos(r.area.area)}` : ""}` : ""}</span></h2>
          <LinhaDoCurso linhas={r.linhas} hoje={hoje} cor={p.color} />
        </section>
      )}

      {deHoje.length > 0 && (
        <section className="bloco estudos__bloco">
          <h2 className="sec__h">Hoje<em>{deHoje.filter((x) => !x.feita).length}</em></h2>
          <ul className="aulas-dia">
            {deHoje.map(({ d: m, aula, feita }) => <AulaDoDia key={aula.id} aula={aula} titulo={nomeDaAula(m, aula)} projeto={p.name} cor={p.color} feita={feita} />)}
          </ul>
        </section>
      )}

      <section className="bloco estudos__bloco">
        <h2 className="sec__h">Módulos<em>{r.mods.length}</em>{r.mods.length > 1 && <span className="sec__act"><OrdemDaFila titulo={`Ordem dos módulos · ${p.name}`} tabela="study_disciplines" paiId={p.id} itens={r.mods.map((m) => { const a = d.aulasDe(m.id); return { id: m.id, nome: m.name, cor: p.color, detalhe: `${a.filter((x) => x.done_on).length}/${a.length} aulas` }; })} /></span>}</h2>
        {r.mods.length ? (
          <ol className="mods" style={{ "--c": p.color } as React.CSSProperties}>
            {r.mods.map((m, k) => {
              const aulasM = d.aulasDe(m.id);
              const fe = aulasM.filter((a) => a.done_on).length, to = aulasM.length;
              const linha = porModulo.get(m.id);
              const estado = to && fe >= to ? "feito" : linha?.inicio && linha.inicio <= hoje ? "agora" : "fila";
              const quando = estado === "feito" ? (linha?.fim ? `concluído em ${dm(linha.fim).slice(0, 5)}` : "concluído") : linha?.inicio && linha.fim ? (estado === "agora" ? `até ${dm(linha.fim).slice(0, 5)}` : `${dm(linha.inicio).slice(0, 5)} → ${dm(linha.fim).slice(0, 5)}`) : p.archived ? "pausado" : "";
              return (
                <li key={m.id} className={`is-${estado}`}>
                  <Link href={`/estudos/d/${m.id}`}>
                    <span className="mods__n">{estado === "feito" ? "✓" : k + 1}</span>
                    <span className="mods__t"><b>{m.name}</b><small>{fe}/{to} aulas{quando ? ` · ${quando}` : ""}{estado === "agora" ? " · em andamento" : ""}</small></span>
                    <span className="mods__barra" aria-hidden><i style={{ width: `${pct(fe, to)}%` }} /></span>
                  </Link>
                </li>
              );
            })}
          </ol>
        ) : <p className="bloco__vazio">Nenhum módulo ainda.</p>}
        <div className="modulos__novo"><NovaDisciplina projetoId={p.id} /></div>
      </section>
    </>
  );
}
