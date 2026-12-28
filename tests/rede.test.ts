import { beforeEach, describe, expect, it, vi } from "vitest";

const lookup = vi.hoisted(() => vi.fn());
vi.mock("node:dns/promises", () => ({ default: { lookup } }));

import { ipPrivado, validar } from "@/lib/rede";

beforeEach(() => {
  lookup.mockReset().mockResolvedValue([{ address: "93.184.215.14" }]);
});

describe("ipPrivado", () => {
  it.each([
    "10.0.0.1",
    "127.0.0.1",
    "169.254.169.254",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "100.64.0.1",
    "0.0.0.0",
    "255.255.255.255",
    "::1",
    "fd00::1",
    "fe80::1",
    "febf::1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "::ffff:a9fe:a9fe",
    "nao-e-ip",
  ])("bloqueia %s", (ip) => expect(ipPrivado(ip)).toBe(true));

  it.each(["8.8.8.8", "172.15.0.1", "172.32.0.1", "100.128.0.1", "2606:4700::1111", "::ffff:8.8.8.8"])(
    "libera %s",
    (ip) => expect(ipPrivado(ip)).toBe(false),
  );
});

describe("validar", () => {
  it("aceita um site público", async () => {
    expect(await validar(new URL("https://exemplo.com.br"))).toBeNull();
  });

  it.each([
    "ftp://exemplo.com",
    "https://exemplo.com:8080",
    "https://usuario:senha@exemplo.com",
    "http://localhost",
    "http://app.localhost",
    "http://banco.internal.",
    "http://2130706433", // 127.0.0.1 em decimal
    "http://[::ffff:127.0.0.1]",
  ])("recusa %s", async (url) => {
    expect(await validar(new URL(url))).toEqual(expect.any(String));
  });

  it("recusa domínio público que aponta para rede interna", async () => {
    lookup.mockResolvedValue([{ address: "93.184.215.14" }, { address: "10.0.0.5" }]);
    expect(await validar(new URL("https://armadilha.com"))).toMatch(/rede interna/);
  });
});
