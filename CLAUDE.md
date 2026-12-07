# Rumo · contexto para o Claude Code

O Rumo é o **software pessoal de gestão da vida do Daniel**: tarefas, empresas (Iter Mídia, Iter Contábil, Quintal
Escola…), estudos para a prova, finanças, saúde, rotinas e metas. **Não é um produto**: não há outros usuários,
cadastro, onboarding nem marketing. Decisão do Daniel (21/11/2026): continuar construindo só para o uso dele,
mantendo o nome e a interface atuais; o Brand Book deixa de ser regra.
Toda a comunicação, a interface e os textos são em **português do Brasil**.

## Como decidir o que construir

- A pergunta é uma só: **isso ajuda o Daniel no dia a dia dele?** Não importa se serviria para outras pessoas.
- Funcionalidade nova só quando ele pedir ou quando algo atrapalhar o uso. Na dúvida, pergunte a ele.
- Sem textos explicativos ("pra que serve"), sem telas de boas-vindas, sem listas vazias com parágrafo: frases curtas.
- Os documentos em `docs/` (Book, `rumo-completo.md`, `mvp.md`, `onboarding.md`) são histórico do tempo em que o Rumo
  era pensado como produto. Consulte se ajudar, mas não são obrigação.

## Regras que valem

- Finanças: **os lançamentos são a base de tudo**. Saída, entrada, investir (`aporte`) e resgatar (`resgate`) são
  lançamentos; o saldo da conta, o saldo de cada investimento, os envelopes e o resumo saem deles (`naConta`,
  `movimentosDe` em `src/lib/financas.ts`). Investir e resgatar são transferências: não contam como gasto nem renda.
  **Nenhum saldo se digita**: o da conta é a soma dos lançamentos (`saldoAte`; o que havia antes é um lançamento
  "Saldo inicial"); o do investimento, dos movimentos (aportes/resgates dos lançamentos + rendimentos, "Saldo inicial"
  e "Ajuste de saldo" em `fin_inv_moves`; os aporte/resgate antigos de lá, sem nota, são ignorados). "Conferir com o
  banco" lança a diferença como "Ajuste de saldo" (não é renda nem gasto, `ehAjuste`). O mês é um extrato
  (`extratoDoMes`): saldo inicial (fim do mês anterior) + entrou − saiu − investiu ± ajustes = saldo final.
  Contas em `fin_accounts` (`account_id` nos lançamentos; sem conta = a principal; arquivada fica fora do mês — a
  Conta Empresa de fev/2026 está arquivada). Categorias do Daniel em `fin_categories` (criar, renomear com os
  lançamentos acompanhando, tipo essencial/estilo/objetivos, arquivar), via `FinancasProvider`/`CampoCategoria`.
  **Por enquanto Finanças é só para ver (decisão do Daniel, 24/11/2026)**: a planilha manda e entra por "Atualizar da planilha";
  sem aba Lançamentos e sem botões de lançar, editar, apagar, pagar parcela, mexer em investimento, nem Ajustes (categorias, contas, dia do salário); o único botão é "Atualizar da planilha", e nele a categoria só aparece. Abas: Mês (abre primeiro;
  período do salário, para pagar, divisão, para onde foi), Parcelas (Pix do mês, "Quando cada uma acaba" = linha do tempo e
  "Quanto sai por mês" empilhado com o limite, em `src/components/GraficosFinancas.tsx`; consultor, quitar ou manter, quando cada
  dívida sai, grade), Investimentos (evolução real × previsto × plano, plano mês a mês, metas) e Resumo (conferência, painel).
  Os componentes de lançar (`NovoLancamento`, `ExtratoMes`, `ConferirExtrato`, `PlanoDegraus`…) ficaram no código para quando
  o Rumo voltar a ser a base. Cores dos gráficos: `--serie-1…8` (paleta validada, clara e escura) em `globals.css`.
  Parcelas pagas = `paid_before` + lançamentos pagos ligados (`sincronizarParcelas`).
  Pix das parcelas (aba Parcelas, `pixDoMes`): a soma do mês do salário para mandar num Pix só; "Mandei o Pix" lança uma saída
  por parcela. Parcela = total/n no centavo e a última fecha o total (`valorParcela`). Parcela paga na grade não se desmarca.
  Consultor "Posso comprar parcelado?" na aba Parcelas (`src/components/Consultor.tsx`): renda e gasto do dia a dia médios
  dos 3 meses fechados, parcelas que já saem nos próximos 12 meses, limite de parcelas e meta de investir; veredito por mês.
  O Rumo faz tudo o que a planilha do Daniel fazia (não reinventar): Início = topo de Finanças + "O que eu preciso saber hoje"
  (`avisosDoDia` em `src/lib/conferencia.ts`); Conciliação = "Conferência" na aba Resumo (`checagens`: conta negativa, repetidos
  — "São de verdade" grava `Conferido: não é repetido` na nota —, categoria fora da lista, valores, pago no futuro,
  transferências, investimento negativo, parcelas × lançamentos, vencidos); Regras = a categoria vem da última vez que lançou a
  mesma descrição (`regrasDe`/`sugerirCategoria`); Decisões = "Quitar antes ou deixar rendendo?" (`quitarOuManter`,
  `src/components/Decisoes.tsx`; quitar lança uma saída por parcela que faltava); Metas = "Quando cada dívida sai" (aba Parcelas) e
  as metas em Investimentos; Investimentos = plano em degraus (`plan_steps`, `planoMesAMes`, `PlanoDegraus`): planejado × feito ×
  saldo real, previsão depois de hoje; Painel = resumo dos meses fechados, 50/30/20 por tipo e diagnóstico (`src/lib/painel.ts`);
  Extrato = "Conferir com o extrato" na aba Lançamentos (`src/lib/extrato.ts`, CSV ou OFX do Nubank; casa por valor e até 3 dias,
  e o Pix único das parcelas com as saídas do mesmo dia; `lancarVarios` grava tudo ou nada).
  Espelho da planilha (por enquanto o Daniel alimenta a planilha Excel, controle.xlsx, e o Rumo espelha): "Atualizar da planilha"
  no topo de Finanças (`src/components/AtualizarPlanilha.tsx`): lê o .xlsx no navegador (`src/lib/xlsx.ts`, sem biblioteca),
  as abas Lançamentos, Dívidas, Investimentos e Meu Mês (`lerPlanilha` em `src/lib/planilha.ts`), compara com o Rumo (`espelhar`:
  mesmo dia, conta, tipo e valor; soma de vários no mesmo dia; data até 3 dias) e mostra novos, só no Rumo (saem, menos os depois do
  último dia da planilha), rendimentos, parcelamentos, plano e a prova do saldo da Conta Corrente. Aplica tudo de uma vez pela função
  `rumo_espelhar_planilha` (migração 0024) via `espelharPlanilha` em `acoes.ts`.
  Dinheiro: `numeroBR` lê "64,00", "64.00" e "1.234,56"; páginas de Finanças leem com `todasAsLinhas` (o banco devolve no máximo
  1.000 linhas por vez; nunca somar lista cortada).

- Tarefa (no banco: `responsibilities`) tem 3 estados: `a_fazer`, `aguardando`, `concluida`. "Atrasada" é exibição
  quando o prazo passou, e é **direta**: vermelho, "Atrasada há N dias", no topo do Hoje.
- `aguardando` exige quem e `follow_up_on` (padrão: 3 dias úteis); no dia, volta para o Hoje em Atenção.
- Sem contexto, sem projeto e sem Rota = Inbox. Com data = aparece no Hoje no dia.
- A captura entende: hoje, amanhã, dias da semana, datas (12/11), horas (10h, 14:30) e `#contexto`. O texto
  original fica em `raw_capture`.
  Na tela (`src/components/Captura.tsx`) também se escolhe: tipo (Tarefa, Decisão, Compromisso → vai para `events`,
  Aguardando → quem e cobrar), prazo (atalhos, dia, hora), duração e local, contexto, projeto e nota; o texto preenche
  essas escolhas e tocar muda (`capturar(texto, onde, escolhas)` em `acoes.ts`).
- Ordem do Hoje: próximo passo; Atenção (atrasadas + cobranças); Hoje; Agenda; Rotinas e remédios; Para pagar;
  Estudos; Rotas; Aguardando alguém.
- Decisões são tarefas com `kind = 'decidir'`; a decisão fica na nota ao concluir.

## Interface

- Visual **claro e minimalista** (pedido do Daniel, 09/12/2026: "muito pesada e feita, quero algo clean"): Inter (`public/fonts`,
  com `cv11`/`ss01`), fundo gelo (`--bg`), superfícies brancas só com borda fina (`--ring` = 1px de `--line`), quase sem sombra,
  **sem brilhos, degradês nem vidro**, cantos de 10–16px, botões retos com cantos suaves; o roxo (`--accent`, Purple `#6C4ED9`) só nos
  destaques (botão principal, item ativo, barras). Lateral clara, colada à esquerda com uma linha (logo oficial pelo `<Logo>`);
  topo do Hoje (`.palco`) e de Finanças (`.fin-onde`) e o relógio (`.relogio`) em cartão branco, não mais em Deep. Chip escolhido em
  `--inverse`, listas soltas viram cartão (`.list`; dentro de `.bloco`/`.card` não). Tokens e tema claro/escuro em `src/app/globals.css`
  (o tema vem de `data-theme`; Claro, Escuro ou Auto em `src/lib/tema.ts`). Ao tirar uma tela, tire o CSS dela (o `globals.css` foi
  limpo de ~300 regras mortas em 09/12/2026).
- Logo: os SVGs em `public/brand`; não redesenhar.
- Pode usar vermelho, contadores, mais de um destaque por tela: o que for mais claro para o Daniel.

## Tecnologia

- Next.js 15 (App Router, `src/`), TypeScript, CSS próprio (sem Tailwind), ícones `lucide-react`.
- Login: só entrada com e-mail e senha (`src/app/login/page.tsx`); não há cadastro nem perguntas do começo.
- Supabase via `@supabase/ssr`: `src/lib/supabase/{client,server,middleware}.ts`; `src/middleware.ts`
  protege as rotas (públicas: `/login`, `/auth`).
- Banco: projeto Supabase `rumo` (região São Paulo). `supabase/migrations/0001_core.sql` (contexts, people, projects,
  responsibilities, events, todas com `user_id` e RLS "dono lê/cria/altera/apaga"); 0002 (pg_trgm no schema
  `extensions`, search_path fixo no gatilho), 0003 (índices das chaves estrangeiras) e 0004 (`profiles`: nome,
  módulos e respostas do começo) 0005 (Rotas: `routes`, `route_milestones`, `route_entries`, e `route_id`/`milestone_id`
  em responsibilities) e 0006 (Estudos: `study_courses`, `study_subjects`; `course_id`, `subject_id` e `done_at` em events;
  `course_id` em routes) e 0007 (Rotinas: `routines`, com dias fixos ou N vezes por semana, e `routine_checks`, um registro
  por dia feito) e 0008 (Notas: `notes`, nota ou decisão com porquê e data, ligada a contexto, projeto ou curso) e 0009 (ciclo de estudos: `cycle_minutes` nas matérias, `study_topics` com os temas,
  `topic_id` nas sessões) e 0010 (rotinas mensais: `month_day`, uma frequência por rotina) e 0011 (estudos: `study_modules` opcionais, revisões
  `review_step`/`next_review_on` nas aulas) e 0012 (Finanças: `fin_entries`, `fin_budgets`; `amount` e `category` nas rotinas = conta
  fixa) e 0013 (Saúde: `dose` e `ends_on` nas rotinas = remédio com fim; `health_kind` nos events = consulta, exame, vacina,
  procedimento; `health_measures` com peso, pressão etc.) e 0014 (Finanças completas: `fin_settings` com dia do pagamento (`pay_day`, início do mês financeiro), envelopes
  e saldo da conta; `fin_installments` parcelamentos; `installment_id` nos lançamentos; `fin_investments` e `fin_inv_moves`) e 0015 (`subtasks`: checklist dentro da tarefa) e 0016 (lançamentos são a base: `investment_id` nos lançamentos; investir = saída com
  investimento, resgatar = entrada com investimento, e o app lê como `aporte`/`resgate` em `normalizarLancamento`; de
  `fin_inv_moves` o app lê só os rendimentos) e 0017 (avisos: `push_subscriptions`, `push_sent`, `rumo_segredo` lendo o cofre,
  pg_cron `rumo-avisos` a cada 5 min chamando a função `avisos`) e 0018 (`study_questions`: exercícios com acertos por matéria/tema;
  `study_mocks`: provas e notas) e 0019 (notas decimais em `study_mocks`) e 0020 (`profiles.hidden_areas`: áreas escondidas da lateral;
  `profiles.capture_token` e as funções `rumo_contextos_por_chave`/`rumo_capturar_por_chave` para o atalho da Siri em
  `src/app/api/capturar/route.ts`, rota pública com a chave) e 0022 (`fin_accounts`, `account_id`, `fin_categories`, `paid_before`) e 0023 (`plan_steps` nos investimentos: o plano em degraus) e 0024 (`rumo_espelhar_planilha`: o espelho da planilha numa transação) e 0025 (a mesma função com WHERE em todo UPDATE: a API do Supabase recusa UPDATE sem WHERE) e 0026 (Estudos refeitos: áreas, projetos, disciplinas e aulas) e 0027 (`study_projects.target_on`: meta de data do projeto; `profiles.study_reminder`: horário do aviso das aulas) e 0028 (`study_areas.modules_at_once`: módulos ao mesmo tempo) e 0029 (`study_areas.parallel_mode`: por módulo ou por curso) e 0021 (`profiles.ical_url`: agenda do Google pelo endereço
  secreto iCal, lida em `src/lib/ical.ts` com cache de 5 min e mostrada no Hoje, Calendário e Semana; ids `g-…` abrem o Google
  Agenda; dia inteiro fica de fora) já aplicadas. Mudanças de banco = **nova migração numerada**, nunca editar
  a anterior depois de aplicada.
- Rotas do app em `src/app/(app)/…`. A casca (`src/components/Shell.tsx`) tem a lateral fixa: Hoje, Inbox, Calendário,
  Tarefas, Projetos; Áreas da vida (Negócios, Estudos, Finanças, Saúde, Rotinas, Rotas, Notas); Contextos (só os de tipo
  área; empresas ficam em Negócios). A tela Semana (`/semana`, `src/components/PlanoSemana.tsx`) planeja os 7 dias: arrastar a tarefa para um dia
  (ou o menu ⋮), carga do dia (tarefas e horas de agenda), atrasadas e sem data no topo. O Hoje é montado por `src/lib/hoje.ts`;
  semana do calendário em `src/lib/semana.ts`; resumo de projeto (progresso, entrega, próximo passo) em
  `src/lib/projetos.ts`; cálculo das Rotas (ritmo, previsão, recálculo, próximo passo, igual ao simulador do Book)
  em `src/lib/rotas.ts`; **Estudos (refeito 24/11/2026, o Daniel estuda com IA)**: Área (Profissional: 2 aulas por dia; Intelectual: 1; seg a sex) >
  **Curso** (Marketing, História…) > **Módulo** (Psicologia do Consumidor, Tráfego, SEO… até ~30 aulas) > Aulas numeradas (1 aula = 1 hora).
  Na tela é Curso e Módulo (decisão do Daniel, 01/12/2026); no banco e no código seguem `study_projects`/projeto e
  `study_disciplines`/disciplina. A página conta cursos, módulos e aulas (geral, por área e por curso). Migração 0026
  (`study_areas`, `study_projects`, `study_disciplines`, `study_lessons`). Cada área tem N aulas por dia e K módulos ao mesmo tempo
  (`modules_at_once`, migração 0028; padrão 1 = **um módulo por vez**, conselho do gerente de estudos do Daniel, 01/12/2026: as N aulas
  do dia são do mesmo módulo). A cada dia de estudo, as N vagas vão para os K primeiros módulos da fila (ordem dos cursos e dos módulos,
  setas ↑↓), uma de cada vez para quem deu menos aulas no dia; quando um acaba, mesmo no meio do dia, o próximo entra (`aulasDoDia`).
  Com `parallel_mode = 'curso'` (migração 0029; pedido do Daniel, 07/12/2026: estudar duas disciplinas diferentes ao mesmo tempo)
  são K **cursos** juntos: os K primeiros cursos da fila, cada um no seu módulo da vez, as vagas divididas entre eles (2 aulas = 1 de
  cada); quando o módulo acaba entra o próximo do mesmo curso, e quando o curso acaba entra o próximo curso. Ajusta-se no lápis da área
  ("Um módulo por vez" / "2 cursos juntos" / "2 módulos juntos"); quem fica junto se escolhe em "Ordem" (marca "estudando agora"). Roadmap recalculado de hoje com o que falta (`roadmapDaArea`, `aulasDeHoje` em `src/lib/trilhas.ts`; dados em
  `estudos/dados.ts`; gráfico em `src/components/RoadmapEstudos.tsx`). Página `/estudos` (refeita 07/12/2026, o Daniel achou o roadmap e a interface bagunçados): **lista de cursos ao lado** no computador
  (Painel + cursos agrupados por área, com % e as aulas de hoje; no celular vira a barra que desliza em cima; "+ Novo curso" no fim) e,
  à direita, o Painel ou o curso aberto (`?c=<id>`). Painel: números, aulas de hoje, **Agora e a seguir** (um cartão por área: os módulos
  em andamento e os 3 próximos com a data, "Ordem" e o lápis da área), **Roadmap dos cursos** (`RoadmapCursos` em `RoadmapEstudos.tsx`:
  uma linha por curso na mesma régua de meses, barra do começo ao fim com a parte feita e marcas finas onde começa cada módulo, linha de
  hoje; tocar abre o curso), constância e "Nova área" recolhida. Curso: cabeçalho com "Ajustar", números, a linha do tempo dos módulos
  (`LinhaDoCurso`: módulos em sequência com largura = aulas, numerados como na lista, "você está aqui"), aulas de hoje e a **lista
  compacta dos módulos** (`.mods`: número, nome, aulas e datas, barra; "Ordem" para reordenar). O aviso das aulas é um botão no topo
  ("Aviso"/horário) que abre um painel. Nas aulas do dia, em tela estreita o "Concluí" vira só o ✓. Sem cartões grandes de curso e sem
  o roadmap de uma linha por módulo (ficou ilegível com 73 módulos). `/estudos/d/[id]` é o módulo (aulas: marcar, título, anotação, data,
  minutos) e volta para a aba do curso. No Hoje, as aulas do dia (`AulaDoDia` em `src/components/Trilhas.tsx`) só com "Concluí".
  O **relógio de estudo é separado das aulas** (pedido do Daniel, 03/12/2026): `RelogioDoCanto` em `src/components/Relogio.tsx`, montado
  na casca, em todas as telas; estado único no navegador em `src/lib/relogio.ts` (`rumo:relogio:v2`). Guardado vira um botão redondo
  (ou a pílula com o tempo, se houver tempo); aberto escolhe o tempo (25, 50, 1 h, outro, Livre ou 25/5 pomodoro; com tempo, conta
  para trás e para sozinho no fim com aviso) e a disciplina (aulas de hoje e a próxima aula de cada módulo, `opcoesDoRelogio` em
  `acoes.ts`); "Concluí" registra a próxima aula da disciplina com os minutos (no 25/5, só o foco) e já escolhe a seguinte. Se a aula
  escolhida for concluída pela linha do Hoje, leva os minutos do relógio. A página ganha espaço embaixo (`html[data-relogio]`).
  Ordem: botão "Ordem" no cartão da área (cursos) e na aba do curso (módulos), `OrdemDaFila` + `ordenarEstudo` (grava tudo de uma vez).
  Em `/estudos` também: constância (mapa dos
  dias e horas por semana × plano, `constancia`), ritmo da área (aulas adiantadas/atrasadas até ontem, `ritmoDaArea`), meta de data do
  projeto (cabe? com quantas aulas por dia ou primeiro na fila, `metaDoProjeto`) e o horário do aviso das aulas (`LembreteEstudo`).
  As telas antigas (curso, ciclo, matérias) saíram e os endereços levam para `/estudos`; as tabelas antigas ficam no banco.
  Rotinas (quando é dia dela, a semana em pontos, sem sequência; mensais "todo dia 10" ficam no Hoje até serem feitas)
  em `src/lib/rotinas.ts`; Notas (onde mora, rótulo, data) em `src/lib/notas.ts`; Finanças do mês (resumo, contas fixas = rotinas mensais com valor,
  categorias, planilha CSV; o mês financeiro vai do dia em que recebe (`fin_settings.pay_day`, em Finanças › Ajustes;
  Daniel: 20) até a véspera do próximo, com o nome do mês em que o salário entra (outubro = 20/10 a 19/11), em tudo
  (`limitesDoMes(mes, dia, salarios)`, `mesDoDia`); se o salário (categoria Salário) cair até 5 dias antes, o mês começa
  nele (o de 19/10 abre outubro); sem dia, o mês do calendário; parcelamentos,
  investimentos com projeção, envelopes parcelas/investir/livre, saldo da conta somado a partir do informado) em `src/lib/financas.ts`; abas Mês (faixa dos 12 meses, entrou/saiu/investiu/ainda pode gastar, o que falta pagar para marcar, o extrato
  por dia, a divisão e as categorias), Parcelas
  (grade parcela por parcela), Investimentos e Resumo (categoria por mês), com as tabelas em `src/components/FinancasPlanilha.tsx`; Saúde (remédio = rotina com dose, um horário por rotina; consultas = compromissos
  com `health_kind`; medidas e tendência) em `src/lib/saude.ts`, página `/saude`; Negócios em `/negocios`: quadro com uma coluna por empresa e "Para classificar" (o Inbox), arrastar muda a
  empresa (`src/components/QuadroNegocios.tsx`); `?e=<id>` mostra uma empresa (por prazo, retornos, decisões, reuniões). Subtarefas em `src/lib/subtarefas.ts` e `src/components/Subtarefas.tsx`; nas páginas do servidor, use `<Lista>` (`src/components/Lista.tsx`), que
  busca o "2/5" das subtarefas. Ações do servidor em `src/app/(app)/acoes.ts`.
- Antes de escrever de novo, reaproveite: datas, fuso de São Paulo, nomes de dias e meses, `ehId` e `numeroBR` em
  `src/lib/datas.ts`; `CampoContexto`, `Painel` (painel por cima da tela) e `AdicionarRapido` em `src/components/Comuns.tsx`;
  o logo oficial em `src/components/Logo.tsx`; o anel e o caminho das Rotas em `src/components/Caminho.tsx`.
- Notificações (web push): `public/sw.js`, cartão em Ajustes (`src/components/Notificacoes.tsx`, chave pública em
  `src/lib/avisos.ts`), ações `salvarInscricao`/`apagarInscricao`/`testarAviso`. O envio é a função do Supabase
  `supabase/functions/avisos` (resumo 7h30, compromisso 15 min antes, remédio/rotina no horário, contas e parcelas 9h; aulas de estudo que faltam no horário escolhido em Estudos;
  `?simular=1&hora=HH:MM` mostra sem enviar). Chaves VAPID e token no cofre (vault) do Supabase, nunca no repositório.
  No iPhone só funciona com o Rumo adicionado à Tela de Início.
- Publicação: a Vercel publica a `main` em produção (rumo-iter-midia.vercel.app). O Daniel autorizou levar à
  `main` cada etapa terminada e conferida.
- Variáveis: `.env.local` com `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` (ver `.env.example`).

## Como trabalhar neste repositório

- Antes de dizer que algo está pronto: `npm run build` sem erros e a tela aberta no navegador.
- Commits pequenos, mensagem em português dizendo o que muda para o Daniel.
- O Daniel autorizou levar à `main` cada etapa terminada e conferida (a Vercel publica a `main`).
