import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { diaIso, duracao, humorDaLatencia, ms, porcento, ultimosDias } from "@/lib/formato";
import { estadoDe, type Servico } from "@/lib/painel";

describe("formato", () => {
  beforeEach(() => void vi.useFakeTimers({ now: new Date("2026-12-27T01:30:00Z") }));
  afterEach(() => void vi.useRealTimers());

  it("usa o dia de São Paulo, não o de UTC", () => {
    expect(diaIso(new Date())).toBe("2026-12-26");
    expect(ultimosDias(3)).toEqual(["2026-12-24", "2026-12-25", "2026-12-26"]);
  });

  it("formata porcentagem e latência em português", () => {
    expect([porcento(null), porcento(100), porcento(99.87)]).toEqual(["—", "100%", "99,87%"]);
    expect([ms(null), ms(1234.4)]).toEqual(["—", "1.234 ms"]);
  });

  it("calcula a duração de incidentes fechados e abertos", () => {
    expect(duracao("2026-12-27T00:00:00Z", "2026-12-27T00:00:10Z")).toBe("1 min");
    expect(duracao("2026-12-27T00:00:00Z", null)).toBe("1 h 30 min");
  });

  it("classifica a latência nos limites", () => {
    expect([null, 299, 300, 1000].map((v) => humorDaLatencia(v).nivel)).toEqual([
      "sem",
      "rapido",
      "normal",
      "lento",
    ]);
  });
});

describe("estadoDe", () => {
  const servico = (s: Partial<Servico>) => estadoDe(s as Servico);
  it("incidente aberto vale mais que a última resposta", () => {
    expect(servico({ ok_agora: null })).toBe("sem-dados");
    expect(servico({ ok_agora: true, incidente_aberto: null })).toBe("ok");
    expect(servico({ ok_agora: true, incidente_aberto: true })).toBe("falha");
    expect(servico({ ok_agora: false, incidente_aberto: false })).toBe("falha");
  });
});
