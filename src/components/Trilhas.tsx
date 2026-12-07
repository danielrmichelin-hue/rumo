"use client";

// Estudos: o relógio da aula, os formulários (área, curso, módulo) e a lista de aulas de um módulo.
// No banco: curso = study_projects, módulo = study_disciplines.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Bell, BellOff, Check, ChevronsUp, ListOrdered, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import {
  apagarAreaEstudo, apagarAula, apagarDisciplina, apagarProjetoEstudo, concluirAula, criarAreaEstudo, criarAreasEstudo, criarDisciplina, criarProjetoEstudo, desfazerAula,
  moverNaFila, ordenarEstudo, salvarAreaEstudo, salvarAula, salvarDisciplina, salvarLembreteEstudo, salvarProjetoEstudo,
} from "@/app/(app)/acoes";
import { hojeISO, numeroBR, SEMANA_CURTA } from "@/lib/datas";
import * as R from "@/lib/relogio";
import type { Area, Aula, Disciplina, ProjetoEstudo } from "@/lib/trilhas";
import { useAvisar } from "./Avisos";
import { Painel } from "./Comuns";

// ---------- a aula do dia (o relógio é separado: RelogioDoCanto em Relogio.tsx) ----------

/** Uma aula do dia: "Concluí" registra; se ela estiver escolhida no relógio, leva os minutos dele */
export function AulaDoDia({ aula, titulo, projeto, cor, feita }: { aula: Aula; titulo: string; projeto: string; cor: string; feita: boolean }) {
  const r = R.useRelogio();
  const noRelogio = r.pronto && r.alvo?.aula === aula.id;
  R.useTique(noRelogio && !!r.desde);
  const [pendente, iniciar] = useTransition();
  const avisar = useAvisar();
  const ms = noRelogio ? R.passado(r) : 0;

  if (feita) {
    return (
      <li className="aula-dia is-feita">
        <span className="aula-dia__marca" style={{ background: cor }}><Check aria-hidden /></span>
        <div className="aula-dia__t"><Link href={`/estudos/d/${aula.discipline_id}`}><b>{titulo}</b></Link><small>{projeto} · feita{aula.minutes ? ` em ${aula.minutes} min` : ""}</small></div>
        <button type="button" className="icon-btn" aria-label="Desfazer" disabled={pendente} onClick={() => iniciar(() => desfazerAula(aula.id))}><RotateCcw size={15} /></button>
      </li>
    );
  }
  return (
    <li className={`aula-dia${noRelogio ? " is-rodando" : ""}`}>
      <span className="aula-dia__anel" style={{ "--p": 0, "--c": cor } as React.CSSProperties} aria-hidden />
      <div className="aula-dia__t"><Link href={`/estudos/d/${aula.discipline_id}`}><b>{titulo}</b></Link><small>{projeto}{noRelogio ? ` · no relógio${ms ? ` (${R.formatar(ms)})` : ""}` : ""}</small></div>
      <span className="aula-dia__acoes">
        <button type="button" className="btn btn--sm" disabled={pendente} onClick={() => iniciar(async () => {
          const minutos = noRelogio ? R.minutosDeFoco(r) : null;
          const res = await concluirAula(aula.id, minutos);
          if (!res.ok) return avisar({ texto: "Não foi possível registrar." });
          if (noRelogio) R.concluida();
          avisar({ texto: `${titulo} concluída${minutos ? ` em ${minutos} min` : ""}.`, acao: { rotulo: "Desfazer", fazer: () => iniciar(() => desfazerAula(aula.id)) } });
        })} aria-label="Concluí" title="Concluí"><Check aria-hidden /><span className="aula-dia__rot">Concluí</span></button>
      </span>
    </li>
  );
}

// ---------- começar, áreas, cursos, módulos ----------

export function CriarAreas() {
  const [pendente, iniciar] = useTransition();
  return <button type="button" className="btn" disabled={pendente} onClick={() => iniciar(() => criarAreasEstudo())}><Plus aria-hidden />Criar Profissional e Intelectual</button>;
}

export function EditarArea({ area }: { area: Area }) {
  const [aberto, setAberto] = useState(false);
  const [v, setV] = useState({ name: area.name, aulas: String(area.daily_lessons), juntos: area.modules_at_once, modo: area.parallel_mode, dias: area.weekdays });
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  return (
    <>
      <button type="button" className="icon-btn" aria-label={`Ajustar ${area.name}`} onClick={() => setAberto(true)}><Pencil size={15} /></button>
      {aberto && (
        <Painel titulo={area.name} fechar={() => setAberto(false)}>
          <form className="detail" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); iniciar(async () => { const r = await salvarAreaEstudo(area.id, { name: v.name, daily_lessons: Number(v.aulas), modules_at_once: Math.min(v.juntos, Math.max(1, Number(v.aulas))), parallel_mode: v.modo, weekdays: v.dias }); if (!r.ok) return setErro(r.erro ?? "Erro."); setAberto(false); }); }}>
            <label className="field">Nome<input className="input" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={60} /></label>
            <label className="field">Aulas por dia (1 aula = 1 hora)<input className="input" inputMode="numeric" value={v.aulas} onChange={(e) => setV({ ...v, aulas: e.target.value.replace(/\D/g, "").slice(0, 2) })} /></label>
            {Number(v.aulas) > 1 && (() => {
              const n = Math.min(v.juntos, Number(v.aulas));
              const opcoes = [{ juntos: 1, modo: "modulo" as const, r: "Um módulo por vez" }, ...Array.from({ length: Math.min(4, Number(v.aulas)) - 1 }, (_, i) => i + 2).flatMap((k) => [{ juntos: k, modo: "curso" as const, r: `${k} cursos juntos` }, { juntos: k, modo: "modulo" as const, r: `${k} módulos juntos` }])];
              return (
                <div className="field">Ao mesmo tempo
                  <span className="chips">{opcoes.map((o) => (
                    <button key={o.r} type="button" className="chip" aria-pressed={n === o.juntos && (o.juntos === 1 || v.modo === o.modo)} onClick={() => setV({ ...v, juntos: o.juntos, modo: o.modo })}>{o.r}</button>
                  ))}</span>
                  <small className="field__dica">{n === 1 ? `As ${v.aulas} aulas do dia são do mesmo módulo; quando ele acaba, entra o próximo da fila.` : v.modo === "curso" ? `Os ${n} primeiros cursos da fila andam juntos, cada um no seu módulo da vez (${Number(v.aulas) % n === 0 ? `${Number(v.aulas) / n} ${Number(v.aulas) / n === 1 ? "aula" : "aulas"} de cada por dia` : "as aulas do dia se dividem entre eles"}). Quando um curso acaba, o próximo da fila entra. Quem fica junto você escolhe em "Ordem".` : `As ${v.aulas} aulas do dia se dividem entre os ${n} primeiros módulos da fila.`}</small>
                </div>
              );
            })()}
            <div className="field">Dias de estudo
              <span className="chips">{[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <button key={d} type="button" className="chip" aria-pressed={v.dias.includes(d)} onClick={() => setV({ ...v, dias: v.dias.includes(d) ? v.dias.filter((x) => x !== d) : [...v.dias, d] })}>{SEMANA_CURTA[d]}</button>
              ))}</span>
            </div>
            {erro && <p className="note note--err" role="alert">{erro}</p>}
            <div className="detail__foot">
              <button className="btn btn--ghost btn--sm" type="button" onClick={() => { if (confirm(`Apagar a área "${area.name}" com todos os cursos, módulos e aulas dela?`)) iniciar(async () => { await apagarAreaEstudo(area.id); setAberto(false); }); }}><Trash2 aria-hidden />Apagar</button>
              <button className="btn" type="submit" disabled={pendente} style={{ marginLeft: "auto" }}>{pendente ? "Guardando…" : "Guardar"}</button>
            </div>
          </form>
        </Painel>
      )}
    </>
  );
}

export function NovaArea() {
  const [nome, setNome] = useState("");
  const [aulas, setAulas] = useState("1");
  const [pendente, iniciar] = useTransition();
  const avisar = useAvisar();
  return (
    <form className="trilha-novo trilha-novo--disc" onSubmit={(e) => { e.preventDefault(); iniciar(async () => { const r = await criarAreaEstudo(nome, Number(aulas)); if (!r.ok) return avisar({ texto: r.erro ?? "Erro." }); setNome(""); }); }}>
      <input className="input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nova área (ex.: Idiomas)" maxLength={60} aria-label="Nova área" />
      <label className="trilha-novo__n"><input className="input" inputMode="numeric" value={aulas} onChange={(e) => setAulas(e.target.value.replace(/\D/g, "").slice(0, 2))} aria-label="Aulas por dia" /><small>por dia</small></label>
      <button className="btn btn--line btn--sm" type="submit" disabled={pendente || !nome.trim()}><Plus aria-hidden />Área</button>
    </form>
  );
}

/** O "+" das abas: cria o curso (nome e área) e abre a aba dele */
export function NovoCurso({ areas }: { areas: Area[] }) {
  const [aberto, setAberto] = useState(false);
  const [v, setV] = useState({ nome: "", area: areas[0]?.id ?? "" });
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const router = useRouter();
  return (
    <>
      <button type="button" className="estudos-nav__novo" aria-label="Novo curso" title="Novo curso" onClick={() => setAberto(true)}><Plus aria-hidden /><span>Novo curso</span></button>
      {aberto && (
        <Painel titulo="Novo curso" fechar={() => setAberto(false)}>
          <form className="detail" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); iniciar(async () => {
            const r = await criarProjetoEstudo(v.area, v.nome);
            if (!r.ok || !r.id) return setErro(r.erro ?? "Erro.");
            setAberto(false); setV({ nome: "", area: v.area }); router.push(`/estudos?c=${r.id}`);
          }); }}>
            <label className="field">Nome<input className="input" value={v.nome} onChange={(e) => setV({ ...v, nome: e.target.value })} placeholder="Ex.: Marketing, História" maxLength={80} autoFocus /></label>
            <label className="field">Área<select className="input" value={v.area} onChange={(e) => setV({ ...v, area: e.target.value })}>{areas.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.daily_lessons} {a.daily_lessons === 1 ? "aula" : "aulas"} por dia</option>)}</select></label>
            {erro && <p className="note note--err" role="alert">{erro}</p>}
            <div className="detail__foot"><button className="btn" type="submit" disabled={pendente || !v.nome.trim() || !v.area} style={{ marginLeft: "auto" }}>{pendente ? "Criando…" : "Criar curso"}</button></div>
          </form>
        </Painel>
      )}
    </>
  );
}

export function NovaDisciplina({ projetoId }: { projetoId: string }) {
  const [nome, setNome] = useState("");
  const [aulas, setAulas] = useState("28");
  const [pendente, iniciar] = useTransition();
  const avisar = useAvisar();
  return (
    <form className="trilha-novo trilha-novo--disc" onSubmit={(e) => { e.preventDefault(); iniciar(async () => { const r = await criarDisciplina(projetoId, nome, Number(aulas)); if (!r.ok) return avisar({ texto: r.erro ?? "Erro." }); setNome(""); }); }}>
      <input className="input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Novo módulo (ex.: Tráfego, SEO)" maxLength={80} aria-label="Novo módulo" />
      <label className="trilha-novo__n"><input className="input" inputMode="numeric" value={aulas} onChange={(e) => setAulas(e.target.value.replace(/\D/g, "").slice(0, 4))} aria-label="Quantas aulas" /><small>aulas</small></label>
      <button className="btn btn--line btn--sm" type="submit" disabled={pendente || !nome.trim() || !Number(aulas)}><Plus aria-hidden />Módulo</button>
    </form>
  );
}

export function MoverFila({ tabela, id, primeiro, ultimo }: { tabela: "study_projects" | "study_disciplines"; id: string; primeiro: boolean; ultimo: boolean }) {
  const [pendente, iniciar] = useTransition();
  return (
    <span className="trilha-mover">
      <button type="button" className="icon-btn" aria-label="Subir na fila" disabled={pendente || primeiro} onClick={() => iniciar(() => moverNaFila(tabela, id, -1))}><ArrowUp size={14} /></button>
      <button type="button" className="icon-btn" aria-label="Descer na fila" disabled={pendente || ultimo} onClick={() => iniciar(() => moverNaFila(tabela, id, 1))}><ArrowDown size={14} /></button>
    </span>
  );
}

export function EditarProjeto({ projeto, areas }: { projeto: ProjetoEstudo; areas: Area[] }) {
  const [aberto, setAberto] = useState(false);
  const [v, setV] = useState({ name: projeto.name, area_id: projeto.area_id, archived: projeto.archived, target_on: projeto.target_on ?? "" });
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  return (
    <>
      <button type="button" className="btn btn--line btn--sm" aria-label={`Ajustar ${projeto.name}`} onClick={() => setAberto(true)}><Pencil aria-hidden />Ajustar</button>
      {aberto && (
        <Painel titulo={projeto.name} fechar={() => setAberto(false)}>
          <form className="detail" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); iniciar(async () => { const r = await salvarProjetoEstudo(projeto.id, v); if (!r.ok) return setErro(r.erro ?? "Erro."); setAberto(false); }); }}>
            <label className="field">Nome<input className="input" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={80} /></label>
            <label className="field">Área<select className="input" value={v.area_id} onChange={(e) => setV({ ...v, area_id: e.target.value })}>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
            <label className="field">Meta: terminar até (opcional)<input className="input" type="date" value={v.target_on} onChange={(e) => setV({ ...v, target_on: e.target.value })} /></label>
            <label className="check-line"><input type="checkbox" checked={v.archived} onChange={(e) => setV({ ...v, archived: e.target.checked })} />Pausado (sai da fila e do roadmap)</label>
            {erro && <p className="note note--err" role="alert">{erro}</p>}
            <div className="detail__foot">
              <button className="btn btn--ghost btn--sm" type="button" onClick={() => { if (confirm(`Apagar o curso "${projeto.name}" com todos os módulos e aulas?`)) iniciar(async () => { await apagarProjetoEstudo(projeto.id); setAberto(false); location.assign("/estudos"); }); }}><Trash2 aria-hidden />Apagar</button>
              <button className="btn" type="submit" disabled={pendente} style={{ marginLeft: "auto" }}>{pendente ? "Guardando…" : "Guardar"}</button>
            </div>
          </form>
        </Painel>
      )}
    </>
  );
}

export function EditarDisciplina({ disciplina, total, projetos, voltar }: { disciplina: Disciplina; total: number; projetos: ProjetoEstudo[]; voltar?: string }) {
  const [aberto, setAberto] = useState(false);
  const [v, setV] = useState({ name: disciplina.name, aulas: String(total), project_id: disciplina.project_id });
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  return (
    <>
      <button type="button" className="btn btn--line btn--sm" onClick={() => setAberto(true)}><Pencil aria-hidden />Ajustar</button>
      {aberto && (
        <Painel titulo={disciplina.name} fechar={() => setAberto(false)}>
          <form className="detail" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); iniciar(async () => { const r = await salvarDisciplina(disciplina.id, { name: v.name, aulas: Number(v.aulas), project_id: v.project_id }); if (!r.ok) return setErro(r.erro ?? "Erro."); setAberto(false); }); }}>
            <label className="field">Nome<input className="input" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={80} /></label>
            <label className="field">Quantas aulas<input className="input" inputMode="numeric" value={v.aulas} onChange={(e) => setV({ ...v, aulas: e.target.value.replace(/\D/g, "").slice(0, 4) })} /></label>
            <label className="field">Curso<select className="input" value={v.project_id} onChange={(e) => setV({ ...v, project_id: e.target.value })}>{projetos.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            {erro && <p className="note note--err" role="alert">{erro}</p>}
            <div className="detail__foot">
              <button className="btn btn--ghost btn--sm" type="button" onClick={() => { if (confirm(`Apagar "${disciplina.name}" e as aulas dela?`)) iniciar(async () => { await apagarDisciplina(disciplina.id); setAberto(false); if (voltar) location.assign(voltar); }); }}><Trash2 aria-hidden />Apagar</button>
              <button className="btn" type="submit" disabled={pendente} style={{ marginLeft: "auto" }}>{pendente ? "Guardando…" : "Guardar"}</button>
            </div>
          </form>
        </Painel>
      )}
    </>
  );
}

// ---------- as aulas de um módulo ----------

/** Uma aula na lista: marcar feita (hoje) e abrir para o título, a anotação, a data e os minutos */
export function LinhaAula({ aula, proxima }: { aula: Aula; proxima: boolean }) {
  const [aberto, setAberto] = useState(false);
  const [v, setV] = useState({ title: aula.title ?? "", note: aula.note ?? "", done_on: aula.done_on ?? "", minutes: aula.minutes ? String(aula.minutes) : "" });
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const hoje = hojeISO();
  return (
    <li className={`aula${aula.done_on ? " is-feita" : ""}${proxima ? " is-proxima" : ""}`}>
      <button type="button" role="checkbox" aria-checked={!!aula.done_on} aria-label={`Aula ${aula.number}${aula.done_on ? ", feita" : ""}`} className="check" disabled={pendente}
        onClick={() => iniciar(async () => { if (aula.done_on) await desfazerAula(aula.id); else { await concluirAula(aula.id, null); if (R.ler().alvo?.aula === aula.id) R.concluida(); } })}>
        {aula.done_on && <Check aria-hidden />}
      </button>
      <button type="button" className="aula__t" onClick={() => setAberto(true)}>
        <b>Aula {aula.number}{aula.title ? `: ${aula.title}` : ""}</b>
        <small>{aula.done_on ? `Feita em ${aula.done_on.split("-").reverse().join("/")}${aula.minutes ? ` · ${aula.minutes} min` : ""}` : proxima ? "A próxima" : ""}{aula.note ? " · com anotação" : ""}</small>
      </button>
      {aberto && (
        <Painel titulo={`Aula ${aula.number}`} fechar={() => setAberto(false)}>
          <form className="detail" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); iniciar(async () => {
            const r = await salvarAula(aula.id, { title: v.title, note: v.note, done_on: v.done_on || null, minutes: v.minutes ? numeroBR(v.minutes) : null });
            if (!r.ok) return setErro(r.erro ?? "Erro."); setAberto(false);
          }); }}>
            <label className="field">Título (opcional)<input className="input" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} placeholder="Ex.: Vieses cognitivos" maxLength={160} /></label>
            <label className="field">Anotação<textarea className="input" rows={6} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} placeholder="O que ficou da aula, o link da conversa com a IA…" maxLength={4000} /></label>
            <div className="fields" style={{ gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)" }}>
              <label className="field">Feita em<input className="input" type="date" value={v.done_on} max={hoje} onChange={(e) => setV({ ...v, done_on: e.target.value })} /></label>
              <label className="field">Minutos<input className="input" inputMode="numeric" value={v.minutes} onChange={(e) => setV({ ...v, minutes: e.target.value.replace(/\D/g, "").slice(0, 4) })} disabled={!v.done_on} /></label>
            </div>
            {erro && <p className="note note--err" role="alert">{erro}</p>}
            <div className="detail__foot">
              <button className="btn btn--ghost btn--sm" type="button" onClick={() => { if (confirm(`Apagar a aula ${aula.number}? As seguintes sobem um número.`)) iniciar(async () => { const r = await apagarAula(aula.id); if (!r.ok) return setErro(r.erro ?? "Erro."); setAberto(false); }); }}><Trash2 aria-hidden />Apagar aula</button>
              <button className="btn" type="submit" disabled={pendente} style={{ marginLeft: "auto" }}>{pendente ? "Guardando…" : "Guardar"}</button>
            </div>
          </form>
        </Painel>
      )}
    </li>
  );
}

/** O horário do aviso das aulas do dia no celular */
export function LembreteEstudo({ hora }: { hora: string | null }) {
  const [aberto, setAberto] = useState(false);
  const [v, setV] = useState(hora?.slice(0, 5) ?? "");
  const [pendente, iniciar] = useTransition();
  const avisar = useAvisar();
  const guardar = (h: string | null) => iniciar(async () => {
    const r = await salvarLembreteEstudo(h);
    if (!r.ok) return avisar({ texto: r.erro ?? "Erro." });
    setAberto(false);
    avisar({ texto: h ? `Aviso das aulas às ${h}, nos dias de estudo.` : "Aviso das aulas desligado." });
  });
  return (
    <>
      <button type="button" className="btn btn--line btn--sm" onClick={() => { setV(hora?.slice(0, 5) ?? ""); setAberto(true); }} title="Aviso das aulas no celular">
        {hora ? <Bell aria-hidden /> : <BellOff aria-hidden />}{hora ? hora.slice(0, 5) : "Aviso"}
      </button>
      {aberto && (
        <Painel titulo="Aviso das aulas" fechar={() => setAberto(false)}>
          <form className="detail" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); guardar(v || null); }}>
            <label className="field">Horário (nos dias de estudo, chega no celular com as aulas que faltam)<input className="input" type="time" value={v} onChange={(e) => setV(e.target.value)} /></label>
            <div className="detail__foot">
              {hora && <button className="btn btn--ghost btn--sm" type="button" disabled={pendente} onClick={() => guardar(null)}><BellOff aria-hidden />Desligar</button>}
              <button className="btn" type="submit" disabled={pendente || !v} style={{ marginLeft: "auto" }}>{pendente ? "Guardando…" : "Guardar"}</button>
            </div>
          </form>
        </Painel>
      )}
    </>
  );
}

/** No celular, a barra de cursos rola até a aba aberta */
export function RolarAbaAtual({ chave }: { chave: string }) {
  useEffect(() => {
    const lista = document.querySelector<HTMLElement>(".estudos-nav__lista");
    const item = lista?.querySelector<HTMLElement>("[aria-current='page']");
    if (lista && item && lista.scrollWidth > lista.clientWidth + 4) lista.scrollLeft = item.offsetLeft - (lista.clientWidth - item.offsetWidth) / 2;
  }, [chave]);
  return null;
}

/** Escolher a ordem da fila de uma vez: cursos de uma área ou módulos de um curso */
export function OrdemDaFila({ titulo, tabela, paiId, itens, ativos = 0 }: { titulo: string; tabela: "study_projects" | "study_disciplines"; paiId: string; itens: { id: string; nome: string; cor?: string; detalhe?: string; pausado?: boolean }[]; ativos?: number }) {
  const [aberto, setAberto] = useState(false);
  const [lista, setLista] = useState(itens);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const mover = (i: number, j: number) => { if (j < 0 || j >= lista.length) return; const l = [...lista]; const [x] = l.splice(i, 1); l.splice(j, 0, x); setLista(l); };
  return (
    <>
      <button type="button" className="btn btn--line btn--sm" onClick={() => { setLista(itens); setErro(null); setAberto(true); }}><ListOrdered aria-hidden />Ordem</button>
      {aberto && (
        <Painel titulo={titulo} fechar={() => setAberto(false)}>
          <ol className="ordem">
            {lista.map((x, i) => (
              <li key={x.id}>
                <span className="ordem__n">{i + 1}</span>
                {x.cor && <i style={{ background: x.cor }} aria-hidden />}
                <span className="ordem__t"><b>{x.nome}{ativos > 0 && lista.filter((y) => !y.pausado).indexOf(x) > -1 && lista.filter((y) => !y.pausado).indexOf(x) < ativos && <em className="ordem__ativo">estudando agora</em>}</b>{x.detalhe && <small>{x.detalhe}</small>}</span>
                <button type="button" className="icon-btn" aria-label={`Primeiro: ${x.nome}`} title="Primeiro da fila" disabled={i === 0} onClick={() => mover(i, 0)}><ChevronsUp size={16} /></button>
                <button type="button" className="icon-btn" aria-label={`Subir ${x.nome}`} disabled={i === 0} onClick={() => mover(i, i - 1)}><ArrowUp size={15} /></button>
                <button type="button" className="icon-btn" aria-label={`Descer ${x.nome}`} disabled={i === lista.length - 1} onClick={() => mover(i, i + 1)}><ArrowDown size={15} /></button>
              </li>
            ))}
          </ol>
          {erro && <p className="note note--err" role="alert">{erro}</p>}
          <div className="detail__foot" style={{ marginTop: 14 }}>
            <button className="btn" type="button" disabled={pendente} style={{ marginLeft: "auto" }} onClick={() => iniciar(async () => {
              const res = await ordenarEstudo(tabela, paiId, lista.map((x) => x.id));
              if (!res.ok) return setErro(res.erro ?? "Erro.");
              setAberto(false);
            })}>{pendente ? "Guardando…" : "Guardar a ordem"}</button>
          </div>
        </Painel>
      )}
    </>
  );
}
