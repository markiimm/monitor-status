import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { lookup, connect } = vi.hoisted(() => ({ lookup: vi.fn(), connect: vi.fn() }));
vi.mock("node:dns/promises", () => ({ default: { lookup } }));
vi.mock("node:tls", () => ({ default: { connect } }));

import { POST } from "@/app/api/testar/route";

const buscar = vi.fn();
let visitante = 0;

function testar(url: string, ip = `203.0.113.${++visitante}`) {
  return POST(
    new NextRequest("http://monitor.test/api/testar", {
      method: "POST",
      headers: { "x-forwarded-for": ip },
      body: JSON.stringify({ url }),
    }),
  );
}
const redirecionar = (para: string) => new Response(null, { status: 302, headers: { location: para } });

beforeEach(() => {
  lookup.mockReset().mockResolvedValue([{ address: "93.184.215.14" }]);
  // Certificado: simula falha de leitura (o resultado vira null)
  connect.mockReset().mockImplementation(() => ({
    on: (evento: string, avisar: () => void) => evento === "error" && queueMicrotask(avisar),
  }));
  buscar.mockReset().mockResolvedValue(new Response("ok"));
  vi.stubGlobal("fetch", buscar);
});
afterEach(() => vi.unstubAllGlobals());

describe("teste avulso", () => {
  it("completa o https e informa que o site está no ar", async () => {
    const r = await (await testar("exemplo.com")).json();
    expect(r).toMatchObject({ ok: true, no_ar: true, status: 200, url_final: "https://exemplo.com/" });
  });

  it("mostra erro 500 como fora do ar", async () => {
    buscar.mockResolvedValue(new Response(null, { status: 500 }));
    expect(await (await testar("exemplo.com")).json()).toMatchObject({ ok: true, no_ar: false });
  });

  it("segue redirecionamento e registra os saltos", async () => {
    buscar.mockResolvedValueOnce(redirecionar("https://www.exemplo.com/"));
    const r = await (await testar("exemplo.com")).json();
    expect(r.url_final).toBe("https://www.exemplo.com/");
    expect(r.saltos).toHaveLength(2);
  });

  it.each(["http://127.0.0.1/", "http://169.254.169.254/latest", "http://[::ffff:127.0.0.1]/"])(
    "não segue redirecionamento para %s",
    async (interno) => {
      buscar.mockResolvedValueOnce(redirecionar(interno));
      expect(await (await testar("exemplo.com")).json()).toMatchObject({ ok: false, tipo: "bloqueado" });
      expect(buscar).toHaveBeenCalledTimes(1);
    },
  );

  it("não abre conexão nenhuma com endereço interno", async () => {
    const resposta = await testar("https://192.168.0.1");
    expect(resposta.status).toBe(400);
    expect(buscar).not.toHaveBeenCalled();
    expect(connect).not.toHaveBeenCalled();
  });

  it("para em redirecionamento infinito", async () => {
    buscar.mockImplementation(async () => redirecionar("https://exemplo.com/"));
    expect(await (await testar("exemplo.com")).json()).toMatchObject({ ok: false, tipo: "conexao" });
    expect(buscar).toHaveBeenCalledTimes(6);
  });

  it("explica domínio inexistente", async () => {
    lookup.mockRejectedValue(Object.assign(new Error(), { code: "ENOTFOUND" }));
    expect(await (await testar("nao-existe.com")).json()).toMatchObject({ ok: false, tipo: "dns" });
  });

  it("recusa texto que não é endereço", async () => {
    expect((await testar("qualquer coisa")).status).toBe(400);
  });

  it("limita a 8 testes por minuto por visitante", async () => {
    for (let i = 0; i < 8; i++) expect((await testar("exemplo.com", "198.51.100.7")).status).toBe(200);
    expect((await testar("exemplo.com", "198.51.100.7")).status).toBe(429);
  });
});
