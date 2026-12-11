// Caixa de email de teste: recebe SMTP em 127.0.0.1:2525 e mostra as mensagens em http://127.0.0.1:8025.
// Nada é enviado para fora da máquina. Uso: node caixa-email-teste.mjs [pasta-das-mensagens]
import net from "node:net";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const PASTA = process.argv[2] || path.join(import.meta.dirname, "emails-teste");
const PORTA_SMTP = 2525, PORTA_WEB = 8025, HOST = "127.0.0.1";
fs.mkdirSync(PASTA, { recursive: true });
let seq = 0;

// ---------- leitura de MIME (o suficiente para os emails do Spring) ----------
function separar(raw) {
  const m = raw.match(/\r?\n\r?\n/);
  const cab = m ? raw.slice(0, m.index) : raw;
  const corpo = m ? raw.slice(m.index + m[0].length) : "";
  const headers = {};
  for (const l of cab.replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/)) {
    const i = l.indexOf(":");
    if (i > 0) { const k = l.slice(0, i).trim().toLowerCase(); if (!(k in headers)) headers[k] = l.slice(i + 1).trim(); }
  }
  return { headers, corpo };
}
const param = (h, nome) => ((h || "").match(new RegExp(nome + '\\s*=\\s*"?([^";]+)"?', "i")) || [])[1] || null;
const qp = s => s.replace(/=\r?\n/g, "").replace(/=([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
function texto(buf, cs) { try { return new TextDecoder(cs || "utf-8").decode(buf); } catch { return buf.toString("utf8"); } }
function cabecalho(s) {
  return texto(Buffer.from(s || "", "latin1"), "utf-8")
    .replace(/(\?=)\s+(=\?)/g, "$1$2")
    .replace(/=\?([^?]+)\?([QqBb])\?([^?]*)\?=/g, (_, cs, enc, t) => texto(enc.toUpperCase() === "B"
      ? Buffer.from(t, "base64") : Buffer.from(qp(t.replace(/_/g, " ")), "latin1"), cs));
}
function decodificar(p) {
  const cte = (p.headers["content-transfer-encoding"] || "").toLowerCase();
  const buf = cte === "base64" ? Buffer.from(p.corpo.replace(/\s+/g, ""), "base64")
    : Buffer.from(cte === "quoted-printable" ? qp(p.corpo) : p.corpo, "latin1");
  return texto(buf, param(p.headers["content-type"], "charset"));
}
function folhas(p, out = []) {
  const ct = p.headers["content-type"] || "text/plain";
  if (/^multipart\//i.test(ct)) {
    const b = param(ct, "boundary");
    if (b) for (const pedaco of p.corpo.split("--" + b).slice(1)) {
      if (pedaco.startsWith("--")) break;
      folhas(separar(pedaco.replace(/^\r?\n/, "")), out);
    }
  } else out.push(p);
  return out;
}
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- servidor SMTP mínimo ----------
function salvar(raw) {
  const nome = `${Date.now()}-${seq++}.eml`;
  fs.writeFileSync(path.join(PASTA, nome), Buffer.from(raw, "latin1"));
  const { headers } = separar(raw);
  console.log(`[${new Date().toLocaleTimeString("pt-BR")}] recebido: "${cabecalho(headers.subject)}" para ${cabecalho(headers.to)}`);
}
net.createServer(sock => {
  sock.setEncoding("latin1");
  let buf = "", emDados = false, linhas = [];
  const diga = l => sock.write(l + "\r\n");
  diga("220 caixa-teste ESMTP pronto");
  sock.on("data", chunk => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const linha = buf.slice(0, i).replace(/\r$/, ""); buf = buf.slice(i + 1);
      if (emDados) {
        if (linha === ".") { emDados = false; salvar(linhas.join("\r\n")); linhas = []; diga("250 OK mensagem recebida"); }
        else linhas.push(linha.startsWith("..") ? linha.slice(1) : linha);
        continue;
      }
      const cmd = linha.slice(0, 4).toUpperCase();
      if (cmd === "EHLO") sock.write("250-caixa-teste\r\n250-8BITMIME\r\n250 SIZE 26214400\r\n");
      else if (cmd === "HELO") diga("250 caixa-teste");
      else if (cmd === "MAIL" || cmd === "RCPT" || cmd === "RSET" || cmd === "NOOP") diga("250 OK");
      else if (cmd === "DATA") { emDados = true; linhas = []; diga("354 Envie a mensagem; termine com <CRLF>.<CRLF>"); }
      else if (cmd === "QUIT") { diga("221 Ate logo"); sock.end(); }
      else diga("502 Comando nao implementado");
    }
  });
  sock.on("error", () => {});
}).listen(PORTA_SMTP, HOST, () => console.log(`SMTP de teste em ${HOST}:${PORTA_SMTP}`));

// ---------- página para ler as mensagens ----------
const pagina = (titulo, corpo, extra = "") => `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">${extra}
<title>${esc(titulo)}</title><style>
body{font-family:system-ui,Segoe UI,sans-serif;margin:0;background:#f4f5f7;color:#1d2430}
header{background:#1f3b57;color:#fff;padding:14px 24px}header h1{font-size:18px;margin:0}header p{margin:4px 0 0;font-size:13px;opacity:.85}
main{max-width:1000px;margin:20px auto;padding:0 16px}table{width:100%;border-collapse:collapse;background:#fff;border-radius:8px;overflow:hidden}
th,td{text-align:left;padding:10px 12px;border-bottom:1px solid #e3e6ea;font-size:14px}th{background:#eef1f4;font-weight:600}
tr:hover td{background:#f8fafc}a{color:#1f5fa8;text-decoration:none}a:hover{text-decoration:underline}
.cart{background:#fff;border-radius:8px;padding:16px 20px;margin-bottom:16px}.cart dt{font-weight:600;font-size:13px;color:#5b6573}.cart dd{margin:0 0 8px}
pre{white-space:pre-wrap;background:#fff;border-radius:8px;padding:16px 20px;font:14px/1.5 Consolas,monospace}
iframe{width:100%;height:70vh;border:0;background:#fff;border-radius:8px}.vazio{background:#fff;border-radius:8px;padding:24px;text-align:center;color:#5b6573}
</style></head><body><header><h1>Caixa de email de teste</h1><p>Mensagens enviadas pelo backend local. Nada sai desta máquina.</p></header><main>${corpo}</main></body></html>`;

http.createServer((req, res) => {
  const url = new URL(req.url, `http://${HOST}`);
  const html = (cod, s) => { res.writeHead(cod, { "content-type": "text/html; charset=utf-8" }); res.end(s); };
  if (url.pathname === "/") {
    const arquivos = fs.readdirSync(PASTA).filter(f => /^\d+-\d+\.eml$/.test(f)).sort((a, b) => parseInt(b) - parseInt(a));
    const linhas = arquivos.map(f => {
      const { headers } = separar(fs.readFileSync(path.join(PASTA, f), "latin1"));
      return `<tr><td>${esc(new Date(parseInt(f)).toLocaleString("pt-BR"))}</td><td>${esc(cabecalho(headers.from))}</td>
<td>${esc(cabecalho(headers.to))}</td><td><a href="/m/${f}">${esc(cabecalho(headers.subject) || "(sem assunto)")}</a></td></tr>`;
    }).join("");
    return html(200, pagina("Caixa de email de teste", arquivos.length
      ? `<table><tr><th>Recebido</th><th>De</th><th>Para</th><th>Assunto</th></tr>${linhas}</table>`
      : `<div class="vazio">Nenhum email recebido ainda. Esta página se atualiza sozinha.</div>`,
      '<meta http-equiv="refresh" content="5">'));
  }
  const m = url.pathname.match(/^\/m\/(\d+-\d+\.eml)$/);
  if (m && fs.existsSync(path.join(PASTA, m[1]))) {
    const msg = separar(fs.readFileSync(path.join(PASTA, m[1]), "latin1"));
    const partes = folhas(msg);
    const h = partes.find(p => /^text\/html/i.test(p.headers["content-type"] || ""));
    const t = partes.find(p => /^text\/plain/i.test(p.headers["content-type"] || "text/plain"));
    const corpo = h ? `<iframe sandbox srcdoc="${esc(decodificar(h))}"></iframe>` : `<pre>${esc(t ? decodificar(t) : "")}</pre>`;
    const H = k => esc(cabecalho(msg.headers[k]));
    return html(200, pagina(cabecalho(msg.headers.subject), `<p><a href="/">&larr; Voltar para a caixa</a></p>
<dl class="cart"><dt>De</dt><dd>${H("from")}</dd><dt>Para</dt><dd>${H("to")}</dd><dt>Assunto</dt><dd>${H("subject")}</dd><dt>Data</dt><dd>${H("date")}</dd></dl>${corpo}`));
  }
  html(404, pagina("Não encontrado", '<div class="vazio">Mensagem não encontrada. <a href="/">Voltar</a></div>'));
}).listen(PORTA_WEB, HOST, () => console.log(`Caixa de entrada em http://${HOST}:${PORTA_WEB}`));
