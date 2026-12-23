# Cadência — Aplicativo Pessoal Integrado

Aplicativo web responsivo (PWA, mobile-first) que integra **Marcador de Leitura**, **Rotina de Estudos**, **Treino estilo Hevy**, **Sistema de Chamas Diárias independentes** e **Finanças Pessoais**, com persistência no **Supabase (Auth + Postgres + RLS + Storage)** e uma camada BFF dedicada com as 10 proteções de segurança solicitadas.

> **Referências visuais:** o design segue uma direção *editorial minimalista* inspirada no nível tipográfico e de composição do artigo da Chairô (*9 sites incríveis para se inspirar*) e de layouts editoriais modernos em Bento Grid: serifa de contraste (`Fraunces`), UI limpa (`Plus Jakarta Sans`), algarismos tabulares (`JetBrains Mono`), amplo espaço em branco, bordas finas, tema claro/escuro e cores semânticas fixas (**azul escuro `#1E3A8A`** para Treino, **verde-petróleo `#0F766E`** para Estudo e **âmbar `#B45309`** para Finanças). *(Nenhuma imagem foi anexada à mensagem, então a estética foi inferida dessas referências editoriais.)*

---

## Stack escolhida e justificativa

| Camada | Linguagem & Framework | Por que foi escolhida | Por que alternativas não foram preferidas |
| :--- | :--- | :--- | :--- |
| **Front-end (PWA)** | **TypeScript + React 19 + Vite + Tailwind CSS v4** | Compartilha schemas `zod` e regras `casl` com o backend; excelente suporte a PWA/Service Worker, Web Push, `recharts`, `framer-motion` e widget `altcha`. | Next.js adiciona complexidade SSR desnecessária para um app privado autenticado (sem foco em SEO). Flutter Web gera bundles mais pesados e não integra nativamente `dompurify`/`altcha`. |
| **Servidor BFF de Segurança** | **TypeScript + Node.js 22 + Express 5** | Compatibilidade nativa com **todas** as bibliotecas pedidas: `helmet`, `cors`, `express-rate-limit`, `altcha-lib`, `@node-rs/argon2` (equivalente Argon2id sem node-gyp no Windows), `csrf-csrf`, `zod`, `isomorphic-dompurify`, `@casl/ability`, `ssrf-req-filter` e `pino`. | FastAPI (Python) exigiria substituir quase toda a lista de bibliotecas (`helmet`, `csrf-csrf`, `ssrf-req-filter`, `altcha-lib`). Go/Rust perderiam o compartilhamento de tipos/schemas com o React. |
| **Banco, Auth e Storage** | **SQL (PostgreSQL 15+) no Supabase** | Row Level Security (RLS) nativo por `auth.uid() = user_id`, Auth pronto, Storage privado com policies por pasta e RPC SQL para cálculo das chamas. | NoSQL/Firebase dificulta relatórios relacionais (balanço mensal por categoria, progressão de carga e calendário mesclado). Postgres self-hosted aumentaria o custo operacional. |
| **CI e Segurança** | **YAML (GitHub Actions)** | Executa typecheck, build, testes de segurança, `gitleaks`, `osv-scanner`, `trivy` e `opengrep` automaticamente em cada PR/push. | Jenkins/GitLab CI exigiriam infraestrutura própria adicional. |

---

## Camadas de segurança integradas

1. **Cabeçalhos HTTP e CORS:** `helmet` (CSP estrita, HSTS em produção, `nosniff`, sem `X-Powered-By`) + `cors` com allowlist (`CLIENT_ORIGINS`) em [server/src/security/headers.ts](server/src/security/headers.ts).
2. **Rate Limiting:** `express-rate-limit` (global, `/auth/*` e `/api/media/proxy`) em [server/src/security/rateLimit.ts](server/src/security/rateLimit.ts).
3. **Anti-bot ALTCHA:** widget `<altcha-widget>` no front-end ([src/components/AuthScreen.tsx](src/components/AuthScreen.tsx)) + geração e verificação via `altcha-lib` no servidor ([server/src/security/altcha.ts](server/src/security/altcha.ts)).
4. **Senhas e CSRF:** `@node-rs/argon2` (**Argon2id**, RFC 9106 com binários nativos pré-compilados no Windows) para segredos gerenciados pela aplicação (ex.: PIN opcional em `/api/security/pin`, já que as senhas principais são gerenciadas pelo Supabase Auth) + `csrf-csrf` (double-submit cookie) em todas as rotas mutáveis.
5. **Validação e sanitização:** `zod` no front e no back + `dompurify` / `isomorphic-dompurify` para textos e HTML.
6. **Autorização e SSRF:** `@casl/ability` (ownership estrito por `user_id`) + `ssrf-req-filter` no proxy de capas externas (`/api/media/proxy`), bloqueando loopback, metadados de nuvem (`169.254.169.254`) e redes privadas.
7. **WAF:** configuração pronta para **Coraza + OWASP CRS** em infraestrutura própria ([infra/coraza/](infra/coraza/)) e adaptador opcional **Arcjet** ([server/src/security/arcjet.ts](server/src/security/arcjet.ts)) para deploy gerenciado/serverless.
8. **Logs seguros:** `pino` com `redact` mascarando tokens, cookies, senhas, PINs, e-mails e chaves push em [server/src/logger.ts](server/src/logger.ts).
9. **Segredos e dependências no CI:** `gitleaks`, `osv-scanner` e `trivy` em [.github/workflows/ci.yml](.github/workflows/ci.yml).
10. **Análise estática:** `opengrep` configurado no CI (e pode ser complementado com o `security-audit-skill` da Cloudflare antes de cada release).

---

## Estrutura de pastas

```text
├── .github/workflows/ci.yml     # Pipeline CI + gitleaks + osv-scanner + trivy + opengrep
├── infra/coraza/                # Coraza WAF + OWASP CRS (Caddyfile, coraza.conf, docker-compose)
├── supabase/
│   ├── schema.sql               # Tabelas, triggers, RPC de chamas, RLS e Storage privado
│   └── seed_example.sql         # Exemplo opcional de seed
├── server/                      # BFF Node.js 22 + Express 5 + TS
│   └── src/
│       ├── security/            # helmet, cors, rate limit, altcha, csrf, argon2, casl, ssrf, sanitize, arcjet
│       ├── middleware/auth.ts   # Validação de JWT do Supabase + CASL
│       ├── routes/              # /api/health, /csrf-token, /altcha/*, /auth/*, /media/proxy, /push/*, /security/pin
│       └── __tests__/           # Testes automatizados confirmando cada proteção ativa
├── public/                      # PWA manifest, Service Worker (offline + Web Push) e ícone
└── src/
    ├── components/              # Layout responsivo, FlameBadges, AuthScreen, StudyReminderBanner, UI
    ├── lib/                     # Supabase client, segurança, cálculo de chamas, PWA, repositório
    └── views/                   # Dashboard, Leitura, Estudos, Treino (Hevy) e Finanças
```

---

## Como configurar e rodar

### 1. Instalar dependências
```bash
npm install
npm --prefix server install
```

### 2. Configurar variáveis de ambiente
Copie `.env.example` para `.env` (front-end) e para `server/.env` (backend BFF):
```bash
cp .env.example .env
cp .env.example server/.env
```
Preencha `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` e gere segredos aleatórios para `ALTCHA_HMAC_KEY` e `CSRF_SECRET` (mínimo 32 caracteres).

Para Web Push (opcional):
```bash
npx web-push generate-vapid-keys
```
Cole as chaves em `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY` no `server/.env`.

### 3. Configurar o banco no Supabase
1. Crie um projeto no Supabase.
2. Abra o **SQL Editor** e execute [supabase/schema.sql](supabase/schema.sql).
   - Todas as tabelas serão criadas com **RLS ativado**.
   - O bucket privado `media` será criado com policies por pasta `{auth.uid()}/...`.
   - A função RPC `get_user_streaks()` calcula as duas chamas independentes (dia de descanso preserva a chama de treino).

### 4. Executar em desenvolvimento
```bash
# Terminal 1 — BFF de segurança (porta 3001)
npm run dev:server

# Terminal 2 — Front-end PWA (porta 5173)
npm run dev
```
> **Modo demonstração local:** se o `.env` do Supabase ainda não estiver preenchido, o app abre automaticamente com dados de exemplo salvos no `localStorage` para você testar todas as telas, cronômetro, gráficos e chamas imediatamente.

### 5. Build e testes de segurança
```bash
npm run typecheck
npm run build
npm --prefix server run build
npm test
```
