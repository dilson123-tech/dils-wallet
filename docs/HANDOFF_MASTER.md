# HANDOFF MASTER — Aurea Gold / Dils Wallet

> Documento mestre de passagem de contexto entre sessões.
> Criado em 2026-10-28 na branch `docs/handoff-master` (base `origin/main` = `d85c919a`).
> Complementa, sem substituir, `docs/AUREA_GOLD_PROJECT_STATE.md`.

**Legenda de evidência**

| Marca | Significado |
|---|---|
| **[VERIFICADO @ d85c919a]** | Conferido diretamente no código/Git/GitHub em 2026-10-28 contra `origin/main` `d85c919a`. |
| **[HISTÓRICO]** | Relato de documento ou sessão anterior; não reconferido nesta data. |
| **[INCONCLUSIVO]** | Evidência insuficiente para afirmar o estado; requer investigação antes de agir. |

Este documento **não contém segredos**. É proibido registrar aqui valores de variáveis de ambiente, tokens, senhas, hashes de senha ou credenciais. Nomes de variáveis (ex.: `REAL_MONEY_ENABLED`) podem ser citados, sempre sem seus valores.

---

## 1. Identificação, objetivo e arquitetura

- **Produto:** Aurea Gold — carteira digital com PIX e assistente de IA. Repositório `dils-wallet`. [VERIFICADO @ d85c919a]
- **Modo de operação:** demo/sandbox. `WALLET_MODE` = `demo` (padrão) ou `partner` (Asaas sandbox). `api.asaas.com` (produção) bloqueado; exige `REAL_MONEY_ENABLED=false`. **Não há dinheiro real.** [HISTÓRICO — PROJECT_STATE §1; guards confirmados em sessão anterior]
- **Objetivo deste handoff:** permitir que qualquer sessão futura (humana ou agente) retome o projeto com o estado verificado, as regras de autorização e a lista reconciliada de pendências, sem re-derivar contexto nem alterar o que já funciona.

**Arquitetura** [HISTÓRICO — PROJECT_STATE §3, base `d05db94`; pastas confirmadas @ d85c919a]

| Camada | Tecnologia / local |
|---|---|
| Backend | FastAPI + SQLAlchemy em `backend/app` |
| Banco | Postgres (Railway), fallback SQLite (`database.py`); Alembic presente, boot via `create_all` |
| Cliente | React + Vite + Tailwind em `aurea-gold-client/` |
| Admin | React + Vite em `aurea-gold-admin/` (V1 em PR #315, não mergeado) |
| Deploy | Railway, `backend/start.sh` |
| IA | OpenAI `gpt-4o-mini` (`routes/ai.py`, `ai_chat.py`) |
| Parceiro | Asaas sandbox (`partner/asaas_client.py`, `asaas_config.py`, `asaas_payment_correlation.py`, `services/asaas_correlated_pix_payment_service.py`, `wallet.py`) |
| Auth | JWT HS256 fail-closed, access 30 min (`utils/security.py`), refresh opaco com sha256 + CAS |
| API base do cliente | `apiBase.ts`: `VITE_API_BASE` → `<host>:8090` → `127.0.0.1:8090` |

---

## 2. Repositório, branches e estado Git verificado

[VERIFICADO @ d85c919a, 2026-10-28]

| Item | Valor |
|---|---|
| Caminho oficial | `/home/dilsondev/dils-wallet` (único local autorizado) |
| Remoto | `https://github.com/dilson123-tech/dils-wallet.git` |
| `origin/main` | `d85c919a5f5bdae0fafd628d66d5a042b77f764a` — Merge PR #314 (2026-10-28 19:29 -0300) |
| `main` local | `bffc6dd2` — **13 commits atrás** de `origin/main` (não atualizado; não é necessário para trabalho em branches) |
| Branches locais | 61 (incluindo `docs/handoff-master`) — **nenhuma deve ser excluída** |
| Branch IaC | `chore/railway-iac-migration` = `7cf36a49` — **não alterar** |
| Branch admin V1 | `feat/admin-frontend-v1` = `74b72eb9` (PR #315) |
| Arquivo não rastreado | `.railway/railway.ts` — sha256 `3c729db23ad11e4525567dec52ac6a205b2237befa23439e978237d6cfa98eee` — **preservar; nunca commitar** |

**Stashes (preservar; não aplicar, não descartar)**

| Ref | Descrição |
|---|---|
| `stash@{0}` | On fix/refresh-reuse-identity-map: p0p1-protecao antes de ff feat para cb561ef6 |
| `stash@{1}` | On chore/provision-smoke-user: WIP smoke-prod antes de sincronizar main |
| `stash@{2}` | On fix/token-truncado: checkpoint(rescue): antes do rollback (token-truncado) |
| `stash@{3}` | On main: WIP: recover painel (antes de trocar p/ feature branch) |

**Merges recentes em `origin/main`** (PRs #291–#314, todos MERGED) [VERIFICADO @ d85c919a]

| Tema | PRs |
|---|---|
| Ledger / histórico PIX | #291, #292, #293, #294, #296 |
| Dependências | #295 (PyJWT), #311 (certifi), #312 (dnspython) |
| Auth / sessão | #297, #298, #299, #300, #301, #302, #303, #307 |
| Headline LAB com auth | #304 |
| PIX / Asaas | #305, #306, #308, #309, #310 |
| GIT_SHA no boot | #313 |
| Admin: listagem paginada de usuários | #314 |

---

## 3. Fontes de verdade e mapa da documentação

**Hierarquia de verdade**

1. Código em `origin/main` (sempre prevalece). [VERIFICADO]
2. Este documento (`docs/HANDOFF_MASTER.md`) — estado reconciliado em 2026-10-28.
3. `docs/AUREA_GOLD_PROJECT_STATE.md` — base `d05db94` / PR #292, auditado em 2026-09-28. Parcialmente desatualizado (ver §8). [HISTÓRICO]
4. Demais documentos — ver mapa abaixo; vários são genéricos ou obsoletos.

**Mapa da documentação** [VERIFICADO @ d85c919a]

| Documento | Situação |
|---|---|
| `docs/AUREA_GOLD_PROJECT_STATE.md` | Referência principal anterior; 22 pendências; protocolo de sessão |
| `SECURITY.md` | Genérico; afirma "production-oriented… not a demo repository" — **conflita** com modo demo/sandbox; sem canal de contato |
| `docs/architecture.md` | Tom comercial ("production-grade"); não reflete o estado real |
| `docs/deploy.md` | Genérico; não cita Railway, `start.sh`, IaC nem GIT_SHA |
| `backend/README.md` | MVP de 2025-09-03, **obsoleto** (porta 8686, `/ui`, rota inexistente, seção duplicada, credencial de exemplo — não reproduzir) |
| `docs/CODEX_NOTES.md` | **Conflito**: instrui não pedir aprovação para ações destrutivas (ex.: `git reset --hard`); cita `frontend/`, `backend/smoke.sh`, `/review`, `/approve` inexistentes. **Não seguir** — prevalece §4 |
| `docs/github-governance.md` | Ruleset `aurea-main-guard`; checks `lint` e `smoke` strict; 0 aprovações |
| `docs/product-maturity.md` | Divergente do estado real (pendência 22) |
| `docs/panels.md`, `docs/pix-operation.md`, `docs/WALLET_*` (5) | Referência funcional |
| `docs/asaas/` (7) | Integração Asaas sandbox |
| `docs/archive/asaas` (~50), `docs/archive/wallet` | Arquivo — "preservado, não atualizado" |
| `aurea-gold-client/docs/` (5) | Docs do cliente |
| `.handoff_backup`, `*.bak` na raiz | Backups de UI legados — não remover sem autorização |
| `AGENTS.md`, `CLAUDE.md`, `HANDOFF` | **Não existiam** antes da criação deste documento (2026-10-28). `AGENTS.md` e `CLAUDE.md` continuam inexistentes; o handoff mestre agora é este arquivo, `docs/HANDOFF_MASTER.md` |

---

## 4. Regras de segurança, autorização e preservação

**Regra-mestra** (PROJECT_STATE §14, literal):

> **Nenhuma funcionalidade existente será removida, substituída ou simplificada sem evidência técnica, comparação com origin/main e autorização explícita.**

- Se existe e funciona, preservar.
- Se existe mas tem problema comprovado, documentar.
- Se não existe, não inventar.
- Se não há evidência de problema, não alterar.

**Autorização**

- Commit, push, PR, merge e deploy exigem **cada um** autorização explícita e separada do responsável. Aprovação de uma etapa não se estende à seguinte.
- Antes de qualquer mudança: preflight Git (§12) e prova do problema.
- Após qualquer mudança, reportar: arquivos; o que mudou e por quê; testes e resultados; o que **não** mudou; se houve commit/push/deploy.
- Havendo bloqueio: **parar e informar**. Não contornar proteções de branch nem forçar operações.

**Proibições permanentes**

- Não modificar Railway, variáveis, segredos, banco, PIX, saldo, ledger ou Asaas sem autorização específica.
- Não executar manualmente deploy, redeploy, restart, rollback, cutover ou alterações de infraestrutura.
- Não alterar `chore/railway-iac-migration` nem incluir `.railway/railway.ts` em commits.
- Não excluir branches, stashes ou arquivos locais; não descartar alterações locais.
- Não usar `git add -A`; adicionar arquivos por caminho explícito.
- Não declarar produção atualizada sem evidência do deploy concluído **e** do SHA correspondente.
- Não ler, exibir ou registrar credenciais (`.env*`, bancos SQLite locais, configuração do Railway CLI, arquivos de senha de teste).
- Dinheiro real / `api.asaas.com`: fora de escopo.

**Itens protegidos — "NÃO REMOVER SEM AUTORIZAÇÃO"** [HISTÓRICO — PROJECT_STATE §5]

Conta/Home, Saldo, Cofrinhos, Investimentos, Cripto, Gestão, PIX (Enviar, Receber UI, Extrato), Pagamentos, Mais, Auth e refresh CAS, Ledger/histórico/idempotência/intent-ack/concorrência, IA, status de conta e parceiro, PSP/BaaS/webhooks/reconciliação, observabilidade, CI/CD, smoke, health, métricas (parcial). Nada desaparece para "simplificar".

---

## 5. Funcionalidades comprovadas e evidências

| Funcionalidade | Evidência | Marca |
|---|---|---|
| Logout server-side (`/logout`, `/logout-all`) | `auth.py:350`, `auth.py:368`; PRs #301/#303/#307 | [VERIFICADO @ d85c919a] |
| Refresh opaco com detecção de reuso | PRs #299, #300, #302, #303, #307 | [VERIFICADO @ d85c919a — merges] |
| Expiração do access token sem config morta | PR #298 | [VERIFICADO @ d85c919a — merge] |
| IA `/ai/chat` exige cliente + rate limit 30/min | `ai_chat.py:752-757`, `require_customer`; PR #304 | [VERIFICADO @ d85c919a] |
| PIX envio fail-closed sem PSP | PR #305 | [VERIFICADO @ d85c919a — merge] |
| Erros PIX genéricos (503) | `pix.py:102-106`, `151-155`, `197-201` | [VERIFICADO @ d85c919a] |
| Erros 503 genéricos em wallet | `wallet.py` 966, 1142, 1741, 1800, 2033, 2239, 2501 | [VERIFICADO @ d85c919a] |
| Crédito Asaas sandbox idempotente (PAYMENT_RECEIVED) | `wallet.py:407`, `:1132`, `:1277`, `:2477`; `config.py:45`; PRs #306/#308 | [VERIFICADO @ d85c919a] |
| Resposta PIX idempotente com `valor` decimal | PR #310 | [VERIFICADO @ d85c919a — merge] |
| GIT_SHA a partir do commit Railway | PR #313 | [VERIFICADO @ d85c919a — merge] |
| Listagem paginada de usuários admin (backend) | PR #314 | [VERIFICADO @ d85c919a — merge] |
| Limite de tamanho em `pix_send` | `schemas/pix_send.py:8`, `:23` (`max_length=255`) | [VERIFICADO @ d85c919a] |
| Shell do cliente (Conta, Gestão, Pagamentos, Mais) e painéis | `AppShell.tsx`, `Aurea*Panel.tsx` | [HISTÓRICO — PROJECT_STATE §4] |
| `/healthz` com `X-Health-Token`, Sentry opcional | PROJECT_STATE §4 | [HISTÓRICO] |
| Smoke Prod e health-prod passando | PROJECT_STATE §6 (base `d05db94`) | [HISTÓRICO] |

---

## 6. Decisões técnicas e histórico relevante

- **PR #97 / `feat/wallet-shell-v2`:** histórico; **não deve ser mergeado**. [HISTÓRICO]
- **`647b5c9`** (`fix/pix-history-ledger-pr`): está em `origin/main`. [VERIFICADO @ d85c919a]
- **Porta oficial de dev = 8090** (`vite.config.js:9`, `.env.example:1`, `force-local-api.js:9`, `apiBase.ts:14,19`). `start.sh` usa `$PORT` → `$RAILWAY_TCP_PROXY_PORT` → 8080. [VERIFICADO @ d85c919a]
- **Ledger como fonte do saldo/histórico** (PRs #291–#294, #296). [VERIFICADO — merges]
- **Fail-closed por padrão** em JWT e envio PIX sem PSP. [VERIFICADO — merges]
- **Crédito em produção apenas via seed** (`ledger_seed.py`, `/dev-seed/seed-ledger`) em base `d05db94`. [HISTÓRICO]
- **Maturidade em 3 eixos, sem percentuais:** software alto para demo; hardening moderado; operação real **não pronta**. [HISTÓRICO — PROJECT_STATE §15]

---

## 7. Auditorias e testes

| Item | Estado | Marca |
|---|---|---|
| Arquivos `test_*` em `backend/tests` | **58** (PROJECT_STATE diz 40 — desatualizado) | [VERIFICADO @ d85c919a] |
| Workflows em `.github/workflows` | 16: aurea-gold-smoke, cd, ci, codeql, fail_fast, health, notify_canary, notify_on_failure, notify_reusable, pip-audit, pix-concurrency-postgres, slack_test, smoke, smoke_pix, smoke_pr, smoke_prod | [VERIFICADO @ d85c919a] |
| Jobs de `ci.yml` | backend-build, backend-tests, client-build, smoke-prod, lint (gate) | [HISTÓRICO] |
| Smoke de produção | `scripts/smoke_prod.sh` | [HISTÓRICO] |
| Ruleset de `main` | `aurea-main-guard`: `lint` + `smoke` strict, 0 aprovações | [HISTÓRICO — github-governance.md] |
| Auditoria de dependências | `pip-audit.yml:30` ignora CVE-2024-23342 e PYSEC-2025-183 | [VERIFICADO @ d85c919a] |
| Revalidação das 22 pendências | Concluída em 2026-10-28 (§8) | [VERIFICADO @ d85c919a] |
| Variáveis do Railway | Não verificadas (fora de escopo; somente leitura) | [INCONCLUSIVO] |

---

## 8. As 22 pendências reconciliadas

Revalidadas contra `origin/main` `d85c919a` em 2026-10-28.

| # | Tema | Estado | Evidência |
|---|---|---|---|
| 1 | Logout server-side | **RESOLVIDO** | #301/#303/#307; `auth.py:350`, `:368` |
| 2 | Cash-in real | **PARCIAL** | Sandbox Asaas com crédito idempotente (`wallet.py:407`, `:1132`, `:1277`, `:2477`; `config.py:45`); sem cash-in real |
| 3 | Payout real | **PARCIAL / mitigado** | #305 fail-closed; sem payout real |
| 4 | Parceiro PSP / regulatório | **ABERTO (acompanhamento)** | Dependência externa |
| 5 | Vazamento de detalhe de erro em PIX | **RESOLVIDO** | `pix.py:102-106`, `151-155`, `197-201` → 503 genérico |
| 6 | Valores derivados fixos na Home | **ABERTO** | `SuperAureaHome.tsx:707` ×0.22, `:711` ×0.18, `:714` ×0.32, `:727` /1550, sob `!isDemoWallet` |
| 7 | CI chama rota inexistente | **ABERTO** | `ci.yml:147-157` → `/api/v1/transactions/balance` (inexistente; único `/balance` em `pix.py:68`); só roda com `BEARER_TOKEN` |
| 8 | IA headline LAB | **PARCIAL** | Auth resolvida (#304); números LAB fixos permanecem |
| 9 | Refresh legado | **RESOLVIDO** | #299/#300 |
| 10 | Validação do tipo de token | **PARCIAL** | `utils/authz.py:27-29` rejeita `typ=="refresh"`; falta validação positiva |
| 11 | Config morta de expiração | **RESOLVIDO** | #298 |
| 12 | Log verboso em produção | **ABERTO** | `backend/start.sh:29` `--log-level debug --access-log` |
| 13 | Caminho de inicialização do banco | **INCONCLUSIVO** | `utils/init_db.py:23`, `utils/db_wait.py:25`, `entrypoint.py:44` `_boot_init_db()`; `start.sh` sobe `app.main:app`; existe `backend/app/main.py.broken.1762218406` |
| 14 | `str(exc)` em respostas | **RESOLVIDO / residual baixo** | 503 genéricos; restam `str(exc)` em 422 (`wallet.py:2531`, `:2688`) |
| 15 | Limites de tamanho em schemas | **RESOLVIDO / PARCIAL** | `pix_send.py` ok; demais schemas não auditados |
| 16 | Comparação de segredo em tempo constante | **PARCIAL** | `dev_seed.py:32` usa `compare_digest`; `:179` ainda usa `!=` |
| 17 | Valores monetários em float | **ABERTO** | `models/transaction.py:15` `DOUBLE_PRECISION` (`reservas.py:36` é Numeric; #310 só converte a resposta) |
| 18 | CVEs ignoradas no pip-audit | **ABERTO (acompanhamento)** | `pip-audit.yml:30` |
| 19 | Teste com BASE fixa | **ABERTO** | `test_pagination_smoke` usa `127.0.0.1:8000` |
| 20 | Painéis órfãos | **ABERTO** | ex.: `PanelPagamentos.tsx:2` importa `PanelReservasIA3Lab` |
| 21 | Porta de dev divergente | **RESOLVIDO / residual** | 8090 oficial; ainda divergem `test_pagination` (8000), `backend/README` (8686/8000), `start.sh` (`$PORT`) |
| 22 | `product-maturity.md` divergente | **ABERTO** | Arquivo existe |

**Resumo:** 6 resolvidos (1, 5, 9, 11, 14, 21 — os dois últimos com residual), 6 parciais (2, 3, 8, 10, 15, 16), 9 abertos (4, 6, 7, 12, 17, 18, 19, 20, 22), 1 inconclusivo (13).

**Legado conhecido (não remover sem autorização)** [HISTÓRICO — PROJECT_STATE §10]: `pix.py.fullbak*`, `pix_daily.py`, `agents.py` e `health.py` não montados, `_legacy_schemas_backup.py`, `user_legacy_backup_do_nao_usar.disabled.py`, `db_force_refresh_rebuild.py`, `db_rebuild_refresh.py`, `static/`, `templates/`, `main.py.broken.1762218406`.

---

## 9. Riscos, conflitos documentais e bloqueios

**Conflitos documentais**

- `docs/CODEX_NOTES.md` autoriza ações destrutivas sem aprovação → **contradiz §4**. Prevalece §4. [VERIFICADO]
- `SECURITY.md` e `docs/architecture.md` descrevem o projeto como produção → **contradiz o modo demo/sandbox**. [VERIFICADO]
- `backend/README.md` e `docs/deploy.md` obsoletos/genéricos. [VERIFICADO]
- PROJECT_STATE: contagem de testes (40 vs 58) e status de várias pendências desatualizados. [VERIFICADO]

**Riscos técnicos**

- Valores monetários em float (pendência 17).
- Log `debug` + access log em produção (pendência 12).
- Caminho de init de banco incerto (pendência 13).
- Passo do CI apontando para rota inexistente (pendência 7) — falso positivo/negativo silencioso quando `BEARER_TOKEN` existir.

**Bloqueios**

- **IaC Railway:** bloqueada até resposta do Railway (prazo 2026-12-01). Tópico público: https://station.railway.com/questions/config-as-code-iac-migration-railway-bab3852f. Rascunho de consulta de suporte é **privado e não deve ser publicado**. [HISTÓRICO]
- **Operação real:** depende de PSP/regulatório (pendência 4).

---

## 10. Estado do PR #315 e da migração Railway IaC

**PR #315 — `feat(admin): integrate real authentication and users list`** [VERIFICADO em 2026-10-28 via GitHub]

| Item | Valor |
|---|---|
| Branch / HEAD | `feat/admin-frontend-v1` / `74b72eb96aac0f3dfcbc3c6c717444bb0d016d8a` |
| Estado | OPEN, MERGEABLE, `mergeStateStatus` CLEAN, checks verdes |
| Checks | 13 SUCCESS, 2 SKIPPED (verificado em 2026-10-28 via `gh pr view 315`) |
| Merge / deploy | **NÃO autorizados** |

Pendências para deploy do admin [HISTÓRICO — sessão de 2026-10-28]:

- Hospedagem do admin e `VITE_API_BASE`.
- `CORS_ORIGINS` no backend incluindo a origem do admin.
- Build de produção quebrado: TS1127/TS1160 em `src/api/users.ts`, TS7016 em `vite.config.ts`, ausência de `eslint.config`.
- Fallback SPA no host.
- Conta admin em produção.

Achados não bloqueantes: refresh permanece válido se o logout falhar; 401 em `whoami` após login OK; tokens em `localStorage`; arquivos legados no admin.

**Migração Railway IaC** [HISTÓRICO]

- Branch `chore/railway-iac-migration` = `7cf36a49`; arquivo local não rastreado `.railway/railway.ts` (sha256 em §2).
- Bloqueada aguardando Railway (prazo 2026-12-01). Não alterar a branch nem commitar o arquivo.

---

## 11. Próxima etapa autorizada e etapas dependentes de aprovação

**Autorizado nesta fase (2026-10-28):** exclusivamente a criação local deste arquivo na branch `docs/handoff-master`, a partir de `origin/main`.

**Dependem de aprovação explícita e separada:**

1. Commit deste documento.
2. Push da branch `docs/handoff-master`.
3. Abertura de PR.
4. Merge do PR.
5. Merge/deploy do PR #315 (após resolver pendências do §10).
6. Qualquer correção das pendências do §8 (uma por vez, com prova do problema).
7. Atualização/correção de documentos conflitantes (§9).
8. Qualquer ação em Railway, IaC, CORS, PIX, ledger, Asaas, banco ou infraestrutura.

---

## 12. Comandos seguros para retomada do ambiente

Somente leitura; não alteram estado.

```bash
cd /home/dilsondev/dils-wallet
pwd
git rev-parse --show-toplevel
git remote -v
git branch --show-current
git status --short --branch
git log -1 --oneline --decorate origin/main
git stash list                        # apenas listar; nunca aplicar/descartar
sha256sum .railway/railway.ts         # deve começar com 3c729db2
gh pr view 315 --json state,mergeable,mergeStateStatus,headRefOid
```

Atualização de referências remotas locais (não é leitura estrita: grava em `.git/refs/remotes`; não altera branches locais, working tree nem stashes):

```bash
git fetch origin
```

Depois: ler este documento e `docs/AUREA_GOLD_PROJECT_STATE.md`, revalidar contra `origin/main`, definir escopo, testar, `git diff --check` e `git diff`, e pedir autorização para cada etapa.

**Não executar sem autorização:** `git add -A`, `git reset --hard`, `git stash pop/drop/clear`, `git branch -D`, `git push --force`, `git clean`, qualquer comando `railway` que altere estado.

---

## 13. Histórico de atualizações (append-only)

> Adicionar novas entradas ao final. Não editar nem remover entradas anteriores.

| Data | Base `origin/main` | Autor | Alteração |
|---|---|---|---|
| 2026-10-28 | `d85c919a` | Dilson Pereira (com Claude Code) | Criação do documento: 13 seções, reconciliação das 22 pendências, estado do PR #315 e da IaC. Nenhuma alteração de código. |

---

## 14. Continuidade operacional — Railway frontend (2026-11-18)

**Objetivo:** retomar a recuperação do frontend Aurea Gold sem repetir a investigação já concluída.

### Identificação Railway

- Projeto: `sincere-amazement` (`08df05ff-1523-4df8-8ca3-0af2ea296587`).
- Ambiente: `production` (`8469d171-80b7-43a4-b31a-248138052f1a`).
- Serviço frontend: `aurea-gold-client` (`fc70aab8-0e66-4011-b194-1764ba04da2d`).
- Backend: serviço separado `dils-wallet`; não modificar.
- Repositório GitHub: `dilson123-tech/dils-wallet`.
- Root Directory do frontend: `aurea-gold-client`.

### Configuração comprovada

- Frontend React/Vite com Dockerfile próprio.
- Dockerfile utiliza `ARG VITE_API_BASE` e exige valor não vazio durante o build.
- Variável `VITE_API_BASE` identificada no Railway; valor não registrado por segurança.
- Container utiliza porta 8080, compatível com a configuração pública do serviço.
- Healthcheck configurado em `/`.
- Configuração anterior do serviço apresentava Nixpacks/RAILPACK e histórico de `railway.toml` com Nixpacks.
- O `aurea-gold-client/railway.toml` foi corrigido localmente para `builder = "DOCKERFILE"` e `dockerfilePath = "Dockerfile"`.
- Watch Paths: `aurea-gold-client/Dockerfile` existente; `aurea-gold-client/**` preparado adicionalmente na interface.
- A alteração de Watch Paths permanece pendente no Railway. **Não clicar em Apply/Deploy Changes sem autorização específica.**
- Frontend permanece sem recuperação comprovada em produção.
- Conexão do ambiente à branch de publicação ainda não foi concluída.

### Git e validações

- Branch de trabalho: `fix/aurea-client-dockerfile-build`.
- Commits anteriores: `a3be1976` e `d6e3cab4`, restritos ao frontend.
- Commit adicional: `6b731533` — `fix(client): configure Railway Dockerfile builder`.
- `git diff --check` aprovado e pre-commit do commit `6b731533` aprovado.
- Simulação `git merge-tree --write-tree HEAD origin/main` produziu árvore `4ac1efb70eaf2ef39f9a5f18c31b5e3966c20063`, sem conflitos relatados.
- `origin/main` consultada em `d85c919a5f5bdae0fafd628d66d5a042b77f764a`.
- Nenhum push, PR, merge ou deploy desta correção foi realizado nesta sessão.
- Branch documental atual: `docs/handoff-master`; este registro é uma atualização local pendente de revisão e autorização de commit.
- `.railway/` permanece não rastreada e protegida. Não incluir em commit.

### Próximo passo operacional

1. Revisar o diff desta atualização documental; solicitar autorização específica antes de commit e push.
2. Retornar à branch `fix/aurea-client-dockerfile-build` de forma controlada.
3. Preparar a publicação dos três commits do frontend, com autorizações separadas para push, PR e merge.
4. Reconciliar a configuração efetiva do serviço Railway com a configuração versionada, sem alterar backend ou IaC.
5. Somente após autorização explícita, aplicar mudanças de produção e validar deployment, SHA, saúde do serviço e funcionamento visual do frontend.

### Regra permanente de continuidade

Antes de iniciar nova sessão ou investigação, consultar `docs/HANDOFF_MASTER.md`, o Git atual e as evidências já registradas. **Não repetir auditorias, buscas no Railway ou reconstrução de histórico sem divergência nova e comprovada.** Trabalhar somente no delta pendente. Preservar autorizações específicas, especialmente para Git de escrita, Railway, segredos, banco e deploy.

---

## 15. Recuperação do Áurea Gold em produção — 2026-11-19

### Entregas confirmadas

- PR #322: correção de segurança `dnspython` 2.9.0 → 2.9.2, integrado à `main` no commit `30e79a56`.
- PR #321: correções do Dockerfile, contexto de build e configuração Railway do frontend, integrado à `main` no commit `1b79da9b`.
- CI do PR #321: 13 verificações aprovadas, 2 ignoradas e nenhuma falha.
- Railway: serviço `aurea-gold-client` em `production`, com deployment bem-sucedido e status ACTIVE.
- Frontend público: https://aurea-gold-client-production.up.railway.app
- Página de login carregada visualmente; sete requisições de recursos estáticos retornaram HTTP 200.
- Backend público: https://dils-wallet-production.up.railway.app
- Endpoint `/` do backend retornou HTTP 200 com `{"ok":true,"service":"dils-wallet"}`.
- Endpoint `/health` retornou HTTP 404; essa rota não deve ser utilizada como prova de indisponibilidade.
- JavaScript publicado `/assets/index-nA1Fo5Jn.js` contém o endereço HTTPS correto do backend.
- `src/lib/apiBase.ts` prioriza `VITE_API_BASE`, depois `VITE_API_BASE_URL`, com fallback local.
- Dockerfile exige `VITE_API_BASE` não vazia durante o build.

### Configuração Railway confirmada

- Serviço frontend conectado à branch `main`.
- Auto Deploy desativado.
- Root Directory: `aurea-gold-client`.
- Config File: `/aurea-gold-client/railway.toml`.
- Builder configurado como Dockerfile.
- Watch Patterns: `aurea-gold-client/Dockerfile` e `aurea-gold-client/**`.
- Mudanças de configuração aplicadas mediante autorização.
- Backend não foi redeployado durante essa recuperação.

### Pendências reais

1. Validar comunicação efetiva frontend/backend e autenticação, sem operações financeiras reais.
2. Confirmar os resultados de login e chamadas autenticadas antes de declarar recuperação funcional completa.
3. Avaliar posteriormente a migração da configuração Railway para IaC compatível, considerando a descontinuação anunciada de `railway.toml` em 2026-12-01; não modificar `.railway/` sem autorização específica.

### Estado e regras de continuidade

- Esta seção substitui operacionalmente as pendências já resolvidas da seção 14, sem apagar o histórico.
- Branch documental: `docs/handoff-master`.
- `.railway/` permanece não rastreada e protegida.
- Preservar os stashes existentes.
- Não repetir auditorias concluídas; investigar apenas divergências novas e comprovadas.
- Não realizar commit, push, merge, deploy, mudanças no backend, banco, Asaas ou operações financeiras sem autorização específica.
- Esta atualização documental permanece local até revisão do diff e autorização posterior.

---

## 16. Integração controlada e árvore mestre — 2026-11-24

### 16.1. Estado confirmado

- Repositório: dilson123-tech/dils-wallet.
- PR #325 integrado à main.
- Commit: d961c0f4f6212398a789e5f6c1589dabc8c6d959.
- PR #323 integrado à main.
- Commit: 3b85b17e9854ed27d2b574829ddc2b5e8023a806.
- PR #324 permanece BLOQUEADO.
- Dinheiro real permanece desabilitado.
- Nenhum deploy autorizado nesta etapa.

### 16.2. Árvore mestre de desenvolvimento

- [x] AG-01 — Planejamento técnico.
- [x] AG-02 — Implementação do helper monetário.
- [x] AG-03 — Compatibilidade e regressão.
- [x] AG-04 — Commit e publicação do PR #325.
- [x] AG-05 — Validação CI dos PRs.
- [x] AG-06 — Controle de publicação automática.
- [x] AG-07 — Auditoria independente Codex.
- [ ] AG-08 — Integração controlada.
  - [x] Merge do PR #325.
  - [x] Atualização da branch do PR #323.
  - [x] Validação do diff e CI do PR #323.
  - [x] Merge do PR #323.
  - [x] Validação pós-merge do PR #323.
  - [ ] Versionamento desta atualização documental.
  - [ ] Correção e integração segura do PR #324.

### 16.3. Precisão monetária — PR #325

- Helper isolado em backend/app/utils/money.py.
- Conversão Decimal, quantização em centavos e ROUND_HALF_UP.
- 54 testes específicos.
- Suite local: 874 aprovados e 9 ignorados.
- Auditoria Codex: APROVADO COM RESSALVAS.
- Definir precisão e limites determinísticos antes de integrar consumidores.
- Não modificar o formato utilizado pelo hash de preparação Asaas.
- Alterações de zeros decimais podem comprometer idempotência.
- Migração monetária do banco permanece pendente e não autorizada.

### 16.4. Diagnóstico Asaas — PR #323

- Endpoint de status retorna diagnóstico controlado quando
  o adapter Asaas não está registrado.
- provider_adapter_ready=false no cenário indisponível.
- real_money=false nesse cenário.
- HTTP 200 representa sucesso do diagnóstico, não prontidão financeira.
- Erros inesperados continuam sendo propagados.
- Auditoria Codex: APROVADO COM RESSALVAS.
- Corrigir futuramente a semântica de real_money e avaliar
  exceção tipada antes de registrar adapter real.
- Branch atualizada conforme Ruleset 13353521.
- CI anterior ao merge: 16 aprovados, 2 ignorados, zero falhas.
- CI posterior ao merge: 12 workflows concluídos,
  9 aprovados, 3 ignorados, zero falhas.
- Nenhuma publicação GHCR identificada na consulta pós-merge.

### 16.5. PR #324 — BLOQUEIO TÉCNICO

Branch: feat/asaas-sandbox-customer-ensure.
Worktree: ~/dils-wallet-wt/asaas-sandbox-customer.
Baseline local: 5f8ee3d2.

Auditoria Codex: BLOQUEADO.

Correções obrigatórias:

1. Eliminar risco ABA na aquisição e liberação de locks.
2. Utilizar token exclusivo por aquisição.
3. Impedir que concorrentes removam locks de operações ativas.
4. Definir recuperação segura de locks sem expiração automática insegura.
5. Validar rigorosamente paginação, hasMore e totalCount.
6. Não liberar locks após respostas HTTP ambíguas.
7. Liberar somente diante de rejeição definitiva comprovada.
8. Cobrir concorrência real com PostgreSQL local.
9. Testar regressões ABA, remoção indevida de lock,
   paginação inválida e respostas HTTP 4xx.
10. Submeter o delta corrigido à revisão independente Codex.

Condição de avanço: implementação autorizada, testes aprovados,
revisão independente favorável e autorização específica de merge.

Proibidas chamadas financeiras reais e operações em produção.

### 16.6. Controle de publicação

- Workflow GHCR ID 187617251: disabled_manually.
- Railway backend dils-wallet: Auto Deploy desabilitado.
- Railway frontend aurea-gold-client: Auto Deploy desabilitado.
- Serviços observados em estado Sleeping durante a verificação.
- Não reativar publicação sem autorização específica.
- A ausência de workflow GHCR não comprova isoladamente
  a inexistência de outros mecanismos externos de publicação.

### 16.7. Preservação do ambiente

Worktrees preservados:

- ~/dils-wallet
- ~/aurea-gold-clean
- ~/dils-wallet-wt/asaas-sandbox-customer
- ~/dils-wallet-wt/fix-wallet-partner-status
- ~/dils-wallet-wt/handoff-master

O quinto worktree foi criado exclusivamente para documentação.

Preservar os quatro stashes anteriormente identificados.
Preservar alterações locais preexistentes em wallet.py,
test_wallet_partner_status.py e .railway/.

Não aplicar ou descartar stashes.
Não limpar, sobrescrever ou remover worktrees.
Não presumir que referências locais estejam atualizadas.

### 16.8. Governança permanente

- ChatGPT: coordenação técnica e árvore mestre.
- Claude Code: implementação de tarefas complexas autorizadas.
- Codex: revisão independente e validação de segurança.
- Operações simples de Git: execução manual pelo responsável
  no terminal VS Code, um comando por vez.
- Economizar cotas dos agentes.
- Executar etapas previamente autorizadas sem confirmações redundantes.
- Interromper diante de divergência, risco ou operação não autorizada.
- Não repetir auditorias sem evidência nova.
- Atualizar este Handoff após entregas e operações Git autorizadas.
- Não criar documentação redundante.
- Preservar autorizações separadas de commit, push, PR, merge e deploy.

### 16.9. Próxima sequência operacional

1. Revisar a atualização deste Handoff com git diff --check e git diff.
2. Solicitar autorização para commit documental.
3. Solicitar autorização para push documental.
4. Preparar missão de correção do PR #324 no worktree existente.
5. Autorizar implementação delimitada ao bloqueio identificado.
6. Executar testes locais e revisão independente Codex.
7. Integrar somente após aprovação técnica e humana.

Pendências posteriores:

- Migração monetária segura e validada.
- Integração BaaS Asaas condicionada à aprovação comercial.
- Adapter real, KYC/KYB, transferências e reconciliação.
- Avaliação da migração de configuração Railway.
- Validação funcional completa antes de qualquer operação real.

---

## 17. Consolidação estratégica e transferência de continuidade — 24/11/2026

### 17.1. DIRETRIZ PERMANENTE DO PROPRIETÁRIO — PRESERVAÇÃO INTEGRAL DA ESTRATÉGIA

Antes da atual reorganização conduzida pelo ChatGPT, o projeto vinha acumulando implementações, funcionalidades, investigações e estruturas desnecessárias, aumentando a complexidade, o retrabalho, os custos e o prazo de entrega.

A atual coordenação identificou esse problema, corrigiu a direção do desenvolvimento e estabeleceu uma estratégia objetiva, orientada à conclusão de um produto comercial real, seguro e funcional.

O proprietário aprovou expressamente essa reorganização e determina que nenhuma troca de chat, sessão ou agente poderá modificar a estratégia consolidada.

REGRAS PERMANENTES:

- Preservar integralmente a linha de desenvolvimento estabelecida pela atual coordenação.
- Não alterar arquitetura, estratégia, metodologia ou escopo aprovado sem autorização expressa do proprietário.
- Não retornar ao modelo anterior de desenvolvimento excessivo.
- Não reinventar o projeto.
- Não reconstruir componentes que já funcionam corretamente.
- Se já está correto, não mexer.
- Não criar funcionalidades sem necessidade comprovada.
- Não criar estruturas, abstrações ou documentação redundantes.
- Não repetir auditorias, investigações ou implementações concluídas sem justificativa técnica comprovada.
- Trabalhar exclusivamente no delta pendente da árvore mestre.
- Priorizar integração Asaas, confiabilidade financeira, segurança e entrega comercial.
- Não priorizar melhorias cosméticas antes da conclusão funcional.
- Não transformar o projeto em uma plataforma desnecessariamente complexa.
- Consultar obrigatoriamente este Handoff antes de propor novas missões.
- Preservar o trabalho realizado, inclusive alterações locais ainda não commitadas.
- Qualquer mudança estratégica exige autorização expressa do proprietário.

METODOLOGIA OBRIGATÓRIA:

- ChatGPT: coordenação, planejamento e governança.
- Claude Code: implementação de tarefas complexas autorizadas.
- Codex: revisão técnica independente e direcionada.
- Proprietário: autorizações e operações simples no terminal VS Code.
- Economizar cotas dos agentes.
- Operações manuais: um comando por vez, aguardando retorno.
- Agentes: execução autônoma das etapas autorizadas, sem perguntas intermediárias desnecessárias.
- Atualizar este Handoff e a árvore mestre após marcos comprovados.
- Nenhuma autorização crítica pode ser presumida.

A troca de chat não constitui autorização para alterar decisões anteriores.

NÃO ESTAMOS MAIS NA FASE DE INVENTAR O ÁUREA GOLD.
ESTAMOS NA FASE DE TERMINAR O ÁUREA GOLD.

Continuidade significa avançar, não reconstruir.

Esta determinação permanece vigente até alteração expressamente autorizada pelo proprietário.

### 17.2. Resultado AG-08.3 — Correção local do PR #324

Implementação autorizada pelo proprietário e executada pelo Claude Code em 24/11/2026.

Veredito do executor: APROVADO COM RESSALVAS.
Veredito independente: PENDENTE.
PR #324: BLOQUEADO.

Worktree:
    /home/dilsondev/dils-wallet-wt/asaas-sandbox-customer

Branch:
    feat/asaas-sandbox-customer-ensure

HEAD:
    5f8ee3d221ddde141f012b34963608418d25c640

Preflight inicial confirmado: árvore limpa e baseline correspondente à auditoria anterior.

Correções reportadas:

- Lock v2 com token exclusivo por aquisição.
- Token gerado por secrets.token_hex(16).
- Liberação atômica CAS condicionada à chave e ao JSON exato.
- Proteção contra ABA e remoção por proprietário antigo.
- Concorrentes não removem locks alheios.
- Concorrentes com lock ocupado executam somente GET.
- Sem TTL ou expiração automática.
- Validação estrita de data, hasMore, totalCount, limit, offset e deleted.
- Listagem inválida nunca comprova ausência de customer.
- Tratamento conservador de respostas HTTP ambíguas.
- HTTP 400 estruturado seguido de GET vazio tratado pelo executor como rejeição definitiva.
- Demais desfechos ambíguos preservam o lock.
- Sem retry automático de POST.
- Flags fail-closed preservadas.
- Runbook existente atualizado.

Arquivos modificados localmente:

    M backend/app/services/asaas_sandbox_customer_service.py
    M backend/tests/test_asaas_sandbox_customer_ensure.py
    M docs/WALLET_SANDBOX_CYCLE_RUNBOOK.md
    ?? backend/tests/test_asaas_sandbox_customer_concurrency_postgres.py

O arquivo novo de testes ainda não está rastreado.
Deverá ser incluído em eventual commit autorizado.

Resultados reportados pelo Claude Code:

- Suíte sem PostgreSQL: 945 passed, 19 skipped, 0 failed.
- Suíte com PostgreSQL: 961 passed, 3 skipped, 0 failed.
- Testes concorrenciais PostgreSQL: 10/10 aprovados em cinco execuções consecutivas.
- PostgreSQL 18.7 local, isolado e efêmero.
- Conexões independentes e sincronização determinística.
- Dez aquisições simultâneas: exatamente um proprietário.
- Oito chamadas concorrentes: um POST e sete Pending.
- Oito reutilizações posteriores: nenhum POST adicional.
- Proteção ABA comprovada nos testes reportados.
- Teste de mutação: quatro falhas esperadas ao remover condição de token.
- Código original corrigido restaurado com SHA256 idêntico.
- git diff --check: exit 0.
- Tempo reportado: aproximadamente 18 minutos de execução.
- Cluster temporário desligado ao final.

Esses resultados são evidências reportadas pelo executor, não constituindo aprovação independente.

Nenhum commit, push, merge, deploy, chamada real ao Asaas, operação financeira, alteração de segredo, migração ou acesso ao banco de produção foi reportado.

Quatro stashes e demais worktrees preservados.

### 17.3. Árvore mestre atualizada

AG-01 Planejamento: CONCLUÍDO
AG-02 Precisão monetária: CONCLUÍDO
AG-03 Compatibilidade: CONCLUÍDO
AG-04 Publicação do PR: CONCLUÍDO
AG-05 Validação CI: CONCLUÍDO
AG-06 Controle de publicação: CONCLUÍDO
AG-07 Auditoria independente inicial: CONCLUÍDO

AG-08 Integração controlada:
    PR #325: MERGED
    PR #323: MERGED
    CI pós-merge: CONCLUÍDO
    AG-08.3 Implementação local PR #324: CONCLUÍDA COM RESSALVAS
    AG-08.4 Revisão independente Codex: PENDENTE
    AG-08.5 Commit e push da correção: NÃO AUTORIZADOS
    AG-08.6 Validação CI: PENDENTE
    AG-08.7 Merge PR #324: BLOQUEADO

AG-09 Consolidação documental e transferência:
    Diretriz estratégica: APROVADA
    Registro na memória do Claude Code: REPORTADO
    Atualização local do Handoff: AUTORIZADA
    Validação documental: PENDENTE
    Commit documental: PENDENTE DE AUTORIZAÇÃO
    Push documental: PENDENTE DE AUTORIZAÇÃO
    Transferência de chat: PENDENTE

A atualização documental anterior da seção 16 foi commitada e publicada com sucesso:

    Branch: docs/handoff-master
    Commit: c6caec1b

PR #325 integrado na main:
    d961c0f4f6212398a789e5f6c1589dabc8c6d959

PR #323 integrado na main:
    3b85b17e9854ed27d2b574829ddc2b5e8023a806

CI pós-merge #323:
    9 success, 3 skipped, 0 failed, 0 pending.

### 17.4. Ressalvas e bloqueios obrigatórios

A revisão Codex deverá verificar exclusivamente o delta da AG-08.3, incluindo:

- Efetividade da proteção ABA.
- Exclusividade da propriedade e liberação dos locks.
- Segurança da recuperação manual.
- Consistência da paginação.
- Garantia contra POST duplicado.
- Se HTTP 400 estruturado seguido de GET vazio comprova realmente ausência de efeitos remotos, considerando eventual consistência.
- Adequação do contrato de resposta Asaas.
- Qualidade e isolamento dos testes PostgreSQL.
- Se os novos testes concorrenciais serão efetivamente executados no CI.
- Compatibilidade com o fluxo existente.
- Ausência de alterações fora do escopo.

Riscos residuais:

- Locks órfãos exigem recuperação manual.
- Locks inertes podem permanecer no banco.
- Respostas HTTP ambíguas podem exigir intervenção manual.
- Testes PostgreSQL dependem de configuração apropriada.
- A classificação de rejeição definitiva precisa de validação independente.

Travas vigentes:

- PR #324 permanece BLOQUEADO.
- REAL_MONEY_ENABLED=false.
- Nenhuma operação financeira real autorizada.
- Nenhuma alteração em produção autorizada.
- Nenhuma chamada real ao Asaas autorizada nesta missão.
- Nenhum deploy autorizado.
- Nenhuma migração de banco autorizada.
- GHCR workflow 187617251: disabled_manually na última verificação.
- Auto deploy Railway backend e frontend: desabilitados na última verificação.
- Não presumir que todos os mecanismos externos de publicação estejam bloqueados.
- Não reativar mecanismos de publicação sem autorização expressa.

A integração BaaS comercial definitiva com Asaas permanece pendente de confirmação específica.
A resposta comercial genérica recebida não equivale à aprovação do contrato BaaS.

### 17.5. Ponto exato de retomada no próximo chat

PRÓXIMA MISSÃO TÉCNICA: AG-08.4 — Revisão independente Codex.

Antes de iniciar:

1. Ler este Handoff, especialmente as seções 16 e 17.
2. Preservar obrigatoriamente a diretriz estratégica 17.1.
3. Confirmar estado Git do worktree asaas-sandbox-customer.
4. Confirmar HEAD e os quatro arquivos da implementação local.
5. Preparar missão Codex somente leitura, direcionada ao delta corrigido.
6. Obter autorização do proprietário para iniciar a revisão.
7. Aguardar veredito independente antes de autorizar qualquer integração.

Primeiro comando de retomada:

    git -C ~/dils-wallet-wt/asaas-sandbox-customer status --short --branch

Não limpar, descartar, guardar em stash ou sobrescrever as alterações locais.

Não atualizar a branch remotamente, realizar rebase ou merge sem autorização.

Não repetir a auditoria inicial completa.
Não iniciar novas funcionalidades.
Não alterar a estratégia.
Não criar outro Handoff.

O próximo chat deve continuar a missão existente, respeitando integralmente o trabalho, a direção estratégica e as decisões consolidadas.

## 18. Encerramento AG-08 e continuidade estratégica — 25/11/2026

Esta seção consolida o estado vigente e substitui os estados
operacionais anteriores das seções 17.3, 17.4 e 17.5.
A diretriz estratégica 17.1 permanece integralmente vigente.

### 18.1. Revisão independente e correções

AG-08.4: CONCLUÍDA.
A revisão inicial Codex identificou bloqueadores relacionados
a respostas HTTP ambíguas, recuperação manual, paginação
e isolamento dos testes PostgreSQL.

AG-08.4.1: CONCLUÍDA COM RESSALVAS.
Correções executadas pelo Claude Code:

- HTTP 400 estruturado não autoriza mais liberação do lock.
- Respostas ambíguas preservam o lock.
- Recuperação manual exige quiescência, reconciliação,
  autorização e liberação CAS.
- Proteções ABA e exclusividade preservadas.
- Sem retry automático de POST.
- Proteção adicional do ambiente PostgreSQL de testes.
- Testes concorrenciais incorporados ao CI existente.
- Flags fail-closed preservadas.

Resultados reportados pelo executor:
- Com PostgreSQL: 992 passed, 3 skipped.
- Sem PostgreSQL: 975 passed, 20 skipped.
- Testes PostgreSQL combinados: 43 aprovados.
- Testes específicos: 134 aprovados.

AG-08.4.2: CONCLUÍDA COM RESSALVAS.
Revalidação independente Codex aprovada para integração
com funcionalidades financeiras desabilitadas.

Ressalvas remanescentes:
- Contrato Asaas de paginação ainda não integralmente comprovado.
- Risco residual TOCTOU na proteção PostgreSQL fora do CI isolado.
- Teste negativo sentinela reportado, mas não persistido.
- Locks órfãos exigem recuperação manual controlada.
- Flags efetivas do ambiente de produção não foram consultadas.

### 18.2. Integração oficial PR #324

AG-08.5: CONCLUÍDA.
Commit de hardening:
    52ca84abee82379ae7ee0fb449c49651aee1776c

Sincronização com main:
    cf350de52a84ace253fb532f77efb2b0598e291f

Commit adicional de proteção CI:
    2781998beb2de4021d4d6a79104ceb1c080c66c6

AG-08.6: CONCLUÍDA.
CI final do PR:
    16 successful, 2 skipped, 0 failed, 0 pending.

AG-08.7: CONCLUÍDA.
PR #324 integrado mediante autorização expressa do proprietário.

Estado: MERGED.
Método: squash merge.
Data: 25/11/2026, 16:30:45 BRT.
Commit oficial na main:
    5ea1001876ff5760297b6e23e7440219da15ec28

Branch de desenvolvimento preservada.

### 18.3. Proteção dos mecanismos de produção

Investigação identificou workflows capazes de acessar
e despertar o backend Railway mesmo sem auto deploy.

A reativação observada era compatível com execução
de smoke tests, mas seu gatilho exato não foi comprovado.

Workflows confirmados como disabled_manually:

- GHCR: 187617251.
- health-prod: 191964509.
- Smoke Prod: 194655143.

Os demais 14 workflows permaneceram ativos.

O CI principal foi preservado integralmente, acrescentando
somente uma condição explícita ao job smoke-prod:

    github.ref == 'refs/heads/main' && vars.PROD_SMOKE_ENABLED == 'true'

Variável PROD_SMOKE_ENABLED ausente na última conferência.
Repositório pertencente a conta pessoal.

Auto deploy Railway backend e frontend desabilitados
na última conferência.

Não presumir ausência absoluta de mecanismos externos.

### 18.4. Validação pós-merge

CI principal:
    Run ID: 45685922242
    Resultado: SUCCESS

Jobs:
- backend-tests: SUCCESS.
- backend-build: SUCCESS.
- client-build: SUCCESS.
- lint: SUCCESS.
- smoke-prod: SKIPPED.

Trava de produção comprovada na execução da main.

Demais workflows pós-merge:
- PostgreSQL concorrência: SUCCESS.
- CodeQL: SUCCESS.
- Pip Audit: SUCCESS.
- Smoke PIX Idempotency: SUCCESS.
- smoke-pix: SUCCESS.
- aurea-gold-smoke: SUCCESS.
- notify-canary: SUCCESS.
- Fail Fast: SKIPPED.
- notify-on-failure: SKIPPED.

Consolidado:
    8 success, 2 skipped, 0 failed, 0 pending.

### 18.5. Árvore mestre vigente

AG-01 Planejamento: CONCLUÍDO.
AG-02 Precisão monetária: CONCLUÍDO.
AG-03 Compatibilidade: CONCLUÍDO.
AG-04 Publicação do PR: CONCLUÍDO.
AG-05 Validação CI: CONCLUÍDO.
AG-06 Controle de publicação: CONCLUÍDO.
AG-07 Auditoria independente inicial: CONCLUÍDO.

AG-08 Integração controlada: CONCLUÍDA COM RESSALVAS.
    PR #325: MERGED.
    PR #323: MERGED.
    PR #324: MERGED.
    AG-08.3 Implementação: CONCLUÍDA.
    AG-08.4 Revisão independente: CONCLUÍDA.
    AG-08.4.1 Correções: CONCLUÍDAS.
    AG-08.4.2 Revalidação: CONCLUÍDA COM RESSALVAS.
    AG-08.5 Commit e push: CONCLUÍDOS.
    AG-08.6 CI: APROVADO.
    AG-08.7 Merge: CONCLUÍDO.
    CI pós-merge: APROVADO.
    Trava de produção: VALIDADA.

AG-09 Consolidação documental:
    Registro anterior publicado: 297e256f.
    Atualização seção 18: edição local autorizada.
    Commit e push desta atualização: pendentes de autorização.

### 18.6. Travas obrigatórias

- REAL_MONEY_ENABLED=false permanece requisito obrigatório.
- Estado efetivo das flags em produção não foi verificado.
- Nenhuma operação financeira real autorizada.
- Nenhuma chamada real ao Asaas autorizada.
- Nenhum deploy autorizado.
- Nenhuma migração autorizada.
- Nenhuma alteração de segredo autorizada.
- Não habilitar PROD_SMOKE_ENABLED.
- Não reativar os três workflows desabilitados.
- Preservar worktrees, stashes e alterações locais alheias.
- Integração comercial BaaS definitiva permanece pendente.
- Resposta comercial genérica não equivale à aprovação BaaS.

Código integrado não significa produto implantado
ou autorizado para movimentação financeira.

### 18.7. Próximo ponto de retomada

AG-08 tecnicamente encerrada com ressalvas.

Concluir a publicação autorizada desta atualização documental.

Depois, identificar exclusivamente o próximo delta funcional
necessário para finalizar o fluxo Asaas Sandbox existente.

A próxima missão deverá ser definida e autorizada pelo
proprietário, priorizando a conclusão comercial do produto.

Não repetir auditorias já concluídas.
Não reinventar arquitetura.
Não criar funcionalidades paralelas desnecessárias.
Não criar outro Handoff.
Não alterar a estratégia definida na seção 17.1.

ChatGPT coordena.
Claude Code implementa tarefas complexas autorizadas.
Codex realiza revisão independente quando necessária.
Proprietário executa operações simples pelo terminal.

Agentes devem executar autonomamente as etapas autorizadas,
interrompendo somente diante de risco, divergência ou
operação fora do escopo.

---

## 19. Reconciliação estratégica definitiva — AG-10

Data: 25/11/2026.
Baseline main: 5ea1001876ff5760297b6e23e7440219da15ec28.
Baseline documental anterior: 477f4d0e.

### 19.1. Decisão estratégica permanente

A Áurea Gold é um produto comercial real, operado por
meio de parceiro financeiro regulado.

O objetivo é concluir o produto existente, sem reconstruir
a arquitetura, ampliar escopo ou repetir implementações.

A estratégia da seção 17.1 permanece integralmente vigente.

Nenhuma troca de chat, agente ou sessão autoriza:

- Redefinir a estratégia ou a arquitetura.
- Reiniciar etapas comprovadamente concluídas.
- Desconsiderar implementações anteriores.
- Ampliar requisitos sem autorização do proprietário.
- Repetir auditorias sem fato novo.
- Substituir funcionalidades existentes sem evidência.
- Alterar estimativas sem fundamentação verificável.

Antes de implementar qualquer tarefa, verificar o patrimônio
existente e identificar exclusivamente o delta necessário.

Separar desenvolvimento, integração, homologação,
autorização financeira e dependências comerciais.

### 19.2. Encerramento da AG-10

AG-10.7: levantamento inicial considerado inadequado.

AG-10.8: varredura patrimonial e reconciliação estratégica.

AG-10.9: revisão independente APROVADA COM RESSALVAS.

Os levantamentos confirmaram a preservação da estratégia
e identificaram riscos de duplicidade e inflação de escopo.

As estimativas anteriores de 41%, 81,5%, 72,5%,
205,5h e 58h não constituem baseline oficial.

Preservar a metodologia de maturidade da seção 6,
sem percentuais arbitrários.

Não realizar nova auditoria geral sem fato novo.

### 19.3. Patrimônio tecnológico a preservar

- Autenticação, refresh e logout implementados.
- Customer Asaas integrado pelo PR #324.
- Cobrança PIX e QR Code implementados no backend.
- Webhook autenticado e crédito idempotente.
- Locks de concorrência e proteção fail-closed.
- Procedimento manual de recuperação de locks aprovado.
- Ledger, saldo e extrato estruturado existentes.
- Helper monetário money.py integrado pelo PR #325.
- Status do parceiro integrado pelo PR #323.
- Backend administrativo existente.
- Frontend administrativo reaproveitável no PR #315.
- Infraestrutura e pipelines existentes.

Não reconstruir essas funcionalidades.

O procedimento manual de recuperação de locks permanece
como solução aprovada. Não automatizar sem necessidade
comprovada e autorização expressa.

### 19.4. Correções técnicas da revisão AG-10.9

A rota pix/sandbox-reconciliation/{ref} pertence ao
adaptador sandbox interno, não ao Asaas.

Não confundir reconciliação simulada com reconciliação
efetiva junto ao parceiro.

Reaproveitar os componentes existentes em:

- asaas_correlated_pix_payment_service.py
- asaas_http_transport.py
- asaas_client.py

O frontend ainda não possui integração com o endpoint
/wallet/pix/asaas/sandbox/prepare.

A precisão monetária permanece parcial:

- transaction.py utiliza DOUBLE_PRECISION.
- account.py utiliza Float.
- money.py existe, mas ainda não possui consumidores
  operacionais comprovados.

A migração monetária para precisão adequada constitui
bloqueio obrigatório antes de dinheiro real.

O PR #315 deve ser reaproveitado, corrigindo seu build
e validando a integração, sem reconstruir o painel.

### 19.5. Evidências Asaas e limitações

Separar evidências históricas das evidências da baseline
atual e dos testes com transporte simulado.

Existe registro documental histórico de webhook Sandbox
em WEBHOOK_COMPLIANCE_EVIDENCE_V1.

A comprovação integral do ciclo remoto na baseline atual
continua pendente.

Evidências anteriores de customer, subcontas e demais
operações remotas devem ser preservadas quando localizadas,
sem declarar homologação atual por inferência.

O contrato de paginação permanece pendente de confirmação.

Preservar todas as ressalvas da AG-08, incluindo TOCTOU
PostgreSQL e ausência de verificação das flags efetivas
de produção.

### 19.6. Árvore mestre vigente

AG-01 a AG-07: CONCLUÍDAS.
AG-08: CONCLUÍDA COM RESSALVAS.
AG-09: documentação publicada na branch oficial.
AG-10: reconciliação estratégica concluída com ressalvas.

AG-11 — Conclusão funcional Asaas Sandbox.

- AG-11.1: confirmar contrato de paginação.
- AG-11.2: ativação isolada mediante autorização.
- AG-11.3: validar ciclo integrado pelo backend.
- AG-11.4: integrar QR e copia-e-cola no frontend.
- AG-11.5: integrar reconciliação Asaas por reaproveitamento.
- AG-11.6: validar ciclo completo pela interface.

Estimativa técnica AG-11: 22 a 25 horas.
Estimativa preliminar, não garantia de prazo.

AG-12 — Precisão monetária e pendências técnicas.

- Reaproveitar money.py.
- Adequar account e transaction.
- Resolver pendências existentes da seção 8.
- Preservar a precisão monetária como bloqueio financeiro.

AG-13 — Integração comercial.

- Aprovação formal BaaS.
- Definição do modelo comercial.
- Adapter financeiro.
- KYC/KYB.
- Transferências.
- Reconciliação financeira.

AG-14 — Homologação e lançamento comercial.

Atividades paralelas, mediante autorização específica:

- Reaproveitar PR #315.
- Validar integração autenticada frontend/backend.
- Infraestrutura Railway, respeitando travas vigentes.

Subcontas, split e cadastro dependem do modelo comercial.
KYC/KYB, transferências e reconciliação necessários ao
lançamento não devem ser confundidos com opcionais.

A estimativa total de lançamento permanece indeterminada
até confirmação das dependências comerciais e técnicas.

### 19.7. Preservação patrimonial e Git

Manter os cinco worktrees e quatro stashes existentes.

Não reaplicar trabalhos absorvidos pela main.

Stash{0}: majoritariamente absorvido, com resíduos.
Stashes{1..3}: legado, fora do caminho crítico atual.

Não excluir nenhum stash ou branch sem autorização.

Preservar as alterações locais de wallet.py,
test_wallet_partner_status.py e .railway/.

O estado atual do PR #315 não foi confirmado ao vivo
devido ao limite de requisições GitHub.

O Handoff permanece na branch docs/handoff-master.
O merge do PR #316 exige autorização separada.

### 19.8. Continuidade obrigatória entre sessões

O Handoff Master é a fonte oficial de continuidade.

Toda nova sessão deve recuperar:

- Estratégia original.
- Árvore mestre vigente.
- Entregas comprovadas.
- Patrimônio reaproveitável.
- Pendências reais.
- Estimativas vigentes.
- Bloqueios e ressalvas.
- Estado Git.
- Próxima missão autorizada.

Atualizar este documento após cada entrega comprovada
e publicada, sem criar documentação paralela redundante.

Preparar a transferência de contexto antes do esgotamento
da conversa, evitando perda de decisões estratégicas.

ChatGPT coordena.
Claude Code executa tarefas complexas autorizadas.
Codex realiza revisão independente quando necessária.
O proprietário autoriza operações críticas e executa
operações simples pelo terminal.

### 19.9. Próxima missão

AG-11.1 — Confirmar o contrato de paginação Asaas.

Começar pela confirmação documental, sem código novo
e sem chamadas financeiras.

AG-11.2 e AG-11.3 exigem autorização específica.

Nenhuma ativação de flags está autorizada por esta seção.

REAL_MONEY_ENABLED=false permanece como requisito.

Não autorizar produção, deploy, dinheiro real,
migrações, reativação de workflows ou chamadas ao
Asaas de produção.

Todas as travas anteriores permanecem vigentes.

## 20. Consolidação AG-11 e AG-12 — 28/11/2026

Esta seção atualiza o estado operacional da seção 19.
Todas as decisões estratégicas e travas anteriores
permanecem vigentes.

### 20.1. AG-11 — Dependência técnica e comercial Asaas

AG-11.1 parcialmente concluída.

A documentação consultada indica paginação por limit,
offset, hasMore, totalCount e externalReference.

Permanecem pendentes de confirmação formal:

- Tratamento de clientes excluídos.
- Comportamento da consulta por externalReference.
- Estabilidade da paginação e ordenação.
- Garantias necessárias à reconciliação segura.

Solicitação técnica e comercial enviada ao Asaas.

Assunto:
Áurea Gold — Solicitação de retorno técnico e comercial BaaS

Destinatário: integracoes@asaas.com.br
Cópia: contato@asaas.com.br
Identificador Gmail: 1a21581a870c780e

Retorno formal ainda não confirmado.

AG-11.2 e AG-11.3 permanecem bloqueadas.

O proprietário autorizou antecipar AG-12 enquanto
aguarda o parceiro comercial.

Caso o Asaas não atenda aos requisitos, avaliar
alternativas comerciais mediante autorização específica.

Nenhuma substituição de parceiro está autorizada.

### 20.2. AG-12 — Precisão monetária

AG-12.1: levantamento concluído.

Evidências:

- money.py contém to_money com Decimal e ROUND_HALF_UP.
- Transaction.valor utiliza DOUBLE_PRECISION na baseline.
- Account.balance utiliza Float na baseline.
- pix_service.py convertia valor monetário para float.
- PixLedger.amount já utiliza Numeric(14,2).
- Ledger permanece como referência de saldo.
- Não substituir a arquitetura financeira existente.

Worktree dedicado:

~/dils-wallet-wt/money-numeric-persistence

Branch: feat/money-numeric-persistence

Baseline:
5ea1001876ff5760297b6e23e7440219da15ec28

AG-12.2 implementada localmente:

- Transaction.valor convertido para Numeric(14,2).
- Account.balance convertido para Numeric(14,2).
- Removida conversão float na persistência do Pix.
- Preservados ledger, idempotência e contratos externos.
- Criada migração a7c4e2b91d35.
- Criados testes de precisão monetária.

A migração possui validações prévias de valores,
bloqueio de tabela e rejeição de dados incompatíveis.

Não arredondar silenciosamente valores históricos.

Downgrade para float não garante precisão exata.

A migração não foi executada em banco existente
ou ambiente de produção.

AG-12.2.1:

Corrigida dependência estrutural de teste Alembic
em test_refresh_reuse_detection.py, utilizando
revisão explícita 77ac52cd2468.

Regressão anterior à correção de isolamento:

1080 aprovados, 3 ignorados, zero falhas.

### 20.3. Revisão independente e isolamento PostgreSQL

AG-12.3:

Codex bloqueou a publicação devido à insuficiência
das proteções dos testes PostgreSQL.

A implementação monetária foi considerada adequada
com ressalvas, mas o isolamento precisava ser corrigido.

AG-12.3.1:

Correção autorizada exclusivamente em:

backend/tests/test_money_precision_persistence.py

Claude Code iniciou a missão, mas atingiu limite
semanal antes de concluir a implementação.

O proprietário autorizou transferência da execução
para Codex.

Codex implementou:

- Autorização explícita para PostgreSQL descartável.
- Validação da identidade efetiva do banco.
- Schema exclusivo por execução.
- Marcador de propriedade do schema.
- Validação de conexões utilizadas.
- Proteção contra operações destrutivas em public.
- Limpeza restrita aos recursos pertencentes ao teste.
- Testes negativos e preservação de sentinela.

Resultado específico: 35 testes aprovados.

Preservação das tabelas public e sentinela verificada
pelo executor.

Container descartável removido.

O PostgreSQL do Guardião foi preservado.

A regressão geral inicialmente não terminou no Codex.

Posteriormente, o proprietário executou regressão
isolada, com ambiente limpo, SQLite temporário,
credenciais fictícias e rede isolada por unshare.

Resultado:

- 1060 aprovados.
- 31 ignorados.
- 52 avisos.
- Zero falhas.
- Duração: 143,02 segundos.

Os testes PostgreSQL específicos foram validados
separadamente pelo executor.

Não somar resultados sobrepostos como se fossem
testes independentes.

Ambiente local Python 3.12.3 e pytest 9.0.2,
diferente do ambiente oficial CI.

AG-12.3.2 permanece pendente:

Revisão independente da correção de isolamento,
preferencialmente pelo Claude Code, após retorno
da cota previsto para 30/11/2026 às 02h00,
horário de Brasília.

O Codex executor não deve aprovar independentemente
a própria implementação.

AG-12.4 permanece bloqueada.

Nenhum commit, push, PR ou merge da implementação
monetária foi autorizado.

Ressalva adicional:

A migração possui comportamento no-op em bancos
não PostgreSQL, podendo avançar a revisão sem
alteração física correspondente.

Essa limitação deve permanecer explícita na revisão.

### 20.4. Patrimônio monetário local

Preservar os seis arquivos da implementação:

- backend/app/models/transaction.py
- backend/app/models/account.py
- backend/app/services/pix_service.py
- backend/migrations/versions/a7c4e2b91d35_money_numeric_transactions_accounts.py
- backend/tests/test_money_precision_persistence.py
- backend/tests/test_refresh_reuse_detection.py

Último estado observado:

Quatro arquivos modificados e dois não rastreados.

Conferir estado Git antes de retomar.

Não descartar, sobrescrever, reaplicar ou publicar
automaticamente essas alterações.

### 20.5. AG-12.5 — Saneamento técnico

AG-12.5.1: levantamento concluído.

Cinco pendências avaliadas:

1. Endpoint incorreto no smoke CI.
2. Logging debug na inicialização.
3. Comparação insegura de token administrativo.
4. Dependências e vulnerabilidades.
5. Indicadores financeiros com multiplicadores artificiais.

Quatro problemas confirmados.

A situação atual das vulnerabilidades específicas
permanece inconclusiva.

Estimativa preliminar do conjunto: 4,25 a 9,5 horas.

Worktree dedicado:

~/dils-wallet-wt/technical-hardening

Branch: fix/technical-hardening

Baseline:
5ea1001876ff5760297b6e23e7440219da15ec28

AG-12.5.2 concluída:

backend/start.sh

Alterado log-level debug para info.
Validação bash -n aprovada.

AG-12.5.3 concluída:

backend/app/routers/dev_seed.py

Comparações de tokens utilizando secrets.compare_digest
com codificação UTF-8.

Preservados contratos, aliases, controles de acesso
e códigos HTTP.

Doze testes adicionados ao arquivo existente:

backend/tests/test_dev_seed_router_gate.py

Resultado específico: 25 aprovados.

AG-12.5.4 concluída:

.github/workflows/ci.yml

Endpoint inexistente /api/v1/transactions/balance
substituído por /api/v1/pix/balance.

Preservada a exigência explícita:

PROD_SMOKE_ENABLED == 'true'

Validação direcionada: 23 aprovados, 1 ignorado.

Nenhuma credencial real utilizada.

### 20.6. Evidências e publicação AG-12.5

Regressão local isolada:

- 1048 aprovados.
- 20 ignorados.
- 52 avisos.
- Zero falhas.
- Duração: 146,54 segundos.

AG-12.5.7:

Revisão independente Codex: APROVADO.

Quatro arquivos autorizados.
73 inserções e 5 exclusões.

Ressalva preexistente identificada:

backend/app/routers/dev_seed.py:102

Exposição de str(e) em resposta HTTP 500.

Fora do escopo autorizado.
Registrar como pendência, sem alteração automática.

AG-12.5.8:

Commit local:

84d585a94d205f314ae39435ab9d2c0f3aadeb7a

fix: harden seed token checks, startup logging and CI balance endpoint

Hook TypeScript inicialmente bloqueado por ausência
das dependências locais.

npm ci autorizado e executado.

TypeScript noEmit aprovado.

AG-12.5.9:

Push autorizado da branch fix/technical-hardening.

AG-12.5.10:

PR #326 criado.

https://github.com/dilson123-tech/dils-wallet/pull/326

Checks:

16 aprovados, 2 ignorados, zero falhas.

AG-12.5.11:

Squash merge autorizado e concluído.

Data: 28/11/2026.
Horário: 12h55min56s, Brasília.

Novo commit oficial main:

9327274c596c28aedfde7384c4a5892f9410e8c9

AG-12.5.12:

CI pós-merge 46162441374 concluído com sucesso.

Jobs:

- client-build: success.
- backend-tests: success.
- backend-build: success.
- lint: success.
- smoke-prod: skipped.

Execuções adicionais do Dependabot ainda não
reconferidas após conclusão do CI principal.

As três correções estão oficialmente integradas.

Integração Git não equivale a deploy de produção.

### 20.7. Travas operacionais e financeiras

Últimas verificações anteriores ao merge:

GHCR — workflow 187617251: disabled_manually.
health-prod — workflow 191964509: disabled_manually.
Smoke Prod — workflow 194655143: disabled_manually.

Variável PROD_SMOKE_ENABLED ausente na listagem
de variáveis do repositório.

Railway backend e frontend:

Auto Deploy desabilitado nas últimas verificações
visuais de 28/11/2026.

Não presumir que todos os mecanismos de publicação
estejam desabilitados.

Não afirmar estado efetivo das flags de produção
sem verificação especificamente autorizada.

REAL_MONEY_ENABLED=false permanece requisito.

Continuam proibidos sem autorização específica:

- Deploy e reativação de workflows.
- Ativação financeira.
- Dinheiro real.
- Alterações de credenciais.
- Chamadas ao Asaas de produção.
- Migração de banco existente.
- Operações financeiras reais.

### 20.8. Árvore mestre vigente

AG-01 a AG-07: concluídas conforme histórico.

AG-08: concluída com ressalvas.
AG-09: consolidação documental concluída.
AG-10: reconciliação estratégica concluída.

AG-11: aguardando Asaas.
  AG-11.1: confirmação documental parcial.
  AG-11.2 e AG-11.3: bloqueadas.
  AG-11.4 a AG-11.6: pendentes.

AG-12: em andamento.
  AG-12.1: concluída.
  AG-12.2: implementação local concluída.
  AG-12.2.1: concluída.
  AG-12.3: revisão inicial bloqueou publicação.
  AG-12.3.1: correção e regressão concluídas.
  AG-12.3.2: revisão independente pendente.
  AG-12.4: publicação monetária bloqueada.
  AG-12.5.1: levantamento concluído.
  AG-12.5.2: integrada.
  AG-12.5.3: integrada.
  AG-12.5.4: integrada.
  AG-12.5.5: dependências pendentes.
  AG-12.5.6: indicadores financeiros pendentes.
  AG-12.5.7 a AG-12.5.12: concluídas.
  AG-12.6: consolidação documental em andamento.

AG-13: integração comercial pendente.
AG-14: homologação e lançamento pendentes.

Não estabelecer percentual global arbitrário.

Não confundir implementação local, integração Git,
homologação financeira e lançamento comercial.

### 20.9. Preservação patrimonial e continuidade

Sete worktrees conhecidos após as novas criações:

- ~/dils-wallet
- ~/aurea-gold-clean
- ~/dils-wallet-wt/asaas-sandbox-customer
- ~/dils-wallet-wt/fix-wallet-partner-status
- ~/dils-wallet-wt/handoff-master
- ~/dils-wallet-wt/money-numeric-persistence
- ~/dils-wallet-wt/technical-hardening

Quatro stashes registrados anteriormente.

Revalidar inventário quando necessário.

Preservar alterações locais preexistentes em
wallet.py, test_wallet_partner_status.py e .railway/.

Não remover branches, stashes ou worktrees.

O Handoff Master permanece na branch documental.

Não criar relatórios paralelos redundantes.

A estratégia da seção 17.1 permanece soberana.

O objetivo continua sendo finalizar o produto,
reaproveitando tudo que já foi construído.

### 20.10. Próximas missões

Prioridades disponíveis mediante autorização:

AG-12.5.5:
Verificar dependências e vulnerabilidades reais.
Não atualizar indiscriminadamente dependências.
Estimativa preliminar: 1 a 3 horas.

AG-12.5.6:
Substituir indicadores financeiros artificiais
por dados comprovados ou indisponibilidade explícita.
Preservar interface e funcionalidades existentes.
Estimativa preliminar: 2 a 4 horas.

AG-12.3.2:
Revisão independente da precisão monetária
e isolamento PostgreSQL após retorno do Claude Code.

AG-12.4:
Somente após aprovação independente e autorização.

AG-11:
Retomar após esclarecimentos técnicos e comerciais
suficientes do Asaas.

Não repetir auditorias ou implementações concluídas.

Nenhuma missão operacional futura está automaticamente
autorizada por esta atualização documental.

## 21. Consolidação AG-12.5.5 — 30/11/2026

### 21.1. Diretriz estratégica

A estratégia permanente da seção 17.1 permanece soberana.

Preservar arquitetura, funcionalidades, metodologia,
investimentos realizados e decisões anteriores.

Priorizar a conclusão comercial do produto.

Não repetir auditorias ou implementações concluídas
sem evidência objetiva de necessidade.

### 21.2. Auditoria de dependências

AG-12.5.5 concluída oficialmente.

Arquivo alterado:

.github/workflows/pip-audit.yml

Removidas exclusivamente as exceções:

- CVE-2024-23342
- PYSEC-2025-183

Duas auditorias locais sem essas exceções retornaram:

No known vulnerabilities found.

Nenhuma versão de dependência foi alterada.

Preservados os gatilhos, permissões e escopo
do workflow existente.

A auditoria cobre as dependências declaradas
em backend/constraints-prod.txt.

Não constitui certificação integral do ambiente
efetivo de produção ou de todas as dependências transitivas.

Permanece a recomendação de hashes para os pacotes,
sem autorização para ampliar o escopo desta missão.

### 21.3. Revisão independente e publicação

Revisor independente: Codex.

Veredito: APROVADO.

Branch:
fix/pip-audit-obsolete-exceptions

Commit da implementação:
a1fffcdee5b7c862fbd11d3e8c2853a77046d6c7

Título:
fix(ci): remove obsolete pip-audit vulnerability exceptions

Alteração: um arquivo, uma inserção e uma remoção.

TypeScript e pre-commit aprovados.

PR oficial: #327.

Validação pré-merge:

- 15 verificações aprovadas.
- 2 verificações ignoradas.
- Zero falhas.
- Zero verificações pendentes.

Merge squash autorizado pelo proprietário.

Data: 30/11/2026.
Horário: 09:47:03 BRT.

Commit oficial da main:
157dff9ce648de6e1de99f4c979f324264a9e294

### 21.4. Validação pós-merge

CI oficial: 46421954414.

Resultado: SUCCESS.

Jobs:

- backend-tests: SUCCESS.
- backend-build: SUCCESS.
- client-build: SUCCESS.
- lint: SUCCESS.
- smoke-prod: SKIPPED.

Workflow pip-audit: SUCCESS, em 23 segundos.

Quatro execuções Dependabot observadas: SUCCESS.

AG-12.5.5 encerrada com evidências de integração
e validação remota.

### 21.5. Árvore mestre atualizada

AG-01 a AG-07: concluídas.

AG-08: concluída com ressalvas registradas.
AG-09: consolidada documentalmente.
AG-10: reconciliação estratégica concluída.

AG-11: aguardando esclarecimentos do Asaas.
  AG-11.1: verificação documental parcial.
  AG-11.2: bloqueada.
  AG-11.3: bloqueada.
  AG-11.4 a AG-11.6: pendentes.

AG-12: em andamento.
  AG-12.1: concluída.
  AG-12.2: implementação concluída.
  AG-12.2.1: concluída.
  AG-12.3: revisão inicial bloqueada.
  AG-12.3.1: correção e regressão concluídas.
  AG-12.3.2: revisão independente pendente.
  AG-12.4: publicação monetária bloqueada.
  AG-12.5: saneamento técnico.
    AG-12.5.1: levantamento concluído.
    AG-12.5.2: concluída e integrada.
    AG-12.5.3: concluída e integrada.
    AG-12.5.4: concluída e integrada.
    AG-12.5.5: concluída e integrada.
    AG-12.5.6: indicadores financeiros pendentes.
  AG-12.6: checkpoint documental publicado.
  AG-12.7: checkpoint documental em execução.

AG-13: pendente.
AG-14: pendente.

Saneamento técnico: quatro de cinco entregas integradas.

Progresso específico: 80%.

Esse percentual não representa o progresso global
do produto nem sua prontidão comercial.

### 21.6. Preservação patrimonial

Oito worktrees conhecidos:

- ~/dils-wallet
- ~/aurea-gold-clean
- ~/dils-wallet-wt/asaas-sandbox-customer
- ~/dils-wallet-wt/fix-wallet-partner-status
- ~/dils-wallet-wt/handoff-master
- ~/dils-wallet-wt/money-numeric-persistence
- ~/dils-wallet-wt/technical-hardening
- ~/dils-wallet-wt/pip-audit-hardening

Preservar os quatro stashes anteriormente registrados.

Preservar alterações locais preexistentes.

A implementação monetária permanece no worktree
money-numeric-persistence, sem publicação autorizada.

Sua baseline é anterior aos PRs #326 e #327.

Qualquer sincronização futura exige avaliação
das diferenças e autorização específica.

Não remover branches, worktrees ou stashes.

### 21.7. Travas operacionais

Permanecem obrigatórias todas as travas anteriores.

REAL_MONEY_ENABLED deve permanecer false.

Nenhuma ativação financeira autorizada.

GHCR, health-prod e Smoke Prod estavam desabilitados
manualmente na última verificação pré-merge.

PROD_SMOKE_ENABLED ausente na última verificação.

Auto Deploy dos serviços Railway desabilitado
na última verificação visual de 30/11/2026.

Smoke de produção ignorado no CI pós-merge.

Essas evidências não comprovam o estado efetivo
de todas as variáveis ou mecanismos de produção.

Não acessar credenciais reais.

Não executar migrations em bancos existentes.

Não autorizar deploy, dinheiro real ou reativação
de workflows por consequência desta entrega.

### 21.8. Próxima prioridade estratégica

AG-12.3.2: revisão independente da precisão monetária.

Executor da correção AG-12.3.1: Codex.

Revisor independente previsto: Claude Code.

Disponibilidade do Claude Code ainda não confirmada.

Evidências anteriores preservadas:

- 35 testes específicos aprovados.
- 1060 testes aprovados na regressão isolada.
- 31 testes ignorados na regressão isolada.
- Zero falhas na regressão isolada.

Não somar resultados de suítes sobrepostas.

Revisar especialmente:

- Isolamento PostgreSQL.
- Autorização explícita do ambiente de testes.
- Validação da identidade efetiva do banco.
- Propriedade e isolamento do schema.
- Proteção de tabelas preexistentes.
- Segurança da limpeza dos recursos.
- Precisão monetária e integridade da migration.

Preservar ressalvas anteriores sobre migration,
downgrade e ambientes não PostgreSQL.

AG-12.4 somente após aprovação independente
e autorização expressa do proprietário.

AG-12.5.6 permanece pendente, com estimativa
preliminar anterior de 2 a 4 horas.

Preservar a pendência preexistente de sanitização
de erros em dev_seed.py, fora do escopo concluído.

AG-11 permanece dependente de esclarecimentos
técnicos e comerciais suficientes do Asaas.

Nenhuma resposta do Asaas foi confirmada
neste checkpoint.

Não substituir parceiro financeiro sem decisão
expressa do proprietário.

Nenhuma missão operacional futura está
automaticamente autorizada por este documento.

O objetivo permanece finalizar o produto,
preservando tudo que já foi construído.

## 22. Conclusão da persistência monetária — AG-12.8

Data de referência: 30/11/2026.
Horário de referência: Brasília.

Esta seção atualiza o estado operacional das
seções 20 e 21, preservando integralmente a
estratégia permanente definida na seção 17.1.

### 22.1. Revisão independente AG-12.3.2

Executor da correção anterior: Codex.
Revisor independente: Claude Code.

Veredito: APROVADO COM RESSALVAS.

Nenhum bloqueador crítico ou alto identificado.

Aprovados:

- Precisão monetária.
- Isolamento PostgreSQL.
- Validação da identidade efetiva do banco.
- Schema exclusivo e marcado.
- Proteção de tabelas preexistentes.
- Limpeza restrita aos recursos autorizados.
- Preservação da arquitetura existente.

Ressalvas:

- Migration antes do deploy.
- PostgreSQL 12 ou superior.
- Downgrade com possível perda de precisão.
- Migration não operacional em bancos não PostgreSQL.
- Necessidade de backup e janela de manutenção.
- Validação complementar em PostgreSQL descartável.

Tempo indicado pelo agente: 2min55s.
Não contabilizar automaticamente como jornada humana.

### 22.2. Sincronização AG-12.4.1 a AG-12.4.3

Worktree:
~/dils-wallet-wt/money-numeric-persistence

Branch:
feat/money-numeric-persistence

Baseline anterior:
5ea1001876ff5760297b6e23e7440219da15ec28

Baseline sincronizada:
157dff9ce648de6e1de99f4c979f324264a9e294

As alterações provenientes dos PRs 326 e 327
não apresentaram sobreposição com os seis
arquivos monetários.

HEAD e origin/main foram confirmados na
baseline sincronizada.

O comando merge --ff-only informou que a branch
já estava atualizada. A causa dessa transição
não foi determinada, mas os hashes finais
foram conferidos.

Validação estática aprovada.

### 22.3. Validação funcional AG-12.4.4

Executor: Claude Code.

Veredito: APROVADO COM RESSALVAS.

Ambiente descartável PostgreSQL 16.12.
Python 3.12.3.
pytest 9.0.2.

Bloco A:

- 35 testes monetários aprovados.
- Zero skips.
- Sentinelas preservadas.
- Nenhum schema residual.

Bloco B:

- Seis cenários negativos em PostgreSQL real.
- Todos rejeitados.
- Zero DDL ou DML emitido nos cenários negativos.
- Identidade, schema e marcadores protegidos.

Bloco C:

- Compatibilidade temporária com float8 validada.
- Leitura monetária via ORM em Decimal.
- Escrita e leitura PIX e Wallet preservadas.
- Replay idempotente preservado.
- Conflito de chave com valor divergente preservado.
- Contratos públicos preservados.

A compatibilidade temporária não substitui
a migration antes do deploy.

Bloco D:

- 1072 testes aprovados.
- 31 skips.
- Zero falhas.
- 52 warnings.
- Duração da regressão: 164,22 segundos.

Execuções PostgreSQL complementares:

- 70 testes aprovados na execução inicial.
- 11 erros decorrentes da recusa do guard Asaas
  em cluster contendo tabelas sentinelas.
- Nenhuma proteção foi enfraquecida.
- Suíte Asaas executada em segundo container
  dedicado e limpo: 39 testes aprovados.

Não somar resultados de suítes sobrepostas.

Os 31 skips da regressão incluem testes
PostgreSQL e dois testes smoke dependentes
de ambiente ou rede.

As suítes PostgreSQL foram verificadas
separadamente conforme relatório do agente.

Dois containers descartáveis foram removidos.
Sentinelas preservadas antes da remoção.
Container do Guardião preservado.

Os seis arquivos monetários permaneceram
byte a byte iguais durante a validação.

Tempo decorrido reportado pelo agente:
870 segundos, equivalentes a 14min30s.

Tempo indicado pela interface: 15min06s.

Não somar essas duas medições.
Não confundir tempo de agente com jornada humana.

### 22.4. Defeitos preexistentes e ressalvas

Durante a validação foi identificado TypeError
em ia_pix_insight, ai_chat.py:705, relacionado
à comparação de datetime naive com aware.

O agente reproduziu o defeito na origin/main.

Não constitui regressão monetária identificada.
Registrar para tratamento separado.

O summary de IA pode retornar inteiro zero
quando não existem recebimentos.
Comportamento preexistente de baixa prioridade.

Preservar também a pendência de sanitização
de erros em dev_seed.py, registrada anteriormente.

Nenhuma dessas correções foi autorizada
como consequência desta missão.

### 22.5. Runbook operacional AG-12.4.5

Documento existente atualizado:

docs/WALLET_SANDBOX_CYCLE_RUNBOOK.md

Seção 11 acrescentada, com 161 linhas.

Foram registradas:

- Pré-condições da migration.
- PostgreSQL 12 ou superior.
- Identidade efetiva do banco.
- Conferência da revisão Alembic.
- Backup e validação de restauração.
- Janela de manutenção.
- Suspensão das escritas afetadas.
- Rejeição de valores históricos incompatíveis.
- Lock timeout de 10 segundos.
- Migration antes do deploy.
- Recuperação e rollback.
- Risco de perda de precisão no downgrade.
- Evidências técnicas e travas permanentes.

Migration:

a7c4e2b91d35

Revisão anterior:

e3b7d1f04a92

Nenhuma migration operacional executada.

### 22.6. Commit e publicação AG-12.4.6 a AG-12.4.9

Commit da branch:

57e0585a6bdf05e1b378dc0ab3aff91c52e16908

Mensagem:

fix: enforce decimal monetary persistence and safe migration

Sete arquivos:

- backend/app/models/account.py
- backend/app/models/transaction.py
- backend/app/services/pix_service.py
- backend/tests/test_refresh_reuse_detection.py
- backend/migrations/versions/a7c4e2b91d35_money_numeric_transactions_accounts.py
- backend/tests/test_money_precision_persistence.py
- docs/WALLET_SANDBOX_CYCLE_RUNBOOK.md

891 inserções e 7 exclusões.

O primeiro commit foi bloqueado pelo hook
TypeScript devido à ausência do executável
local no worktree.

Instalação autorizada via npm ci:
418 pacotes em 5 segundos.

TypeScript --noEmit aprovado.
Pre-commit aprovado.
Hook preservado.

Worktree limpo confirmado antes do push.

Push autorizado e concluído para:

origin/feat/money-numeric-persistence

CI da branch:

46550861611

Resultado: SUCCESS.

Backend tests, backend build, client build
e lint aprovados.

Smoke-prod: SKIPPED.

### 22.7. PR, merge e validação final

Pull Request:

https://github.com/dilson123-tech/dils-wallet/pull/328

Checks:

- 16 aprovados.
- 2 ignorados.
- Zero falhas.
- Zero cancelamentos.
- Zero pendências.

CodeQL, pip-audit, concorrência PostgreSQL,
idempotência PIX, backend e frontend aprovados.

Estado pré-merge:

OPEN / CLEAN / MERGEABLE.

Review formal no GitHub não registrado.
Revisão técnica independente realizada
externamente pelo Claude Code.

Merge autorizado pelo proprietário,
condicionado ao hash exato do commit.

Método: squash merge.

Commit resultante na main:

ba4bde5386d6efee9d4efe2717232633506802d8

Data UTC:

2026-12-01T01:54:01Z

Data e horário de Brasília:

30/11/2026, 22:54:01.

PR 328 confirmado como MERGED.

CI pós-merge:

46556951128

Resultado: SUCCESS.

- Backend tests: 1min57s.
- Backend build: 18s.
- Client build: 14s.
- Lint: 4s.
- Smoke-prod: SKIPPED.

Checks complementares pós-merge apresentaram
sucesso, incluindo CodeQL, pip-audit e
concorrência PostgreSQL.

AG-12.4 oficialmente concluída no GitHub,
com ressalvas operacionais preservadas.

Não significa migration ou deploy em produção.

### 22.8. Travas de publicação e operação

Confirmadas antes do push e do merge:

187617251 - GHCR: disabled_manually.
191964509 - health-prod: disabled_manually.
194655143 - Smoke Prod: disabled_manually.

Variáveis do repositório: nenhuma.
PROD_SMOKE_ENABLED ausente.

Railway backend e frontend:

Auto Deploy desativado na última conferência
realizada em 30/11/2026.

Não houve nova conferência do Railway
imediatamente antes do merge.

Outros mecanismos de disponibilização não
foram integralmente verificados.

Flags efetivas de produção não consultadas.

REAL_MONEY_ENABLED deve permanecer false.

Não presumir o valor efetivo em produção
a partir do padrão definido no código.

Continuam proibidos sem autorização específica:

- Migration operacional.
- Deploy.
- Dinheiro real.
- Asaas real.
- Alterações de credenciais ou flags.
- Reativação de workflows de produção.
- Operações em bancos existentes.
- Exclusão de branches, worktrees ou stashes.

Nenhuma autorização futura decorre
automaticamente do merge.

### 22.9. Patrimônio e preservação

Última conferência durante AG-12.4.4:

- Oito worktrees.
- Quatro stashes.
- Seis arquivos monetários preservados.
- Dois containers descartáveis removidos.

O runbook foi posteriormente acrescentado
como sétimo arquivo da entrega.

Não foi solicitada exclusão da branch
durante o merge.

Não presumir nova contagem de worktrees
ou stashes sem conferência atual.

Preservar alterações locais não relacionadas
existentes no worktree principal.

### 22.10. Árvore mestre atualizada

AG-01 a AG-07: concluídas.

AG-08: concluída com ressalvas.
AG-09: consolidação documental concluída.
AG-10: reconciliação estratégica concluída.

AG-11: aguardando esclarecimentos técnicos
e comerciais suficientes do Asaas.

AG-12: em andamento.

  AG-12.1: diagnóstico monetário concluído.
  AG-12.2: implementação concluída.
  AG-12.2.1: ajuste de teste concluído.
  AG-12.3: revisão inicial e correção concluídas.
  AG-12.3.2: revisão independente aprovada.
  AG-12.4: persistência monetária integrada.
  AG-12.5.2: logs de startup integrados.
  AG-12.5.3: segurança dos tokens integrada.
  AG-12.5.4: endpoint CI corrigido e integrado.
  AG-12.5.5: auditoria de dependências integrada.
  AG-12.5.6: indicadores financeiros pendentes.
  AG-12.6: consolidação anterior concluída.
  AG-12.7: consolidação anterior concluída.
  AG-12.8: consolidação documental atual.

AG-13: integração comercial pendente.
AG-14: homologação e lançamento pendentes.

Saneamento técnico:
4 dos 5 itens originais integrados.

80% refere-se exclusivamente à contagem
desses cinco itens de saneamento.

Não representa percentual global do produto.

### 22.11. Próxima prioridade estratégica

AG-12.5.6:

Substituir indicadores financeiros artificiais
do frontend por dados reais, fórmulas validadas
ou indicação explícita de indisponibilidade.

Preservar interface, cards e funcionalidades
existentes.

Não inventar valores financeiros.

Estimativa preliminar anterior: 2 a 4 horas.
Revalidar após leitura dirigida do código.

Não iniciar nova auditoria global do produto.

Registrar separadamente os defeitos preexistentes
de datetime na IA e sanitização em dev_seed.py.

AG-11 permanece dependente do retorno técnico
e comercial suficiente do Asaas.

Nenhuma nova resposta do Asaas foi verificada
nesta missão.

Não substituir parceiro financeiro sem
decisão expressa do proprietário.

Nenhuma estimativa global de conclusão
ou lançamento foi recalculada.

Preservar a estratégia original:

Finalizar o produto, reutilizar o patrimônio
existente, trabalhar somente no delta pendente
e manter todas as travas financeiras.

Nenhuma nova missão está automaticamente
autorizada por este checkpoint.

---

## 23. Conclusão AG-12.5.6, auditoria Railway e continuidade Signature 24K — 05/12/2026

Data de referência: 05/12/2026.
Horário de referência: Brasília.

Esta seção atualiza o estado operacional da
seção 22, preservando integralmente a
estratégia permanente definida na seção 17.1.

### 23.0. Origem das evidências

Duas categorias de evidência são registradas
nesta seção e não devem ser confundidas:

- [REPORTADO]: informado em relatórios anteriores
  de agentes ou do proprietário, não reexecutado
  nesta missão.
- [VERIFICADO 05/12/2026]: conferido nesta missão,
  em modo somente leitura, via Git e GitHub CLI.

Nenhuma verificação de Railway, Asaas, Agilize,
produção ou testes foi reexecutada nesta missão.

### 23.1. Encerramento técnico AG-12.5.6

Objetivo: substituir indicadores financeiros
artificiais do frontend por agregações
fundamentadas no ledger.

Evidências [REPORTADO]:

- Remoção de sete multiplicadores artificiais
  em modo real.
- Agregações monetárias com Decimal e SQL.
- Recorte mensal no calendário de São Paulo.
- Projeções conservadoras.
- Indicadores de risco sem informação suficiente
  apresentados como indisponíveis.
- Quatro arquivos backend e quatro frontend.
- SQLite: 1100 testes aprovados e 31 ignorados.
- PostgreSQL: 22 verificações.
- Typecheck e build frontend aprovados.
- 25 cenários de helpers financeiros.
- 24/24 verificações visuais desktop/mobile.

Não somar esses resultados com os da seção 22.

Ressalvas da revisão independente, preservadas
e não tratadas nesta entrega:

- Payload desconhecido do parceiro classificado
  como demo.
- Mudanças de identidade do token não
  integralmente comprovadas.
- Possibilidade de registros com data futura
  no saldo acumulado.
- Scripts externos e componentes inativos.
- Fragilidades CSS preexistentes.
- Formatação monetária residual.
- Flags efetivas de produção não verificadas.

Nenhuma correção dessas ressalvas foi
autorizada como consequência desta missão.

### 23.2. PR #329 — estado pré-merge

Repositório: dilson123-tech/dils-wallet.
Branch: fix/financial-indicators.
PR: #329.

HEAD aprovado:

6278e00610fe09dfa4a5af98185e3ed1c9ef45f8

[VERIFICADO 05/12/2026] O headRefOid do PR
corresponde ao HEAD aprovado.

Estado pré-merge [REPORTADO]:

- OPEN.
- MERGEABLE.
- CLEAN.
- 16 checks SUCCESS.
- Dois checks smoke-prod SKIPPED.
- Zero falhas, cancelamentos ou pendências.

Workflow aurea-gold-smoke inicialmente
cancelado por timeout.

Run: 47241794337.

Reexecução autorizada pelo proprietário
e concluída com sucesso.

[VERIFICADO 05/12/2026] Run 47241794337:
run_attempt=2, conclusion=success,
headSha 6278e006.

Durações [REPORTADO]:

- Lint: 13 segundos.
- Smoke: 20 segundos.

### 23.3. Auditoria Railway — Auto Deploy

Todo o conteúdo desta subseção é [REPORTADO].
Nenhuma consulta Railway foi reexecutada
nesta missão.

Foi identificada a existência de múltiplos
projetos Railway vinculados ao mesmo
repositório.

Workspace auditado:

f0fc68bc-a07d-4b65-84c1-69480898c0ac

Método: API GraphQL oficial, com paginação
conferida.

Operações oficiais identificadas:

- serviceInstanceAutoDeployStatus
- serviceInstanceAutoDeployUpdate

deploymentTriggerUpdate NÃO é o controle
específico de Auto Deploy e não deve ser
confundido com ele.

#### 23.3.1. Serviço público

aurea-prod-public: Auto Deploy desativado
manualmente, mediante autorização do
proprietário, e posteriormente confirmado
pela API.

#### 23.3.2. Instâncias adicionais

A consulta global identificou outras 19
instâncias com enabled=true, distribuídas
por 17 projetos:

- 17 sem impedimento informado.
- Duas com reason=NO_REPO.

A contagem preliminar de 18 foi corrigida
para 19 após consulta oficial.

Projetos envolvidos:

- fabulous-presence
- acceptable-serenity
- sincere-amazement (três instâncias)
- profound-passion
- giving-benevolence
- intelligent-inspiration
- disciplined-youthfulness
- triumphant-illumination
- artistic-energy
- agile-ambition
- alluring-happiness
- proactive-stillness
- agile-inspiration
- amiable-creativity
- delightful-enthusiasm
- creative-radiance
- balanced-transformation

O proprietário autorizou especificamente
a desativação das 19 instâncias.

Execução:

1. Piloto em fabulous-presence.
2. Confirmação independente enabled=false.
3. Lote das 18 instâncias restantes.
4. Verificação individual após cada alteração.
5. Interrupção automática prevista em caso
   de falha.
6. Lote concluído integralmente com sucesso.
7. Os dois casos NO_REPO também confirmados
   como enabled=false.

Total: 20 instâncias desativadas e verificadas,
incluindo aurea-prod-public.

#### 23.3.3. Auditoria global final

Escopo: repositório dilson123-tech/dils-wallet,
branch main.

Resultado:

total: 0
triggers: []

Não extrapolar esse resultado para outros
repositórios, branches, workspaces ou
mecanismos de publicação.

Não foram solicitadas: exclusão de recursos,
desconexão intencional de repositório ou
implantação manual.

#### 23.3.4. Pendências preservadas

Três alterações pendentes identificadas em
sincere-amazement: não aplicar nem descartar
sem autorização específica.

#### 23.3.5. Aviso de descontinuação

Railway anunciou descontinuação de
railway.json / railway.toml, com
funcionamento anunciado até 01/01/2027.

Não executar railway config migrate
sem autorização específica.

A CLI Railway foi atualizada automaticamente
de 5.75.0 para 5.77.2 durante a investigação.

### 23.4. Merge e CI pós-merge

Merge expressamente autorizado pelo
proprietário.

Método: squash, com proteção pelo SHA exato
aprovado.

[VERIFICADO 05/12/2026]:

- PR #329: MERGED.
- Commit integrado:
  2643d9d27f0fc14dac89510a3fec5cf35a0d6577
- mergedAt: 2026-12-05T03:32:15Z.
- Brasília: 05/12/2026, 00:32:15.
- origin/main aponta para 2643d9d2 na
  conferência desta missão.

Nenhuma exclusão de branch solicitada.

CI principal [VERIFICADO 05/12/2026]:

47473808194 — CI — dils-wallet — SUCCESS.

- Backend tests: 2min14s.
- Client build: 18s.
- Backend build: 19s.
- Lint: 3s.
- Smoke-prod: SKIPPED.

Workflows complementares, todos no commit
2643d9d2 [VERIFICADO 05/12/2026]:

- notify-canary: 47473822691 — SUCCESS.
- smoke-pix: 47473808182 — SUCCESS.
- pip-audit: 47473808215 — SUCCESS.
- Concorrência PostgreSQL: 47473808245 — SUCCESS.
- aurea-gold-smoke: 47473808275 — SUCCESS.
- Idempotência PIX: 47473808348 — SUCCESS.
- codeql: 47473808265 — SUCCESS.
- notify-on-failure: 47473822709 — SKIPPED.
- Fail Fast: 47473808202 — SKIPPED.

Consolidado dos dez runs enumerados nesta
seção: oito workflows bem-sucedidos, dois
ignorados, zero falhas. Esta contagem não
abrange todos os runs associados ao SHA.

AG-12.5.6 oficialmente concluída tecnicamente
no GitHub.

Não equivale a homologação de produção,
deploy ou migration.

### 23.5. Travas operacionais

Última conferência anterior ao merge
[REPORTADO]:

- GHCR 187617251: disabled_manually.
- health-prod 191964509: disabled_manually.
- Smoke Prod 194655143: disabled_manually.
- Variáveis de repositório: nenhuma.
- PROD_SMOKE_ENABLED ausente no escopo
  consultado.

[VERIFICADO 05/12/2026], após o merge:

- Os três workflows acima permanecem
  disabled_manually.
- Variáveis de repositório: total_count 0.

REAL_MONEY_ENABLED deve permanecer false.

Valor efetivo das flags em produção:
não verificado.

Continuam proibidos sem autorização específica:

- Deploy manual.
- Migration operacional.
- Dinheiro real.
- Asaas real.
- Alterações de flags ou credenciais.
- Operações em bancos existentes.
- Reativação de workflows de produção.
- Exclusão de branches, stashes ou worktrees.

Nenhuma autorização futura decorre
automaticamente do merge.

### 23.6. Asaas e situação comercial

Todo o conteúdo desta subseção é [REPORTADO].

Chamado interno Asaas #2125211, aberto em
01/12/2026.

Em 04/12/2026, o Asaas confirmou aprovação
das alterações de informações comerciais da
Áurea Gold Tecnologia Ltda.

Entretanto, solicitou novamente:

- Documento original de identificação,
  frente e verso.
- Imagens completas e legíveis.
- Selfie atual do administrador.

Reenvio e aprovação cadastral integral:
ainda não comprovados.

Não declarar KYC concluído.
Não declarar BaaS aprovado.
Não declarar operação financeira real liberada.

AG-11 permanece parcialmente bloqueada
por dependência externa.

Agilize confirmou habilitação para emissão
de notas fiscais em 04/12/2026.

Habilitação fiscal não equivale a autorização
financeira nem a aprovação do Asaas.

### 23.7. Continuidade Signature 24K (AG-15)

Worktree:
~/dils-wallet-wt/signature-24k

Branch:
feat/aurea-signature-24k

Baseline anterior:
6278e00610fe09dfa4a5af98185e3ed1c9ef45f8

Histórico [REPORTADO]:

- AG15.1: diagnóstico da arquitetura visual.
- AG15.2.1: baseline e infraestrutura.
- AG15.2.2: recuperação das classes Tailwind.
- AG15.3: identidade visual Signature 24K.
- AG15.4: refinamento estrutural, login
  e navegação.
- AG15.5: refinamento Gestão, Pagar e Mais.

Identidade visual aprovada pelo proprietário.

Paleta:

- Ouro vivo: #F2D16B.
- Ouro intenso: #FFDA60.
- Champanhe: #FFF0BB.
- Ouro profundo: #B88A22.
- Preto mineral: #141416.

Estado da worktree [VERIFICADO 05/12/2026,
somente leitura]:

- Branch: feat/aurea-signature-24k.
- HEAD: 6278e00610fe09dfa4a5af98185e3ed1c9ef45f8.
- Quatro arquivos modificados, sem commit:
  - aurea-gold-client/src/App.tsx
  - aurea-gold-client/src/AppShell.tsx
  - aurea-gold-client/src/index.css
  - aurea-gold-client/src/gestao/AureaGestaoPanel.tsx

Caminho efetivo do AppShell confirmado:
aurea-gold-client/src/AppShell.tsx
(não aurea-gold-client/src/components/AppShell.tsx).

AG15.5 [REPORTADO]:

- Ícone do BannerCard corrigido para 44×44.
- 56 testes de autenticação aprovados.
- Typecheck e build aprovados.
- Seis estados financeiros simulados preservados.
- Nove arquivos protegidos preservados.
- Pagar e Mais mantidos sem alterações
  adicionais.

Tempo acumulado reportado das cinco etapas
medidas: 1h55min30s de execução do agente.

Não confundir com jornada humana.

Estimativa provisória do ChatGPT para o saldo
da frente visual: 7 a 11 horas, excluindo
recuperação Android.

Evidências AG15.5:

/tmp/claude-1000/s/849121785817/scratchpad/ag155/r2/

[VERIFICADO 05/12/2026] Diretório ainda
existente nesta conferência. Arquivos
temporários sujeitos a perda. Preservação
permanente pendente de autorização.

#### 23.7.1. Atenção — ancestralidade após squash

O squash merge do PR #329 alterou a
ancestralidade da main.

[VERIFICADO 05/12/2026] O commit 6278e006
(HEAD da worktree Signature) NÃO é ancestral
de origin/main (2643d9d2).

Antes de continuar AG15.6, diagnosticar e
planejar integração segura da Signature com
a nova main, preservando todas as alterações
locais.

Não executar rebase, reset, checkout
destrutivo, stash ou merge sem autorização
específica.

#### 23.7.2. Próximas etapas AG-15

- AG15.6: Conta/Pix — próxima frente técnica,
  precedida do diagnóstico de 23.7.1.
- AG15.7: recuperação do Android existente,
  sem reinventar aplicativo.
- AG15.8: validação física e acessibilidade.
- AG15.9: revisão independente Codex e
  integração controlada.

Nenhuma dessas etapas foi iniciada por
esta missão.

### 23.8. Árvore mestre atualizada

AG-01 a AG-07: concluídas.

AG-08: concluída com ressalvas.
AG-09: consolidação documental concluída.
AG-10: reconciliação estratégica concluída.

AG-11: parcialmente bloqueada por dependência
externa Asaas (ver 23.6).

AG-12: saneamento técnico concluído.

  AG-12.1 a AG-12.5.5: conforme seção 22.10.
  AG-12.5.6: indicadores financeiros concluídos
  e integrados (PR #329, commit 2643d9d2).
  AG-12.6 e AG-12.7: consolidações anteriores.
  AG-12.8: consolidação documental (seções 22 e 23).

AG-13: integração comercial pendente.
AG-14: homologação e lançamento pendentes.
AG-15: Signature 24K em andamento
(AG15.1 a AG15.5 reportadas; AG15.6 a AG15.9
pendentes).

Saneamento técnico:
5 dos 5 itens originais integrados.

100% refere-se exclusivamente à contagem
desses cinco itens de saneamento.

Não representa percentual global do produto.

Nenhum percentual global do produto ou prazo
global foi calculado nesta seção.

### 23.9. Governança

Diretriz estratégica mantida:

Finalizar produto real, gerar receita,
preservar patrimônio existente e trabalhar
somente no delta necessário.

Papéis:

- ChatGPT: coordenação e reconciliação.
- Claude Code: execução autorizada.
- Codex: revisão independente.
- Proprietário: decisões e autorizações.

Nenhuma nova missão está automaticamente
autorizada por este checkpoint.
