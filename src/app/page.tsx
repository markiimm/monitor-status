import {
  ArrowDown,
  ArrowUpRight,
  ChartLineUp,
  CheckCircle,
  ClockCountdown,
  Coffee,
  Confetti,
  Database,
  DiscordLogo,
  Flask,
  GithubLogo,
  Globe,
  Lightning,
  MagnifyingGlass,
  PlugsConnected,
  SealCheck,
  Siren,
  WarningCircle,
} from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";
import {
  AtualizarSozinho,
  BarraDoMinuto,
  ContaNumero,
  ProximoTeste,
  Revelador,
  TempoRelativo,
} from "@/components/AoVivo";
import { Console } from "@/components/Console";
import { duo, IconeIncidente, iconeDaHora } from "@/components/Icones";
import { LinhaServico } from "@/components/Servico";
import { TesteSeuSite } from "@/components/TesteSeuSite";
import { etapas, frases, site, teste } from "@/data/site";
import { dataCurta, dataHora, duracao, horaEmSaoPaulo, inteiro } from "@/lib/formato";
import { buscarPainel, estadoDe, type Servico } from "@/lib/painel";

export const revalidate = 5;

const iconeDoGrupo: Record<string, Icon> = {
  "Meus sites": Globe,
  "APIs públicas": PlugsConnected,
};

const iconeDaEtapa: Record<(typeof etapas)[number]["icone"], Icon> = {
  agenda: ClockCountdown,
  testa: MagnifyingGlass,
  registra: Database,
  avisa: DiscordLogo,
};

function media(valores: (number | null)[]) {
  const v = valores.filter((x): x is number => x !== null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

function agrupar(servicos: Servico[]) {
  const grupos = new Map<string, Servico[]>();
  for (const s of servicos) grupos.set(s.grupo, [...(grupos.get(s.grupo) ?? []), s]);
  return [...grupos.entries()];
}

function topo(comFalha: Servico[]): { frase: string; Icone: Icon; falha: boolean } {
  if (comFalha.length === 1)
    return { frase: frases.umaFalha(comFalha[0].nome), Icone: Siren, falha: true };
  if (comFalha.length > 1)
    return { frase: frases.variasFalhas(comFalha.length), Icone: Siren, falha: true };
  const h = horaEmSaoPaulo();
  const periodo = h < 6 ? "madrugada" : h < 12 ? "manha" : h < 18 ? "tarde" : "noite";
  return { frase: frases.tudoOk[periodo], Icone: iconeDaHora[periodo], falha: false };
}

const atraso = (ms: number) => ({ "--atraso": `${ms}ms` }) as React.CSSProperties;

export default async function Pagina() {
  const painel = await buscarPainel();

  if (!painel) {
    return (
      <main className="mx-auto max-w-5xl px-5 py-32">
        <AtualizarSozinho />
        <WarningCircle {...duo} className="size-10 text-aviso" />
        <h1 className="mt-4 text-3xl font-semibold tracking-[-0.02em]">
          Não consegui ler os dados agora
        </h1>
        <p className="mt-3 text-texto-2">A página tenta de novo sozinha em 30 segundos.</p>
      </main>
    );
  }

  const { servicos, incidentes } = painel;
  const comFalha = servicos.filter((s) => estadoDe(s) === "falha");
  const tudoOk = comFalha.length === 0;
  const { frase, Icone: IconeTopo, falha } = topo(comFalha);
  const desde = servicos
    .flatMap((s) => s.dias.map((d) => d.dia))
    .sort()
    .at(0);
  const quedas24h = incidentes.filter(
    (i) => Date.now() - new Date(i.inicio).getTime() < 86400000,
  ).length;

  const resumo = [
    {
      Icone: ChartLineUp,
      rotulo: "Uptime médio",
      valor: media(servicos.map((s) => s.uptime_24h)),
      tipo: "porcento" as const,
    },
    {
      Icone: Lightning,
      rotulo: "Latência média",
      valor: media(servicos.map((s) => s.latencia_media_24h)),
      tipo: "ms" as const,
    },
    {
      Icone: Siren,
      rotulo: "Incidentes abertos",
      valor: incidentes.filter((i) => !i.fim).length,
      tipo: "inteiro" as const,
    },
  ];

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
            <span className="hidden items-center gap-1.5 font-mono text-xs text-texto-3 sm:flex">
              <ClockCountdown {...duo} className="size-3.5" />
              <ProximoTeste />
            </span>
            {site.repositorio && (
              <a
                href={site.repositorio}
                className="group flex items-center gap-1.5 text-sm text-texto-2 transition-colors hover:text-texto"
              >
                <GithubLogo {...duo} className="size-4" />
                Ver o código
                <ArrowUpRight
                  aria-hidden
                  className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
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
              {frase}{" "}
              <IconeTopo
                {...duo}
                className={`surgir inline-block size-[0.9em] -translate-y-[0.06em] align-middle ${falha ? "text-falha" : "text-acento"}`}
                style={atraso(500)}
              />
            </h1>
            <p className="entrar mt-5 max-w-[46ch] text-texto-2 text-pretty" style={atraso(200)}>
              {servicos.length} serviços testados a cada minuto a partir de {site.origem}.
              {painel.atualizado_em && (
                <>
                  {" "}
                  Último teste <TempoRelativo iso={painel.atualizado_em} />.
                </>
              )}
            </p>
            <p
              className="entrar mt-3 flex items-center gap-2 text-sm text-texto-2"
              style={atraso(250)}
            >
              {quedas24h === 0 ? (
                <SealCheck {...duo} className="size-5 text-acento" />
              ) : (
                <WarningCircle {...duo} className="size-5 text-aviso" />
              )}
              {quedas24h === 0 ? frases.semQuedas : frases.comQuedas(quedas24h)}
            </p>
            <a
              href="#teste"
              className="entrar group mt-7 inline-flex items-center gap-2.5 rounded-md border border-linha-forte bg-superficie/60 px-4 py-2.5 text-sm transition-colors hover:border-acento/50 hover:bg-superficie"
              style={atraso(300)}
            >
              <Flask
                {...duo}
                className="size-[18px] text-acento transition-transform duration-300 group-hover:-rotate-12"
              />
              {teste.chamada}
              <ArrowDown
                aria-hidden
                className="size-3.5 text-texto-3 transition-transform group-hover:translate-y-0.5"
              />
            </a>
          </div>

          <div className="flex flex-col gap-4">
            <div
              className="entrar rounded-lg border border-linha bg-superficie"
              style={atraso(350)}
            >
              <div className="flex items-center justify-between border-b border-linha px-5 py-3 font-mono text-xs text-texto-3">
                <span>últimas 24 h</span>
                <span>{inteiro(painel.total_verificacoes)} testes no total</span>
              </div>
              <dl className="divide-y divide-linha">
                {resumo.map(({ Icone, rotulo, valor, tipo }) => (
                  <div key={rotulo} className="group flex items-center justify-between px-5 py-3.5">
                    <dt className="flex items-center gap-2.5 text-sm text-texto-2">
                      <Icone
                        {...duo}
                        className="size-[18px] text-acento transition-transform duration-300 group-hover:scale-110"
                      />
                      {rotulo}
                    </dt>
                    <dd className="font-mono text-lg tabular-nums">
                      <ContaNumero valor={valor} tipo={tipo} />
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="entrar" style={atraso(450)}>
              <Console
                itens={servicos.map((s) => ({
                  host: new URL(s.url).hostname.replace(/^www\./, ""),
                  ms: s.latencia_agora,
                  ok: s.ok_agora,
                }))}
              />
            </div>
          </div>
        </section>

        {/* Serviços por grupo */}
        <div className="space-y-10">
          {agrupar(servicos).map(([grupo, lista]) => {
            const noAr = lista.filter((s) => estadoDe(s) === "ok").length;
            const IconeGrupo = iconeDoGrupo[grupo] ?? Globe;
            return (
              <section key={grupo} className="revelar">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="group flex items-center gap-2 text-lg font-medium tracking-[-0.02em]">
                    <IconeGrupo
                      {...duo}
                      className="size-5 text-acento transition-transform duration-300 group-hover:rotate-12"
                    />
                    {grupo}
                  </h2>
                  <span className="flex items-center gap-1.5 font-mono text-xs text-texto-3">
                    {noAr === lista.length ? (
                      <CheckCircle {...duo} className="size-4 text-acento" />
                    ) : (
                      <WarningCircle {...duo} className="size-4 text-aviso" />
                    )}
                    {noAr}/{lista.length} no ar
                  </span>
                </div>
                <ul className="divide-y divide-linha overflow-hidden rounded-lg border border-linha bg-superficie">
                  {lista.map((s) => (
                    <LinhaServico key={s.slug} servico={s} />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px] text-texto-3">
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
          <span className="flex items-center gap-1.5">
            <Lightning {...duo} className="size-3.5 text-acento" /> até 300 ms
          </span>
        </div>

        {/* Teste o seu site */}
        <section id="teste" className="revelar mt-24 scroll-mt-8">
          <div className="flex items-start gap-4">
            <Flask {...duo} className="mt-1 size-8 shrink-0 text-acento" />
            <div className="max-w-[60ch]">
              <h2 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
                {teste.titulo}
              </h2>
              <p className="mt-2 text-sm text-texto-2 text-pretty">{teste.texto}</p>
            </div>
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
            <p className="flex items-center gap-3 rounded-lg border border-linha px-5 py-6 text-sm text-texto-2">
              <Confetti {...duo} className="acenar size-6 shrink-0 text-acento" />
              Nenhum incidente registrado{desde ? ` desde ${dataCurta(desde)}` : ""}.
            </p>
          ) : (
            <ul className="divide-y divide-linha rounded-lg border border-linha">
              {incidentes.map((i) => (
                <li
                  key={i.servico + i.inicio}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-4"
                >
                  <IconeIncidente aberto={!i.fim} />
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
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">Como funciona</h2>
          <p className="mt-2 max-w-[60ch] text-sm text-texto-2">
            Não tem servidor próprio. Todo o ciclo roda dentro do banco Supabase, no plano grátis, e
            esta página só lê o resultado.
          </p>
          <ol className="mt-8 grid gap-px overflow-hidden rounded-lg border border-linha bg-linha sm:grid-cols-2 lg:grid-cols-4">
            {etapas.map((e, i) => {
              const IconeEtapa = iconeDaEtapa[e.icone];
              return (
                <li
                  key={e.peca}
                  className="group relative bg-fundo p-5 transition-colors hover:bg-superficie"
                >
                  <div className="flex items-center justify-between">
                    <IconeEtapa
                      {...duo}
                      className="size-7 text-acento transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-110"
                    />
                    <span className="font-mono text-xs text-texto-3">
                      {String(i + 1).padStart(2, "0")} ·{" "}
                      <span className="text-acento">{e.peca}</span>
                    </span>
                  </div>
                  <h3 className="mt-5 font-medium">{e.titulo}</h3>
                  <p className="mt-1.5 text-sm text-texto-2 text-pretty">{e.texto}</p>
                </li>
              );
            })}
          </ol>
        </section>
      </main>

      <footer className="mx-auto mt-24 flex max-w-5xl flex-wrap items-center justify-between gap-3 border-t border-linha px-5 py-8 font-mono text-xs text-texto-3">
        <span className="flex items-center gap-1.5">
          feito com <Coffee {...duo} className="size-4 text-acento" /> por{" "}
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
