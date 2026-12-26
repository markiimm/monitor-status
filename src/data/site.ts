// Textos, frases e links editáveis da página de status.
export const site = {
  nome: "plantão",
  titulo: "Plantão · status dos meus serviços",
  descricao:
    "Monitor de disponibilidade feito com Supabase: cada serviço é testado a cada minuto, a partir de São Paulo. Teste o seu site também.",
  url: "https://monitor-status-seven.vercel.app",
  autor: "markiimm",
  github: "https://github.com/markiimm",
  // Preencha quando o repositório existir, para aparecer o link "Ver o código"
  repositorio: "https://github.com/markiimm/monitor-status" as string | null,
  origem: "São Paulo",
  intervalo: "1 min",
  limite: "10 s",
};

// Título do topo: muda com o estado e com a hora (fuso de São Paulo)
export const frases = {
  tudoOk: {
    madrugada: "Madrugada tranquila, tudo no ar 🌙",
    manha: "Bom dia! Tudo no ar ☀️",
    tarde: "Tudo tranquilo no plantão ☕",
    noite: "Noite calma, tudo no ar 🌆",
  },
  umaFalha: (nome: string) => `${nome} caiu 🚨`,
  variasFalhas: (n: number) => `${n} serviços com problema 🚨`,
  semQuedas: "😌 Nenhuma queda nas últimas 24 h.",
  comQuedas: (n: number) => `😬 ${n} ${n === 1 ? "queda" : "quedas"} nas últimas 24 h.`,
};

export const emojiDoGrupo: Record<string, string> = {
  "Meus sites": "🌐",
  "APIs públicas": "🔌",
};

export const teste = {
  titulo: "E o seu site, tá no ar? 🤔",
  texto:
    "Cole o link e veja em segundos o tempo de resposta, o código HTTP, os redirecionamentos e quanto falta para o certificado SSL vencer.",
  chamada: "🧪 Testar o meu site",
};

export const etapas = [
  {
    emoji: "⏰",
    peca: "pg_cron",
    titulo: "Agenda",
    texto: "Um job dentro do próprio Postgres roda o ciclo de testes a cada minuto.",
  },
  {
    emoji: "🔍",
    peca: "http",
    titulo: "Testa",
    texto:
      "Um GET em cada serviço, com cronômetro e limite de 10 s. Resposta 2xx ou 3xx conta como no ar.",
  },
  {
    emoji: "📝",
    peca: "postgres",
    titulo: "Registra",
    texto:
      "Cada teste vira uma linha. Duas falhas seguidas abrem um incidente, a primeira resposta boa fecha.",
  },
  {
    emoji: "🔔",
    peca: "discord",
    titulo: "Avisa",
    texto: "Um webhook manda alerta quando o serviço cai e quando volta, com o tempo fora do ar.",
  },
];
