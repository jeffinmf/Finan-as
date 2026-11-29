/* Regras de negócio: cálculos do orçamento a partir dos documentos guardados.
   Nada aqui fala com o banco; recebe os documentos e devolve números. */
(function (root) {
  'use strict';

  const r2 = v => Math.round((v || 0) * 100) / 100;
  const sum = (arr, f) => r2(arr.reduce((s, x) => s + (f ? f(x) : x) || 0, 0));

  const MES_NOME = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

  function addMonths(key, n) {
    let [y, m] = key.split('-').map(Number);
    m += n;
    while (m > 12) { m -= 12; y++; }
    while (m < 1) { m += 12; y--; }
    return `${y}-${String(m).padStart(2, '0')}`;
  }
  const monthLabel = key => { const [y, m] = key.split('-'); return `${MES_NOME[+m - 1]} ${y}`; };
  const monthShort = key => { const [y, m] = key.split('-'); return `${MES_CURTO[+m - 1]}/${y}`; };

  function allItems(month) {
    const out = [];
    (month.cats || []).forEach(c => (c.items || []).forEach(i => out.push(Object.assign({ cat: c }, i))));
    return out;
  }

  // Parte de uma linha de fatura que vai para o orçamento e parte que vai para terceiros
  function lineSplit(line) {
    const d = line.dest;
    if (!d) return { itemId: null, own: 0, ter: 0 };
    if (d.kind === 'item') return { itemId: d.itemId, own: line.value, ter: 0 };
    if (d.kind === 'split') { const t = r2(line.value * (d.share ?? 0.5)); return { itemId: d.itemId, own: r2(line.value - t), ter: t }; }
    if (d.kind === 'ter') return { itemId: null, own: 0, ter: line.value };
    return { itemId: null, own: 0, ter: 0 };
  }

  /* Calcula tudo de um mês.
     month: documento do mês; faturas: faturas confirmadas cujo orçamento é este mês */
  // Conta de terceiro não marcada como paga até o dia 15 do mês entra no seu orçamento neste item
  const TER_ITEM = { cat: 'diversos', catName: 'Diversos', emoji: '🛒', name: 'Terceiros', dia: 15 };
  const slugP = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sem-nome';
  const terItemId = person => `${TER_ITEM.cat}.terceiros-${slugP(person)}`;
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const terVenceu = (key, hoje) => !!key && (hoje || today()) > `${key}-${String(TER_ITEM.dia).padStart(2, '0')}`;

  function compute(month, faturas, opts) {
    opts = opts || {};
    month = month || { cats: [], income: [], entries: [], terceiros: [] };
    faturas = (faturas || []).filter(f => f.status === 'confirmed');
    const real = {};          // itemId -> valor realizado
    const sources = {};       // itemId -> lista de lançamentos (fatura e manuais)
    const fromFatura = new Set();
    const add = (id, v, src) => { real[id] = r2((real[id] || 0) + v); (sources[id] = sources[id] || []).push(src); };

    let review = 0, reviewN = 0;
    for (const f of faturas) {
      for (const l of f.lines) {
        const s = lineSplit(l);
        if (s.itemId) { add(s.itemId, s.own, { kind: 'fatura', bank: f.bank, line: l, value: s.own }); fromFatura.add(s.itemId); }
        if (!l.dest) { review += l.value; reviewN++; }
      }
    }
    for (const e of month.entries || []) {
      if (e.source === 'planilha' && fromFatura.has(e.itemId)) continue; // a fatura substitui o valor vindo da planilha
      add(e.itemId, e.value, { kind: 'manual', entry: e, value: e.value });
    }

    const terRows = terceiros(month, faturas);
    let monthCats = month.cats || [];
    if (terVenceu(opts.key, opts.today)) {
      const late = terRows.filter(r => !r.paid && r.value > 0);
      const need = {};
      late.forEach(r => { r.noOrcamento = true; const id = terItemId(r.person); need[id] = r.person; add(id, r.value, { kind: 'terceiro', ter: r, value: r.value }); });
      if (late.length) {
        monthCats = monthCats.map(c => Object.assign({}, c, { items: (c.items || []).slice() }));
        let cat = monthCats.find(c => c.id === TER_ITEM.cat) || monthCats.find(c => (c.name || '').toLowerCase() === TER_ITEM.catName.toLowerCase());
        if (!cat) { cat = { id: TER_ITEM.cat, name: TER_ITEM.catName, emoji: TER_ITEM.emoji, group: 'variaveis', color: 'amber', items: [] }; monthCats.push(cat); }
        for (const [id, person] of Object.entries(need)) {
          const ex = monthCats.some(c => c.items.some(i => i.id === id));
          if (!ex) cat.items.push({ id, name: `${TER_ITEM.name} · ${person}`, plan: 0, auto: true });
        }
      }
    }

    const groups = { fixos: { plan: 0, real: 0, proj: 0, cats: [] }, variaveis: { plan: 0, real: 0, proj: 0, cats: [] } };
    const cats = monthCats.map(c => {
      const items = (c.items || []).map(i => {
        const rv = real[i.id];
        return Object.assign({}, i, { real: rv == null ? null : rv, sources: sources[i.id] || [] });
      });
      const cc = Object.assign({}, c, { items, plan: sum(items, i => i.plan), real: sum(items, i => i.real || 0), proj: sum(items, i => Math.max(i.plan || 0, i.real || 0)) });
      const g = groups[c.group] || groups.variaveis;
      g.cats.push(cc); g.plan = r2(g.plan + cc.plan); g.real = r2(g.real + cc.real); g.proj = r2(g.proj + cc.proj);
      return cc;
    });

    const incomePlan = sum(month.income || [], i => i.plan);
    const incomeRealSet = (month.income || []).some(i => i.real != null && i.real !== '');
    const incomeReal = sum(month.income || [], i => i.real || 0);
    const income = sum(month.income || [], i => (i.real != null && i.real !== "" ? i.real : i.plan));
    const despPlan = r2(groups.fixos.plan + groups.variaveis.plan);
    const despReal = r2(groups.fixos.real + groups.variaveis.real);
    const aportePlan = r2(incomePlan - despPlan);
    const investido = sum(Object.values(month.invest || {}), x => (x.aporte || 0) - (x.resgate || 0));

    return {
      cats, groups, incomePlan, incomeReal, incomeRealSet, income,
      despPlan, despReal, despProj: r2(groups.fixos.proj + groups.variaveis.proj), aportePlan,
      sobra: r2(income - groups.fixos.proj - groups.variaveis.proj), investido,
      review: r2(review), reviewN, terceiros: terRows
    };
  }

  // Lista de contas de terceiros do mês: manuais + linhas de fatura marcadas para alguém
  function terceiros(month, faturas) {
    const rows = [];
    const paid = month.terceirosPaid || {};
    const linked = {};
    for (const f of faturas || []) {
      if (f.status !== 'confirmed') continue;
      for (const l of f.lines) {
        const s = lineSplit(l);
        if (!s.ter) continue;
        if (l.dest.terId) { linked[l.dest.terId] = (linked[l.dest.terId] || 0) + s.ter; continue; }
        rows.push({
          id: 'f:' + l.id, desc: l.dest.desc || l.desc, person: l.dest.person, value: s.ter,
          parc: l.parc, paid: !!paid['f:' + l.id], fromFatura: true, split: l.dest.kind === 'split'
        });
      }
    }
    for (const t of month.terceiros || []) {
      rows.push(Object.assign({}, t, { value: linked[t.id] != null ? r2(linked[t.id]) : t.value, fromFatura: linked[t.id] != null }));
    }
    for (const r of rows) {
      r.restante = r.parc ? r2(Math.max(0, r.parc.total - r.parc.n) * r.value) : 0;
    }
    return rows;
  }

  // Cria o mês seguinte a partir de um mês: copia o plano e avança as parcelas
  function nextMonthFrom(month) {
    const adv = p => p ? { n: p.n + 1, total: p.total } : undefined;
    const cats = (month.cats || []).map(c => ({
      ...c,
      items: (c.items || []).filter(i => !i.parc || i.parc.n < i.parc.total).map(i => {
        const it = { ...i };
        delete it.real; delete it.sources; delete it.cat;
        if (i.parc) it.parc = adv(i.parc);
        return it;
      })
    }));
    return {
      cats,
      income: (month.income || []).map(i => ({ id: i.id, name: i.name, plan: i.plan, real: null })),
      entries: [],
      terceiros: (month.terceiros || []).filter(t => !t.parc || t.parc.n < t.parc.total)
        .map(t => ({ ...t, parc: adv(t.parc), paid: false, source: 'manual' })),
      invest: {}
    };
  }

  // Parcelas ativas no mês
  function parcelas(month) {
    return allItems(month).filter(i => i.parc).map(i => {
      const left = i.parc.total - i.parc.n; // parcelas depois desta
      return { ...i, left, restante: r2(left * (i.plan || 0)) };
    }).sort((a, b) => b.left - a.left);
  }

  // Carteira: saldo de cada classe acumulado mês a mês desde o início
  function carteira(settings, months, upto) {
    const classes = (settings && settings.investClasses) || [];
    const keys = Object.keys(months).filter(k => k <= upto).sort();
    const saldo = {};
    classes.forEach(c => { saldo[c.id] = c.saldoInicial || 0; });
    let prev = Object.assign({}, saldo);
    for (const k of keys) {
      prev = Object.assign({}, saldo);
      const inv = months[k].invest || {};
      classes.forEach(c => {
        const x = inv[c.id] || {};
        saldo[c.id] = r2(saldo[c.id] + (x.aporte || 0) - (x.resgate || 0) + (x.rend || 0));
      });
    }
    return classes.map(c => ({ ...c, anterior: keys.includes(upto) ? prev[c.id] : saldo[c.id], atual: saldo[c.id] }));
  }

  const api = { compute, TER_ITEM, terItemId, terVenceu, terceiros, nextMonthFrom, parcelas, carteira, allItems, lineSplit, addMonths, monthLabel, monthShort, MES_CURTO, MES_NOME, r2 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Model = api;
})(typeof window !== 'undefined' ? window : globalThis);
