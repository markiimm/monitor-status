// Trilha original (sintetizada do zero, sem amostras de terceiros) + efeitos sincronizados com a gravação.
import { readFileSync, writeFileSync } from "node:fs";

const SR = 44100;
const DUR = 15;
const N = SR * DUR;
const L = new Float32Array(N);
const R = new Float32Array(N);
const INICIO = Number(process.argv[2] ?? 0.05); // corte do início da gravação
const FINAL = Number(process.argv[3] ?? 13.17); // começo da transição para o cartão final
const linha = JSON.parse(readFileSync(new URL("./linha-do-tempo.json", import.meta.url)));

const BPM = 120;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
let semente = 7;
const ruido = () => {
  semente = (semente * 16807) % 2147483647;
  return (semente / 2147483647) * 2 - 1;
};

function somar(t0, amostras, ganho = 1, pan = 0) {
  const i0 = Math.round(t0 * SR);
  const gl = ganho * Math.cos(((pan + 1) * Math.PI) / 4);
  const gr = ganho * Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < amostras.length; i++) {
    const k = i0 + i;
    if (k < 0 || k >= N) continue;
    L[k] += amostras[i] * gl;
    R[k] += amostras[i] * gr;
  }
}

// ---------- instrumentos ----------
function pad(notas, dur) {
  const n = Math.round((dur + 0.8) * SR);
  const out = new Float32Array(n);
  let lp = 0;
  for (const nota of notas)
    for (const det of [-0.0025, 0.0025]) {
      const f = hz(nota) * (1 + det);
      let fase = Math.random();
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        fase += f / SR;
        let v = 0;
        for (let h = 1; h <= 5; h++) v += Math.sin(2 * Math.PI * fase * h) / (h * 1.4);
        const env = Math.min(1, t / 0.35) * (t > dur ? Math.exp(-(t - dur) * 5) : 1);
        out[i] += v * env * 0.06;
      }
    }
  // passa-baixa suave para o pad ficar "quente"
  for (let i = 0; i < n; i++) out[i] = lp += (out[i] - lp) * 0.08;
  return out;
}

function baixo(nota, dur) {
  const n = Math.round(dur * SR);
  const out = new Float32Array(n);
  const f = hz(nota);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.005) * Math.exp(-t * 3.2);
    out[i] = (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t)) * env;
  }
  return out;
}

function pluck(nota, dur = 0.35) {
  const n = Math.round(dur * SR);
  const out = new Float32Array(n);
  const f = hz(nota);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.002) * Math.exp(-t * 11);
    out[i] = (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(6 * Math.PI * f * t) * Math.exp(-t * 25)) * env;
  }
  return out;
}

function bumbo() {
  const n = Math.round(0.32 * SR);
  const out = new Float32Array(n);
  let fase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    fase += (45 + 110 * Math.exp(-t * 28)) / SR;
    out[i] = Math.sin(2 * Math.PI * fase) * Math.exp(-t * 9) * (t < 0.003 ? t / 0.003 : 1);
  }
  return out;
}

function palma() {
  const n = Math.round(0.2 * SR);
  const out = new Float32Array(n);
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const x = ruido();
    a += (x - a) * 0.35; // passa-baixa
    b = x - a; // o que sobra é o agudo
    const env = Math.exp(-t * 22) * (1 + 0.6 * Math.exp(-((t - 0.012) ** 2) / 0.00002));
    out[i] = (a * 0.6 + b * 0.5) * env;
  }
  return out;
}

function chimbal(dur = 0.05) {
  const n = Math.round(dur * SR);
  const out = new Float32Array(n);
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const x = ruido();
    out[i] = (x - prev) * Math.exp(-(i / SR) * 70);
    prev = x;
  }
  return out;
}

// ---------- efeitos ----------
function blip(f = 1568) {
  const n = Math.round(0.16 * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    out[i] = (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2 * t)) * Math.exp(-t * 30) * Math.min(1, t / 0.002);
  }
  return out;
}

function tecla() {
  const n = Math.round(0.03 * SR);
  const out = new Float32Array(n);
  let prev = 0;
  const tom = 1800 + Math.random() * 600;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const x = ruido();
    out[i] = ((x - prev) * 0.7 + 0.4 * Math.sin(2 * Math.PI * tom * t)) * Math.exp(-t * 180);
    prev = x;
  }
  return out;
}

function clique() {
  const n = Math.round(0.08 * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    out[i] = Math.sin(2 * Math.PI * (900 - 600 * Math.min(1, t * 40)) * t) * Math.exp(-t * 70) + ruido() * Math.exp(-t * 400) * 0.5;
  }
  return out;
}

function vento(dur) {
  const n = Math.round((dur + 0.3) * SR);
  const out = new Float32Array(n);
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const p = Math.min(1, t / dur);
    const corte = 0.02 + 0.12 * Math.sin(Math.PI * p);
    a += (ruido() - a) * corte;
    b += (a - b) * corte;
    out[i] = b * Math.sin(Math.PI * Math.min(1, t / (dur + 0.3))) * 2.2;
  }
  return out;
}

function sino(nota, dur = 1.6) {
  const n = Math.round(dur * SR);
  const out = new Float32Array(n);
  const f = hz(nota);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    out[i] =
      (Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 3) +
        0.4 * Math.sin(2 * Math.PI * f * 2.76 * t) * Math.exp(-t * 7) +
        0.2 * Math.sin(2 * Math.PI * f * 5.4 * t) * Math.exp(-t * 12)) *
      Math.min(1, t / 0.003);
  }
  return out;
}

// ---------- música ----------
// Lá menor 9 → Fá maj7 → Dó maj7 → Sol 6 (um acorde por compasso)
const acordes = [
  { raiz: 45, pad: [57, 60, 64, 71], arp: [69, 72, 76, 79] },
  { raiz: 41, pad: [53, 57, 60, 64], arp: [65, 69, 72, 76] },
  { raiz: 48, pad: [55, 60, 64, 71], arp: [67, 72, 76, 79] },
  { raiz: 43, pad: [55, 59, 62, 64], arp: [67, 71, 74, 79] },
];
const FIM_BATIDA = FINAL - 0.05; // a bateria para quando entra o cartão final
const MUS = 0.55;

for (let c = 0; c * BAR < DUR; c++) {
  const t = c * BAR;
  const a = acordes[c % 4];
  const ultimo = t + BAR > FIM_BATIDA;
  somar(t, pad(a.pad, ultimo ? DUR - t : BAR), MUS * 0.9, 0);
  if (ultimo) break;
  // baixo: tempo 1, "e" do 2, tempo 3, "e" do 4
  for (const b of [0, 1.5, 2, 3.5]) if (t + b * BEAT < FIM_BATIDA) somar(t + b * BEAT, baixo(a.raiz, 0.45), MUS * 0.32, 0);
  // arpejo em colcheias, com eco
  for (let k = 0; k < 8; k++) {
    const tt = t + k * (BEAT / 2);
    if (tt >= FIM_BATIDA) break;
    const nota = a.arp[[0, 1, 2, 3, 2, 1, 2, 3][k]];
    const pan = k % 2 ? 0.35 : -0.35;
    somar(tt, pluck(nota), MUS * 0.11, pan);
    somar(tt + BEAT * 0.75, pluck(nota), MUS * 0.04, -pan);
  }
  // bateria (entra depois do primeiro compasso de pad e arpejo)
  for (let k = 0; k < 4; k++) {
    const tt = t + k * BEAT;
    if (tt >= FIM_BATIDA) break;
    if (c >= 1 && (k === 0 || k === 2)) somar(tt, bumbo(), MUS * 0.75, 0);
    if (c === 0 && k === 0) somar(tt, bumbo(), MUS * 0.5, 0);
    if (c >= 1 && (k === 1 || k === 3)) somar(tt, palma(), MUS * 0.32, 0.05);
    for (const s of [0, 0.5]) if (c >= 1) somar(tt + s * BEAT, chimbal(s ? 0.07 : 0.04), MUS * (s ? 0.14 : 0.09), 0.25);
  }
}

// Acorde final no cartão: Lá menor com sino
somar(FINAL, bumbo(), MUS * 0.6, 0);
for (const [i, nota] of [81, 84, 88].entries()) somar(FINAL + i * 0.09, sino(nota, 1.8), 0.11, i - 1);

// ---------- efeitos sincronizados ----------
const v = (t) => t - INICIO;
for (const e of linha.eventos) {
  const t = v(e.t);
  if (t < 0 || t > FINAL) continue;
  if (e.tipo === "linha" && e.visivel !== false) somar(t, blip(1568), 0.16, 0.3);
  if (e.tipo === "tecla") somar(t, tecla(), 0.22, -0.1);
  if (e.tipo === "clique") somar(t, clique(), 0.3, 0);
  if (e.tipo === "rolagem") somar(t, vento(e.ms / 1000), 0.18, 0);
  if (e.tipo === "resultado") {
    somar(t, sino(88, 1.2), 0.16, -0.2); // Mi
    somar(t + 0.11, sino(93, 1.4), 0.16, 0.2); // Lá
  }
}

// ---------- mixagem: fade, saturação leve e normalização ----------
let pico = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const fade = Math.min(1, t / 0.15) * Math.min(1, (DUR - t) / 1.0);
  L[i] = Math.tanh(L[i] * 1.1) * fade;
  R[i] = Math.tanh(R[i] * 1.1) * fade;
  pico = Math.max(pico, Math.abs(L[i]), Math.abs(R[i]));
}
const g = 0.89 / pico;
const buf = Buffer.alloc(44 + N * 4);
buf.write("RIFF", 0);
buf.writeUInt32LE(36 + N * 4, 4);
buf.write("WAVEfmt ", 8);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28);
buf.writeUInt16LE(4, 32);
buf.writeUInt16LE(16, 34);
buf.write("data", 36);
buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g)) * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * g)) * 32767), 46 + i * 4);
}
writeFileSync(new URL("./trilha.wav", import.meta.url), buf);
console.log("trilha.wav pronta, pico", pico.toFixed(2));
