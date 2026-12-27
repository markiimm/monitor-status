"use client";

import {
  ArrowBendDownRight,
  ArrowCounterClockwise,
  CircleNotch,
  Clock,
  Globe,
  HandPalm,
  Handshake,
  LockKey,
  LockOpen,
  MagnifyingGlass,
  Plugs,
  Prohibit,
  Question,
  ShieldWarning,
  Skull,
  Timer,
  Warning,
  XCircle,
} from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import type { ResultadoTeste } from "@/app/api/testar/route";
import { duo, IconeLatencia } from "@/components/Icones";
import { humorDaLatencia } from "@/lib/formato";

const etapasCarregando: { Icone: Icon; texto: string }[] = [
  { Icone: MagnifyingGlass, texto: "Procurando o endereço no DNS…" },
  { Icone: Handshake, texto: "Conectando no servidor…" },
  { Icone: Timer, texto: "Esperando a resposta…" },
];

type Estado = { tipo: "parado" } | { tipo: "testando" } | { tipo: "pronto"; r: ResultadoTeste };

const iconeDoErro: Record<Extract<ResultadoTeste, { ok: false }>["tipo"], Icon> = {
  invalido: Question,
  bloqueado: Prohibit,
  dns: Globe,
  tempo: Clock,
  conexao: Plugs,
  ssl: ShieldWarning,
  limite: HandPalm,
};

function veredito(r: ResultadoTeste) {
  if (!r.ok)
    return { Icone: iconeDoErro[r.tipo], humor: null, titulo: r.erro, tom: "falha" as const };
  if (!r.no_ar)
    return {
      Icone: XCircle,
      humor: null,
      titulo: `Respondeu com erro ${r.status}`,
      tom: "falha" as const,
    };
  const humor = humorDaLatencia(r.ms);
  const titulo =
    humor.nivel === "rapido"
      ? "No ar e voando"
      : humor.nivel === "normal"
        ? "No ar, tudo certo"
        : "No ar, mas devagar";
  return { Icone: null, humor, titulo, tom: "ok" as const };
}

function textoSsl(dias: number): { Icone: Icon; cor: string; texto: string } {
  if (dias < 0) return { Icone: Skull, cor: "text-falha", texto: `venceu há ${-dias} dias` };
  if (dias <= 14) return { Icone: Warning, cor: "text-aviso", texto: `vence em ${dias} dias` };
  return { Icone: LockKey, cor: "text-acento", texto: `vale por mais ${dias} dias` };
}

export function TesteSeuSite() {
  const [url, setUrl] = useState("");
  const [estado, setEstado] = useState<Estado>({ tipo: "parado" });
  const [etapa, setEtapa] = useState(0);
  const campo = useRef<HTMLInputElement>(null);

  // troca a frase de "carregando" enquanto espera
  useEffect(() => {
    if (estado.tipo !== "testando") return;
    setEtapa(0);
    const id = setInterval(
      () => setEtapa((e) => Math.min(e + 1, etapasCarregando.length - 1)),
      900,
    );
    return () => clearInterval(id);
  }, [estado.tipo]);

  async function testar(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim() || estado.tipo === "testando") return;
    setEstado({ tipo: "testando" });
    try {
      const resposta = await fetch("/api/testar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      setEstado({ tipo: "pronto", r: (await resposta.json()) as ResultadoTeste });
    } catch {
      setEstado({
        tipo: "pronto",
        r: { ok: false, tipo: "conexao", erro: "Deu ruim aqui do meu lado. Tenta de novo?" },
      });
    }
  }

  const r = estado.tipo === "pronto" ? estado.r : null;
  const v = r ? veredito(r) : null;

  return (
    <div className="rounded-lg border border-linha bg-superficie p-5 sm:p-6">
      <form onSubmit={testar} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="url-teste" className="sr-only">
          Endereço do site
        </label>
        <input
          ref={campo}
          id="url-teste"
          type="text"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          placeholder="seusite.com.br"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="h-12 w-full min-w-0 shrink-0 sm:w-auto sm:flex-1 rounded-md border border-linha-forte bg-fundo px-4 font-mono text-sm text-texto placeholder:text-texto-3 transition-colors focus:border-acento focus:outline-none focus-visible:ring-2 focus-visible:ring-acento/30"
        />
        <button
          type="submit"
          disabled={estado.tipo === "testando" || !url.trim()}
          className="h-12 shrink-0 rounded-md bg-acento px-6 font-medium text-fundo transition-[opacity,transform] hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {estado.tipo === "testando" ? "Testando…" : "Testar agora"}
        </button>
      </form>

      <div aria-live="polite" className="mt-5 min-h-24">
        {estado.tipo === "parado" && (
          <p className="flex items-center gap-2 text-sm text-texto-3">
            <LockKey {...duo} className="size-4 shrink-0" />O teste sai do mesmo lugar do monitor
            (São Paulo). Nada fica salvo.
          </p>
        )}

        {estado.tipo === "testando" && (
          <div className="flex items-center gap-3 font-mono text-sm text-texto-2">
            <CircleNotch aria-hidden className="size-5 shrink-0 animate-spin text-acento" />
            <span key={etapa} className="trocar flex items-center gap-2">
              {(() => {
                const { Icone, texto } = etapasCarregando[etapa];
                return (
                  <>
                    <Icone {...duo} className="size-4" />
                    {texto}
                  </>
                );
              })()}
            </span>
          </div>
        )}

        {r && v && (
          <div key={JSON.stringify(r).length} className="entrar">
            <div className="flex items-center gap-3">
              <span
                className={`surgir grid size-11 shrink-0 place-items-center rounded-md ${v.tom === "falha" ? "bg-falha/10 text-falha" : "bg-acento/10 text-acento"}`}
                aria-hidden
              >
                {v.Icone ? (
                  <v.Icone {...duo} className="size-6" />
                ) : (
                  v.humor && (
                    <IconeLatencia
                      nivel={v.humor.nivel}
                      rotulo={v.humor.rotulo}
                      className="size-6"
                    />
                  )
                )}
              </span>
              <p
                className={`text-xl font-semibold tracking-[-0.02em] ${v.tom === "falha" ? "text-falha" : ""}`}
              >
                {v.titulo}
              </p>
            </div>

            {r.ok && (
              <>
                <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-linha bg-linha sm:grid-cols-3">
                  <div className="bg-fundo p-4">
                    <dt className="text-xs text-texto-3">tempo de resposta</dt>
                    <dd className="mt-1 font-mono text-lg tabular-nums">
                      {r.ms.toLocaleString("pt-BR")} ms
                    </dd>
                  </div>
                  <div className="bg-fundo p-4">
                    <dt className="text-xs text-texto-3">código HTTP</dt>
                    <dd className="mt-1 font-mono text-lg tabular-nums">{r.status}</dd>
                  </div>
                  <div className="col-span-2 bg-fundo p-4 sm:col-span-1">
                    <dt className="text-xs text-texto-3">certificado SSL</dt>
                    <dd className="mt-1 text-sm">
                      {r.ssl ? (
                        <>
                          <span className="flex items-center gap-1.5">
                            {(() => {
                              const { Icone, cor, texto } = textoSsl(r.ssl.dias);
                              return (
                                <>
                                  <Icone {...duo} className={`size-4 shrink-0 ${cor}`} />
                                  {texto}
                                </>
                              );
                            })()}
                          </span>
                          {r.ssl.emissor && (
                            <span className="block font-mono text-xs text-texto-3">
                              {r.ssl.emissor}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="flex items-center gap-1.5 text-aviso">
                          <LockOpen {...duo} className="size-4 shrink-0" />
                          sem HTTPS
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>

                {r.saltos.length > 1 && (
                  <div className="mt-4">
                    <p className="flex items-center gap-1.5 text-xs text-texto-3">
                      <ArrowBendDownRight {...duo} className="size-3.5" />
                      {r.saltos.length - 1} redirecionamento{r.saltos.length > 2 ? "s" : ""}
                    </p>
                    <ol className="mt-2 space-y-1 font-mono text-xs">
                      {r.saltos.map((s, i) => (
                        <li key={i} className="flex gap-3 text-texto-2">
                          <span className={s.status < 400 ? "text-acento" : "text-falha"}>
                            {s.status}
                          </span>
                          <span className="truncate">{s.url}</span>
                          <span className="ml-auto shrink-0 text-texto-3">{s.ms} ms</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setEstado({ tipo: "parado" });
                setUrl("");
                campo.current?.focus();
              }}
              className="group mt-5 flex items-center gap-1.5 text-sm text-texto-2 transition-colors hover:text-texto"
            >
              <ArrowCounterClockwise
                aria-hidden
                className="size-4 transition-transform duration-300 group-hover:-rotate-90"
              />
              Testar outro site
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
