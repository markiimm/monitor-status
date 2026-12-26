import dns from "node:dns/promises";
import net from "node:net";
import tls from "node:tls";
import { NextRequest, NextResponse } from "next/server";

// Teste avulso de um site informado pelo visitante. Nada é salvo.
export const runtime = "nodejs";
export const preferredRegion = "gru1"; // São Paulo, igual ao monitor
export const dynamic = "force-dynamic";

const LIMITE_MS = 10000;
const MAX_SALTOS = 5;
const POR_MINUTO = 8;

export type Salto = { url: string; status: number; ms: number };
export type ResultadoTeste =
  | {
      ok: true;
      no_ar: boolean;
      url_final: string;
      status: number;
      ms: number;
      saltos: Salto[];
      ssl: { dias: number; emissor: string | null } | null;
    }
  | {
      ok: false;
      erro: string;
      tipo: "invalido" | "bloqueado" | "dns" | "tempo" | "conexao" | "ssl" | "limite";
    };

// Limite simples por IP (memória da instância; suficiente para um projeto de portfólio)
const acessos = new Map<string, number[]>();
function passouDoLimite(ip: string) {
  const agora = Date.now();
  const recentes = (acessos.get(ip) ?? []).filter((t) => agora - t < 60000);
  recentes.push(agora);
  acessos.set(ip, recentes);
  if (acessos.size > 5000) acessos.clear();
  return recentes.length > POR_MINUTO;
}

function ipPrivado(ip: string): boolean {
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v.startsWith("::ffff:")) return ipPrivado(v.slice(7));
    return (
      v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80")
    );
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224
  );
}

// Só http(s) em portas padrão e só endereços públicos (evita usar o teste para sondar redes internas)
async function validar(url: URL): Promise<string | null> {
  if (url.protocol !== "http:" && url.protocol !== "https:")
    return "Use um endereço http ou https.";
  if (url.port && url.port !== "80" && url.port !== "443") return "Só testo as portas 80 e 443.";
  if (url.username || url.password) return "Tire o usuário e a senha do endereço.";
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal"))
    return "Esse endereço é de rede interna.";
  const enderecos = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  if (enderecos.some((e) => ipPrivado(e.address))) return "Esse endereço é de rede interna.";
  return null;
}

function certificado(host: string): Promise<{ dias: number; emissor: string | null } | null> {
  return new Promise((resolve) => {
    const socket = tls.connect({ host, port: 443, servername: host, timeout: 5000 }, () => {
      const cert = socket.getPeerCertificate();
      socket.end();
      if (!cert?.valid_to) return resolve(null);
      const dias = Math.floor((new Date(cert.valid_to).getTime() - Date.now()) / 86400000);
      const emissor = cert.issuer?.O;
      resolve({ dias, emissor: (Array.isArray(emissor) ? emissor[0] : emissor) ?? null });
    });
    socket.on("error", () => resolve(null));
    socket.on("timeout", () => {
      socket.destroy();
      resolve(null);
    });
  });
}

function responder(r: ResultadoTeste, status = 200) {
  return NextResponse.json(r, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  if (passouDoLimite(ip))
    return responder(
      { ok: false, tipo: "limite", erro: "Calma! Espere um minuto e teste de novo." },
      429,
    );

  let url: URL;
  try {
    const { url: bruto } = (await req.json()) as { url?: string };
    const texto = String(bruto ?? "").trim();
    url = new URL(/^https?:\/\//i.test(texto) ? texto : `https://${texto}`);
    if (!url.hostname.includes(".") && !net.isIP(url.hostname)) throw new Error();
  } catch {
    return responder(
      { ok: false, tipo: "invalido", erro: "Esse link não parece um endereço de site." },
      400,
    );
  }

  const inicio = performance.now();
  const saltos: Salto[] = [];
  const ssl = url.protocol === "https:" ? certificado(url.hostname) : Promise.resolve(null);

  try {
    let atual = url;
    for (let i = 0; i <= MAX_SALTOS; i++) {
      const problema = await validar(atual);
      if (problema) return responder({ ok: false, tipo: "bloqueado", erro: problema }, 400);

      const restante = LIMITE_MS - (performance.now() - inicio);
      const t0 = performance.now();
      const resposta = await fetch(atual, {
        redirect: "manual",
        signal: AbortSignal.timeout(Math.max(500, Math.round(restante))),
        headers: { "User-Agent": "monitor-status/1.0 (+teste avulso)" },
        cache: "no-store",
      });
      const ms = Math.round(performance.now() - t0);
      await resposta.body?.cancel();
      saltos.push({ url: atual.toString(), status: resposta.status, ms });

      const destino = resposta.headers.get("location");
      if (resposta.status >= 300 && resposta.status < 400 && destino && i < MAX_SALTOS) {
        atual = new URL(destino, atual);
        continue;
      }

      const final = saltos[saltos.length - 1];
      const certFinal =
        atual.hostname === url.hostname && url.protocol === "https:"
          ? await ssl
          : atual.protocol === "https:"
            ? await certificado(atual.hostname)
            : null;
      return responder({
        ok: true,
        no_ar: final.status >= 200 && final.status < 400,
        url_final: atual.toString(),
        status: final.status,
        ms: saltos.reduce((soma, s) => soma + s.ms, 0),
        saltos,
        ssl: certFinal,
      });
    }
    return responder({ ok: false, tipo: "conexao", erro: "Redirecionou vezes demais." });
  } catch (e) {
    const erro = e as { name?: string; code?: string; cause?: { code?: string } };
    const codigo = erro.code ?? erro.cause?.code;
    if (erro.name === "TimeoutError")
      return responder({ ok: false, tipo: "tempo", erro: "Não respondeu em 10 segundos." });
    if (codigo === "ENOTFOUND" || codigo === "EAI_AGAIN")
      return responder({
        ok: false,
        tipo: "dns",
        erro: "Esse domínio não existe (ou o DNS não respondeu).",
      });
    if (codigo && /CERT|SSL|TLS|SELF_SIGNED|UNABLE_TO_VERIFY/.test(codigo))
      return responder({ ok: false, tipo: "ssl", erro: "O certificado SSL é inválido ou venceu." });
    if (codigo === "ECONNREFUSED")
      return responder({ ok: false, tipo: "conexao", erro: "O servidor recusou a conexão." });
    return responder({ ok: false, tipo: "conexao", erro: "Não consegui conectar nesse endereço." });
  }
}
