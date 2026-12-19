// Envio diário das notificações (roda no GitHub Actions, ver .github/workflows/notificacoes.yml).
// Precisa só do segredo PUSH_TOKEN (gerado pelo passo4.sql). Nenhuma senha ou chave secreta fica no código.
import { readFileSync } from 'node:fs';
import webpush from 'web-push';

const cfgTxt = readFileSync(new URL('../config.js', import.meta.url), 'utf8');
const url = cfgTxt.match(/supabaseUrl:\s*'([^']+)'/)[1];
const key = cfgTxt.match(/supabaseKey:\s*'([^']+)'/)[1];
const token = process.env.PUSH_TOKEN;

const rpc = async (fn, body) => {
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${fn}: ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
};

// Data de hoje em Belém
export const hojeBelem = (agora = new Date()) => {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Belem' }).format(agora).split('-').map(Number);
  return { y, m: m - 1, d };
};

// Mesma regra dos avisos do site: atrasado, vence em até 5 dias, contrato termina em até 35 dias.
export const montarAvisos = (dados, { y, m, d }) => {
  const dt = (a, b, c) => Date.UTC(a, b, c);
  const hoje = dt(y, m, d);
  const diasMes = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const pagos = new Set(dados.pagos || []);
  const avisos = [];
  for (const c of dados.contratos || []) {
    const im = (dados.imoveis || []).find(i => i.id === c.imovel_id);
    if (!im) continue;
    const dv = Math.min(c.dia_vencimento, diasMes);
    // só cobra dentro das parcelas: da 1ª (mês do início) até a última (~30 dias antes do fim)
    let naParcela = true;
    if (c.inicio) {
      const [iy, im2, id] = c.inicio.split('-').map(Number), [fy2, fm2, fd2] = c.fim.split('-').map(Number);
      const k = (y - iy) * 12 + m - (im2 - 1) + 1, n = Math.max(1, Math.round((dt(fy2, fm2 - 1, fd2) - dt(iy, im2 - 1, id)) / 864e5 / 30.44));
      naParcela = k >= 1 && k <= n;
    }
    if (naParcela && !pagos.has(c.id)) {
      if (dv < d) avisos.push(`Aluguel atrasado · ${im.nome}`);
      else if (dv - d <= 5) avisos.push(dv === d ? `Vence hoje · ${im.nome}` : `Vence em ${dv - d} dia${dv - d > 1 ? 's' : ''} · ${im.nome}`);
    }
    const [fy, fm, fd] = c.fim.split('-').map(Number);
    const diasFim = Math.round((dt(fy, fm - 1, fd) - hoje) / 864e5);
    if (diasFim < 0) avisos.push(`Contrato vencido · ${im.nome}`);
    else if (diasFim <= 35) avisos.push(`Contrato termina em ${diasFim} dia${diasFim === 1 ? '' : 's'} · ${im.nome}`);
  }
  return avisos;
};

const main = async () => {
  if (!token) throw new Error('Falta o segredo PUSH_TOKEN (Settings > Secrets and variables > Actions).');
  const dados = await rpc('push_dados', { t: token });
  const subs = dados.inscricoes || [];
  if (!dados.vapid_publica || !dados.vapid_privada) { console.log('Nenhum aparelho ativou as notificações ainda.'); return; }
  const avisos = montarAvisos(dados, hojeBelem());
  console.log(`${avisos.length} aviso(s), ${subs.length} aparelho(s).`);
  if (!avisos.length || !subs.length) return;
  webpush.setVapidDetails('https://aelyks.github.io/alugueis/', dados.vapid_publica, dados.vapid_privada);
  const msg = JSON.stringify(avisos.length === 1
    ? { title: avisos[0].split(' · ')[0], body: avisos[0].split(' · ').slice(1).join(' · '), tag: 'avisos' }
    : { title: `${avisos.length} avisos de aluguel`, body: avisos.join('\n'), tag: 'avisos' });
  let falhas = 0;
  for (const s of subs) {
    try { await webpush.sendNotification(s, msg, { TTL: 12 * 3600 }); }
    catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) { await rpc('push_remover', { t: token, ep: s.endpoint }); console.log('Aparelho removido (desativado).'); }
      else { falhas++; console.error('Falha ao enviar:', e.statusCode || '', e.body || e.message); }
    }
  }
  if (falhas === subs.length) process.exit(1);
};

if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e.message); process.exit(1); });
