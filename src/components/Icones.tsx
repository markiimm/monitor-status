// Ícones do Plantão: Phosphor (estilo duotone) + favicon real de cada serviço.
// A versão "ssr" do Phosphor não usa contexto, então serve tanto no servidor quanto no navegador.
import {
  CheckCircle,
  CloudMoon,
  Coffee,
  Gauge,
  Hourglass,
  Lightning,
  MoonStars,
  Siren,
  SunHorizon,
  XCircle,
} from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";
import type { NivelLatencia } from "@/lib/formato";

// Propriedades padrão: duotone, herdando a cor do texto
export const duo = { weight: "duotone" as const, "aria-hidden": true };

export const iconeDaHora: Record<"madrugada" | "manha" | "tarde" | "noite", Icon> = {
  madrugada: MoonStars,
  manha: SunHorizon,
  tarde: Coffee,
  noite: CloudMoon,
};

const latencia: Record<NivelLatencia, { icone: Icon; cor: string }> = {
  rapido: { icone: Lightning, cor: "text-acento" },
  normal: { icone: Gauge, cor: "text-texto-2" },
  lento: { icone: Hourglass, cor: "text-aviso" },
  sem: { icone: XCircle, cor: "text-falha" },
};

export function IconeLatencia({
  nivel,
  rotulo,
  className = "size-4",
}: {
  nivel: NivelLatencia;
  rotulo: string;
  className?: string;
}) {
  const { icone: I, cor } = latencia[nivel];
  return (
    <span className={`acenar inline-flex ${cor}`} title={rotulo}>
      <I {...duo} className={className} />
      <span className="sr-only">{rotulo}</span>
    </span>
  );
}

export function IconeIncidente({ aberto }: { aberto: boolean }) {
  return aberto ? (
    <Siren {...duo} className="size-5 shrink-0 text-falha" />
  ) : (
    <CheckCircle {...duo} className="size-5 shrink-0 text-acento" />
  );
}

// Favicon do próprio serviço (mostra o produto de verdade em vez de um ícone genérico)
const dominioDoIcone: Record<string, string> = {
  "www.githubstatus.com": "github.com",
};

export function Favicon({ url }: { url: string }) {
  const host = new URL(url).hostname;
  const dominio = dominioDoIcone[host] ?? host;
  return (
    <span className="grid size-9 place-items-center rounded-md bg-superficie-2 ring-1 ring-linha">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://www.google.com/s2/favicons?domain=${dominio}&sz=64`}
        alt=""
        width={20}
        height={20}
        loading="lazy"
        className="size-5 rounded-[4px]"
      />
    </span>
  );
}
