import { Favicon, IconeLatencia } from "@/components/Icones";
import {
  dataCurta,
  humorDaLatencia,
  ms,
  porcento,
  ultimosDias,
  type NivelLatencia,
} from "@/lib/formato";
import { estadoDe, type Dia, type Estado, type Ponto, type Servico } from "@/lib/painel";

const corDoEstado: Record<Estado, string> = {
  ok: "bg-acento",
  falha: "bg-falha",
  "sem-dados": "bg-texto-3",
};

const textoDoEstado: Record<Estado, string> = {
  ok: "No ar",
  falha: "Com falha",
  "sem-dados": "Sem dados",
};

export function PontoEstado({ estado }: { estado: Estado }) {
  if (estado === "falha")
    return (
      <span className="respirar inline-block size-2 shrink-0 rounded-full text-falha" aria-hidden />
    );
  return (
    <span
      className={`inline-block size-2 shrink-0 rounded-full ${corDoEstado[estado]}`}
      aria-hidden
    />
  );
}

function corDoDia(dia: Dia | undefined) {
  if (!dia) return "bg-vazio";
  if (dia.uptime >= 99.5) return "bg-acento";
  if (dia.uptime >= 95) return "bg-aviso";
  return "bg-falha";
}

// 90 barras (30 no celular), uma por dia
function BarrasDias({ dias }: { dias: Dia[] }) {
  const porDia = new Map(dias.map((d) => [d.dia, d]));
  const datas = ultimosDias(90);
  return (
    <div className="mt-5 flex h-8 gap-[2px]" role="list" aria-label="Disponibilidade por dia">
      {datas.map((data, i) => {
        const dia = porDia.get(data);
        const rotulo = dia
          ? `${dataCurta(data)}: ${porcento(dia.uptime)} em ${dia.total.toLocaleString("pt-BR")} testes`
          : `${dataCurta(data)}: sem dados`;
        return (
          <span
            key={data}
            role="listitem"
            title={rotulo}
            aria-label={rotulo}
            className={`crescer flex-1 rounded-[2px] ${corDoDia(dia)} ${i < 60 ? "hidden sm:block" : ""}`}
            style={{ "--atraso": `${200 + i * 5}ms` } as React.CSSProperties}
          />
        );
      })}
    </div>
  );
}

// Latência dos últimos testes; tracinhos vermelhos marcam falhas
function Sparkline({ pontos }: { pontos: Ponto[] }) {
  const L = 160;
  const A = 32;
  const valores = pontos.map((p) => (p.ok ? p.ms : null));
  const max = Math.max(1, ...valores.filter((v): v is number => v !== null));
  const passo = pontos.length > 1 ? L / (pontos.length - 1) : L;
  const y = (v: number) => A - 3 - (v / max) * (A - 6);
  const ultimo = pontos.length ? pontos.length - 1 : null;

  let d = "";
  valores.forEach((v, i) => {
    if (v === null) return;
    d += `${d && valores[i - 1] !== null ? "L" : "M"}${(i * passo).toFixed(1)},${y(v).toFixed(1)} `;
  });

  return (
    <svg
      viewBox={`0 0 ${L} ${A}`}
      className="h-8 w-40 overflow-visible"
      role="img"
      aria-label={`Latência dos últimos ${pontos.length} testes`}
    >
      {pontos.length > 1 && (
        <path
          d={d}
          pathLength={1}
          fill="none"
          className="tracar stroke-acento"
          strokeWidth={1.5}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {pontos.map((p, i) =>
        p.ok ? null : (
          <line
            key={p.t}
            x1={i * passo}
            x2={i * passo}
            y1={2}
            y2={A - 2}
            className="stroke-falha"
            strokeWidth={1.5}
          />
        ),
      )}
      {/* último teste: ponto com eco, mostra que está vivo */}
      {ultimo !== null && valores[ultimo] !== null && (
        <g>
          <circle
            cx={ultimo * passo}
            cy={y(valores[ultimo]!)}
            r={2.5}
            className="eco fill-acento"
          />
          <circle cx={ultimo * passo} cy={y(valores[ultimo]!)} r={2.5} className="fill-acento" />
        </g>
      )}
    </svg>
  );
}

function Numero({
  rotulo,
  valor,
  humor,
}: {
  rotulo: string;
  valor: string;
  humor?: { nivel: NivelLatencia; rotulo: string };
}) {
  return (
    <div className="min-w-16 text-right">
      <dt className="text-xs text-texto-3">{rotulo}</dt>
      <dd className="mt-0.5 flex items-center justify-end gap-1.5 font-mono text-sm tabular-nums text-texto">
        {humor && <IconeLatencia nivel={humor.nivel} rotulo={humor.rotulo} />}
        <span key={valor} className="trocar">
          {valor}
        </span>
      </dd>
    </div>
  );
}

export function LinhaServico({ servico }: { servico: Servico }) {
  const estado = estadoDe(servico);
  const enderecoCurto = servico.url.replace(/^https?:\/\//, "").replace(/\/$/, "");

  return (
    <li className="group/linha px-5 py-6 transition-colors hover:bg-white/[0.015] sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 items-center gap-3.5">
          {/* favicon real com o ponto de estado no canto */}
          <span className="relative shrink-0 transition-transform duration-300 group-hover/linha:-rotate-6">
            <Favicon url={servico.url} />
            <span className="absolute -right-1 -bottom-1 grid place-items-center rounded-full bg-superficie p-[3px]">
              <PontoEstado estado={estado} />
            </span>
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h3 className="font-medium tracking-[-0.01em]">{servico.nome}</h3>
              <span className="sr-only">: {textoDoEstado[estado]}</span>
              {estado === "falha" && (
                <span className="rounded-sm bg-falha/15 px-1.5 py-0.5 font-mono text-[11px] text-falha">
                  fora do ar
                </span>
              )}
            </div>
            <a
              href={servico.url}
              target="_blank"
              rel="noreferrer"
              className="mt-0.5 block max-w-64 truncate font-mono text-xs text-texto-3 transition-colors hover:text-texto-2 sm:max-w-96"
            >
              {enderecoCurto}
            </a>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="hidden md:block">
            <Sparkline pontos={servico.recentes} />
          </div>
          <dl className="flex gap-5">
            <Numero
              rotulo="agora"
              valor={ms(servico.latencia_agora)}
              humor={
                servico.ok_agora === null
                  ? undefined
                  : humorDaLatencia(servico.ok_agora ? servico.latencia_agora : null)
              }
            />
            <Numero rotulo="média 24 h" valor={ms(servico.latencia_media_24h)} />
            <Numero rotulo="uptime 30 d" valor={porcento(servico.uptime_30d)} />
          </dl>
        </div>
      </div>

      <BarrasDias dias={servico.dias} />
      <div className="mt-2 flex justify-between font-mono text-[11px] text-texto-3">
        <span className="hidden sm:inline">90 dias atrás</span>
        <span className="sm:hidden">30 dias atrás</span>
        <span>hoje</span>
      </div>
    </li>
  );
}
