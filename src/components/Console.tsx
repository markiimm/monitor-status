"use client";

// Console que "digita" os testes, um serviço por vez, com os valores reais do último ciclo.
// É a parte viva da página: mostra o que o pg_cron faz a cada minuto.
import { CheckCircle, CircleNotch, XCircle } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";

export type ItemConsole = { host: string; ms: number | null; ok: boolean | null };

type Linha = {
  id: number;
  host: string;
  fase: "digitando" | "esperando" | "pronto";
  letras: number;
  ms: number | null;
  ok: boolean | null;
};

const MAX_LINHAS = 5;

export function Console({ itens }: { itens: ItemConsole[] }) {
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [parado, setParado] = useState(false);
  const proximo = useRef(0);
  const id = useRef(0);
  // guarda os dados mais novos sem reiniciar a animação a cada atualização da página
  const dados = useRef(itens);
  dados.current = itens;
  const temItens = itens.length > 0;

  useEffect(() => {
    const itens = dados.current;
    if (!itens.length) return;
    // Sem animação para quem pediu menos movimento: mostra o último ciclo inteiro
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setParado(true);
      setLinhas(
        itens.slice(0, MAX_LINHAS).map((it, i) => ({
          id: i,
          host: it.host,
          fase: "pronto",
          letras: it.host.length,
          ms: it.ms,
          ok: it.ok,
        })),
      );
      return;
    }

    let vivo = true;
    let relogio: ReturnType<typeof setTimeout>;
    const espera = (ms: number) =>
      new Promise<void>((ok) => {
        relogio = setTimeout(ok, ms);
      });

    async function rodar() {
      await espera(900);
      while (vivo) {
        const atuais = dados.current;
        const item = atuais[proximo.current % atuais.length];
        proximo.current += 1;
        const meu = ++id.current;
        setLinhas((ls) =>
          [
            ...ls,
            { id: meu, host: item.host, fase: "digitando" as const, letras: 0, ms: null, ok: null },
          ].slice(-MAX_LINHAS),
        );
        // digita o endereço
        for (let i = 1; i <= item.host.length && vivo; i++) {
          await espera(22 + Math.random() * 30);
          setLinhas((ls) => ls.map((l) => (l.id === meu ? { ...l, letras: i } : l)));
        }
        setLinhas((ls) => ls.map((l) => (l.id === meu ? { ...l, fase: "esperando" } : l)));
        // espera proporcional à latência real (com teto, para não travar a animação)
        await espera(350 + Math.min(item.ms ?? 900, 900));
        setLinhas((ls) =>
          ls.map((l) => (l.id === meu ? { ...l, fase: "pronto", ms: item.ms, ok: item.ok } : l)),
        );
        await espera(proximo.current % atuais.length === 0 ? 2200 : 650);
      }
    }
    rodar();
    return () => {
      vivo = false;
      clearTimeout(relogio);
    };
  }, [temItens]);

  const verificando = linhas.at(-1)?.fase !== "pronto" && !parado;

  return (
    <div className="overflow-hidden rounded-lg border border-linha bg-fundo">
      <div className="flex items-center justify-between border-b border-linha px-4 py-2.5 font-mono text-xs text-texto-3">
        <span className="flex items-center gap-2">
          {verificando ? (
            <CircleNotch aria-hidden className="size-3.5 animate-spin text-acento" />
          ) : (
            <span className="respirar size-1.5 rounded-full text-acento" aria-hidden />
          )}
          {verificando ? "verificando…" : "monitor.ciclo()"}
        </span>
        <span>pg_cron · 1 min</span>
      </div>
      <ol
        aria-label="Últimos testes"
        className="flex h-[148px] flex-col justify-end gap-1.5 overflow-hidden px-4 py-3 font-mono text-[12.5px]"
      >
        {linhas.map((l) => (
          <li key={l.id} className="linha-console flex items-center gap-2 whitespace-nowrap">
            <span className="text-texto-3">›</span>
            <span className="text-acento">GET</span>
            <span className="min-w-0 truncate text-texto-2">
              {l.host.slice(0, l.letras)}
              {l.fase === "digitando" && <span className="cursor-console">▍</span>}
            </span>
            <span className="ml-auto flex shrink-0 items-center gap-1.5 tabular-nums">
              {l.fase === "esperando" && (
                <span className="text-texto-3">
                  <span className="pontinhos" />
                </span>
              )}
              {l.fase === "pronto" &&
                (l.ok ? (
                  <span className="linha-console flex items-center gap-1.5 text-texto">
                    {l.ms} ms
                    <CheckCircle
                      weight="duotone"
                      aria-label="no ar"
                      className="size-4 text-acento"
                    />
                  </span>
                ) : (
                  <span className="linha-console flex items-center gap-1.5 text-falha">
                    falhou
                    <XCircle weight="duotone" aria-label="fora do ar" className="size-4" />
                  </span>
                ))}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
