# Plantão · monitor de status sem servidor

Página pública que mostra, em tempo real, se meus sites e algumas APIs públicas estão no ar. Cada serviço é testado **a cada minuto** a partir de São Paulo, o histórico fica guardado por 90 dias, incidentes abrem e fecham sozinhos e o Discord recebe um aviso quando algo cai e quando volta.

**Ao vivo:** https://monitor-status-seven.vercel.app

![Página do Plantão com o resumo das últimas 24 h, o console de testes e a lista de serviços](prints/desktop.png)

## O que ele faz

| | |
|---|---|
| **Monitoramento a cada minuto** | GET em cada serviço com cronômetro e limite de 10 s. Resposta 2xx ou 3xx conta como no ar. |
| **Incidentes automáticos** | 2 falhas seguidas abrem um incidente; a primeira resposta boa fecha e registra quanto tempo ficou fora. |
| **Alertas no Discord** | Aviso com a causa quando cai e com o tempo fora do ar quando volta. O webhook fica guardado no Vault, fora do código. |
| **Histórico de 90 dias** | Barra de uptime por dia, uptime de 30 dias, latência média de 24 h e gráfico dos últimos testes. |
| **Teste o seu site** | Qualquer visitante cola um link e recebe na hora: tempo de resposta, código HTTP, cadeia de redirecionamentos e dias até o certificado SSL vencer. |
| **Prévia ao vivo** | A imagem que aparece ao compartilhar o link é gerada com os números do momento. |

![Prévia do link com uptime, latência e mini gráfico de cada serviço](divulgacao/previa-og.png)

## Arquitetura

Não existe servidor próprio nem worker rodando 24 h: o agendamento, os testes, os incidentes e os alertas acontecem **dentro do Postgres** do Supabase, no plano grátis. A página só lê o resultado.

```
pg_cron (a cada 1 min)
   └─ monitor.ciclo()  ── GET com cronômetro e limite de 10 s ──▶ sites e APIs
        ├─ grava cada teste em monitor.verificacoes
        └─ monitor.avaliar()
             ├─ 2 falhas seguidas → abre incidente → alerta no Discord (pg_net)
             └─ 1ª resposta boa   → fecha incidente → alerta "voltou"

Next.js (Vercel, região gru1) ──▶ RPC public.monitor_painel() ──▶ JSON com estado, uptime, latência e incidentes
```

### Decisões técnicas

- **`http` em vez de `pg_net` para os testes.** O `pg_net` é assíncrono e marca o horário do lote inteiro, então todo serviço aparecia com a mesma latência. A extensão `http` é síncrona e permite cronometrar cada pedido de verdade. O `pg_net` ficou só para os alertas, onde não bloquear o ciclo é o que importa.
- **Seguro por padrão.** As tabelas do schema `monitor` têm RLS ligado e nenhuma política: ninguém lê direto pela API. A página acessa uma única função de leitura (`security definer`) que devolve só o necessário.
- **Teste avulso protegido contra SSRF.** Só aceita http(s) nas portas 80 e 443, resolve o DNS e bloqueia IPs privados, localhost e o endereço de metadados da nuvem **em cada salto de redirecionamento** (inclusive IPv4 escrito em formato IPv6), com limite de 5 saltos, 10 s no total e 8 testes por minuto por IP.
- **Mesma origem para tudo.** A função do teste roda em São Paulo (`gru1`), perto do banco (`sa-east-1`), para os números do teste avulso baterem com os do monitor.
- **Atualização sem WebSocket.** A página usa ISR de 5 s e o navegador pede dados novos logo depois de cada ciclo do cron, então o "último teste" fica sempre fresco sem conexão aberta.
- **Limpeza automática.** Um segundo job apaga verificações com mais de 95 dias, para o banco não crescer sem limite.

## Stack

- **Banco e automação:** Supabase (Postgres, `pg_cron`, `http`, `pg_net`, Vault)
- **Front:** Next.js 15 (App Router), TypeScript estrito, Tailwind CSS v4, ícones Phosphor
- **Hospedagem:** Vercel (deploy a cada push na `main`)

## Rodar localmente

1. Crie um projeto no Supabase e rode `supabase/schema.sql` no SQL Editor. Ele cria as tabelas, as funções, os serviços de exemplo e os dois jobs do cron.
2. (Opcional) Ligue os alertas guardando o webhook do Discord no Vault:
   ```sql
   select vault.create_secret('<url do webhook>', 'monitor_discord_webhook');
   ```
3. Copie `.env.example` para `.env.local` e preencha a URL e a chave publicável do projeto.
4. `npm install` e `npm run dev`.

## Testes

```bash
npm test          # validação de endereços, teste avulso e formatação
npm run typecheck
```

Os testes rodam sem internet e sem banco: `fetch` e DNS são simulados. O GitHub Actions repete testes, tipos e build a cada push.

**Limite conhecido:** o DNS é consultado na validação e de novo na conexão, então um domínio que troque de IP nesse intervalo não é coberto.

## Monitorar outro serviço


```sql
insert into monitor.servicos (slug, nome, url, grupo, ordem)
values ('meu-site', 'Meu site', 'https://meusite.com.br', 'Meus sites', 3);
```

## Estrutura

```
supabase/schema.sql          banco inteiro: tabelas, funções, permissões e jobs
src/app/page.tsx             página de status
src/app/api/testar/          teste avulso (status, tempo, redirecionamentos, SSL)
src/app/opengraph-image.tsx  imagem de prévia com os dados ao vivo
src/components/              linhas de serviço, console, gráficos e animações
src/data/site.ts             textos e links editáveis
divulgacao/                  scripts do vídeo de divulgação
```

## Próximos passos

- Aviso de certificado SSL perto de vencer também nos serviços monitorados.
- Página própria para cada serviço, com o histórico de incidentes.
