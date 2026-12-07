// Os roadmaps de Estudos (componentes do servidor): a linha do tempo de um curso e o roadmap dos cursos do Painel.
import Link from "next/link";
import { diferencaDias, somarDias } from "@/lib/datas";
import type { Disciplina, ProjetoEstudo } from "@/lib/trilhas";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const dm = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`;

export type LinhaRoadmap = { d: Disciplina; p: ProjetoEstudo; total: number; feitas: number; inicio: string | null; fim: string | null };

/**
 * O roadmap de um curso numa linha só: os módulos em sequência, cada um com a largura das suas aulas, numerados como na
 * lista. Feitos em cor cheia, o de agora com a parte feita mais forte, os próximos claros. A marca "você está aqui" é a
 * proporção de aulas feitas; os meses embaixo saem das datas previstas de cada módulo. Tocar num trecho abre o módulo.
 */
export function LinhaDoCurso({ linhas, hoje, cor }: { linhas: LinhaRoadmap[]; hoje: string; cor: string }) {
  const mods = linhas.map((l, i) => ({ ...l, n: i + 1 })).filter((l) => l.total > 0);
  const total = mods.reduce((t, l) => t + l.total, 0);
  if (!total) return <p className="bloco__vazio">A linha do tempo aparece quando houver módulos com aulas.</p>;
  let acc = 0;
  const segs = mods.map((l) => { const a = acc; acc += l.total; return { ...l, de: (a / total) * 100, w: (l.total / total) * 100 }; });
  const feitas = mods.reduce((t, l) => t + l.feitas, 0);
  const comData = segs.filter((l) => l.inicio && l.fim);
  const ini = comData.map((l) => l.inicio!).sort()[0];
  const fim = comData.map((l) => l.fim!).sort().pop();
  // Onde cai uma data na faixa: dentro do trecho do módulo daquele dia (proporção dos dias), ou no começo do próximo
  const posDe = (iso: string) => {
    for (const l of comData) {
      if (iso < l.inicio!) return l.de;
      if (iso <= l.fim!) { const dias = diferencaDias(l.inicio!, l.fim!) + 1; return l.de + l.w * (diferencaDias(l.inicio!, iso) / dias); }
    }
    return 100;
  };
  const meses: { iso: string; rot: string; pos: number }[] = [];
  if (ini && fim) for (let m = `${ini.slice(0, 7)}-01`; m <= fim; m = somarDias(m, 32).slice(0, 7) + "-01") {
    if (m > ini) meses.push({ iso: m, rot: `${MESES[Number(m.slice(5, 7)) - 1]}${m.slice(5, 7) === "01" ? `/${m.slice(2, 4)}` : ""}`, pos: posDe(m) });
  }
  const aqui = (feitas / total) * 100;
  const dmA = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
  return (
    <div className="linha-curso" style={{ "--c": cor } as React.CSSProperties}>
      <div className="linha-curso__pontas">
        <span>{ini ? <>{feitas > 0 ? "Começou" : "Começa"} <b>{dmA(ini)}</b></> : ""}</span>
        <span>{feitas}/{total} aulas · {Math.round(aqui)}%</span>
        <span>{fim ? <>Termina <b>{dmA(fim)}</b></> : ""}</span>
      </div>
      <div className="linha-curso__faixa" role="list" aria-label="Linha do tempo dos módulos">
        {segs.map((l) => {
          const estado = l.feitas >= l.total ? "feito" : l.feitas > 0 || (l.inicio && l.inicio <= hoje) ? "agora" : "fila";
          return (
            <Link key={l.d.id} role="listitem" href={`/estudos/d/${l.d.id}`} className={`linha-curso__seg is-${estado}`}
              style={{ left: `${l.de}%`, width: `${l.w}%`, "--w": l.w, "--p": `${Math.round((l.feitas / l.total) * 100)}%` } as React.CSSProperties}
              title={`${l.n}. ${l.d.name} · ${l.feitas}/${l.total} aulas${l.inicio && l.fim ? ` · ${dm(l.inicio)} a ${dm(l.fim)}` : ""}`}>
              {l.w >= 1.8 && <span className={l.w < 4.5 ? "is-curto" : undefined}>{l.n}</span>}
            </Link>
          );
        })}
        {feitas > 0 && feitas < total && <i className="linha-curso__hoje" style={{ left: `${aqui}%` }} aria-hidden><em>você está aqui</em></i>}
      </div>
      <div className="linha-curso__meses" aria-hidden>
        {meses.map((m) => <small key={m.iso} style={{ left: `${m.pos}%` }}>{m.rot}</small>)}
      </div>
      <p className="linha-curso__leg"><span className="is-feito">Concluído</span><span className="is-agora">Agora</span><span className="is-fila">A seguir</span><span>Largura = aulas do módulo · números como na lista</span></p>
    </div>
  );
}

type CursoNoRoadmap = { id: string; nome: string; cor: string; total: number; feitas: number; modulos: { inicio: string; fim: string; nome: string }[] };

/**
 * O roadmap do Painel: uma linha por curso, todos na mesma régua de meses. A barra vai do começo ao fim previsto do curso,
 * com a parte feita mais forte e uma marca fina onde começa cada módulo; a linha de hoje corta tudo. Tocar abre o curso.
 */
export function RoadmapCursos({ grupos, hoje }: { grupos: { area: string; cursos: CursoNoRoadmap[] }[]; hoje: string }) {
  const todos = grupos.flatMap((g) => g.cursos).filter((c) => c.modulos.length);
  if (!todos.length) return <p className="bloco__vazio">O roadmap aparece quando houver módulos com aulas.</p>;
  const ini = [hoje, ...todos.flatMap((c) => c.modulos.map((m) => m.inicio))].sort()[0];
  const fim = todos.flatMap((c) => c.modulos.map((m) => m.fim)).sort().pop()!;
  const dias = diferencaDias(ini, fim) + 1;
  const pos = (iso: string) => Math.max(0, Math.min(100, (diferencaDias(ini, iso) / dias) * 100));
  const meses: { iso: string; rot: string }[] = [];
  for (let m = `${ini.slice(0, 7)}-01`; m <= fim; m = somarDias(m, 32).slice(0, 7) + "-01") {
    if (m > ini) meses.push({ iso: m, rot: `${MESES[Number(m.slice(5, 7)) - 1]}${m.slice(5, 7) === "01" ? `/${m.slice(2, 4)}` : ""}` });
  }
  const dmA = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
  return (
    <div className="rc">
      <div className="rc__linha rc__regua" aria-hidden>
        <span />
        <div className="rc__trilha">{meses.map((m) => <small key={m.iso} style={{ left: `${pos(m.iso)}%` }}>{m.rot}</small>)}</div>
      </div>
      {grupos.map((g) => (
        <div key={g.area} className="rc__grupo">
          {grupos.length > 1 && <p className="rc__area">{g.area}</p>}
          {g.cursos.filter((c) => c.modulos.length).map((c) => {
            const a = c.modulos.map((m) => m.inicio).sort()[0], b = c.modulos.map((m) => m.fim).sort().pop()!;
            const esq = pos(a), larg = Math.max(0.8, pos(b) + 100 / dias - esq);
            const feito = c.total ? (c.feitas / c.total) * 100 : 0;
            return (
              <Link key={c.id} href={`/estudos?c=${c.id}`} className="rc__linha" style={{ "--c": c.cor } as React.CSSProperties}>
                <span className="rc__nome"><i aria-hidden /><b>{c.nome}</b><small>{Math.round(feito)}% · até {dmA(b)}</small></span>
                <div className="rc__trilha">
                  <span className="rc__barra" style={{ left: `${esq}%`, width: `${larg}%`, "--p": `${feito}%` } as React.CSSProperties} title={`${c.nome}: ${c.feitas}/${c.total} aulas · ${dm(a)} a ${dm(b)}`}>
                    {c.modulos.slice(1).map((m) => <i key={m.inicio + m.nome} style={{ left: `${((pos(m.inicio) - esq) / larg) * 100}%` }} />)}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      ))}
      <div className="rc__linha rc__hoje-linha" aria-hidden>
        <span />
        <div className="rc__trilha"><i className={`rc__hoje${pos(hoje) < 6 ? " is-inicio" : pos(hoje) > 94 ? " is-fim" : ""}`} style={{ left: `${pos(hoje)}%` }}><em>hoje</em></i></div>
      </div>
    </div>
  );
}
