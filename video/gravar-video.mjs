// Grava o vídeo de demonstração (sem áudio, com legendas) seguindo o ROTEIRO-VIDEO.md.
// Antes: ambiente do vídeo ligado e LIMPO (video\preparar-ambiente.cmd) e o componente de vídeo
// do Playwright instalado (na pasta frontend: npx.cmd playwright install ffmpeg).
// Uso: node video/gravar-video.mjs [saida.webm]      RITMO=0.3 deixa tudo mais rápido (ensaio)
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const require = createRequire(new URL("../frontend/package.json", import.meta.url));
const { chromium } = require("@playwright/test");

const PROJETO = path.resolve(import.meta.dirname, "..");
const SITE = "http://127.0.0.1:5173", API = "http://127.0.0.1:8080", CAIXA = "http://127.0.0.1:8025";
const REPO = "https://github.com/fabianoheusner3-cell/patio-imoveis";
const SAIDA = path.resolve(process.argv[2] || path.join(PROJETO, "..", "Video-Patio-Imoveis.webm"));
const RITMO = Number(process.env.RITMO || 1);
const FOTOS = process.env.FOTOS || ""; // pasta para capturas de conferência (opcional)
const CONTAS = {
  admin: { email: "admin@example.com", senha: "AdminTeste123!", home: "/admin" },
  corretor: { email: "corretor@example.com", senha: "Corretor123!", home: "/corretor" },
  cliente: { email: "cliente@example.com", senha: "Cliente123!", home: "/cliente", nome: "Cliente Demonstração" },
};
const IMOVEL = "Casa térrea com amplo pátio";
const MENSAGEM_OFERTA = "Gostei muito da casa e gostaria de negociar.";

let page, etapa = "início", ultimoDialogo = "", ultimaAuth = null, mouse = { x: 640, y: 360 }, nFoto = 0;
const estado = { aula: "", legenda: "", sub: "" };
const pausa = (ms) => page.waitForTimeout(Math.max(60, ms * RITMO));
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

// ---------- camada desenhada por cima das páginas: legenda, etiqueta da aula, cursor e balão ----------
function instalarCamada() {
  const montar = () => {
    if (document.getElementById("__legenda")) return;
    const css = document.createElement("style");
    css.textContent = `
#__legenda{position:fixed;left:22px;bottom:18px;max-width:880px;width:max-content;
 background:rgba(15,23,42,.93);color:#fff;font:600 19px/1.4 'Segoe UI',system-ui,sans-serif;padding:11px 22px;
 border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.35);z-index:2147483647;pointer-events:none;text-align:left}
#__legenda small{display:block;font-weight:400;font-size:15px;color:#cbd5e1;margin-top:3px}
#__legenda code,#__balao code{background:rgba(255,255,255,.14);padding:1px 6px;border-radius:5px;font:14px Consolas,monospace}
#__legenda:empty,#__aula:empty,#__balao:empty{display:none}
#__aula{position:fixed;top:12px;left:50%;transform:translateX(-50%);background:#1f3b57;color:#fff;font:700 12px 'Segoe UI',sans-serif;
 padding:5px 14px;border-radius:999px;z-index:2147483647;pointer-events:none;letter-spacing:.06em;box-shadow:0 4px 14px rgba(0,0,0,.25)}
#__cursor{position:fixed;left:-60px;top:-60px;width:20px;height:28px;margin:-1px 0 0 -1px;z-index:2147483647;pointer-events:none;
 transform-origin:2px 2px;transition:transform .1s;filter:drop-shadow(1px 2px 2px rgba(0,0,0,.35))}
#__cursor svg{display:block;width:100%;height:100%}
#__cursor.down{transform:scale(.85)}
#__balao{position:fixed;z-index:2147483647;pointer-events:none;background:#fff;color:#1f2937;border:1px solid #cbd5e1;
 font:15px 'Segoe UI',sans-serif;padding:9px 13px;border-radius:8px;box-shadow:0 6px 20px rgba(0,0,0,.2);max-width:460px}
#__balao::before{content:"⚠ ";color:#f59e0b}`;
    document.documentElement.appendChild(css);
    for (const id of ["__aula", "__legenda", "__balao", "__cursor"]) {
      const d = document.createElement("div");
      d.id = id;
      document.documentElement.appendChild(d);
    }
    const c = document.getElementById("__cursor");
    // Seta de mouse comum (branca com contorno preto); a ponta fica na posição do mouse.
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 20 28");
    const seta = document.createElementNS("http://www.w3.org/2000/svg", "path");
    seta.setAttribute("d", "M1.5 1.5 L1.5 22 L6.5 17.2 L10 25.5 L13.6 24 L10.1 15.8 L16.8 15.8 Z");
    seta.setAttribute("fill", "#fff");
    seta.setAttribute("stroke", "#000");
    seta.setAttribute("stroke-width", "1.5");
    seta.setAttribute("stroke-linejoin", "round");
    svg.appendChild(seta);
    c.appendChild(svg);
    addEventListener("mousemove", (e) => { c.style.left = e.clientX + "px"; c.style.top = e.clientY + "px"; }, true);
    addEventListener("mousedown", () => c.classList.add("down"), true);
    addEventListener("mouseup", () => c.classList.remove("down"), true);
  };
  if (document.body) montar();
  else document.addEventListener("DOMContentLoaded", montar);
}
async function aplicar() {
  try {
    await page.evaluate(instalarCamada);
    await page.evaluate((s) => {
      document.getElementById("__aula").textContent = s.aula;
      document.getElementById("__legenda").innerHTML = s.legenda ? s.legenda + (s.sub ? `<small>${s.sub}</small>` : "") : "";
    }, estado);
    await page.mouse.move(mouse.x, mouse.y);
  } catch {}
}
async function aula(texto) { estado.aula = texto; await aplicar(); }
async function legenda(texto, sub = "", ms = 0) {
  estado.legenda = texto;
  estado.sub = sub;
  await aplicar();
  if (ms) await pausa(ms);
}
async function cartao(titulo, subtitulo, ms = 3800) {
  await page.evaluate(([t, s]) => {
    const d = document.createElement("div");
    d.id = "__cartao";
    d.innerHTML = `<div><p style="margin:0 0 12px;font:600 18px 'Segoe UI',sans-serif;letter-spacing:.12em;opacity:.85">${s}</p>
      <h1 style="margin:0;font:700 54px/1.15 'Segoe UI',sans-serif">${t}</h1></div>`;
    Object.assign(d.style, { position: "fixed", inset: "0", display: "flex", alignItems: "center", justifyContent: "center",
      textAlign: "center", color: "#fff", zIndex: "2147483646", padding: "40px",
      background: "linear-gradient(135deg,#14283d 0%,#1f3b57 55%,#2f6f8f 100%)" });
    document.documentElement.appendChild(d);
  }, [titulo, subtitulo]);
  await pausa(ms);
  await page.evaluate(() => document.getElementById("__cartao")?.remove());
}
async function foto(nome) {
  if (!FOTOS) return;
  fs.mkdirSync(FOTOS, { recursive: true });
  await page.screenshot({ path: path.join(FOTOS, `${String(++nFoto).padStart(2, "0")}-${nome}.png`) });
}

// ---------- ações com movimento visível ----------
async function ir(url) {
  await page.goto(url, { waitUntil: "load" });
  await aplicar();
  await pausa(700);
}
async function mover(loc) {
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  if (!b) return;
  mouse = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  await page.mouse.move(mouse.x, mouse.y, { steps: 16 });
  await pausa(250);
}
async function clicar(loc) {
  await loc.waitFor({ state: "visible" });
  await mover(loc);
  await loc.click();
  await pausa(600);
}
async function digitar(loc, texto) {
  await clicar(loc);
  await loc.fill("");
  await loc.pressSequentially(texto, { delay: Math.max(8, 45 * RITMO) });
  await pausa(300);
}
async function escolher(loc, opcao) {
  await mover(loc);
  await loc.selectOption(opcao);
  await pausa(900);
}
async function rolar(dy, passos = 12) {
  await page.evaluate(() => document.activeElement?.blur()).catch(() => {});
  await page.mouse.move(mouse.x, mouse.y);
  for (let i = 0; i < passos; i++) {
    await page.mouse.wheel(0, dy / passos);
    await page.waitForTimeout(35);
  }
  await pausa(500);
}
async function rolarAte(loc, margem = 90) {
  await loc.first().evaluate((el, m) => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - m, behavior: "smooth" }), margem);
  await pausa(1100);
}
async function entrar(quem) {
  const c = CONTAS[quem];
  await ir(SITE + "/login");
  await digitar(page.getByLabel("Email", { exact: true }), c.email);
  await digitar(page.getByLabel("Senha", { exact: true }), c.senha);
  await clicar(page.getByRole("button", { name: /Entrar na minha conta/ }));
  await page.waitForURL(new RegExp(c.home + "$"));
  await pausa(1200);
}
async function sair() {
  await clicar(page.getByRole("button", { name: "Sair", exact: true }));
  await page.waitForURL(/\/login$/);
  await pausa(600);
}
const link = (nome) => page.getByRole("link", { name: nome, exact: true });
const botao = (nome) => page.getByRole("button", { name: nome, exact: true });

// ---------- Aula 1: página com as 9 checagens feitas de verdade no back-end ----------
async function chamar(metodo, rota, corpo, token) {
  const headers = {};
  if (corpo) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = "Bearer " + token;
  const r = await fetch(API + rota, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  const texto = await r.text();
  let json = null;
  try { json = JSON.parse(texto); } catch {}
  return { status: r.status, json };
}
const payloadDe = (jwt) => JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString("utf8"));
const PAGINA_CHECAGENS = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Aula 1 · Checagens da API</title><style>
body{margin:0;background:#0f172a;color:#e2e8f0;font:16px 'Segoe UI',system-ui,sans-serif}
main{max-width:1200px;margin:0 auto;padding:48px 30px 130px}
h1{font-size:24px;margin:0 0 2px;color:#fff}p.sub{margin:0 0 12px;color:#94a3b8;font-size:15px}
table{width:100%;border-collapse:collapse;background:#111827;border-radius:10px;overflow:hidden}
th,td{padding:5px 10px;text-align:left;border-bottom:1px solid #1f2937;font-size:14px;vertical-align:top}
td:nth-child(n+3),th:nth-child(n+3){white-space:nowrap}
th{background:#1e293b;color:#cbd5e1;font-weight:600}td code{font:14px Consolas,monospace;color:#93c5fd;word-break:break-all}
.ok{color:#4ade80;font-weight:700}.erro{color:#f87171;font-weight:700}.esp{color:#fbbf24}
#info:not(:empty){margin-top:10px;background:#111827;border-left:4px solid #38bdf8;padding:10px 14px;border-radius:6px;
 font:14px/1.5 Consolas,monospace;white-space:pre-wrap;word-break:break-all;color:#cbd5e1}
</style></head><body><main><h1>Aula 1 · Regras de segurança da API</h1>
<p class="sub">As 9 checagens da tabela do cronograma, feitas agora no back-end ligado (${API})</p>
<table><thead><tr><th>#</th><th>Requisição</th><th>Token</th><th>Esperado</th><th>Obtido</th><th></th></tr></thead>
<tbody id="linhas"></tbody></table><div id="info"></div></main></body></html>`;
function desenharLinha(l) {
  let tr = document.getElementById("l" + l.n);
  if (!tr) {
    tr = document.createElement("tr");
    tr.id = "l" + l.n;
    document.getElementById("linhas").appendChild(tr);
  }
  const marca = l.ok === null ? "" : l.ok ? '<span class="ok">✓ OK</span>' : '<span class="erro">✗</span>';
  tr.innerHTML = `<td>${l.n}</td><td><code>${l.req}</code></td><td>${l.token}</td><td class="esp">${l.esperado}</td><td>${l.obtido}</td><td>${marca}</td>`;
}
async function cenaChecagens() {
  const linhas = [];
  const montarPagina = async () => {
    await page.goto("about:blank");
    await page.setContent(PAGINA_CHECAGENS);
    await aplicar();
    for (const l of linhas) await page.evaluate(desenharLinha, l);
  };
  const info = (texto) => page.evaluate((t) => { document.getElementById("info").textContent = t; }, texto);
  async function checar(n, req, token, esperado, explicacao, executar) {
    const l = { n, req: esc(req), token, esperado, obtido: "…", ok: null };
    linhas.push(l);
    await page.evaluate(desenharLinha, l);
    await legenda(`#${n} · ${explicacao}`, `Token: ${token} · esperado: ${esperado}`);
    await pausa(2200);
    const r = await executar();
    l.obtido = String(r.status);
    l.ok = r.status === parseInt(esperado, 10);
    await page.evaluate(desenharLinha, l);
    await pausa(2300);
    return r;
  }
  etapa = "Aula 1: checagens";
  await montarPagina();
  await legenda("As 9 checagens da tabela do cronograma", "Cada linha é uma requisição real ao back-end que está ligado", 3500);
  await checar(1, "GET /imoveis", "nenhum", "200", "A vitrine é pública", () => chamar("GET", "/imoveis"));
  const r2 = await checar(2, 'POST /public/login {"email":"admin@example.com","password":"…"}', "nenhum", "200 + token e tipo",
    "Login do admin: a resposta traz o token e o tipo", () => chamar("POST", "/public/login", { email: CONTAS.admin.email, password: CONTAS.admin.senha }));
  const tokenAdmin = r2.json.token;
  await info(`Resposta do login:\n  token: ${tokenAdmin.slice(0, 70)}…\n  tipo:  ${r2.json.tipo}`);
  await pausa(4000);

  // #3 no jwt.io de verdade
  const l3 = { n: 3, req: "Colar o token no jwt.io", token: "—", esperado: "sub, tipo, exp", obtido: "…", ok: null };
  linhas.push(l3);
  await page.evaluate(desenharLinha, l3);
  await legenda("#3 · Agora o token vai para o jwt.io", "O token é só codificado: qualquer um lê o conteúdo, mas não consegue alterá-lo", 3000);
  etapa = "Aula 1: jwt.io";
  await ir("https://jwt.io/");
  for (const nome of ["Required Only", "Reject All"]) {
    const b = page.getByRole("button", { name: nome });
    if (await b.isVisible().catch(() => false)) { await b.click(); break; }
  }
  await rolarAte(page.getByText("Encoded Token"), 70);
  const campo = page.locator("textarea.npm__react-simple-code-editor__textarea").first();
  await clicar(campo);
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Delete");
  await page.keyboard.insertText(tokenAdmin);
  await pausa(1500);
  const p = payloadDe(tokenAdmin);
  const expira = new Date(p.exp * 1000).toLocaleString("pt-BR");
  await legenda("#3 · O jwt.io decodifica o token do admin",
    `<code>sub: ${p.sub}</code> (id do usuário) · <code>tipo: ${p.tipo}</code> · <code>exp: ${p.exp}</code> (vence em ${expira})`, 4500);
  await foto("jwtio-topo");
  await rolarAte(page.getByText("Decoded Payload"), 70);
  await pausa(5500);
  await foto("jwtio-payload");
  l3.obtido = "sub, tipo, exp";
  l3.ok = Boolean(p.sub && p.tipo && p.exp);

  etapa = "Aula 1: checagens 4 a 9";
  await montarPagina();
  await pausa(1200);
  await checar(4, 'POST /bairros {"nome":"…"}', "nenhum", "401", "Rota protegida, sem login",
    () => chamar("POST", "/bairros", { nome: "Bairro sem login" }));
  await checar(5, 'POST /bairros {"nome":"Vila Nova"}', "admin", "201", "Admin tem permissão",
    () => chamar("POST", "/bairros", { nome: "Vila Nova" }, tokenAdmin));
  const emailCliente = `cliente${String(Date.now()).slice(-4)}@example.com`;
  await checar(6, `POST /users {"nome":"…","email":"${emailCliente}","password":"…","tipo":"USER"}`, "admin", "201",
    "Só o admin cadastra usuários", () => chamar("POST", "/users", { nome: "Cliente do Vídeo", email: emailCliente, password: "Cliente123!", tipo: "USER" }, tokenAdmin));
  const r7 = await checar(7, `POST /public/login {"email":"${emailCliente}","password":"…"}`, "nenhum", '200 + "tipo":"USER"',
    "Login com o cliente criado", () => chamar("POST", "/public/login", { email: emailCliente, password: "Cliente123!" }));
  const tokenCliente = r7.json.token;
  await info(`Resposta do login do cliente:\n  tipo: ${r7.json.tipo}`);
  await pausa(2500);
  await checar(8, 'POST /bairros {"nome":"…"}', "cliente", "403", "Logado, mas sem permissão",
    () => chamar("POST", "/bairros", { nome: "Bairro do cliente" }, tokenCliente));
  const [h, corpo, assinatura] = tokenCliente.split(".");
  const original = Buffer.from(corpo, "base64url").toString("utf8");
  const alterado = original.replace(/"(role|tipo)":"USER"/g, '"$1":"ADMIN"');
  const adulterado = `${h}.${Buffer.from(alterado).toString("base64url")}.${assinatura}`;
  await info(`Token do cliente alterado (como no jwt.io):\n  antes:  ${original}\n  depois: ${alterado}\n  assinatura: a original, que não confere com o conteúdo novo`);
  await legenda("#9 · O cliente tenta se passar por ADMIN", "Trocamos tipo e role de USER para ADMIN no conteúdo do token, sem a chave secreta", 5000);
  await checar(9, 'POST /bairros {"nome":"…"} com o token alterado', "adulterado", "401", "Assinatura inválida: o back-end recusa",
    () => chamar("POST", "/bairros", { nome: "Bairro adulterado" }, adulterado));
  const certas = linhas.filter((l) => l.ok).length;
  await info(`${certas} de 9 checagens com o resultado esperado ${certas === 9 ? "✓" : "✗"}`);
  await legenda(`Resultado: ${certas} de 9 checagens com o resultado esperado`, "A segurança do back-end está como a tabela do professor pede", 4500);
  await foto("checagens");
}

// ---------- resultados dos testes automatizados (relatórios gerados por mvn test e Playwright) ----------
function paginaTestes() {
  const pasta = path.join(PROJETO, "target", "surefire-reports");
  const classes = fs.existsSync(pasta) ? fs.readdirSync(pasta).filter((f) => /^com\.example\.demo\..*\.txt$/.test(f)) : [];
  let total = 0, falhas = 0, quando = "";
  const linhas = classes.map((f) => {
    const t = fs.readFileSync(path.join(pasta, f), "utf8");
    const m = t.match(/Tests run: (\d+), Failures: (\d+), Errors: (\d+)/);
    const n = m ? +m[1] : 0, ruins = m ? +m[2] + +m[3] : 0;
    total += n; falhas += ruins;
    const d = fs.statSync(path.join(pasta, f)).mtime;
    if (!quando || d > quando) quando = d;
    return `<tr><td>${f.replace(/^com\.example\.demo\.|\.txt$/g, "")}</td><td>${n}</td><td class="${ruins ? "erro" : "ok"}">${ruins ? ruins + " falha(s)" : "✓ ok"}</td></tr>`;
  }).join("");
  const specs = fs.readdirSync(path.join(PROJETO, "frontend", "tests")).filter((f) => f.endsWith(".spec.js"));
  const nNavegador = specs.reduce((s, f) => s + (fs.readFileSync(path.join(PROJETO, "frontend", "tests", f), "utf8").match(/^test\(/gm) || []).length, 0);
  let pw = "não executado";
  const ultimo = path.join(PROJETO, "frontend", "test-results", ".last-run.json");
  if (fs.existsSync(ultimo)) {
    const j = JSON.parse(fs.readFileSync(ultimo, "utf8"));
    pw = j.status === "passed" ? `✓ todos passaram (${fs.statSync(ultimo).mtime.toLocaleDateString("pt-BR")})` : j.status;
  }
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Testes automatizados</title><style>
body{margin:0;background:#0f172a;color:#e2e8f0;font:16px 'Segoe UI',system-ui,sans-serif}main{max-width:1000px;margin:0 auto;padding:46px 30px 130px}
h1{font-size:25px;margin:0 0 4px;color:#fff}h2{font-size:17px;margin:12px 0 6px;color:#fff}p{color:#94a3b8;margin:0 0 10px}
table{width:100%;border-collapse:collapse;background:#111827;border-radius:10px;overflow:hidden}
td,th{padding:3px 12px;border-bottom:1px solid #1f2937;text-align:left;font-size:14px}th{background:#1e293b}
.ok{color:#4ade80;font-weight:700}.erro{color:#f87171;font-weight:700}.box{background:#111827;border-radius:10px;padding:12px 16px}
</style></head><body><main><h1>Testes automatizados</h1>
<p>Back-end (JUnit + Spring Boot, banco em memória) — relatório do <code>mvn test</code> de ${quando ? new Date(quando).toLocaleString("pt-BR") : "—"}</p>
<table><tr><th>Classe de teste</th><th>Testes</th><th>Resultado</th></tr>${linhas}
<tr><th>Total</th><th>${total}</th><th class="${falhas ? "erro" : "ok"}">${falhas ? falhas + " falha(s)" : "✓ 0 falhas"}</th></tr></table>
<h2>Navegador (Playwright)</h2><div class="box">${nNavegador} testes em ${specs.join(", ")}: ${pw}</div></main></body></html>`;
}

// ---------- o roteiro ----------
async function gravar() {
  // Cena 1: abertura
  etapa = "Cena 1";
  await page.goto("about:blank");
  await aplicar();
  await cartao("Pátio Imóveis", "PROGRAMAÇÃO WEB IV · FRONT-END COM REACT + VITE", 4500);
  await aula("ABERTURA");
  await ir(REPO);
  await legenda("Projeto da imobiliária Pátio Imóveis no GitHub", "Back-end Spring Boot com JWT · front-end React + Vite, a tecnologia sorteada para mim", 5000);
  await rolar(500);
  await pausa(2500);
  await foto("abertura");

  // Cena 2: Aula 1
  etapa = "Cena 2";
  await cartao("Aula 1", "SETUP E TESTES DO BACK-END");
  await aula("AULA 1 · SETUP E TESTES DO BACK-END");
  await ir(REPO + "/blob/main/frontend/package.json");
  await legenda("O projeto front-end foi criado com Vite + React", "frontend/package.json: react, react-dom, react-router-dom e vite", 3000);
  await rolar(380);
  await pausa(4000);
  await foto("package-json");
  await ir(REPO + "/blob/main/frontend/vite.config.js");
  await legenda("Proxy do Vite: tudo que começa com /api vai para o Spring Boot (porta 8080)", "Assim o navegador conversa com a API sem problemas de CORS", 2500);
  await rolar(560);
  await pausa(4500);
  await foto("vite-config");

  await cenaChecagens();

  etapa = "Cena 2.3";
  await ir(SITE + "/api/imoveis/imoveis-page?page=0&size=2");
  const formatar = page.getByRole("checkbox").first();
  if (await formatar.isVisible().catch(() => false)) await clicar(formatar);
  await legenda("Primeira chamada à API: GET /api/imoveis/imoveis-page", "O Vite repassa para o Spring Boot, que responde o JSON paginado da vitrine", 3000);
  await rolar(250);
  await pausa(3000);
  await foto("json");
  await ir(SITE);
  await legenda("O React monta a vitrine com esse JSON", "", 2500);
  await rolarAte(page.getByRole("heading", { name: "Explore os imóveis" }));
  await pausa(3000);
  await ir(REPO + "/commits/main");
  await legenda("Repositório no GitHub: o histórico de commits desde a Aula 1", "", 3000);
  await rolar(700, 16);
  await pausa(3000);
  await foto("commits");

  // Cena 3: Aula 2, área pública
  etapa = "Cena 3";
  await cartao("Aula 2", "VITRINE E ÁREA DO CLIENTE");
  await aula("AULA 2 · ÁREA PÚBLICA");
  await ir(SITE);
  await legenda("Área pública: qualquer visitante vê a vitrine, sem login", "", 3000);
  await rolarAte(page.getByRole("heading", { name: "Explore os imóveis" }));
  await legenda("Filtros: bairro, comprar ou alugar e faixa de preço", "");
  await escolher(page.getByLabel("Bairro", { exact: true }), { label: "Centro" });
  await escolher(page.getByLabel("Finalidade", { exact: true }), "VENDA");
  await digitar(page.getByLabel("Preço mínimo"), "400000");
  await pausa(2200);
  await foto("filtros");
  await legenda("Limpar filtros volta à lista completa", "");
  await clicar(page.getByTitle("Limpar filtros"));
  await pausa(1500);
  await legenda("Ordenação: menor preço, maior preço ou mais recentes", "");
  await escolher(page.getByLabel("Ordenar imóveis"), "menor");
  await pausa(1500);
  await escolher(page.getByLabel("Ordenar imóveis"), "maior");
  await pausa(1500);
  await escolher(page.getByLabel("Ordenar imóveis"), "recentes");
  await legenda("Paginação feita no servidor", "");
  await clicar(botao("2"));
  await pausa(2200);
  await clicar(botao("1"));
  await legenda("Busca por texto, com aviso quando não há resultados", "");
  await digitar(page.getByRole("textbox", { name: "Buscar imóvel" }), "castelo");
  await page.getByRole("heading", { name: "Sem resultados por aqui" }).waitFor();
  await pausa(2500);
  await page.getByRole("textbox", { name: "Buscar imóvel" }).fill("");
  await pausa(1200);
  await legenda("Detalhe do imóvel", "");
  await clicar(page.locator(".property-card h3").first());
  await pausa(1500);
  await rolar(450);
  await pausa(2500);
  await legenda("Contato: o visitante envia o interesse para a imobiliária", "O assunto e a mensagem já vêm preenchidos com os dados do imóvel");
  await clicar(botao("Tenho interesse"));
  const contato = page.getByRole("dialog");
  await digitar(contato.getByLabel("Seu nome"), "Maria Visitante");
  await digitar(contato.getByLabel("Seu email"), "maria@example.com");
  await pausa(1500);
  await clicar(contato.getByRole("button", { name: "Enviar interesse por email" }));
  await page.getByText("Interesse enviado à imobiliária").first().waitFor();
  await legenda("Interesse enviado à imobiliária", "", 3000);
  await foto("contato");
  if (await botao("Fechar").isVisible().catch(() => false)) await clicar(botao("Fechar"));
  await ir(CAIXA);
  await legenda("O email chegou na caixa da imobiliária", "Para o vídeo, os emails vão para uma caixa de teste local", 2500);
  await clicar(page.locator("table a").first());
  await pausa(4500);
  await foto("caixa-contato");

  // Cena 4: Aula 2, login, JWT, rotas e logout
  etapa = "Cena 4";
  await aula("AULA 2 · LOGIN, JWT E ROTAS POR PERFIL");
  await ir(SITE + "/cliente");
  await page.waitForURL(/\/login$/);
  await legenda("Sem token, a área do cliente manda de volta para o login", "Tentei abrir /cliente sem estar logado", 4000);
  const email = page.getByLabel("Email", { exact: true }), senha = page.getByLabel("Senha", { exact: true });
  const entrarBtn = page.getByRole("button", { name: /Entrar na minha conta/ });
  await legenda("Validação: campos obrigatórios", "");
  await clicar(entrarBtn);
  await legenda("Validação: campos obrigatórios", `O navegador avisa: “${esc(await email.evaluate((el) => el.validationMessage))}”`, 3500);
  await legenda("Validação: formato do email", "");
  await digitar(email, "nome.sem.arroba");
  await digitar(senha, "123456");
  await clicar(entrarBtn);
  await legenda("Validação: formato do email", `O navegador avisa: “${esc(await email.evaluate((el) => el.validationMessage))}”`, 4000);
  await foto("validacao");
  await legenda("Erro de credencial tem mensagem própria", "Erro de servidor mostra outra mensagem (cena dos estados de erro)");
  await digitar(email, CONTAS.cliente.email);
  await digitar(senha, "senhaErrada1");
  await clicar(entrarBtn);
  await page.getByRole("alert").filter({ hasText: "Email ou senha inválidos" }).waitFor();
  await pausa(3500);
  await legenda("Login certo: o cliente vai para a área do cliente", "");
  await digitar(senha, CONTAS.cliente.senha);
  await clicar(entrarBtn);
  await page.waitForURL(/\/cliente$/);
  await pausa(1500);
  await legenda("O cabeçalho e o menu mudam conforme o perfil", "Nome e perfil no topo, botão Sair · menu: Resumo, Minhas ofertas, Favoritos e Contratos", 5000);
  await foto("cliente");
  const token = await page.evaluate(() => sessionStorage.getItem("patio-token"));
  await legenda(`Requisições com JWT: o token fica no sessionStorage (<code>patio-token</code>)`,
    `Cada chamada leva <code>Authorization: Bearer ${esc(token.slice(0, 24))}…</code>${ultimaAuth ? ` · ex.: <code>${esc(ultimaAuth)}</code>` : ""}`, 6000);
  await legenda("Rota de outro perfil: o cliente tenta abrir o painel do admin", "");
  await ir(SITE + "/admin");
  await page.getByRole("heading", { name: "Acesso negado" }).waitFor();
  await legenda("Acesso negado: o cliente não entra na área do administrador", "", 4000);
  await ir(SITE + "/cliente");
  await legenda("Token expirado ou inválido (401) desloga", "Simulação: estrago a assinatura do token guardado no navegador");
  await page.evaluate(() => sessionStorage.setItem("patio-token", sessionStorage.getItem("patio-token").slice(0, -8) + "XXXXXXXX"));
  await pausa(2500);
  await clicar(link("Minhas ofertas"));
  await page.waitForURL(/\/login$/);
  await legenda("A API respondeu 401: o token foi apagado e voltamos ao login", "Aviso na tela: “Sua sessão expirou. Entre novamente.”", 5000);
  await foto("expirou");
  await legenda("Logout", "");
  await entrar("cliente");
  await sair();
  const depois = await page.evaluate(() => sessionStorage.getItem("patio-token"));
  await legenda("Sair apaga o token e volta para o login", `sessionStorage patio-token: ${depois === null ? "vazio" : "ainda existe"}`, 4000);
  await legenda("O administrador vai para o painel de gestão", "");
  await entrar("admin");
  await legenda("Painel do admin, com outro menu", "Imóveis, Bairros, Tipos de imóveis, Fotos, Usuários, Ofertas e Contratos", 4500);
  await foto("admin");
  await legenda("Cadastros do admin: criar, editar e excluir (bairros)", "");
  await clicar(link("Bairros"));
  await clicar(botao("Novo cadastro"));
  await digitar(page.getByLabel("Nome", { exact: true }), "Jardim das Flores");
  await clicar(botao("Salvar"));
  let linha = page.getByRole("row").filter({ hasText: "Jardim das Flores" });
  await linha.waitFor();
  await pausa(1500);
  await clicar(linha.getByRole("button", { name: "Editar", exact: true }));
  await digitar(page.getByLabel("Nome", { exact: true }), "Jardim das Flores II");
  await clicar(botao("Salvar"));
  linha = page.getByRole("row").filter({ hasText: "Jardim das Flores II" });
  await linha.waitFor();
  await pausa(1500);
  await clicar(linha.getByRole("button", { name: "Excluir", exact: true }));
  await linha.waitFor({ state: "detached" });
  await legenda("Excluído depois da confirmação", ultimoDialogo ? `O site perguntou: “${esc(ultimoDialogo)}”` : "", 3500);
  await sair();

  // Cena 5: Aula 3, favoritos, oferta e checkpoint
  etapa = "Cena 5";
  await cartao("Aula 3", "DESENVOLVIMENTO E INTEGRAÇÃO · CHECKPOINT");
  await aula("AULA 3 · FAVORITOS E OFERTAS");
  await entrar("cliente");
  await ir(SITE);
  await rolarAte(page.getByRole("heading", { name: "Explore os imóveis" }));
  await legenda("Cliente: favoritar um imóvel", "");
  await clicar(page.getByRole("button", { name: "Adicionar aos favoritos" }).first());
  await pausa(1200);
  await ir(SITE + "/cliente/favoritos");
  await legenda("O imóvel aparece em Favoritos", "", 3000);
  await clicar(page.getByRole("button", { name: "Remover dos favoritos" }).first());
  await legenda("E pode ser removido", "", 2500);
  await aula("AULA 3 · CHECKPOINT: 1. CLIENTE ENVIA A OFERTA");
  await ir(SITE);
  await legenda("Checkpoint, passo 1: o cliente envia uma oferta", "");
  await digitar(page.getByRole("textbox", { name: "Buscar imóvel" }), IMOVEL);
  await clicar(page.locator(".property-card h3", { hasText: IMOVEL }));
  await clicar(botao("Fazer oferta"));
  const proposta = page.getByRole("dialog");
  await digitar(proposta.getByLabel("Valor proposto (R$)"), "550000");
  await digitar(proposta.getByLabel("Mensagem", { exact: true }), MENSAGEM_OFERTA);
  await clicar(proposta.getByRole("button", { name: "Enviar oferta" }));
  await page.getByRole("status").filter({ hasText: "Oferta enviada" }).waitFor();
  await legenda("Oferta enviada", "", 2500);
  await legenda("Regra de negócio: só uma oferta em aberto por imóvel", "O cliente tenta mandar uma segunda proposta");
  await clicar(botao("Fazer oferta"));
  await digitar(proposta.getByLabel("Valor proposto (R$)"), "560000");
  await digitar(proposta.getByLabel("Mensagem", { exact: true }), "Segunda proposta");
  await clicar(proposta.getByRole("button", { name: "Enviar oferta" }));
  await proposta.getByRole("alert").filter({ hasText: "já tem uma oferta em aberto" }).waitFor();
  await pausa(3500);
  await foto("oferta-duplicada");
  await clicar(botao("Fechar"));
  await ir(SITE + "/cliente/ofertas");
  await legenda("Em Minhas ofertas, a proposta está Pendente", "", 3500);
  await sair();

  await aula("AULA 3 · CHECKPOINT: O ADMIN NÃO ACEITA");
  await entrar("admin");
  await clicar(link("Ofertas"));
  await page.locator(".list-card", { hasText: MENSAGEM_OFERTA }).first().waitFor();
  await legenda("O admin vê a oferta, mas não tem o botão Aceitar", "O aceite é exclusivo do corretor: quem prepara o contrato não é quem aprova", 5000);
  await sair();

  await aula("AULA 3 · CHECKPOINT: 2. CORRETOR ACEITA E PREPARA");
  await entrar("corretor");
  await legenda("Passo 2: o painel do corretor mostra as ofertas esperando um corretor", "", 4000);
  await clicar(link("Ofertas"));
  const oferta = page.locator(".list-card", { hasText: MENSAGEM_OFERTA });
  await legenda("O corretor aceita a oferta", "O imóvel fica reservado e o contrato vai para preparação");
  await clicar(oferta.getByRole("button", { name: "Aceitar" }));
  await page.waitForURL(/\/corretor\/contratos$/);
  const contrato = page.locator(".list-card", { hasText: IMOVEL }).first();
  await contrato.filter({ hasText: "Em preparação" }).waitFor();
  await legenda("Contrato criado: Em preparação", "", 3000);
  await clicar(contrato.getByRole("button", { name: "Preparar contrato" }));
  const preparo = page.getByRole("dialog");
  await legenda("O corretor prepara o contrato", "Valor final, data de entrega das chaves e condições");
  await digitar(preparo.getByLabel("Valor final acordado (R$)"), "555000");
  await pausa(3000);
  await foto("preparar");
  await clicar(preparo.getByRole("button", { name: "Enviar para aprovação" }));
  await contrato.filter({ hasText: "Aguardando aprovação" }).waitFor();
  await legenda("Enviado: agora é a vez da administração", "", 4000);
  await sair();

  await aula("AULA 3 · CHECKPOINT: 3. ADMINISTRADOR APROVA");
  await entrar("admin");
  await legenda("Passo 3: o painel do admin mostra os contratos esperando aprovação", "", 4000);
  await clicar(page.getByRole("link", { name: /Revisar contratos/ }));
  const revisao = page.locator(".list-card", { hasText: IMOVEL }).first();
  await revisao.waitFor();
  await legenda("O admin confere o contrato e aprova", "Ele também poderia devolver ao corretor, com o motivo do ajuste");
  await pausa(2500);
  await clicar(revisao.getByRole("button", { name: "Aprovar" }));
  await page.getByRole("status").filter({ hasText: "Contrato aprovado" }).waitFor();
  await legenda("Contrato aprovado: liberado para a assinatura do cliente", "", 3500);
  await ir(CAIXA);
  await legenda("O cliente recebe o aviso por email", "Caixa de teste local", 2000);
  await clicar(page.locator("table a").first());
  await pausa(4500);
  await foto("caixa-contrato");
  await ir(SITE + "/admin");
  await sair();

  await aula("AULA 3 · CHECKPOINT: 4. CLIENTE ASSINA");
  await entrar("cliente");
  const passo = page.locator(".todo-list li", { hasText: "Pronto para você assinar" }).first();
  await passo.waitFor();
  await legenda("Passo 4: o resumo do cliente mostra o contrato pronto para assinar", "", 3500);
  await clicar(passo.getByRole("link", { name: "Assinar" }));
  const cartaoContrato = page.locator(".list-card", { hasText: IMOVEL }).first();
  await legenda("O cliente pode baixar o PDF e assinar", "");
  await clicar(cartaoContrato.getByRole("button", { name: "Assinar contrato" }));
  const assinatura = page.getByRole("dialog");
  await legenda("Regra de negócio: a assinatura exige o nome do cadastro", "Primeiro, com um nome errado");
  await digitar(assinatura.getByLabel("Seu nome completo, conforme o cadastro"), "Outra Pessoa");
  await clicar(assinatura.getByLabel("Li e concordo com o contrato."));
  await clicar(assinatura.getByRole("button", { name: "Confirmar assinatura" }));
  await assinatura.getByRole("alert").waitFor();
  await pausa(3500);
  await foto("nome-errado");
  await legenda("Agora com o nome do cadastro", "");
  await digitar(assinatura.getByLabel("Seu nome completo, conforme o cadastro"), CONTAS.cliente.nome);
  await clicar(assinatura.getByRole("button", { name: "Confirmar assinatura" }));
  await page.getByRole("status").filter({ hasText: "Contrato assinado" }).waitFor();
  await legenda("Contrato assinado!", "", 3000);
  await clicar(link("Contratos"));
  await cartaoContrato.filter({ hasText: "Assinado" }).waitFor();
  await legenda("A linha do tempo mostra quem fez cada etapa", "Oferta → aceite e preparo → aprovação → assinatura");
  await rolarAte(cartaoContrato, 80);
  await pausa(5000);
  await foto("assinado");
  await ir(SITE);
  await rolarAte(page.getByRole("heading", { name: "Explore os imóveis" }));
  await digitar(page.getByRole("textbox", { name: "Buscar imóvel" }), IMOVEL);
  await page.getByRole("heading", { name: "Sem resultados por aqui" }).waitFor();
  await legenda("O imóvel vendido saiu da vitrine", "", 4000);
  await cartao("Checkpoint concluído", "OFERTA → ACEITE E PREPARO → APROVAÇÃO → ASSINATURA", 4500);

  // Cena 6: painéis com gráficos e listas
  etapa = "Cena 6";
  await aula("AULA 3 · PAINÉIS COM GRÁFICOS");
  await ir(SITE + "/cliente");
  await legenda("Resumo do cliente: próximos passos e ofertas por situação", "");
  await rolar(500);
  await pausa(3500);
  await sair();
  await entrar("admin");
  await legenda("Painel do administrador", "Indicadores e gráficos montados com os dados da API");
  await rolar(450);
  await pausa(3000);
  await foto("painel-admin-1");
  await legenda("Contratos por etapa, ofertas por situação e os últimos seis meses", "");
  await rolar(450);
  await pausa(3500);
  await legenda("Negócios por corretor e imóveis por bairro e por finalidade", "");
  await rolar(500);
  await pausa(3500);
  await foto("painel-admin-2");
  const verTabela = page.getByRole("button", { name: "Ver tabela" }).first();
  await legenda("Cada gráfico tem “Ver tabela”, com os mesmos números", "");
  await clicar(verTabela);
  await pausa(3500);
  await clicar(page.getByRole("button", { name: "Ver gráfico" }).first());
  await legenda("Listas com busca, filtro de situação e paginação no servidor", "");
  await clicar(link("Contratos"));
  await pausa(1500);
  await digitar(page.getByRole("textbox", { name: "Buscar", exact: true }), "Casa");
  await pausa(3500);
  await foto("lista-contratos");
  await sair();
  await entrar("corretor");
  await legenda("Painel do corretor", "Suas negociações por etapa, fila de ofertas por bairro e últimos seis meses");
  await rolar(450);
  await pausa(3500);
  await rolar(450);
  await pausa(3000);
  await sair();

  // Cena 7: estados de carregamento e erro; testes
  etapa = "Cena 7";
  await aula("AULA 3 · ESTADOS DE CARREGAMENTO E ERRO");
  await entrar("cliente");
  await legenda("Estado de erro: simulando a queda da conexão com a API", "");
  await page.route("**/api/ofertas/ofertas-page**", (r) => r.abort());
  await clicar(link("Minhas ofertas"));
  await page.getByRole("button", { name: "Tentar novamente" }).waitFor();
  await legenda("A tela explica o erro e oferece “Tentar novamente”", "", 4000);
  await foto("erro");
  await page.unroute("**/api/ofertas/ofertas-page**");
  await legenda("A conexão voltou: tentar de novo carrega a lista", "");
  await clicar(page.getByRole("button", { name: "Tentar novamente" }));
  await pausa(3000);
  await clicar(link("Resumo"));
  await page.route("**/api/ofertas/ofertas-page**", async (r) => { await new Promise((ok) => setTimeout(ok, 3500)); await r.continue().catch(() => {}); });
  await legenda("Estado de carregamento: simulando uma API lenta", "");
  await clicar(link("Minhas ofertas"));
  await page.getByText("Carregando…").first().waitFor();
  await foto("carregando");
  await pausa(4000);
  await page.unroute("**/api/ofertas/ofertas-page**");
  await aula("AULA 3 · TESTES AUTOMATIZADOS");
  await page.goto("about:blank");
  await page.setContent(paginaTestes());
  await aplicar();
  await legenda("Regras de negócio e estados também têm testes automatizados", "Back-end com JUnit e navegador com Playwright", 7000);
  await foto("testes");

  // Cena 8: encerramento
  etapa = "Cena 8";
  await aula("");
  await ir(REPO);
  await legenda("Código, instruções para rodar e testes estão no GitHub", "github.com/fabianoheusner3-cell/patio-imoveis", 4000);
  await legenda("");
  await cartao("Obrigado!", "PÁTIO IMÓVEIS · REACT + VITE · SPRING BOOT", 5000);
}

// ---------- execução ----------
const dirVideo = fs.mkdtempSync(path.join(os.tmpdir(), "patio-gravacao-"));
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
  args: ["--lang=pt-BR"],
});
// Aquece o Vite (compila as telas) sem gravar, para o vídeo não mostrar páginas em branco.
{
  const aquece = await browser.newContext({ locale: "pt-BR" });
  const p = await aquece.newPage();
  for (const rota of ["/", "/login", "/imoveis/1"]) await p.goto(SITE + rota, { waitUntil: "networkidle" }).catch(() => {});
  await aquece.close();
}
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: dirVideo, size: { width: 1280, height: 720 } },
  locale: "pt-BR",
  bypassCSP: true,
});
await context.addInitScript(instalarCamada);
page = await context.newPage();
page.setDefaultTimeout(20000);
page.on("dialog", async (d) => { ultimoDialogo = d.message(); await d.accept(); });
page.on("request", (r) => {
  const a = r.headers()["authorization"];
  if (a && r.url().startsWith(SITE + "/api/")) ultimaAuth = `${r.method()} ${new URL(r.url()).pathname}`;
});
let erro = null;
const inicio = Date.now();
try {
  await gravar();
} catch (e) {
  erro = e;
  console.error(`ERRO em "${etapa}": ${e.message.split("\n")[0]}`);
  await page.screenshot({ path: SAIDA.replace(/\.webm$/, "-erro.png") }).catch(() => {});
}
const video = page.video();
await context.close();
const destino = erro ? SAIDA.replace(/\.webm$/, "-parcial.webm") : SAIDA;
await video.saveAs(destino);
await video.delete();
await browser.close();
fs.rmSync(dirVideo, { recursive: true, force: true });
const seg = Math.round((Date.now() - inicio) / 1000);
console.log(`${erro ? "Vídeo PARCIAL" : "Vídeo pronto"}: ${destino}`);
console.log(`Duração aproximada: ${Math.floor(seg / 60)} min ${seg % 60} s · tamanho: ${(fs.statSync(destino).size / 1048576).toFixed(1)} MB`);
process.exit(erro ? 1 : 0);
