// Busca a página pública de consulta da NFC-e (link do QR code do cupom) na Sefaz do estado.
// O navegador não pode buscar direto (CORS), então o app pede por aqui.
// Só aceita endereços de Sefaz/Fazenda (.gov.br) e só para usuários logados no app.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const allowed = (u: URL) =>
  /^https?:$/.test(u.protocol) && u.hostname.endsWith('.gov.br') && /(sefaz|fazenda|sef|nfce|nfe|sat|receita|svrs)/i.test(u.hostname);

async function loggedIn(req: Request) {
  const auth = req.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return false;
  const r = await fetch(Deno.env.get('SUPABASE_URL') + '/auth/v1/user', {
    headers: { Authorization: auth, apikey: Deno.env.get('SUPABASE_ANON_KEY') || '' },
  });
  return r.ok;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    if (!(await loggedIn(req))) return json({ error: 'Entre no app para importar notas.' }, 401);
    const { url } = await req.json();
    let u: URL;
    try { u = new URL(String(url || '').trim()); } catch { return json({ error: 'Link inválido.' }, 400); }
    if (!allowed(u)) return json({ error: 'Esse link não é de uma Sefaz (.gov.br).' }, 400);
    // Tenta o endereço do QR; se a Sefaz não responder, tenta de novo trocando http/https
    const alt = new URL(u.toString()); alt.protocol = u.protocol === 'https:' ? 'http:' : 'https:';
    const tries = [u.toString(), alt.toString()];
    // Pará: a página do QR só carrega um app que busca a nota neste endereço (o mesmo que o navegador usa)
    const p = u.searchParams.get('p');
    if (p && u.hostname.endsWith('sefa.pa.gov.br')) {
      const api = 'app.sefa.pa.gov.br/consulta-nfce-api/api/extranet/qrcode?p=' + encodeURIComponent(p);
      tries.unshift('https://' + api, 'h1:https://' + api, 'http://' + api);
    }
    const errs: string[] = [];
    for (const start of tries) {
      try { return json(await fetchPage(start)); }
      catch (e) {
        const m = (e as Error).name === 'TimeoutError' ? 'tempo esgotado' : ((e as Error).message || String(e)).slice(0, 160);
        errs.push(start.slice(0, 40) + ': ' + m);
        console.error('nfce', start.slice(0, 50), m);
      }
    }
    return json({ error: 'A Sefaz (' + u.hostname + ') não respondeu: ' + errs.join('; ') }, 502);
  } catch (e) {
    return json({ error: 'Erro ao buscar a nota: ' + ((e as Error).message || e) }, 502);
  }
});

let h1: unknown = null;
function http1() {
  // deno-lint-ignore no-explicit-any
  const D = Deno as any;
  if (!h1 && D.createHttpClient) { try { h1 = D.createHttpClient({ http2: false }); } catch (e) { console.error('h1', String(e)); } }
  return h1;
}

async function fetchPage(start: string) {
  const useH1 = start.startsWith('h1:');
  let cur = useH1 ? start.slice(3) : start;
  for (let i = 0; i < 6; i++) {
    const isApi = cur.includes('/consulta-nfce-api/');
    const init: Record<string, unknown> = {
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
        Accept: isApi ? 'application/json, text/plain, */*' : 'text/html,application/xhtml+xml,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9',
        ...(isApi ? { Referer: 'https://app.sefa.pa.gov.br/consulta-nfce/', 'X-Requested-With': 'XMLHttpRequest' } : {}),
      },
      signal: AbortSignal.timeout(isApi ? 15000 : 25000),
    };
    if (useH1 && http1()) init.client = http1();
    const r = await fetch(cur, init as RequestInit);
    const loc = r.headers.get('location');
    if (r.status >= 300 && r.status < 400 && loc) {
      const nu = new URL(loc, cur);
      if (!allowed(nu)) throw new Error('redirecionou para ' + nu.hostname);
      cur = nu.toString();
      continue;
    }
    const buf = new Uint8Array(await r.arrayBuffer());
    const ct = r.headers.get('content-type') || '';
    const cs = /charset=([\w-]+)/i.exec(ct)?.[1] || (/<meta[^>]+charset=["']?([\w-]+)/i.exec(new TextDecoder('latin1').decode(buf.slice(0, 2048)))?.[1]) || 'utf-8';
    let html = '';
    try { html = new TextDecoder(cs).decode(buf); } catch { html = new TextDecoder('utf-8').decode(buf); }
    console.log('nfce ok', new URL(cur).hostname, r.status, html.length);
    return { status: r.status, url: cur, html: html.slice(0, 1_500_000) };
  }
  throw new Error('redirecionamentos demais');
}
