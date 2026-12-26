export type Dia = { dia: string; total: number; uptime: number };
export type Ponto = { t: string; ms: number | null; ok: boolean };

export type Servico = {
  slug: string;
  nome: string;
  url: string;
  grupo: string;
  ordem: number;
  ok_agora: boolean | null;
  latencia_agora: number | null;
  ultima_verificacao: string | null;
  incidente_aberto: boolean | null;
  uptime_24h: number | null;
  uptime_30d: number | null;
  uptime_90d: number | null;
  latencia_media_24h: number | null;
  latencia_p95_24h: number | null;
  dias: Dia[];
  recentes: Ponto[];
};

export type Incidente = {
  servico: string;
  inicio: string;
  fim: string | null;
  causa: string | null;
};

export type Painel = {
  atualizado_em: string | null;
  servicos: Servico[];
  incidentes: Incidente[];
  total_verificacoes: number;
};

// Lê tudo de uma vez pela função pública monitor_painel (RPC do Supabase).
export async function buscarPainel(): Promise<Painel | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !chave) throw new Error("Faltam as variáveis do Supabase no .env.local");

  try {
    const resposta = await fetch(`${url}/rest/v1/rpc/monitor_painel`, {
      method: "POST",
      headers: { apikey: chave, "Content-Type": "application/json" },
      body: "{}",
      next: { revalidate: 5 },
    });
    if (!resposta.ok) return null;
    return (await resposta.json()) as Painel;
  } catch {
    return null;
  }
}

export type Estado = "ok" | "falha" | "sem-dados";

export function estadoDe(s: Servico): Estado {
  if (s.ok_agora === null) return "sem-dados";
  if (s.incidente_aberto || !s.ok_agora) return "falha";
  return "ok";
}
