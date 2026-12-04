// O roadmap de uma área de estudos: uma barra por módulo, da semana em que começa à semana em que termina,
// com a parte já feita mais forte. Componente do servidor (CSS grid, uma coluna por semana).
import Link from "next/link";
import { diferencaDias, diaDaSemana, somarDias } from "@/lib/datas";
import type { Disciplina, ProjetoEstudo } from "@/lib/trilhas";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const dm = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`;
const segunda = (iso: string) => somarDias(iso, -((diaDaSemana(iso) + 6) % 7));

export type LinhaRoadmap = { d: Disciplina; p: ProjetoEstudo; total: number; feitas: number; inicio: string | null; fim: string | null };

export function RoadmapEstudos({ linhas, hoje }: { linhas: LinhaRoadmap[]; hoje: string }) {
  const comData = linhas.filter((l) => l.total > 0 && l.inicio && l.fim);
  if (!comData.length) return <p className="bloco__vazio">O roadmap aparece quando houver módulos com aulas.</p>;
  const ini = segunda([hoje, ...comData.map((l) => l.inicio!)].sort()[0]);
  const fimGeral = comData.map((l) => l.fim!).sort().pop()!;
  const n = Math.min(156, Math.floor(diferencaDias(ini, fimGeral) / 7) + 1);
  const semana = (iso: string) => Math.max(0, Math.min(n - 1, Math.floor(diferencaDias(ini, iso) / 7)));
  const semanas = Array.from({ length: n }, (_, i) => somarDias(ini, i * 7));
  const hojeCol = semana(hoje);
  return (
    <div className="gantt__rolo">
      <div className="gantt gantt--estudos" style={{ "--n": n } as React.CSSProperties} role="img" aria-label="Roadmap dos módulos">
        <span className="gantt__canto" />
        {semanas.map((s, i) => {
          const novoMes = i === 0 || s.slice(5, 7) !== semanas[i - 1].slice(5, 7);
          return <small key={s} className="gantt__mes" style={{ gridColumn: i + 2 }}>{novoMes ? `${MESES[Number(s.slice(5, 7)) - 1]}${s.slice(0, 4) !== hoje.slice(0, 4) || i === 0 ? `/${s.slice(2, 4)}` : ""}` : ""}</small>;
        })}
        {comData.map((l, k) => {
          const a = semana(l.inicio!), b = semana(l.fim!);
          const pct = Math.round((l.feitas / l.total) * 100);
          const acabou = l.feitas >= l.total;
          return (
            <div key={l.d.id} className="gantt__linha" style={{ gridRow: k + 2 }}>
              <div className="gantt__nome"><i style={{ background: l.p.color }} aria-hidden /><Link href={`/estudos/d/${l.d.id}`}><b>{l.d.name}</b></Link><small>{l.p.name} · {l.feitas}/{l.total}</small></div>
              <span className="gantt__trilha" aria-hidden />
              {k === 0 && <span className="gantt__hoje" style={{ gridColumn: hojeCol + 2, gridRow: `2 / span ${comData.length}` }} aria-hidden />}
              <span className="gantt__barra gantt__barra--progresso" style={{ gridColumn: `${a + 2} / ${b + 3}`, "--c": l.p.color, "--p": `${pct}%` } as React.CSSProperties}
                title={`${l.d.name}: ${l.feitas} de ${l.total} aulas (${pct}%) · ${acabou ? `terminou em ${dm(l.fim!)}` : `${l.inicio! > hoje ? `começa em ${dm(l.inicio!)} · ` : ""}termina em ${dm(l.fim!)}`}`} />
              {b + 1 < n && <em className="gantt__fim" style={{ gridColumn: `${b + 3} / span 4` }}>{acabou ? "✓" : dm(l.fim!)}</em>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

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
        <span>{ini ? <>{ini <= hoje ? "Começou" : "Começa"} <b>{dmA(ini)}</b></> : ""}</span>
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
