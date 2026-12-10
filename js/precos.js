/* Preços de supermercado: leitura da NFC-e (página da Sefaz ou XML), agrupamento de produtos
   entre lojas e histórico de preço mês a mês.
   Documentos: "nota:<chave>" (uma nota) e "produtos" (catálogo + apelidos de nomes). */
(function (root) {
  'use strict';

  const r2 = v => Math.round(v * 100) / 100;
  const num = s => {
    if (s == null) return null;
    s = String(s).replace(/\s|R\$/g, '');
    if (!s) return null;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    const n = Number(s);
    return isNaN(n) ? null : n;
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const deacc = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
  // Chave de comparação de nomes: sem acento, maiúsculas, sem pontuação, espaços únicos
  const normName = s => deacc(s).toUpperCase().replace(/(\d),(\d)/g, '$1.$2').replace(/[^A-Z0-9.]+/g, ' ').replace(/\s+/g, ' ').trim();
  const SMALL = new Set(['DE', 'DA', 'DO', 'DAS', 'DOS', 'E', 'C', 'COM', 'P', 'S']);
  const prettyName = s => normName(s).split(' ').map((w, i) => {
    const q = /^(\d+(?:\.\d+)?)(KG|G|ML|L|LT|UN|M|MG)$/.exec(w);
    if (q) return q[1].replace('.', ',') + (q[2] === 'L' || q[2] === 'LT' ? 'L' : q[2].toLowerCase());
    if (/\d/.test(w)) return w;
    if (i > 0 && SMALL.has(w)) return w.toLowerCase();
    return w.charAt(0) + w.slice(1).toLowerCase();
  }).join(' ');
  const tokens = s => normName(s).split(' ').filter(w => w.length > 1);
  function similar(a, b) {
    const A = new Set(tokens(a)), B = new Set(tokens(b));
    if (!A.size || !B.size) return 0;
    let inter = 0; A.forEach(t => { if (B.has(t)) inter++; });
    return inter / (A.size + B.size - inter);
  }
  const onlyDigits = s => String(s || '').replace(/\D/g, '');

  /* ---------- link do QR code ---------- */
  // Tira a chave de acesso (44 dígitos) do link ou do texto do QR code
  function chaveFrom(text) {
    const t = String(text || '');
    let m = /[?&]p=(\d{44})/.exec(t) || /chNFe=(\d{44})/i.exec(t) || /(\d{44})/.exec(t.replace(/\s/g, ''));
    return m ? m[1] : null;
  }
  const isUrl = t => /^https?:\/\//i.test(String(t || '').trim());

  /* ---------- página de consulta da Sefaz (HTML) ---------- */
  function parseHtml(html, url) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const txt = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
    const body = txt(doc.body);
    const nota = { itens: [], url: url || '' };

    // Layout padrão (Portal NFC-e, usado pela maioria dos estados)
    const rows = doc.querySelectorAll('#tabResult tr, table.tabResult tr');
    rows.forEach(tr => {
      const nome = txt(tr.querySelector('.txtTit, .txtTit2'));
      if (!nome) return;
      const cod = (/C[óo]digo:\s*([^\s)]+)/i.exec(txt(tr.querySelector('.RCod'))) || [])[1] || '';
      const qtd = num(txt(tr.querySelector('.Rqtd')).replace(/.*:/, ''));
      const un = txt(tr.querySelector('.RUN')).replace(/.*:/, '').trim();
      const vu = num(txt(tr.querySelector('.RvlUnit')).replace(/.*:/, ''));
      const vt = num(txt(tr.querySelector('.valor')));
      if (vu != null || vt != null) nota.itens.push(item(nome, cod, qtd, un, vu, vt));
    });

    // Plano B: lê pelo texto da página (quebrando linha nos blocos)
    if (!nota.itens.length) {
      doc.querySelectorAll('br,tr,li,div,p,h1,h2,h3,h4,td').forEach(el => el.insertAdjacentText(el.tagName === 'BR' ? 'afterend' : 'beforeend', '\n'));
      const alt = parseText(doc.body ? doc.body.textContent : '', url);
      if (alt.itens.length) nota.itens = alt.itens;
    }
    if (!nota.itens.length) {
      const re = /([^()]{3,120}?)\s*\(\s*C[óo]digo:\s*([^\s)]+)\s*\)\s*Qtde\.?:\s*([\d.,]+)\s*UN:\s*([A-Za-z]+)\s*Vl\.?\s*Unit\.?:\s*([\d.,]+)\s*Vl\.?\s*Total\s*:?\s*([\d.,]+)/gi;
      let m;
      while ((m = re.exec(body))) nota.itens.push(item(m[1].replace(/^.*\b(?:Total|[\d,]{3,})\s+/, ''), m[2], num(m[3]), m[4], num(m[5]), num(m[6])));
    }

    nota.loja = txt(doc.querySelector('#u20, .txtTopo')) || (/^(.{3,80}?)\s+CNPJ/.exec(body) || [])[1] || '';
    nota.cnpj = onlyDigits((/CNPJ:?\s*([\d./-]{14,18})/.exec(body) || [])[1]);
    const em = /Emiss[ãa]o:?\s*(\d{2})\/(\d{2})\/(\d{4})/.exec(body) || /(\d{2})\/(\d{2})\/(\d{4})\s+\d{2}:\d{2}/.exec(body);
    nota.data = em ? `${em[3]}-${em[2]}-${em[1]}` : null;
    const tot = /Valor a pagar\s*R?\$?:?\s*([\d.,]+)/i.exec(body) || /Valor total\s*R?\$?:?\s*([\d.,]+)/i.exec(body);
    nota.total = tot ? num(tot[1]) : null;
    nota.chave = onlyDigits(txt(doc.querySelector('.chave'))) || chaveFrom(body.replace(/(\d{4})\s(?=\d{4})/g, '$1')) || chaveFrom(url);
    if (!nota.total && nota.itens.length) nota.total = r2(nota.itens.reduce((s, i) => s + (i.vt || 0), 0));
    return nota;
  }

  // Texto copiado da página da Sefaz (Selecionar tudo › Copiar) e colado no app
  function parseText(text, url) {
    const t = String(text || '').replace(/\r/g, '').replace(/ /g, ' ');
    const nota = { itens: [], url: url || '' };
    const re = /([^\n()]{2,140}?)\s*\(\s*C[óo]d(?:igo|\.)?\s*:?\s*([^\s)]+)\s*\)\s*Qtde\.?\s*:?\s*([\d.,]+)\s*UN\s*:?\s*([A-Za-z]{1,6})\s*Vl\.?\s*Unit\.?\s*:?\s*([\d.,]+)\s*(?:Vl\.?\s*Total\s*:?\s*([\d.,]+))?/gi;
    let m;
    while ((m = re.exec(t))) {
      const nome = m[1].replace(/^.*\bVl\.?\s*Total\s*:?\s*[\d.,]+\s*/i, '').replace(/^\s*\d{1,3}\s*[-–.)]\s+/, '').trim();
      nota.itens.push(item(nome, m[2], num(m[3]), m[4], num(m[5]), num(m[6])));
    }
    const flat = t.replace(/\s+/g, ' ');
    const lines = t.split('\n').map(x => x.trim()).filter(Boolean);
    const ci = lines.findIndex(x => /CNPJ/i.test(x));
    nota.loja = ci > 0 ? lines[ci - 1].replace(/CNPJ.*$/i, '').trim() : (/^(.{3,80}?)\s+CNPJ/.exec(flat) || [])[1] || '';
    if (/CONSULTA|NOTA FISCAL|DOCUMENTO AUXILIAR/i.test(nota.loja)) nota.loja = (/([A-Z0-9][A-Z0-9 &.\-]{3,70}?)\s+CNPJ/.exec(flat) || [])[1] || nota.loja;
    nota.cnpj = onlyDigits((/CNPJ:?\s*([\d./-]{14,18})/.exec(flat) || [])[1]);
    const em = /Emiss[ãa]o:?\s*(\d{2})\/(\d{2})\/(\d{4})/.exec(flat) || /(\d{2})\/(\d{2})\/(\d{4})\s+\d{2}:\d{2}/.exec(flat);
    nota.data = em ? `${em[3]}-${em[2]}-${em[1]}` : null;
    const tot = /Valor a pagar\s*R?\$?:?\s*([\d.,]+)/i.exec(flat) || /Valor total\s*R?\$?:?\s*([\d.,]+)/i.exec(flat);
    nota.total = tot ? num(tot[1]) : (nota.itens.length ? r2(nota.itens.reduce((s, i) => s + (i.vt || 0), 0)) : null);
    nota.chave = chaveFrom(flat.replace(/(\d{4})\s(?=\d{4})/g, '$1')) || chaveFrom(url);
    return nota;
  }

  // Nota enviada pelo favorito "Enviar ao Finanças" (roda na página da Sefaz e manda os itens no endereço)
  function fromCompact(o) {
    const nota = { itens: [], url: '' };
    (o.i || []).forEach(x => { if (x && x[0]) nota.itens.push(item(x[0], x[1], num(x[2]), x[3], num(x[4]), num(x[5]))); });
    nota.loja = String(o.l || '').trim();
    nota.cnpj = onlyDigits(o.c);
    const d = /(\d{2})\/(\d{2})\/(\d{4})/.exec(o.d || '');
    nota.data = d ? `${d[3]}-${d[2]}-${d[1]}` : null;
    nota.total = num(o.t) || (nota.itens.length ? r2(nota.itens.reduce((s, i) => s + (i.vt || 0), 0)) : null);
    nota.chave = /^\d{44}$/.test(o.k || '') ? o.k : null;
    return nota;
  }

  // Código do favorito: procura a lista na página (ou nas molduras da mesma página) e abre o app com os itens
  const BOOKMARKLET = "javascript:(()=>{const ds=[document];document.querySelectorAll('iframe').forEach(f=>{try{if(f.contentDocument)ds.push(f.contentDocument)}catch(e){}});const D=ds.find(x=>x.querySelector('#tabResult'));if(!D){alert('A lista de produtos ainda não apareceu. Espere carregar e toque de novo.');return}const q=(e,s)=>((e.querySelector(s)||{}).textContent||'').replace(/\\s+/g,' ').trim();const v=s=>s.replace(/^[^:]*:/,'').trim();const i=[...D.querySelectorAll('#tabResult tr')].map(r=>[q(r,'.txtTit'),q(r,'.RCod').replace(/\\D/g,''),v(q(r,'.Rqtd')),v(q(r,'.RUN')),v(q(r,'.RvlUnit')),q(r,'.valor')]).filter(x=>x[0]);const b=D.body.innerText||D.body.textContent;const n={l:q(D,'#u20'),c:(b.match(/CNPJ:?\\s*([\\d./-]{14,18})/)||[])[1]||'',d:(b.match(/Emiss\\S*:?\\s*(\\d\\d\\/\\d\\d\\/\\d{4})/)||[])[1]||'',t:q(D,'.txtMax'),k:q(D,'.chave').replace(/\\D/g,''),i};location.href='https://jeffinmf.github.io/Finan-as/#/precos?nota='+encodeURIComponent(JSON.stringify(n))})()";

  function item(nome, cod, qtd, un, vu, vt) {
    nome = String(nome || '').replace(/\s+/g, ' ').trim();
    un = String(un || 'UN').toUpperCase().trim();
    if (vu == null && vt != null && qtd) vu = vt / qtd;
    if (vt == null && vu != null && qtd) vt = vu * qtd;
    return { nome, cod: String(cod || '').trim(), qtd: qtd || 1, un, vu: vu != null ? Math.round(vu * 1000) / 1000 : null, vt: vt != null ? r2(vt) : null };
  }

  /* ---------- XML da NFC-e ---------- */
  function parseXml(xml) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const g = (el, tag) => { const x = el && el.getElementsByTagNameNS('*', tag)[0]; return x ? x.textContent.trim() : ''; };
    const inf = doc.getElementsByTagNameNS('*', 'infNFe')[0];
    if (!inf) throw new Error('Esse arquivo não parece um XML de nota fiscal.');
    const emit = inf.getElementsByTagNameNS('*', 'emit')[0];
    const nota = {
      chave: onlyDigits(inf.getAttribute('Id')),
      loja: g(emit, 'xFant') || g(emit, 'xNome'),
      cnpj: g(emit, 'CNPJ'),
      data: (g(inf, 'dhEmi') || g(inf, 'dEmi')).slice(0, 10) || null,
      total: num(String(g(inf.getElementsByTagNameNS('*', 'ICMSTot')[0], 'vNF')).replace('.', ',')),
      itens: []
    };
    const dot = s => { const n = Number(s); return isNaN(n) ? null : n; };
    Array.from(inf.getElementsByTagNameNS('*', 'det')).forEach(d => {
      const p = d.getElementsByTagNameNS('*', 'prod')[0];
      const it = item(g(p, 'xProd'), g(p, 'cProd'), dot(g(p, 'qCom')), g(p, 'uCom'), dot(g(p, 'vUnCom')), dot(g(p, 'vProd')));
      const ean = g(p, 'cEAN');
      if (/^\d{8,14}$/.test(ean)) it.ean = ean;
      nota.itens.push(it);
    });
    return nota;
  }

  /* ---------- catálogo de produtos ---------- */
  // cat = { prods: { id: { nome, un } }, alias: { chave: id } }
  // chaves de apelido: "e|<EAN>", "c|<CNPJ>|<código>", "n|<nome normalizado>"
  // Código de barras válido (EAN/GTIN): muitos mercados usam como código do produto
  function gtin(c) {
    c = String(c || '');
    if (!/^\d{8}$|^\d{12,14}$/.test(c) || /^0+$/.test(c)) return null;
    const d = c.split('').map(Number), chk = d.pop();
    const s = d.reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0);
    return (10 - s % 10) % 10 === chk ? c.replace(/^0+(?=\d{8})/, '') : null;
  }
  function aliasKeys(it, cnpj) {
    const k = [];
    const e = gtin(it.ean) || gtin(it.cod);
    if (e) k.push('e|' + e);
    if (cnpj && it.cod) k.push('c|' + cnpj + '|' + it.cod);
    k.push('n|' + normName(it.nome));
    return k;
  }
  function findProd(cat, it, cnpj) {
    for (const k of aliasKeys(it, cnpj)) { const id = cat.alias[k]; if (id && cat.prods[id]) return id; }
    return null;
  }
  // Sugere um produto parecido (outro supermercado escreve o nome de outro jeito)
  function suggest(cat, nome, exceptId) {
    let best = null, bs = 0;
    for (const [id, p] of Object.entries(cat.prods)) {
      if (id === exceptId) continue;
      const s = similar(nome, p.nome);
      if (s > bs) { bs = s; best = id; }
    }
    return bs >= 0.5 ? { id: best, score: bs } : null;
  }
  // Liga cada item a um produto, criando produtos novos quando preciso. Devolve quantos são novos.
  function link(cat, nota) {
    let novos = 0;
    nota.itens.forEach(it => {
      let id = it.p && cat.prods[it.p] ? it.p : findProd(cat, it, nota.cnpj);
      if (!id) {
        id = uid();
        cat.prods[id] = { nome: prettyName(it.nome), un: it.un };
        novos++;
        const sg = suggest(cat, it.nome, id);
        if (sg) it.sug = sg.id;
      }
      it.p = id;
      aliasKeys(it, nota.cnpj).forEach(k => { if (!cat.alias[k]) cat.alias[k] = id; });
    });
    return novos;
  }
  // Junta o produto "from" dentro de "to" (todas as notas passam a apontar para "to")
  function merge(cat, notas, from, to) {
    if (from === to || !cat.prods[to]) return [];
    for (const [k, v] of Object.entries(cat.alias)) if (v === from) cat.alias[k] = to;
    delete cat.prods[from];
    const changed = [];
    notas.forEach(n => {
      let ch = false;
      n.itens.forEach(it => { if (it.p === from) { it.p = to; ch = true; } if (it.sug === from || it.sug === to) { delete it.sug; ch = true; } });
      if (ch) changed.push(n);
    });
    return changed;
  }

  /* ---------- histórico ---------- */
  const monthOf = d => (d || '').slice(0, 7);
  function median(a) { const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }

  // Para cada produto: compras (data, loja, preço unitário) e resumo por mês
  function history(cat, notas) {
    const H = {};
    notas.forEach(n => n.itens.forEach(it => {
      if (!it.p || it.vu == null) return;
      const h = H[it.p] || (H[it.p] = { id: it.p, buys: [], months: {} });
      h.buys.push({ data: n.data, loja: n.loja, cnpj: n.cnpj, vu: it.vu, qtd: it.qtd, vt: it.vt, un: it.un, nota: n.chave, nome: it.nome });
    }));
    Object.values(H).forEach(h => {
      h.buys.sort((a, b) => (a.data || '').localeCompare(b.data || ''));
      h.buys.forEach(b => {
        const m = monthOf(b.data);
        const x = h.months[m] || (h.months[m] = { m, prices: [], gasto: 0, qtd: 0 });
        x.prices.push(b.vu); x.gasto += b.vt || 0; x.qtd += b.qtd || 0;
      });
      Object.values(h.months).forEach(x => {
        x.avg = x.prices.reduce((s, v) => s + v, 0) / x.prices.length;
        x.min = Math.min(...x.prices); x.max = Math.max(...x.prices);
        x.gasto = r2(x.gasto);
      });
      h.mkeys = Object.keys(h.months).sort();
      const p = cat.prods[h.id] || {};
      h.nome = p.nome || h.buys[h.buys.length - 1].nome;
      h.un = p.un || h.buys[h.buys.length - 1].un;
      h.last = h.buys[h.buys.length - 1];
    });
    return H;
  }

  // Situação de um produto num mês: preço do mês comparado com o mês anterior com compra
  // e com a referência (mediana dos 6 meses anteriores com compra).
  function status(h, month) {
    const cur = h.months[month];
    const prevKeys = h.mkeys.filter(k => k < month);
    const prev = prevKeys.length ? h.months[prevKeys[prevKeys.length - 1]] : null;
    const ref = prevKeys.slice(-6).map(k => h.months[k].avg);
    const refVal = ref.length ? median(ref) : null;
    const price = cur ? cur.avg : null;
    const varPrev = price != null && prev ? price / prev.avg - 1 : null;
    const varRef = price != null && refVal ? price / refVal - 1 : null;
    let sit = null;
    if (varRef != null) sit = varRef >= 0.08 ? 'caro' : varRef <= -0.05 ? 'barato' : 'normal';
    return { cur, prev, refVal, price, varPrev, varRef, sit };
  }
  // Julga um preço avulso (ex.: item de uma nota nova) contra o histórico antes da data dela
  function judge(h, vu, data) {
    if (!h) return null;
    const before = h.buys.filter(b => b.data && b.data < data && monthOf(b.data) < monthOf(data));
    if (!before.length) return null;
    const ms = {};
    before.forEach(b => { (ms[monthOf(b.data)] = ms[monthOf(b.data)] || []).push(b.vu); });
    const ref = median(Object.keys(ms).sort().slice(-6).map(k => ms[k].reduce((s, v) => s + v, 0) / ms[k].length));
    const v = vu / ref - 1;
    return { ref, v, sit: v >= 0.08 ? 'caro' : v <= -0.05 ? 'barato' : 'normal' };
  }

  // Variação da "sua cesta" no mês: produtos comprados no mês e no mês anterior com compra,
  // pesados pelo gasto no mês.
  function basket(H, month) {
    let w = 0, s = 0, n = 0, up = 0, down = 0;
    Object.values(H).forEach(h => {
      const st = status(h, month);
      if (st.varPrev == null) return;
      const peso = st.cur.gasto || 1;
      w += peso; s += st.varPrev * peso; n++;
      if (st.varPrev > 0.005) up++; else if (st.varPrev < -0.005) down++;
    });
    return { n, up, down, v: w ? s / w : null };
  }

  root.Precos = { BOOKMARKLET, fromCompact, parseHtml, parseText, parseXml, chaveFrom, isUrl, link, merge, findProd, suggest, history, status, judge, basket, normName, prettyName, similar, monthOf };
})(window);
