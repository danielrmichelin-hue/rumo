"use client";

// O relógio de estudo: uma mini interface no canto, em todas as telas, separada das aulas. Guardada vira um botão (ou a
// pílula com o tempo, se estiver contando); aberta, escolhe o tempo (25, 50, 60 min, outro, livre ou 25/5) e a disciplina,
// e "Concluí" registra a próxima aula dela com os minutos. Os avisos de fim de tempo e de bloco saem daqui.
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, ChevronDown, Pause, Play, RotateCcw, Timer } from "lucide-react";
import { concluirAula, desfazerAula, opcoesDoRelogio } from "@/app/(app)/acoes";
import * as R from "@/lib/relogio";
import { useAvisar } from "./Avisos";

type Opcoes = Awaited<ReturnType<typeof opcoesDoRelogio>>;
const TEMPOS: { v: R.Tempo; r: string }[] = [{ v: 25, r: "25 min" }, { v: 50, r: "50 min" }, { v: 60, r: "1 h" }, { v: "livre", r: "Livre" }, { v: "pomodoro", r: "25/5" }];

/** Aviso: som curto, vibração e notificação (com a tela aberta) */
function alertar(titulo: string, corpo: string) {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    [0, 0.25, 0.5].forEach((t, k) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = [660, 880, 990][k]; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.2);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.22);
    });
  } catch { /* sem som */ }
  try { navigator.vibrate?.([200, 100, 200]); } catch { /* sem vibração */ }
  try {
    if ("Notification" in window && Notification.permission === "granted") {
      navigator.serviceWorker?.ready.then((r) => r.showNotification(titulo, { body: corpo, tag: "rumo-relogio" })).catch(() => new Notification(titulo, { body: corpo }));
    }
  } catch { /* sem notificação */ }
}

export function RelogioDoCanto() {
  const r = R.useRelogio();
  R.useTique(!!r.desde);
  const [opcoes, setOpcoes] = useState<Opcoes | null>(null);
  const [outro, setOutro] = useState("");
  const [pendente, iniciar] = useTransition();
  const avisar = useAvisar();
  const ms = R.passado(r);
  const po = R.pomodoro(ms);
  const alvoMs = typeof r.tempo === "number" ? r.tempo * R.MIN : null;

  // As disciplinas para escolher: ao abrir (e de novo depois de concluir)
  const carregar = () => void opcoesDoRelogio().then(setOpcoes).catch(() => setOpcoes({ hoje: [], cursos: [] }));
  useEffect(() => { if (r.aberto && !opcoes) carregar(); }, [r.aberto, opcoes]);  
  // Sem disciplina escolhida (ou depois de concluir a aula): a primeira aula de hoje, ou a próxima aula da mesma disciplina
  // (a lista é lida de novo antes de escolher a próxima aula, para não pegar a que acabou de ser concluída)
  const recarregou = useRef(false);
  useEffect(() => {
    if (!opcoes || !r.pronto) return;
    const todas = [...opcoes.hoje, ...opcoes.cursos.flatMap((c) => c.modulos)];
    if (!r.alvo) { if (opcoes.hoje[0]) R.escolher(opcoes.hoje[0]); return; }
    if (!r.alvo.aula) {
      if (!recarregou.current) { recarregou.current = true; setOpcoes(null); return; }
      recarregou.current = false;
      const m = todas.find((x) => x.modulo === r.alvo!.modulo); R.escolher(m ?? opcoes.hoje[0] ?? null);
    }
  }, [opcoes, r.pronto, r.alvo]);

  // Marca a tela para deixar espaço embaixo (o conteúdo não fica escondido atrás do relógio)
  useEffect(() => {
    if (!r.pronto) return;
    document.documentElement.dataset.relogio = r.aberto ? "aberto" : "mini";
    return () => { delete document.documentElement.dataset.relogio; };
  }, [r.pronto, r.aberto]);

  // Fim do tempo escolhido: para no tempo certo e avisa
  useEffect(() => {
    if (r.desde && alvoMs && ms >= alvoMs) {
      R.pausar(alvoMs);
      alertar("Tempo!", r.alvo ? `${r.tempo} min de ${r.alvo.nome}.` : `${r.tempo} min.`);
    }
  });
  // Pomodoro: troca de bloco; livre: 1 hora (uma vez cada)
  const ultimo = useRef<string | null>(null);
  const marca = r.desde ? (r.tempo === "pomodoro" ? `${po.numero}-${po.foco ? "foco" : "pausa"}` : r.tempo === "livre" ? (ms >= 60 * R.MIN ? "hora" : "antes") : null) : null;
  useEffect(() => {
    const antes = ultimo.current; ultimo.current = marca;
    if (!marca || !antes || antes === marca) return;
    if (marca === "hora") alertar("1 hora de estudo", r.alvo ? `${r.alvo.nome}: dá para concluir.` : "Dá para concluir.");
    else if (r.tempo === "pomodoro") alertar(po.foco ? `Foco ${po.numero}` : "Pausa de 5 min", po.foco ? `De volta${r.alvo ? `: ${r.alvo.nome}` : ""}` : "Levanta, toma água.");
  }, [marca]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!r.pronto) return null;
  const rodando = !!r.desde;
  const emPausa = r.tempo === "pomodoro" && ms > 0 && !po.foco;
  const pct = r.tempo === "pomodoro" ? (ms > 0 ? po.pct : 0) : alvoMs ? Math.min(1, ms / alvoMs) : Math.min(1, (ms % (60 * R.MIN)) / (60 * R.MIN));
  const mostra = r.tempo === "pomodoro" ? R.formatar(ms > 0 ? po.falta : 25 * R.MIN) : alvoMs ? R.formatar(alvoMs - ms) : R.formatar(ms);
  const sub = r.tempo === "pomodoro" ? (ms === 0 ? "pomodoro 25/5" : po.foco ? `foco ${po.numero}` : "pausa") : alvoMs ? (ms >= alvoMs ? "tempo!" : `de ${r.tempo} min`) : "livre";
  const estilo = { "--c": emPausa ? "#3ECF8E" : r.alvo?.cor ?? "#8F74F5", "--p": pct } as React.CSSProperties;
  const playPause = rodando
    ? <button type="button" className="relogio__play" aria-label="Pausar" onClick={() => R.pausar()}><Pause aria-hidden /></button>
    : <button type="button" className="relogio__play" aria-label={ms > 0 ? "Continuar" : "Começar"} disabled={!!alvoMs && ms >= alvoMs} onClick={() => R.comecar()}><Play aria-hidden /></button>;

  // Guardado: um botão; contando ou com tempo, a pílula com o tempo
  if (!r.aberto) {
    if (ms === 0) return <button type="button" className="relogio-botao" aria-label="Abrir o relógio de estudo" title="Relógio de estudo" onClick={() => R.abrir(true)}><Timer aria-hidden /></button>;
    return (
      <div className={`relogio relogio--mini${rodando ? " is-rodando" : ""}${emPausa ? " is-pausa" : ""}`} style={estilo} role="region" aria-label="Relógio de estudo">
        <button type="button" className="relogio__abrir" onClick={() => R.abrir(true)} aria-label="Abrir o relógio de estudo">
          <span className="relogio__anel" aria-hidden />
          <b className="relogio__tempo">{mostra}</b>
          <small>{r.alvo?.nome ?? sub}</small>
        </button>
        {playPause}
      </div>
    );
  }

  const concluir = () => iniciar(async () => {
    const a = r.alvo;
    if (!a?.aula) return;
    const minutos = R.minutosDeFoco(r);
    const res = await concluirAula(a.aula, minutos);
    if (!res.ok) return avisar({ texto: "Não foi possível registrar." });
    R.concluida();
    avisar({ texto: `${a.nome} · Aula ${a.numero} concluída${minutos ? ` em ${minutos} min` : ""}.`, acao: { rotulo: "Desfazer", fazer: () => void desfazerAula(a.aula).then(() => setOpcoes(null)) } });
  });
  const hojeIds = new Set((opcoes?.hoje ?? []).map((x) => x.modulo));
  const escolherModulo = (id: string) => {
    const todas = [...(opcoes?.hoje ?? []), ...(opcoes?.cursos ?? []).flatMap((c) => c.modulos)];
    R.escolher(todas.find((x) => x.modulo === id) ?? null);
  };

  return (
    <aside className={`relogio${rodando ? " is-rodando" : ""}${emPausa ? " is-pausa" : ""}`} style={estilo} aria-label="Relógio de estudo">
      <header className="relogio__cab">
        <span className="relogio__fase"><i aria-hidden />Relógio de estudo</span>
        <button type="button" className="relogio__icone" aria-label="Zerar o relógio" title="Zerar" disabled={ms === 0} onClick={() => { if (confirm("Zerar o relógio?")) R.zerar(); }}><RotateCcw aria-hidden /></button>
        <button type="button" className="relogio__icone" aria-label="Guardar o relógio" title="Guardar" onClick={() => R.abrir(false)}><ChevronDown aria-hidden /></button>
      </header>
      <div className="relogio__corpo">
        <div className="relogio__anel">
          <b className="relogio__tempo" aria-live="off">{mostra}</b>
          <small>{sub}</small>
        </div>
        <div className="relogio__info">
          <div className="relogio__tempos" role="group" aria-label="Tempo">
            {TEMPOS.map((t) => <button key={String(t.v)} type="button" aria-pressed={r.tempo === t.v} onClick={() => R.definirTempo(t.v)}>{t.r}</button>)}
            <label className={typeof r.tempo === "number" && ![25, 50, 60].includes(r.tempo) ? "is-on" : undefined}>
              <input inputMode="numeric" value={outro || (typeof r.tempo === "number" && ![25, 50, 60].includes(r.tempo) ? String(r.tempo) : "")} placeholder="outro" aria-label="Outro tempo, em minutos"
                onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 3); setOutro(v); if (Number(v) > 0) R.definirTempo(Math.min(600, Number(v))); }} />min
            </label>
          </div>
          <label className="relogio__disc">
            <span>Disciplina</span>
            <select value={r.alvo?.modulo ?? ""} onChange={(e) => escolherModulo(e.target.value)} disabled={!opcoes}>
              {!opcoes && <option value="">Carregando…</option>}
              {opcoes && !r.alvo && <option value="">Escolha</option>}
              {opcoes && opcoes.hoje.length > 0 && <optgroup label="Aulas de hoje">{opcoes.hoje.map((x) => <option key={x.modulo} value={x.modulo}>{x.nome} · Aula {x.numero}</option>)}</optgroup>}
              {opcoes?.cursos.map((c) => {
                const mods = c.modulos.filter((m) => !hojeIds.has(m.modulo));
                return mods.length ? <optgroup key={`${c.area}-${c.nome}`} label={`${c.nome} · ${c.area}`}>{mods.map((m) => <option key={m.modulo} value={m.modulo}>{m.nome} · Aula {m.numero}</option>)}</optgroup> : null;
              })}
            </select>
          </label>
          {r.alvo?.aula && <small className="relogio__aula">{r.alvo.curso} · Aula {r.alvo.numero}</small>}
          <div className="relogio__acoes">
            {playPause}
            <button type="button" className="relogio__concluir" disabled={pendente || !r.alvo?.aula} onClick={concluir}><Check aria-hidden />Concluí</button>
          </div>
        </div>
      </div>
    </aside>
  );
}
