/* Leitura de faturas em PDF (Sicredi e Sicoob) e
   classificação de cada compra num item do orçamento.
   Funciona no navegador (window.Fatura) e no Node (module.exports), para testes. */
(function (root) {
  'use strict';

  const MESES = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };

  function parseValor(s) {
    return Number(String(s).replace(/[R$\s.]/g, '').replace(',', '.'));
  }
  const round2 = v => Math.round(v * 100) / 100;

  /* ---------- PDF -> linhas de texto ---------- */

  // pages: [{ items: [{str, x, y}] }]  (y cresce para cima, como no PDF)
  function buildRows(pages) {
    const rows = [];
    pages.forEach((pg, pi) => {
      const items = pg.items.filter(it => it.str && it.str.trim()).slice().sort((a, b) => b.y - a.y || a.x - b.x);
      const pageRows = [];
      for (const it of items) {
        let row = pageRows.find(r => Math.abs(r.y - it.y) < 2.5);
        if (!row) { row = { page: pi, y: it.y, items: [] }; pageRows.push(row); }
        row.items.push(it);
      }
      pageRows.sort((a, b) => b.y - a.y);
      for (const r of pageRows) {
        r.items.sort((a, b) => a.x - b.x);
        r.x = r.items[0].x;
        let t = '';
        let end = null;
        for (const i of r.items) {
          const gap = end == null || i.w == null ? 99 : i.x - end;
          t += (t && gap > 1.5 ? ' ' : '') + i.str;
          end = i.w == null ? null : i.x + i.w;
        }
        r.text = t.replace(/\s+/g, ' ').trim();
        rows.push(r);
      }
    });
    return rows;
  }

  async function extractPages(pdfjsLib, data) {
    const doc = await pdfjsLib.getDocument({ data }).promise;
    const pages = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      pages.push({ items: tc.items.map(i => ({ str: i.str, x: i.transform[4], y: i.transform[5], w: i.width })) });
    }
    return pages;
  }

  function detectBank(rows) {
    const all = rows.map(r => r.text).join('\n');
    if (/lan[cç]amentos\s*-\s*sicoob/i.test(all)) return 'sicoob';
    if (/sicredi/i.test(all)) return 'sicredi';
    if (/sicoob|bancoob/i.test(all)) return 'sicoob';
    return 'desconhecido';
  }

  /* ---------- Sicredi ---------- */

  const TX_SICREDI = /^(\d{2})\/\s?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\s+(\d{2}:\d{2})\s*(.*?)\s*(-?)\s*R\$\s*([\d.]+,\d{2})$/i;

  function parseSicredi(rows) {
    const out = { bank: 'sicredi', due: null, total: null, cards: [], lines: [], warnings: [] };
    const all = rows.map(r => r.text).join('\n');
    let m = all.match(/Vencimento\s+(\d{2})\/(\d{2})\/(\d{4})/);
    if (m) out.due = `${m[3]}-${m[2]}-${m[1]}`;
    m = all.match(/Total fatura de \S+\s+R\$\s*([\d.]+,\d{2})/i) || all.match(/Total desta Fatura\s+([\d.]+,\d{2})/i);
    if (m) out.total = parseValor(m[1]);
    const dueY = out.due ? +out.due.slice(0, 4) : new Date().getFullYear();
    const dueM = out.due ? +out.due.slice(5, 7) : 12;

    let card = null;
    const cardsByFinal = {};
    const used = new Set();
    rows.forEach((r, idx) => {
      const t = r.text;
      let c = t.match(/^Cart[aã]o\s+(.*?)\s*\(final\s+(\d{4})\s*\)$/i);
      if (c) {
        const final = c[2];
        let tipo = 'Titular';
        if (/adicional/i.test(c[1])) tipo = 'Adicional';
        else if (/virtual/i.test(c[1])) tipo = 'Virtual';
        const nome = c[1].replace(/^(adicional|virtual)\s+/i, '').trim();
        if (!cardsByFinal[final]) { cardsByFinal[final] = { final, tipo, nome, total: null }; out.cards.push(cardsByFinal[final]); }
        card = cardsByFinal[final];
        return;
      }
      c = t.match(/^Total cart[aã]o.*\(final\s+(\d{4})\s*\)\s+R\$\s*([\d.]+,\d{2})/i);
      if (c) { if (cardsByFinal[c[1]]) cardsByFinal[c[1]].total = parseValor(c[2]); return; }
      const tx = t.match(TX_SICREDI);
      if (!tx) return;
      let [, dd, mon, hora, mid, neg, val] = tx;
      let valor = parseValor(val) * (neg ? -1 : 1);
      mid = mid.replace(/\s*\b(BRL|US\$|USD|EUR)\s[\s\S]*$/, '').trim();
      let city = '', canal = '', rest = mid;
      const ch = mid.match(/^(.*?)\s*\b(Presencial|Online)\b\s*(.*)$/i);
      if (ch) { city = ch[1].trim(); canal = ch[2]; rest = ch[3].trim(); }
      let parc = null;
      const pm = rest.match(/(?:^|\s)(\d{2})\/(\d{2})$/);
      if (pm) { parc = { n: +pm[1], total: +pm[2] }; rest = rest.slice(0, pm.index).trim(); }
      if (!rest) {
        // descrição quebrada em duas linhas (ex.: Anthropic): junta as linhas vizinhas sem data
        const near = rows.filter((o, j) => j !== idx && o.page === r.page && Math.abs(o.y - r.y) < 14 && !TX_SICREDI.test(o.text) && !used.has(j));
        near.sort((a, b) => b.y - a.y);
        near.forEach(o => used.add(rows.indexOf(o)));
        rest = near.map(o => o.text).reduce((acc, s) => acc.endsWith('-') ? acc.slice(0, -1) + s : (acc ? acc + ' ' + s : s), '');
      }
      const desc = rest.replace(/\s+/g, ' ').trim();
      if (/pagamento de fatura/i.test(desc)) return;
      const mes = MESES[mon.toLowerCase()];
      const ano = mes > dueM ? dueY - 1 : dueY;
      out.lines.push({
        date: `${ano}-${String(mes).padStart(2, '0')}-${dd}`, hora, desc, city, canal, parc,
        value: round2(valor), card: card ? card.final : '', cardTipo: card ? card.tipo : ''
      });
    });
    finish(out);
    return out;
  }

  /* ---------- Sicoob ---------- */

  // "05 MAR  LOJA  CIDADE  R$ 10,00": data com o mês por extenso e sem ano, sem hora.
  const DATA_SICOOB = /^(\d{1,2})\s+(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\b/i;
  const TX_SICOOB = /^(\d{1,2})\s+(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\s+(.+?)\s*(-?)\s*R\$\s*(-?)\s*([\d.]+,\d{2})\s*(-?)$/i;

  function parseSicoob(rows) {
    const out = { bank: 'sicoob', due: null, total: null, cards: [], lines: [], warnings: [] };
    const all = rows.map(r => r.text).join('\n');
    let m = all.match(/vencimento\s+(\d{1,2})\s+(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\s+(\d{4})/i);
    if (m) out.due = `${m[3]}-${String(MESES[m[2].toLowerCase()]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    m = all.match(/valor total de\s+R\$\s*([\d.]+,\d{2})/i) || all.match(/^saldo total\s+=\s*([\d.]+,\d{2})/im);
    if (m) out.total = parseValor(m[1]);
    const dueY = out.due ? +out.due.slice(0, 4) : new Date().getFullYear();
    const dueM = out.due ? +out.due.slice(5, 7) : 12;
    // o nome do titular vem na linha logo acima de "REF 01 MAR A 31 MAR"
    const ref = rows.findIndex(r => /^REF\s+\d/i.test(r.text));
    const titular = ref > 0 ? rows[ref - 1].text.split(' ')[0].toUpperCase() : '';

    let dentro = false, card = null, cidadeX = null;
    for (const r of rows) {
      const t = r.text;
      if (/^lan[cç]amentos\b/i.test(t)) { dentro = true; continue; }
      if (/^veja como voc[eê] usou/i.test(t)) { dentro = false; continue; }
      if (!dentro) continue;
      if (/^data\s+descri/i.test(t)) {
        const h = r.items.find(i => /^cidade$/i.test(i.str.trim()));
        cidadeX = h ? h.x : null;
        continue;
      }
      if (DATA_SICOOB.test(t)) {
        const tx = t.match(TX_SICOOB);
        if (!tx) { out.warnings.push('Não consegui ler esta linha da fatura: ' + t); continue; }
        const [, dd, mon, mid, n1, n2, val, n3] = tx;
        const neg = n1 || n2 || n3;
        // separa a cidade pela posição da coluna (o texto dela é centralizado)
        let city = '';
        if (cidadeX != null) {
          city = r.items.filter(i => i.x + (i.w || 0) / 2 >= cidadeX && !/R\$|^[-\d.,\s]+$/.test(i.str)).map(i => i.str.trim()).join(' ').replace(/\s+/g, ' ').trim();
        }
        let desc = mid.trim();
        if (city && desc.length > city.length && desc.endsWith(city)) desc = desc.slice(0, -city.length).trim();
        else city = '';
        if (/^(pagamento|pgto)\b/i.test(desc) && (neg || /fatura|recebid|efetuad/i.test(desc))) continue;
        let parc = null;
        const pm = desc.match(/\s(?:parc(?:ela)?\.?\s*)?(\d{1,2})\s*\/\s*(\d{1,2})$/i);
        if (pm && +pm[1] >= 1 && +pm[1] <= +pm[2]) { parc = { n: +pm[1], total: +pm[2] }; desc = desc.slice(0, pm.index).trim(); }
        const mes = MESES[mon.toLowerCase()];
        const ano = mes > dueM ? dueY - 1 : dueY;
        out.lines.push({
          date: `${ano}-${String(mes).padStart(2, '0')}-${dd.padStart(2, '0')}`, hora: '', desc, city, canal: '', parc,
          value: round2(parseValor(val) * (neg ? -1 : 1)), card: card ? card.final : '', cardTipo: card ? card.tipo : ''
        });
        continue;
      }
      let c = t.match(/^total de\s.*R\$\s*(-?)\s*([\d.]+,\d{2})$/i);
      if (c) { if (card) card.total = parseValor(c[2]) * (c[1] ? -1 : 1); continue; }
      c = t.match(/^(\D+?)\s+(\d{4})$/); // "NOME DO PORTADOR 1234"
      if (c) {
        card = out.cards.find(x => x.final === c[2]);
        if (!card) {
          card = { final: c[2], tipo: !titular || c[1].split(' ')[0].toUpperCase() === titular ? 'Titular' : 'Adicional', nome: c[1].trim(), total: null };
          out.cards.push(card);
        }
      }
    }
    finish(out);
    return out;
  }

  /* ---------- Outros layouts (leitura genérica) ---------- */

  const TX_GENERIC = /^(\d{2})\/(\d{2})(?:\/(\d{2,4}))?\s+(.+?)\s+(-?)\s*(?:R\$\s*)?(-?[\d.]+,\d{2})\s*(-|D|C)?$/i;

  function parseGenerico(rows, bank) {
    const out = { bank, due: null, total: null, cards: [], lines: [], warnings: ['Leitura experimental: confira os valores com o PDF.'] };
    const all = rows.map(r => r.text).join('\n');
    let m = all.match(/vencimento[^\d]{0,20}(\d{2})\/(\d{2})\/(\d{4})/i);
    if (m) out.due = `${m[3]}-${m[2]}-${m[1]}`;
    m = all.match(/total (?:da|desta) fatura[^\d]{0,20}([\d.]+,\d{2})/i);
    if (m) out.total = parseValor(m[1]);
    const dueY = out.due ? +out.due.slice(0, 4) : new Date().getFullYear();
    const dueM = out.due ? +out.due.slice(5, 7) : 12;
    let card = '';
    for (const r of rows) {
      const cm = r.text.match(/final\s+(\d{4})/i);
      if (cm && !TX_GENERIC.test(r.text)) { card = cm[1]; if (!out.cards.find(c => c.final === card)) out.cards.push({ final: card, tipo: 'Cartão', nome: '', total: null }); }
      const tx = r.text.match(TX_GENERIC);
      if (!tx) continue;
      let [, dd, mm, yy, mid, neg, val, dc] = tx;
      if (+mm < 1 || +mm > 12) continue;
      let desc = mid.trim();
      if (/pagamento|pgto|saldo anterior|total/i.test(desc)) continue;
      let parc = null;
      const pm = desc.match(/(?:^|\s)(?:parc\.?\s*)?(\d{1,2})\s*\/\s*(\d{1,2})$/i);
      if (pm) { parc = { n: +pm[1], total: +pm[2] }; desc = desc.slice(0, pm.index).trim(); }
      let valor = parseValor(val.replace('-', ''));
      if (neg || val.startsWith('-') || /^C$/i.test(dc || '')) valor = -valor;
      let ano = yy ? (yy.length === 2 ? 2000 + +yy : +yy) : (+mm > dueM ? dueY - 1 : dueY);
      out.lines.push({ date: `${ano}-${mm}-${dd}`, hora: '', desc, city: '', canal: '', parc, value: round2(valor), card, cardTipo: '' });
    }
    finish(out);
    return out;
  }

  function finish(out) {
    const seen = {};
    out.lines.forEach(l => {
      const base = [out.bank, l.card, l.date, l.hora, l.desc, l.parc ? l.parc.n + '/' + l.parc.total : '', l.value].join('|');
      seen[base] = (seen[base] || 0) + 1;
      l.id = hash(base + '#' + seen[base]);
    });
    out.sum = round2(out.lines.reduce((s, l) => s + l.value, 0));
    out.confere = out.total != null && Math.abs(out.sum - out.total) < 0.05;
    for (const c of out.cards) {
      c.sum = round2(out.lines.filter(l => l.card === c.final).reduce((s, l) => s + l.value, 0));
    }
    if (out.due) out.month = out.due.slice(0, 7);
  }

  function hash(s) {
    let h1 = 0x811c9dc5, h2 = 0x1234567;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619);
      h2 = Math.imul(h2 ^ c, 2246822507);
    }
    return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
  }

  function parse(pages) {
    const rows = buildRows(pages);
    const bank = detectBank(rows);
    if (bank === 'sicredi') return parseSicredi(rows);
    if (bank === 'sicoob') {
      const p = parseSicoob(rows);
      if (p.lines.length) return p;
    }
    return parseGenerico(rows, bank);
  }

  /* ---------- Classificação ---------- */

  function normKey(desc) {
    return String(desc || '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/[^a-z\s]/g, ' ')
      .replace(/\s+/g, ' ').trim()
      .split(' ').slice(0, 3).join(' ');
  }

  function findRule(rules, desc) {
    const k = normKey(desc);
    let best = null;
    for (const key of Object.keys(rules || {})) {
      if (key && (k === key || k.startsWith(key + ' ') || k.startsWith(key))) {
        if (!best || key.length > best.length) best = key;
      }
    }
    return best ? { key: best, rule: rules[best] } : null;
  }

  // month: documento do mês (cats, terceiros). rules: {chave: destino}
  // Destinos: {kind:'item', itemId} | {kind:'ter', person, desc} | {kind:'split', itemId, person, share} | {kind:'ignore'}
  function classify(line, month, rules) {
    const items = [];
    (month.cats || []).forEach(c => c.items.forEach(i => items.push(i)));
    if (line.parc) {
      const near = (a, b) => Math.abs(a - b) <= Math.max(1, Math.abs(b) * 0.03);
      const it = items.find(i => i.parc && i.parc.total === line.parc.total && i.parc.n === line.parc.n && near(line.value, i.plan));
      if (it) return { dest: { kind: 'item', itemId: it.id }, why: 'parcela ' + line.parc.n + '/' + line.parc.total + ' reconhecida' };
      const t = (month.terceiros || []).find(x => x.parc && x.parc.total === line.parc.total && x.parc.n === line.parc.n && near(line.value, x.value));
      if (t) return { dest: { kind: 'ter', person: t.person, desc: t.desc, terId: t.id }, why: 'parcela de ' + t.person };
    }
    const r = findRule(rules, line.desc);
    if (r) {
      const d = r.rule;
      if ((d.kind === 'item' || d.kind === 'split') && !items.find(i => i.id === d.itemId)) {
        return { dest: null, why: 'o item lembrado não existe neste mês' };
      }
      return { dest: Object.assign({}, d), why: 'pelo nome da loja' };
    }
    return { dest: null, why: '' };
  }

  const api = { parse, buildRows, extractPages, normKey, findRule, classify, parseValor, hash };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Fatura = api;
})(typeof window !== 'undefined' ? window : globalThis);
