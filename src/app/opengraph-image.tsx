// Imagem de prévia (Open Graph) gerada com os dados ao vivo do monitor.
// Aparece quando o link é colado no LinkedIn, WhatsApp, Discord etc.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { site } from "@/data/site";
import { buscarPainel, estadoDe, type Ponto } from "@/lib/painel";

export const runtime = "nodejs";
export const revalidate = 60;
export const alt = "Plantão: status ao vivo dos meus serviços, com uptime e latência";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const cor = {
  fundo: "#08090c",
  superficie: "#111317",
  superficie2: "#1a1c22",
  linha: "rgba(255,255,255,0.08)",
  texto: "#eef0f4",
  texto2: "#9aa0ad",
  texto3: "#6b7080",
  acento: "#3dd68c",
  falha: "#f0364b",
  aviso: "#f5c518",
};

function media(v: (number | null)[]) {
  const n = v.filter((x): x is number => x !== null);
  return n.length ? n.reduce((a, b) => a + b, 0) / n.length : null;
}

function porcento(v: number | null) {
  if (v === null) return "—";
  const p = v * 100;
  return `${p >= 99.995 ? "100" : p.toFixed(2).replace(".", ",")}%`;
}

// Mini gráfico de latência dos últimos testes
function Linha({ pontos, falha }: { pontos: Ponto[]; falha: boolean }) {
  const ultimos = pontos.slice(-40);
  const w = 150;
  const h = 30;
  const valores = ultimos.map((p) => p.ms).filter((x): x is number => x !== null);
  if (valores.length < 2) return <div style={{ display: "flex", width: w, height: h }} />;
  const max = Math.max(...valores);
  const min = Math.min(...valores);
  const passo = w / Math.max(ultimos.length - 1, 1);
  const y = (ms: number) => h - 3 - ((ms - min) / Math.max(max - min, 1)) * (h - 6);
  const d = ultimos
    .map((p, i) => (p.ms === null ? null : `${i * passo},${y(p.ms).toFixed(1)}`))
    .filter(Boolean)
    .join(" L ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <path
        d={`M ${d}`}
        fill="none"
        stroke={falha ? cor.falha : cor.acento}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default async function ImagemOg() {
  const [semibold, regular, mono, painel] = await Promise.all([
    readFile(join(process.cwd(), "assets/fontes/Geist-SemiBold.ttf")),
    readFile(join(process.cwd(), "assets/fontes/Geist-Regular.ttf")),
    readFile(join(process.cwd(), "assets/fontes/GeistMono-Regular.ttf")),
    buscarPainel(),
  ]);

  const servicos = painel?.servicos ?? [];
  const noAr = servicos.filter((s) => estadoDe(s) === "ok").length;
  const tudoOk = servicos.length > 0 && noAr === servicos.length;
  const uptime = media(servicos.map((s) => s.uptime_24h));
  const latencia = media(servicos.map((s) => s.latencia_media_24h));
  const total = painel?.total_verificacoes ?? 0;
  const destaque = tudoOk ? cor.acento : cor.falha;
  const hora = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: cor.fundo,
        color: cor.texto,
        fontFamily: "Geist",
        padding: "56px 64px",
        // brilho suave do acento no canto, como uma luz de painel
        backgroundImage: `radial-gradient(circle at 0% 0%, ${tudoOk ? "rgba(61,214,140,0.14)" : "rgba(240,54,75,0.16)"}, transparent 55%)`,
      }}
    >
      {/* Coluna da esquerda: estado geral */}
      <div style={{ display: "flex", flexDirection: "column", width: 560, paddingRight: 40 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            fontFamily: "Geist Mono",
            fontSize: 22,
            color: cor.texto2,
          }}
        >
          <div
            style={{
              display: "flex",
              width: 14,
              height: 14,
              borderRadius: 999,
              background: destaque,
              boxShadow: `0 0 0 6px ${tudoOk ? "rgba(61,214,140,0.18)" : "rgba(240,54,75,0.2)"}`,
              marginRight: 18,
            }}
          />
          {site.nome} · status ao vivo
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: 44,
            fontSize: 60,
            fontWeight: 600,
            letterSpacing: "-0.035em",
            lineHeight: 1.02,
          }}
        >
          <span>{tudoOk ? "Tudo no ar." : `${servicos.length - noAr} fora do ar.`}</span>
          <span style={{ color: cor.texto3 }}>
            {noAr} de {servicos.length} serviços ok
          </span>
        </div>

        <div style={{ display: "flex", marginTop: "auto", gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 20, color: cor.texto3 }}>uptime 24 h</span>
            <span
              style={{
                fontFamily: "Geist Mono",
                fontSize: 52,
                color: destaque,
                marginTop: 4,
                letterSpacing: "-0.03em",
              }}
            >
              {porcento(uptime)}
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 20, color: cor.texto3 }}>latência média</span>
            <span
              style={{
                fontFamily: "Geist Mono",
                fontSize: 52,
                marginTop: 4,
                letterSpacing: "-0.03em",
              }}
            >
              {latencia === null ? "—" : `${Math.round(latencia)} ms`}
            </span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            marginTop: 30,
            fontFamily: "Geist Mono",
            fontSize: 18,
            color: cor.texto3,
          }}
        >
          {total.toLocaleString("pt-BR")} testes · 1 por minuto · {hora} em SP
        </div>
      </div>

      {/* Coluna da direita: lista de serviços */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
          background: cor.superficie,
          border: `1px solid ${cor.linha}`,
          borderRadius: 16,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            padding: "18px 24px",
            borderBottom: `1px solid ${cor.linha}`,
            fontFamily: "Geist Mono",
            fontSize: 17,
            color: cor.texto3,
          }}
        >
          <span>serviço</span>
          <span>agora</span>
        </div>
        {servicos.slice(0, 6).map((s, i) => {
          const falha = estadoDe(s) === "falha";
          return (
            <div
              key={s.slug}
              style={{
                display: "flex",
                alignItems: "center",
                flex: 1,
                padding: "0 24px",
                borderTop: i === 0 ? "none" : `1px solid ${cor.linha}`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  width: 11,
                  height: 11,
                  borderRadius: 999,
                  background: falha ? cor.falha : cor.acento,
                  marginRight: 16,
                }}
              />
              <span style={{ display: "flex", fontSize: 25, fontWeight: 600, width: 170 }}>
                {s.nome.replace(" Performance", "")}
              </span>
              <Linha pontos={s.recentes} falha={falha} />
              <span
                style={{
                  display: "flex",
                  marginLeft: "auto",
                  fontFamily: "Geist Mono",
                  fontSize: 22,
                  color: falha ? cor.falha : cor.texto2,
                }}
              >
                {s.ok_agora === false || s.latencia_agora === null
                  ? "falhou"
                  : `${s.latencia_agora} ms`}
              </span>
            </div>
          );
        })}
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Geist", data: semibold, weight: 600, style: "normal" },
        { name: "Geist", data: regular, weight: 400, style: "normal" },
        { name: "Geist Mono", data: mono, weight: 400, style: "normal" },
      ],
    },
  );
}
