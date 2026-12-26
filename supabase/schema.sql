-- Monitor de status: estrutura completa (Supabase / Postgres 17)
-- Rodar no SQL Editor de um projeto Supabase. Tudo fica isolado no schema "monitor";
-- a única coisa pública é a função de leitura public.monitor_painel().

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions; -- usado nos alertas do Discord
create extension if not exists http with schema extensions;   -- usado nos testes (síncrono, dá para cronometrar)

create schema if not exists monitor;
revoke all on schema monitor from anon, authenticated;

create table monitor.servicos (
  id smallint generated always as identity primary key,
  slug text not null unique,
  nome text not null,
  url text not null,
  grupo text not null default 'Meus sites',
  ordem int not null default 0,
  ativo boolean not null default true
);

create table monitor.verificacoes (
  id bigint generated always as identity primary key,
  servico_id smallint not null references monitor.servicos(id) on delete cascade,
  verificado_em timestamptz not null default now(),
  status_code int,
  latencia_ms int,
  ok boolean not null,
  erro text
);
create index verificacoes_servico_data on monitor.verificacoes (servico_id, verificado_em desc);

create table monitor.incidentes (
  id bigint generated always as identity primary key,
  servico_id smallint not null references monitor.servicos(id) on delete cascade,
  inicio timestamptz not null,
  fim timestamptz,
  causa text
);
create index incidentes_abertos on monitor.incidentes (servico_id) where fim is null;

-- RLS ligado e sem políticas: ninguém lê as tabelas direto pela API
alter table monitor.servicos enable row level security;
alter table monitor.verificacoes enable row level security;
alter table monitor.incidentes enable row level security;

-- Envia um embed ao Discord, se o webhook estiver no Vault com o nome monitor_discord_webhook
create or replace function monitor.alertar(titulo text, descricao text, cor int)
returns void language plpgsql security definer set search_path = '' as $$
declare
  webhook text;
begin
  select decrypted_secret into webhook
  from vault.decrypted_secrets where name = 'monitor_discord_webhook' limit 1;
  if webhook is null then
    return;
  end if;
  perform net.http_post(
    url := webhook,
    body := jsonb_build_object('embeds', jsonb_build_array(jsonb_build_object(
      'title', titulo, 'description', descricao, 'color', cor,
      'timestamp', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
    ))),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
end $$;

-- Abre incidente com 2 falhas seguidas; fecha na primeira resposta boa
create or replace function monitor.avaliar(sid smallint)
returns void language plpgsql security definer set search_path = '' as $$
declare
  s record;
  ultimas boolean[];
  aberto record;
begin
  select id, nome, url into s from monitor.servicos where id = sid;
  select array_agg(ok order by verificado_em desc) into ultimas
  from (select ok, verificado_em from monitor.verificacoes
        where servico_id = sid order by verificado_em desc limit 2) t;
  select * into aberto from monitor.incidentes where servico_id = sid and fim is null limit 1;

  if aberto.id is null and array_length(ultimas, 1) = 2 and not ultimas[1] and not ultimas[2] then
    insert into monitor.incidentes (servico_id, inicio, causa)
    select sid, min(verificado_em), max(erro)
    from (select verificado_em, erro from monitor.verificacoes
          where servico_id = sid order by verificado_em desc limit 2) t;
    perform monitor.alertar('🔴 ' || s.nome || ' fora do ar',
      coalesce((select erro from monitor.verificacoes where servico_id = sid
                order by verificado_em desc limit 1), 'falha') || E'\n' || s.url, 15548997);
  elsif aberto.id is not null and ultimas[1] then
    update monitor.incidentes set fim = now() where id = aberto.id;
    perform monitor.alertar('🟢 ' || s.nome || ' voltou',
      'Ficou fora por ' || greatest(1, round(extract(epoch from now() - aberto.inicio) / 60))::int || ' min.', 5763719);
  end if;
end $$;

-- Um ciclo: GET em cada serviço com cronômetro real e limite de 10 s
create or replace function monitor.ciclo()
returns void language plpgsql security definer set search_path = '' as $$
declare
  s record;
  t0 timestamptz;
  resp extensions.http_response;
  ms int;
  erro text;
begin
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '10000');
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '5000');
  for s in select id, url from monitor.servicos where ativo order by ordem loop
    erro := null;
    resp := null;
    t0 := clock_timestamp();
    begin
      resp := extensions.http((
        'GET', s.url,
        array[extensions.http_header('User-Agent', 'monitor-status/1.0 (+uptime check)')],
        null, null
      )::extensions.http_request);
    exception when others then
      erro := case when sqlerrm ilike '%timed out%' then 'tempo esgotado (10 s)' else left(sqlerrm, 200) end;
    end;
    ms := round(extract(epoch from clock_timestamp() - t0) * 1000)::int;

    if erro is null and resp.status not between 200 and 399 then
      erro := 'HTTP ' || resp.status;
    end if;

    insert into monitor.verificacoes (servico_id, verificado_em, status_code, latencia_ms, ok, erro)
    values (s.id, t0, resp.status, case when erro is null then ms end, erro is null, erro);

    perform monitor.avaliar(s.id);
  end loop;
end $$;

-- Leitura pública: tudo que a página precisa em um JSON (só agregados, nada de escrita)
create or replace function public.monitor_painel()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'atualizado_em', (select max(verificado_em) from monitor.verificacoes),
    'servicos', coalesce((
      select jsonb_agg(x order by x.ordem) from (
        select s.slug, s.nome, s.url, s.grupo, s.ordem,
          u.ok as ok_agora, u.latencia_ms as latencia_agora, u.verificado_em as ultima_verificacao,
          (select fim is null from monitor.incidentes i where i.servico_id = s.id order by inicio desc limit 1) as incidente_aberto,
          (select round(100.0 * count(*) filter (where ok) / nullif(count(*), 0), 2)
             from monitor.verificacoes v where v.servico_id = s.id and v.verificado_em > now() - interval '24 hours') as uptime_24h,
          (select round(100.0 * count(*) filter (where ok) / nullif(count(*), 0), 2)
             from monitor.verificacoes v where v.servico_id = s.id and v.verificado_em > now() - interval '30 days') as uptime_30d,
          (select round(100.0 * count(*) filter (where ok) / nullif(count(*), 0), 3)
             from monitor.verificacoes v where v.servico_id = s.id and v.verificado_em > now() - interval '90 days') as uptime_90d,
          (select round(avg(latencia_ms)) from monitor.verificacoes v
             where v.servico_id = s.id and v.ok and v.verificado_em > now() - interval '24 hours') as latencia_media_24h,
          (select percentile_cont(0.95) within group (order by latencia_ms)::int from monitor.verificacoes v
             where v.servico_id = s.id and v.ok and v.verificado_em > now() - interval '24 hours') as latencia_p95_24h,
          (select coalesce(jsonb_agg(jsonb_build_object('dia', d.dia, 'total', d.total, 'uptime', d.uptime) order by d.dia), '[]')
             from (select (verificado_em at time zone 'America/Sao_Paulo')::date as dia, count(*) as total,
                          round(100.0 * count(*) filter (where ok) / count(*), 2) as uptime
                   from monitor.verificacoes v where v.servico_id = s.id and v.verificado_em > now() - interval '90 days'
                   group by 1) d) as dias,
          (select coalesce(jsonb_agg(jsonb_build_object('t', t.verificado_em, 'ms', t.latencia_ms, 'ok', t.ok) order by t.verificado_em), '[]')
             from (select verificado_em, latencia_ms, ok from monitor.verificacoes v
                   where v.servico_id = s.id order by verificado_em desc limit 90) t) as recentes
        from monitor.servicos s
        left join lateral (select ok, latencia_ms, verificado_em from monitor.verificacoes v
                           where v.servico_id = s.id order by verificado_em desc limit 1) u on true
        where s.ativo
      ) x), '[]'),
    'incidentes', coalesce((
      select jsonb_agg(jsonb_build_object('servico', s.nome, 'inicio', i.inicio, 'fim', i.fim, 'causa', i.causa) order by i.inicio desc)
      from (select * from monitor.incidentes order by inicio desc limit 15) i
      join monitor.servicos s on s.id = i.servico_id), '[]'),
    'total_verificacoes', (select count(*) from monitor.verificacoes)
  );
$$;

revoke all on function public.monitor_painel() from public;
grant execute on function public.monitor_painel() to anon, authenticated;
revoke all on function monitor.alertar(text, text, int), monitor.avaliar(smallint), monitor.ciclo()
  from public, anon, authenticated;

-- Serviços iniciais
insert into monitor.servicos (slug, nome, url, grupo, ordem) values
  ('dash', 'DASH Performance', 'https://dash-remap.vercel.app', 'Meus sites', 1),
  ('tailor', 'Tailor', 'https://tailor-dun-two.vercel.app', 'Meus sites', 2),
  ('github', 'GitHub', 'https://www.githubstatus.com/api/v2/status.json', 'APIs públicas', 3),
  ('brasilapi', 'BrasilAPI', 'https://brasilapi.com.br/api/feriados/v1/2026', 'APIs públicas', 4),
  ('viacep', 'ViaCEP', 'https://viacep.com.br/ws/01001000/json/', 'APIs públicas', 5);

-- Agendamentos
select cron.schedule('monitor-ciclo', '* * * * *', 'select monitor.ciclo()');
select cron.schedule('monitor-limpeza', '17 3 * * *',
  $$delete from monitor.verificacoes where verificado_em < now() - interval '95 days'$$);

-- Para ligar os alertas no Discord (rodar uma vez, com a URL do seu webhook):
-- select vault.create_secret('https://discord.com/api/webhooks/...', 'monitor_discord_webhook');
