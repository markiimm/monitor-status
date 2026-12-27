"use client";

import { CircleNotch } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ms, porcento } from "@/lib/formato";

// Recarrega os dados do servidor a cada 30 s (usado na tela de erro).
export function AtualizarSozinho() {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => router.refresh(), 30000);
    return () => clearInterval(id);
  }, [router]);
  return null;
}

// Segundos até o próximo ciclo (o cron roda no segundo 0 de cada minuto)
export function ProximoTeste() {
  const [seg, setSeg] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setSeg(60 - new Date().getSeconds());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  if (seg === null) return null;
  return (
    <span className="inline-flex items-center gap-1.5 tabular-nums">
      {seg >= 58 ? (
        <>
          testando agora
          <CircleNotch aria-hidden className="size-3.5 animate-spin text-acento" />
        </>
      ) : (
        `próximo teste em ${seg} s`
      )}
    </span>
  );
}

// Linha fina embaixo do cabeçalho que enche ao longo do minuto.
// Também busca os dados novos logo depois de cada ciclo (aparece uma vez só na página).
export function BarraDoMinuto() {
  const router = useRouter();
  const [s, setS] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      const agora = new Date().getSeconds();
      setS(agora);
      // O ciclo leva ~1 s. O cache da página (ISR) entrega o dado antigo uma vez enquanto
      // busca o novo, por isso há duas atualizações seguidas.
      if (agora === 5 || agora === 9) router.refresh();
    };
    tick();
    const id = setInterval(tick, 1000);
    const inicial = setTimeout(() => router.refresh(), 2500); // troca um cache velho logo ao abrir
    return () => {
      clearInterval(id);
      clearTimeout(inicial);
    };
  }, [router]);
  if (s === null) return null;
  return (
    <span
      aria-hidden
      className="absolute bottom-[-1px] left-0 h-px bg-acento/70"
      style={{
        width: `${((s + 1) / 60) * 100}%`,
        transition: s === 0 ? "none" : "width 1s linear",
      }}
    />
  );
}

// "há 12 s", "há 3 min": conta sozinho no navegador
export function TempoRelativo({ iso }: { iso: string }) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const seg = Math.max(0, Math.round((agora - new Date(iso).getTime()) / 1000));
  const texto =
    seg < 60
      ? `há ${seg} s`
      : seg < 3600
        ? `há ${Math.floor(seg / 60)} min`
        : `há ${Math.floor(seg / 3600)} h`;
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {texto}
    </time>
  );
}

// Número que "conta" até o valor ao carregar e ao mudar
export function ContaNumero({
  valor,
  tipo,
}: {
  valor: number | null;
  tipo: "porcento" | "ms" | "inteiro";
}) {
  const [mostrado, setMostrado] = useState<number | null>(valor === null ? null : 0);
  const anterior = useRef(0);

  useEffect(() => {
    if (valor === null) return setMostrado(null);
    const de = anterior.current;
    anterior.current = valor;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setMostrado(valor);
    const t0 = performance.now();
    let raf = 0;
    const passo = (t: number) => {
      const p = Math.min(1, (t - t0) / 1100);
      const suave = 1 - Math.pow(1 - p, 3);
      setMostrado(p === 1 ? valor : de + (valor - de) * suave);
      if (p < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [valor]);

  if (mostrado === null) return <>—</>;
  if (tipo === "porcento") return <>{porcento(Math.round(mostrado * 100) / 100)}</>;
  if (tipo === "ms") return <>{ms(mostrado)}</>;
  return <>{Math.round(mostrado)}</>;
}

export function Revelador() {
  useEffect(() => {
    document.documentElement.classList.add("revelar-ativo");
    const obs = new IntersectionObserver(
      (itens) => {
        for (const item of itens) {
          if (item.isIntersecting) {
            item.target.classList.add("visivel");
            obs.unobserve(item.target);
          }
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    document.querySelectorAll(".revelar").forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);
  return null;
}
