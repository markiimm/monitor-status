# Plantão: monitor de status sem servidor

**Ao vivo:** https://monitor-status-seven.vercel.app

![Página do Plantão](prints/desktop.png)

Página pública que mostra se meus sites e algumas APIs públicas estão no ar. Cada serviço é testado a cada minuto a partir de São Paulo, o histórico fica guardado por 90 dias e o Discord recebe um aviso quando algo cai e quando volta. Qualquer pessoa também pode testar o próprio site na hora.

## Como funciona

```
pg_cron (a cada 1 min)
   └─ monitor.ciclo()  ── GET com cronômetro e limite de 10 s ──▶ sites e APIs
        ├─ grava cada teste em monitor.verificacoes
        └─ monitor.avaliar()
             ├─ 2 falhas seguidas → abre incidente → alerta no Discord (pg_net)
             └─ 1ª resposta boa   → fecha incidente → alerta "voltou"

Next.js (Vercel) ──▶ RPC public.monitor_painel() ──▶ JSON com estado, uptime, latência e incidentes
```

- **Zero servidor próprio:** agendamento, testes, incidentes e alertas rodam dentro do Postgres do Supabase (plano grátis).
- **Seguro por padrão:** as tabelas têm RLS sem políticas; a página só acessa uma função de leitura.
- **Latência real:** a extensão `http` permite cronometrar cada pedido.

## Rodar localmente

1. Crie um projeto no Supabase e rode `supabase/schema.sql` no SQL Editor.
2. (Opcional) Ligue os alertas: `select vault.create_secret('<url do webhook>', 'monitor_discord_webhook');`
3. Copie `.env.example` para `.env.local` e preencha a URL e a chave publicável do projeto.
4. `npm install` e `npm run dev`.

## Stack
Next.js 15 · TypeScript · Tailwind CSS v4 · Supabase (Postgres, pg_cron, http, pg_net, Vault) · Vercel
