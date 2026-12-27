// Grava o site navegando (screencast do CDP) e anota o horário de cada evento para sincronizar o som.
import puppeteer from "puppeteer-core";
import { mkdirSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";

const BASE = process.argv[2] ?? "http://localhost:3004";
const SAIDA = process.argv[3];
const FONTES = process.argv[4];
const quadros = join(SAIDA, "quadros");
rmSync(quadros, { recursive: true, force: true });
mkdirSync(quadros, { recursive: true });

const sono = (ms) => new Promise((r) => setTimeout(r, ms));
const eventos = [];
const marca = (tipo, extra = {}) => eventos.push({ t: Date.now(), tipo, ...extra });

const navegador = await puppeteer.launch({
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: "new",
  defaultViewport: null,
  args: ["--hide-scrollbars", "--force-color-profile=srgb", "--force-device-scale-factor=1.5", "--window-size=1304,812"],
});
const pagina = (await navegador.pages())[0];
await pagina.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "dark" }]);

// Cursor falso (headless não desenha o cursor) + observador dos eventos visuais
await pagina.evaluateOnNewDocument(() => {
  window.__eventos = [];
  const registrar = (tipo, el) => {
    const r = el.getBoundingClientRect();
    const visivel = r.bottom > 0 && r.top < innerHeight;
    window.__eventos.push({ t: Date.now(), tipo, visivel });
  };
  document.addEventListener("DOMContentLoaded", () => {
    const c = document.createElement("div");
    c.id = "__cursor";
    c.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24"><path d="M4 2.5 L4 19 L8.6 14.8 L11.6 21.5 L14.4 20.3 L11.4 13.7 L17.6 13.7 Z" fill="#eef0f4" stroke="#08090c" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
    Object.assign(c.style, {
      position: "fixed", left: "0", top: "0", zIndex: "2147483647", pointerEvents: "none",
      transform: "translate(-100px,-100px)", filter: "drop-shadow(0 2px 4px rgba(0,0,0,.5))",
    });
    document.body.appendChild(c);
    addEventListener("mousemove", (e) => {
      c.style.transform = `translate(${e.clientX - 4}px, ${e.clientY - 3}px)`;
    }, true);
    addEventListener("mousedown", (e) => {
      const o = document.createElement("div");
      Object.assign(o.style, {
        position: "fixed", left: `${e.clientX - 14}px`, top: `${e.clientY - 14}px`, width: "28px", height: "28px",
        borderRadius: "999px", border: "2px solid #3dd68c", zIndex: "2147483646", pointerEvents: "none",
        transition: "transform .45s cubic-bezier(.2,.8,.2,1), opacity .45s", opacity: "0.9",
      });
      document.body.appendChild(o);
      requestAnimationFrame(() => { o.style.transform = "scale(1.8)"; o.style.opacity = "0"; });
      setTimeout(() => o.remove(), 500);
    }, true);

    new MutationObserver((mudancas) => {
      for (const m of mudancas)
        for (const n of m.addedNodes) {
          if (!(n instanceof HTMLElement)) continue;
          // resultado de uma linha do console (ms + ícone)
          if (n.matches("li.linha-console span.linha-console")) registrar("linha", n);
          // resultado do teste avulso
          if (n.matches("[aria-live] > .entrar")) registrar("resultado", n);
        }
    }).observe(document.body, { childList: true, subtree: true });
  });
});

// Movimento de mouse suave (easing), em tempo real
let mx = 1100, my = 640;
async function mover(x, y, ms = 600) {
  const x0 = mx, y0 = my, passos = Math.max(6, Math.round(ms / 28));
  for (let i = 1; i <= passos; i++) {
    const p = i / passos, e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    await pagina.mouse.move(x0 + (x - x0) * e, y0 + (y - y0) * e);
    await sono(16);
  }
  mx = x; my = y;
}
async function rolar(alvoY, ms) {
  marca("rolagem", { ms });
  await pagina.evaluate((alvoY, ms) => new Promise((ok) => {
    const y0 = scrollY, ini = performance.now();
    const passo = (agora) => {
      const p = Math.min(1, (agora - ini) / ms);
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      scrollTo(0, y0 + (alvoY - y0) * e);
      p < 1 ? requestAnimationFrame(passo) : ok();
    };
    requestAnimationFrame(passo);
  }), alvoY, ms);
}
const topoDe = (sel, folga) =>
  pagina.$eval(sel, (el, folga) => el.getBoundingClientRect().top + scrollY - folga, folga);
const centroDe = (sel) =>
  pagina.$eval(sel, (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });

// Aquecimento: carrega uma vez para o cache (fontes, favicons)
await pagina.goto(BASE, { waitUntil: "networkidle2" });
await sono(2700);

// Grava
const cdp = await pagina.createCDPSession();
const marcasQuadro = [];
let n = 0;
cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
  const nome = `${String(n++).padStart(5, "0")}.jpg`;
  writeFileSync(join(quadros, nome), Buffer.from(data, "base64"));
  marcasQuadro.push({ nome, t: metadata.timestamp * 1000 });
  cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080 });

const recarga = pagina.goto(BASE, { waitUntil: "domcontentloaded" });
await recarga;
const t0 = Date.now();
marca("inicio");
await mover(1100, 640, 10);

// 1) Topo: título entrando, números contando, console digitando
await sono(700);
await mover(980, 470, 900);
await sono(2700);

// 2) Desce para os serviços
const yServicos = await topoDe("main section.revelar", 96);
await rolar(yServicos, 1300);
await mover(760, 330, 500);
await sono(1100);

// 3) Vai para o teste do seu site
const yTeste = await topoDe("#teste", 150);
await rolar(yTeste, 1100);
await sono(80);
const [ix, iy] = await centroDe("#url-teste");
await mover(ix - 180, iy, 500);
marca("clique");
await pagina.mouse.down(); await pagina.mouse.up();
await sono(100);
for (const ch of "tailor-dun-two.vercel.app") {
  marca("tecla");
  await pagina.keyboard.type(ch);
  await sono(8 + Math.random() * 14);
}
await sono(120);
const [bx, by] = await centroDe("form button[type=submit]");
await mover(bx, by, 380);
marca("clique");
await pagina.mouse.down(); await pagina.mouse.up();
await pagina.waitForSelector("[aria-live] > .entrar", { timeout: 15000 });
await sono(2000);
marca("fim");

await cdp.send("Page.stopScreencast");
const doNavegador = await pagina.evaluate(() => window.__eventos);
await sono(300);

// Cartão final, renderizado com as mesmas fontes
const b64 = (f) => readFileSync(join(FONTES, f)).toString("base64");
await pagina.setContent(`<!doctype html><html><head><style>
@font-face{font-family:G;src:url(data:font/ttf;base64,${b64("Geist-SemiBold.ttf")});font-weight:600}
@font-face{font-family:G;src:url(data:font/ttf;base64,${b64("Geist-Regular.ttf")});font-weight:400}
@font-face{font-family:M;src:url(data:font/ttf;base64,${b64("GeistMono-Regular.ttf")})}
html,body{margin:0;height:100%;background:#08090c;color:#eef0f4;font-family:G}
body{display:flex;flex-direction:column;align-items:center;justify-content:center;
background:radial-gradient(circle at 50% 42%,rgba(61,214,140,.12),transparent 55%) #08090c}
.marca{font-family:M;font-size:22px;color:#9aa0ad;display:flex;align-items:center;gap:14px}
.ponto{width:12px;height:12px;border-radius:99px;background:#3dd68c;box-shadow:0 0 0 7px rgba(61,214,140,.18)}
h1{font-size:64px;font-weight:600;letter-spacing:-.035em;margin:28px 0 0}
.url{margin-top:22px;font-family:M;font-size:26px;color:#3dd68c}
.pe{margin-top:44px;font-family:M;font-size:16px;color:#6b7080}
</style></head><body>
<div class="marca"><span class="ponto"></span>plantão · status ao vivo</div>
<h1>E o seu site, tá no ar?</h1>
<div class="url">monitor-status-seven.vercel.app</div>
<div class="pe">pg_cron · Postgres · Next.js · Vercel</div>
</body></html>`);
await sono(300);
await pagina.screenshot({ path: join(SAIDA, "final.png") });
await navegador.close();

const rel = (t) => (t - t0) / 1000;
writeFileSync(
  join(SAIDA, "linha-do-tempo.json"),
  JSON.stringify(
    {
      quadros: marcasQuadro.map((q) => ({ nome: q.nome, t: rel(q.t) })),
      eventos: [...eventos, ...doNavegador].map((e) => ({ ...e, t: rel(e.t) })).sort((a, b) => a.t - b.t),
    },
    null,
    1,
  ),
);
console.log("quadros:", marcasQuadro.length, "duração:", rel(eventos.at(-1).t).toFixed(2), "s");
