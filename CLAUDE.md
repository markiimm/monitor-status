# monitor-status (Plantão)

Página pública de status: testa sites e APIs a cada minuto, guarda o histórico, abre incidentes e avisa no Discord. Projeto de portfólio para o LinkedIn (foco em vagas de NOC/Suporte/Infra).

## Arquitetura
- **Não há servidor próprio.** Todo o monitoramento roda no Postgres do Supabase:
  - `pg_cron` roda `monitor.ciclo()` a cada minuto.
  - `monitor.ciclo()` faz GET em cada serviço com a extensão `http` (síncrona, com cronômetro real, limite de 10 s).
  - `monitor.avaliar()` abre incidente com 2 falhas seguidas e fecha na primeira resposta boa.
  - `monitor.alertar()` manda embed ao Discord via `pg_net`, lendo o webhook do Vault (`monitor_discord_webhook`). Sem o segredo, não envia nada.
  - Job `monitor-limpeza` apaga verificações com mais de 95 dias (03:17 UTC).
- A página (Next.js) lê tudo com **uma** chamada RPC: `public.monitor_painel()` (security definer, só leitura). As tabelas do schema `monitor` têm RLS sem políticas: ninguém as lê direto pela API.
- O pg_net **não** serve para medir latência (a coluna `created` marca o início do lote). Por isso os testes usam `http`.

## Teste avulso (`/api/testar`)
- Route handler Node na região `gru1` (São Paulo). O visitante cola um link e recebe status, tempo, redirecionamentos (até 5) e dias até o SSL vencer. Nada é salvo.
- Proteções: só http(s) nas portas 80/443, bloqueia IPs privados e localhost em cada salto (evita SSRF), limite de 8 testes por minuto por IP (em memória da instância).
- Na rede deste PC, `http://github.com` e `expired.badssl.com` falham por causa da rede local, não do código.

## Banco
- Fica no projeto Supabase **pulsodev** (`sznghfylxblbswnzpscb`, sa-east-1), isolado no schema `monitor`. O plano grátis só permite 2 projetos ativos.
- Estrutura completa em `supabase/schema.sql` (manter atualizado ao mudar o banco).
- Adicionar serviço: `insert into monitor.servicos (slug, nome, url, grupo, ordem) values (...)`.

## Stack e comandos
- Next.js 15 (App Router) + TypeScript estrito + Tailwind CSS v4. Sem cliente do Supabase: `fetch` direto no REST.
- `npm run dev -- -p 3003` · `npm run build` · `npm run format`
- Variáveis em `.env.local` (modelo em `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- Página com ISR de 5 s. O navegador chama `router.refresh()` nos segundos 5 e 9 de cada minuto (o cron roda no segundo 0) e 2,5 s depois de abrir.

## Estrutura
- `src/app/page.tsx`: página inteira (topo, grupos, incidentes, como funciona).
- `src/components/Servico.tsx`: linha de serviço, barras de 90 dias, sparkline de latência.
- `src/components/Console.tsx`: console que "digita" os testes um a um, com os valores reais do último ciclo.
- `src/components/Icones.tsx`: ícones Phosphor (duotone) e favicon dos serviços.
- `src/app/opengraph-image.tsx`: imagem de prévia gerada com os dados ao vivo (revalida a cada 60 s), fontes em `assets/fontes/`. `twitter-image.tsx` reaproveita a mesma.
- `divulgacao/`: scripts do vídeo de 15 s (gravação com puppeteer + trilha sintetizada). Ver `divulgacao/LEIA-ME.md`.
- `src/components/AoVivo.tsx`: atualização logo após cada ciclo, contagem até o próximo teste, linha do minuto, números contando, "há X s", revelar ao rolar.
- `src/components/TesteSeuSite.tsx`: formulário e resultado do teste avulso.
- `src/lib/painel.ts`: tipos e leitura da RPC. `src/lib/formato.ts`: números e datas em pt-BR (fuso de São Paulo).
- `src/data/site.ts`: textos, links e as etapas do "Como funciona".

## Próximos passos
- Publicado em https://monitor-status-seven.vercel.app (Vercel, deploy a cada push na `main`). Repositório público: github.com/markiimm/monitor-status.
- Cadastrar o webhook do Discord no Vault.
- Ideias: aviso de SSL perto de vencer também nos serviços monitorados, página por serviço.
