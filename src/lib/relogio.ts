// O relógio de estudo: um só, separado das aulas (pedido do Daniel, 03/12/2026). Nele se escolhe o tempo (25, 50, 60 min,
// outro, livre ou pomodoro 25/5) e a disciplina; "Concluí" registra a próxima aula dela com os minutos. Fica no navegador
// (localStorage), para continuar contando ao trocar de tela. Quem muda avisa com o evento "rumo:relogio"; outras abas ouvem "storage".
import { useEffect, useState } from "react";

export type Alvo = { modulo: string; nome: string; curso: string; cor: string; aula: string; numero: number };
/** tempo: minutos de uma sessão (conta para trás e para no fim), "livre" (conta para frente) ou "pomodoro" (25 de foco + 5 de pausa) */
export type Tempo = number | "livre" | "pomodoro";
export type Relogio = { alvo: Alvo | null; tempo: Tempo; acumulado: number; desde: number | null; aberto: boolean };

export const MIN = 60000;
const FOCO = 25 * MIN, CICLO = 30 * MIN;
const CHAVE = "rumo:relogio:v2";
const EVENTO = "rumo:relogio";
const VAZIO: Relogio = { alvo: null, tempo: 50, acumulado: 0, desde: null, aberto: false };

export function ler(): Relogio {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) ?? "null");
    if (v && typeof v.acumulado === "number") return { ...VAZIO, ...v };
  } catch { /* sem armazenamento: começa do zero */ }
  return VAZIO;
}
function mudar(f: (r: Relogio) => Partial<Relogio>) {
  const r = ler();
  try { localStorage.setItem(CHAVE, JSON.stringify({ ...r, ...f(r) })); } catch { /* segue sem guardar */ }
  window.dispatchEvent(new Event(EVENTO));
}

export const passado = (r: Pick<Relogio, "acumulado" | "desde">) => r.acumulado + (r.desde ? Date.now() - r.desde : 0);
export const formatar = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(s / 3600); return `${h ? `${h}:` : ""}${String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, "0")}:${String(s % 60).padStart(2, "0")}`; };

/** No pomodoro: em que bloco está, quanto falta nele e quanto já foi de foco */
export function pomodoro(ms: number) {
  const n = Math.floor(ms / CICLO), pos = ms % CICLO;
  const foco = pos < FOCO;
  return { numero: n + 1, foco, falta: foco ? FOCO - pos : CICLO - pos, focoMs: n * FOCO + Math.min(pos, FOCO), pct: foco ? pos / FOCO : (pos - FOCO) / (CICLO - FOCO) };
}
/** Minutos que vão para a aula ao concluir: no pomodoro, só o foco */
export const minutosDeFoco = (r: Relogio) => { const ms = passado(r); const f = r.tempo === "pomodoro" ? pomodoro(ms).focoMs : ms; return f > 0 ? Math.max(1, Math.round(f / MIN)) : null; };

// ---------- mudanças ----------

export const abrir = (v: boolean) => mudar(() => ({ aberto: v }));
export const escolher = (alvo: Alvo | null) => mudar(() => ({ alvo }));
export const definirTempo = (tempo: Tempo) => mudar(() => ({ tempo }));
export function comecar() {
  try { if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission(); } catch { /* segue */ }
  mudar((r) => (r.desde ? {} : { desde: Date.now() }));
}
export const pausar = (ate?: number) => mudar((r) => ({ acumulado: ate ?? passado(r), desde: null }));
export const zerar = () => mudar(() => ({ acumulado: 0, desde: null }));
/** Depois de concluir: zera o tempo e esquece a aula (a disciplina continua escolhida para a próxima) */
export const concluida = () => mudar((r) => ({ acumulado: 0, desde: null, alvo: r.alvo ? { ...r.alvo, aula: "", numero: 0 } : null }));

// ---------- leitura nos componentes ----------

/** O relógio como está agora; muda quando alguém mexe (nesta ou em outra aba). Antes de montar, `pronto` é falso. */
export function useRelogio() {
  const [r, setR] = useState<Relogio & { pronto: boolean }>({ ...VAZIO, pronto: false });
  useEffect(() => {
    const atualizar = () => setR({ ...ler(), pronto: true });
    atualizar();
    window.addEventListener(EVENTO, atualizar); window.addEventListener("storage", atualizar);
    return () => { window.removeEventListener(EVENTO, atualizar); window.removeEventListener("storage", atualizar); };
  }, []);
  return r;
}

/** Faz o componente desenhar de novo a cada segundo enquanto o relógio corre */
export function useTique(rodando: boolean) {
  const [, setT] = useState(0);
  useEffect(() => {
    if (!rodando) return;
    const t = setInterval(() => setT((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [rodando]);
}
