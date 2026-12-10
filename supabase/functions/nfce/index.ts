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
    if (p && u.hostname.endsWith('sefa.pa.gov.br')) tries.unshift('https://app.sefa.pa.gov.br/consulta-nfce-api/api/extranet/qrcode?p=' + encodeURIComponent(p));
    const errs: string[] = [];
    for (const start of tries) {
      try { return json(await fetchPage(start)); }
      catch (e) {
        const m = (e as Error).name === 'TimeoutError' ? 'tempo esgotado' : ((e as Error).message || String(e));
        errs.push(new URL(start).protocol + ' ' + m);
        console.error('nfce', u.hostname, start.slice(0, 5), m);
      }
    }
    return json({ error: 'A Sefaz (' + u.hostname + ') não respondeu: ' + errs.join('; ') }, 502);
  } catch (e) {
    return json({ error: 'Erro ao buscar a nota: ' + ((e as Error).message || e) }, 502);
  }
});

async function fetchPage(start: string) {
  let cur = start;
  for (let i = 0; i < 6; i++) {
    const r = await fetch(cur, {
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
        Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9',
      },
      signal: AbortSignal.timeout(30000),
    });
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
