import {
  AtualizarSozinho,
  BarraDoMinuto,
  ContaNumero,
  ProximoTeste,
  Revelador,
  TempoRelativo,
} from "@/components/AoVivo";
import { LinhaServico } from "@/components/Servico";
import { TesteSeuSite } from "@/components/TesteSeuSite";
import { emojiDoGrupo, etapas, frases, site, teste } from "@/data/site";
import { dataCurta, dataHora, duracao, horaEmSaoPaulo, inteiro } from "@/lib/formato";
import { buscarPainel, estadoDe, type Servico } from "@/lib/painel";

export const revalidate = 5;

function media(valores: (number | null)[]) {
  const v = valores.filter((x): x is number => x !== null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

function agrupar(servicos: Servico[]) {
  const grupos = new Map<string, Servico[]>();
  for (const s of servicos) grupos.set(s.grupo, [...(grupos.get(s.grupo) ?? []), s]);
  return [...grupos.entries()];
}

function fraseDoTopo(comFalha: Servico[]) {
  if (comFalha.length === 1) return frases.umaFalha(comFalha[0].nome);
  if (comFalha.length > 1) return frases.variasFalhas(comFalha.length);
  const h = horaEmSaoPaulo();
  if (h < 6) return frases.tudoOk.madrugada;
  if (h < 12) return frases.tudoOk.manha;
  if (h < 18) return frases.tudoOk.tarde;
  return frases.tudoOk.noite;
}

const atraso = (ms: number) => ({ "--atraso": `${ms}ms` }) as React.CSSProperties;

export default async function Pagina() {
  const painel = await buscarPainel();

  if (!painel) {
    return (
      <main className="mx-auto max-w-5xl px-5 py-32">
        <AtualizarSozinho />
        <h1 className="text-3xl font-semibold tracking-[-0.02em]">
          Não consegui ler os dados agora 😓
        </h1>
        <p className="mt-3 text-texto-2">A página tenta de novo sozinha em 30 segundos.</p>
      </main>
    );
  }

  const { servicos, incidentes } = painel;
  const comFalha = servicos.filter((s) => estadoDe(s) === "falha");
  const tudoOk = comFalha.length === 0;
  const desde = servicos
    .flatMap((s) => s.dias.map((d) => d.dia))
    .sort()
    .at(0);
  const quedas24h = incidentes.filter(
    (i) => Date.now() - new Date(i.inicio).getTime() < 86400000,
  ).length;

  return (
    <>
      <Revelador />

      <header className="relative border-b border-linha">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-5">
          <span className="flex items-center gap-2.5 font-mono text-sm">
            <span
              className={`respirar size-2 rounded-full ${tudoOk ? "text-acento" : "text-falha"}`}
              aria-hidden
            />
            {site.nome}
          </span>
          <div className="flex items-center gap-5">
            <span className="hidden font-mono text-xs text-texto-3 sm:inline">
              <ProximoTeste />
            </span>
            {site.repositorio && (
              <a
                href={site.repositorio}
                className="group text-sm text-texto-2 transition-colors hover:text-texto"
              >
                Ver o código{" "}
                <span className="inline-block transition-transform group-hover:translate-x-1">
                  →
                </span>
              </a>
            )}
          </div>
        </div>
        <BarraDoMinuto />
      </header>

      <main className="mx-auto max-w-5xl px-5">
        {/* Topo: estado geral + resumo */}
        <section className="grid gap-10 pt-16 pb-14 md:grid-cols-[1.4fr_1fr] md:items-end md:pt-24">
          <div>
            <p
              className="entrar flex items-center gap-2 font-mono text-xs text-texto-3"
              style={atraso(0)}
            >
              <span
                className={`respirar size-1.5 rounded-full ${tudoOk ? "text-acento" : "text-falha"}`}
              />
              status ao vivo
              <span className="sm:hidden">
                · <ProximoTeste />
              </span>
            </p>
            <h1
              className="entrar mt-4 text-4xl font-semibold tracking-[-0.03em] text-balance sm:text-5xl md:text-[56px] md:leading-[1.05]"
              style={atraso(100)}
            >
              {fraseDoTopo(comFalha)}
            </h1>
            <p className="entrar mt-5 max-w-[46ch] text-texto-2 text-pretty" style={atraso(200)}>
              {servicos.length} serviços testados a cada minuto a partir de {site.origem}.
              {painel.atualizado_em && (
                <>
                  {" "}
                  Último teste <TempoRelativo iso={painel.atualizado_em} />.
                </>
              )}
              <span className="mt-1 block">
                {quedas24h === 0 ? frases.semQuedas : frases.comQuedas(quedas24h)}
              </span>
            </p>
            <a
              href="#teste"
              className="entrar group mt-7 inline-flex items-center gap-2 rounded-md border border-linha-forte px-4 py-2.5 text-sm transition-colors hover:border-acento/60 hover:bg-superficie"
              style={atraso(300)}
            >
              {teste.chamada}
              <span className="inline-block text-texto-3 transition-transform group-hover:translate-y-0.5">
                ↓
              </span>
            </a>
          </div>

          <div className="entrar rounded-lg border border-linha bg-superficie" style={atraso(350)}>
            <div className="flex items-center justify-between border-b border-linha px-5 py-3 font-mono text-xs text-texto-3">
              <span>últimas 24 h</span>
              <span>{inteiro(painel.total_verificacoes)} testes no total</span>
            </div>
            <dl className="divide-y divide-linha">
              <div className="flex items-baseline justify-between px-5 py-3.5">
                <dt className="text-sm text-texto-2">📈 Uptime médio</dt>
                <dd className="font-mono text-lg tabular-nums">
                  <ContaNumero valor={media(servicos.map((s) => s.uptime_24h))} tipo="porcento" />
                </dd>
              </div>
              <div className="flex items-baseline justify-between px-5 py-3.5">
                <dt className="text-sm text-texto-2">⚡ Latência média</dt>
                <dd className="font-mono text-lg tabular-nums">
                  <ContaNumero valor={media(servicos.map((s) => s.latencia_media_24h))} tipo="ms" />
                </dd>
              </div>
              <div className="flex items-baseline justify-between px-5 py-3.5">
                <dt className="text-sm text-texto-2">🚨 Incidentes abertos</dt>
                <dd className="font-mono text-lg tabular-nums">
                  <ContaNumero valor={incidentes.filter((i) => !i.fim).length} tipo="inteiro" />
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Serviços por grupo */}
        <div className="space-y-10">
          {agrupar(servicos).map(([grupo, lista]) => {
            const noAr = lista.filter((s) => estadoDe(s) === "ok").length;
            return (
              <section key={grupo} className="revelar">
                <div className="mb-3 flex items-baseline justify-between">
                  <h2 className="flex items-center gap-2 text-lg font-medium tracking-[-0.02em]">
                    <span className="acenar" aria-hidden>
                      {emojiDoGrupo[grupo] ?? "📦"}
                    </span>
                    {grupo}
                  </h2>
                  <span className="font-mono text-xs text-texto-3">
                    {noAr}/{lista.length} no ar {noAr === lista.length ? "✅" : "⚠️"}
                  </span>
                </div>
                <ul className="divide-y divide-linha rounded-lg border border-linha bg-superficie">
                  {lista.map((s) => (
                    <LinhaServico key={s.slug} servico={s} />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 font-mono text-[11px] text-texto-3">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-[2px] bg-acento" /> 99,5% ou mais
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-[2px] bg-aviso" /> 95% a 99,5%
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-[2px] bg-falha" /> abaixo de 95%
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-[2px] bg-vazio" /> sem dados
          </span>
          <span>⚡ até 300 ms · 🙂 até 1 s · 🐢 mais que isso</span>
        </div>

        {/* Teste o seu site */}
        <section id="teste" className="revelar mt-24 scroll-mt-8">
          <div className="max-w-[60ch]">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
              {teste.titulo}
            </h2>
            <p className="mt-2 text-sm text-texto-2 text-pretty">{teste.texto}</p>
          </div>
          <div className="mt-6">
            <TesteSeuSite />
          </div>
        </section>

        {/* Incidentes */}
        <section className="revelar mt-24 grid gap-8 md:grid-cols-[1fr_2fr]">
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.02em]">Incidentes</h2>
            <p className="mt-2 text-sm text-texto-2">
              Abre com duas falhas seguidas e fecha na primeira resposta boa.
            </p>
          </div>
          {incidentes.length === 0 ? (
            <p className="rounded-lg border border-linha px-5 py-6 text-sm text-texto-2">
              Nenhum incidente registrado{desde ? ` desde ${dataCurta(desde)}` : ""}. 🎉
            </p>
          ) : (
            <ul className="divide-y divide-linha rounded-lg border border-linha">
              {incidentes.map((i) => (
                <li
                  key={i.servico + i.inicio}
                  className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-5 py-4"
                >
                  <span aria-label={i.fim ? "resolvido" : "em andamento"}>
                    {i.fim ? "✅" : "🔴"}
                  </span>
                  <span className="font-medium">{i.servico}</span>
                  <span className="text-sm text-texto-2">{i.causa ?? "falha"}</span>
                  <span className="ml-auto font-mono text-xs text-texto-3">
                    {dataHora(i.inicio)} · {i.fim ? duracao(i.inicio, i.fim) : "em andamento"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Como funciona */}
        <section className="revelar mt-24">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">Como funciona 🛠️</h2>
          <p className="mt-2 max-w-[60ch] text-sm text-texto-2">
            Não tem servidor próprio. Todo o ciclo roda dentro do banco Supabase, no plano grátis, e
            esta página só lê o resultado.
          </p>
          <ol className="mt-8 grid gap-px overflow-hidden rounded-lg border border-linha bg-linha sm:grid-cols-2 lg:grid-cols-4">
            {etapas.map((e) => (
              <li key={e.peca} className="group bg-fundo p-5 transition-colors hover:bg-superficie">
                <div className="flex items-center justify-between">
                  <span className="acenar text-2xl" aria-hidden>
                    {e.emoji}
                  </span>
                  <span className="font-mono text-xs text-acento">{e.peca}</span>
                </div>
                <h3 className="mt-4 font-medium">{e.titulo}</h3>
                <p className="mt-1.5 text-sm text-texto-2 text-pretty">{e.texto}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="mx-auto mt-24 flex max-w-5xl flex-wrap justify-between gap-3 border-t border-linha px-5 py-8 font-mono text-xs text-texto-3">
        <span>
          feito com ☕ por{" "}
          <a href={site.github} className="text-texto-2 transition-colors hover:text-texto">
            {site.autor}
          </a>{" "}
          · Next.js, Supabase e Vercel
        </span>
        {desde && <span>monitorando desde {dataCurta(desde)}</span>}
      </footer>
    </>
  );
}
