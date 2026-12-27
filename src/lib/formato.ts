const FUSO = "America/Sao_Paulo";

export function porcento(valor: number | null): string {
  if (valor === null) return "—";
  if (valor === 100) return "100%";
  return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}

export function ms(valor: number | null): string {
  if (valor === null) return "—";
  return `${Math.round(valor).toLocaleString("pt-BR")} ms`;
}

export function inteiro(valor: number): string {
  return valor.toLocaleString("pt-BR");
}

// "AAAA-MM-DD" no fuso de São Paulo (bate com o agrupamento feito no banco)
export function diaIso(data: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(data);
}

export function dataCurta(iso: string): string {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

export function dataHora(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function duracao(inicio: string, fim: string | null): string {
  const fimMs = fim ? new Date(fim).getTime() : Date.now();
  const min = Math.max(1, Math.round((fimMs - new Date(inicio).getTime()) / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h} h ${min % 60} min`;
}

// Últimos N dias, do mais antigo para hoje
export function ultimosDias(n: number): string[] {
  const hoje = new Date();
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(hoje.getTime() - (n - 1 - i) * 86400000);
    return diaIso(d);
  });
}

export type NivelLatencia = "rapido" | "normal" | "lento" | "sem";

// "Humor" do tempo de resposta (o ícone de cada nível fica em components/Icones.tsx)
export function humorDaLatencia(valor: number | null): { nivel: NivelLatencia; rotulo: string } {
  if (valor === null) return { nivel: "sem", rotulo: "sem resposta" };
  if (valor < 300) return { nivel: "rapido", rotulo: "rápido" };
  if (valor < 1000) return { nivel: "normal", rotulo: "normal" };
  return { nivel: "lento", rotulo: "lento" };
}

export function horaEmSaoPaulo(): number {
  return Number(
    new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hourCycle: "h23", timeZone: FUSO }).format(
      new Date(),
    ),
  );
}
