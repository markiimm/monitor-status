import dns from "node:dns/promises";
import net from "node:net";

// Faixas que nunca devem ser acessadas a partir de um link enviado por visitante:
// redes internas, loopback, link-local (inclui metadados da nuvem) e reservadas.
const bloqueados = new net.BlockList();
for (const [rede, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
] as const)
  bloqueados.addSubnet(rede, bits, "ipv4");
for (const [rede, bits] of [
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96], // NAT64: embute um IPv4 qualquer
  ["2002::", 16], // 6to4: idem
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const)
  bloqueados.addSubnet(rede, bits, "ipv6");

// IPv4 escrito como IPv6 (::ffff:127.0.0.1 ou ::ffff:7f00:1) também cai nas regras de IPv4
export function ipPrivado(ip: string): boolean {
  const versao = net.isIP(ip);
  if (versao === 0) return true; // o que não é um IP válido não passa
  return bloqueados.check(ip, versao === 6 ? "ipv6" : "ipv4");
}

// Só http(s) em portas padrão e só endereços públicos. Devolve o motivo do bloqueio ou null.
export async function validar(url: URL): Promise<string | null> {
  if (url.protocol !== "http:" && url.protocol !== "https:")
    return "Use um endereço http ou https.";
  if (url.port && url.port !== "80" && url.port !== "443") return "Só testo as portas 80 e 443.";
  if (url.username || url.password) return "Tire o usuário e a senha do endereço.";
  const host = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (host === "localhost" || /\.(localhost|local|internal)$/.test(host))
    return "Esse endereço é de rede interna.";
  const enderecos = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  if (enderecos.some((e) => ipPrivado(e.address))) return "Esse endereço é de rede interna.";
  return null;
}
