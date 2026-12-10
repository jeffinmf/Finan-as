/* Telas do app. Renderização simples com strings: cada mudança redesenha a tela atual. */
(function () {
  'use strict';
  const M = window.Model, F = window.Fatura, Store = window.Store;

  /* ---------- utilidades ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = v => (v == null || isNaN(v)) ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const brl = v => (v == null || isNaN(v)) ? '—' : 'R$ ' + fmt(v);
  const k0 = v => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  const parseNum = s => {
    if (typeof s === 'number') return s;
    s = String(s || '').trim().replace(/[R$\s]/g, '');
    if (!s) return null;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    const n = Number(s);
    return isNaN(n) ? null : Math.round(n * 100) / 100;
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const slug = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || uid();
  const clone = o => JSON.parse(JSON.stringify(o));
  const today = () => new Date().toISOString().slice(0, 10);
  const dmy = iso => iso ? iso.slice(8, 10) + '/' + M.MES_CURTO[+iso.slice(5, 7) - 1] : '';
  const $ = sel => document.querySelector(sel);

  const PAL = {
    indigo: ['#E0E7FF', '#3730A3'], blue: ['#DBEAFE', '#1E40AF'], green: ['#DCFCE7', '#166534'], teal: ['#CCFBF1', '#115E59'],
    pink: ['#FCE7F3', '#9D174D'], violet: ['#EDE9FE', '#5B21B6'], amber: ['#FEF3C7', '#92400E']
  };
  const col = c => PAL[c] || PAL.indigo;
  const GROUPS = [['fixos', 'Fixos', '#4338CA'], ['variaveis', 'Variáveis', '#F59E0B']];

  const ICON = {
    painel: 'M3 3h8v10H3zM13 3h8v6h-8zM13 11h8v10h-8zM3 15h8v6H3z',
    orcamento: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
    fatura: 'M14 3H6v18h12V7zM14 3v4h4M12 11v6M9 14l3 3 3-3',
    parcelas: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
    investimentos: 'M3 17l6-6 4 4 8-8M15 7h6v6',
    terceiros: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9',
    ano: 'M4 20V10M10 20V4M16 20v-8M2 20h20',
    precos: 'M3 3h2l2.4 12.2a2 2 0 0 0 2 1.6h8.3a2 2 0 0 0 2-1.5L21 8H6M10 21h.01M18 21h.01',
    ajustes: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    plus: 'M12 5v14M5 12h14', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6', check: 'M20 6L9 17l-5-5',
    warn: 'M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
    more: 'M5 12h.01M12 12h.01M19 12h.01', x: 'M18 6L6 18M6 6l12 12', edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z', cloud: 'M18 10h-1.3A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z'
  };
  const ic = (name, size = 20, sw = 2) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[name] || name}"></path></svg>`;

  const NAV = [
    ['painel', 'Painel'], ['orcamento', 'Orçamento'], ['fatura', 'Importar fatura'], ['parcelas', 'Parcelas'],
    ['investimentos', 'Investimentos'], ['terceiros', 'Contas de terceiros'], ['precos', 'Preços'], ['ano', 'Visão anual'], ['ajustes', 'Ajustes']
  ];

  /* ---------- estado ---------- */
  const now = new Date();
  const S = {
    route: 'painel',
    month: null,
    open: {},        // categorias abertas no orçamento
    sel: null,       // item selecionado
    fatKey: null,    // fatura aberta
    fatOpen: { rev: true },
    lancar: { type: 'despesa' },
    pr: { q: '', prod: null, nota: null, msg: null, busy: false, fail: null, atalho: false },
    year: null,
    modal: null,
    remember: true
  };

  /* ---------- acesso aos dados ---------- */
  const settings = () => Store.get('settings') || { people: [], investClasses: [] };
  const rules = () => (Store.get('rules') || { merchants: {} }).merchants || {};
  const monthDoc = k => Store.get('month:' + k);
  const monthKeys = () => Store.keys('month:').map(k => k.slice(6));
  const faturasOf = k => Store.keys('fatura:').filter(x => x.endsWith(':' + k)).map(x => Object.assign({ key: x }, Store.get(x)));
  const comp = k => M.compute(monthDoc(k), faturasOf(k), { key: k });
  function saveMonth(k, doc) { Store.put('month:' + k, doc); }
  function editMonth(k, fn) { const d = clone(monthDoc(k)); fn(d); saveMonth(k, d); }
  function findItem(month, id) {
    for (const c of month.cats || []) { const it = (c.items || []).find(i => i.id === id); if (it) return { cat: c, item: it }; }
    return null;
  }
  function itemLabel(month, id) { const f = findItem(month, id); return f ? f.cat.name + ' › ' + f.item.name : '(item removido)'; }

  /* ---------- casca ---------- */
  const root = document.getElementById('app');

  function shell(content) {
    const nav = NAV.map(([r, l]) => `<a href="#/${r}" class="${S.route === r ? 'on' : ''}" title="${l}">${ic(ICON[r])}<span>${l}</span></a>`).join('');
    const tab = (r, l) => `<a href="#/${r}" class="${S.route === r ? 'on' : ''}">${ic(ICON[r], 22)}${l}</a>`;
    return `<div class="app">
      <aside class="side">
        <div class="brand"><i>${ic('investimentos', 18, 2.4).replace('currentColor', '#fff')}</i><span>Finanças</span></div>
        <nav class="nav" aria-label="Menu principal">${nav}</nav>
        ${syncHtml()}
      </aside>
      <main class="main" id="view">${content}</main>
      <nav class="tabbar" aria-label="Menu">
        ${tab('painel', 'Painel')}${tab('orcamento', 'Orçamento')}
        <a href="#/lancar" class="plus" aria-label="Lançar">${ic('plus', 26, 2.6)}</a>
        ${tab('fatura', 'Fatura')}
        <button data-act="menu" class="${['parcelas', 'investimentos', 'terceiros', 'precos', 'ano', 'ajustes'].includes(S.route) ? 'on' : ''}">${ic('more', 22, 3)}Mais</button>
      </nav>
    </div>${S.modal ? modalHtml() : ''}`;
  }

  function syncHtml() {
    const st = Store.status;
    const stTxt = { ok: 'Sincronizado', saving: 'Salvando…', offline: 'Sem internet: salvo neste aparelho', error: 'Erro ao salvar, tentando de novo' }[st] || '';
    return `<div class="sync ${st}" role="status">${ic(st === 'ok' ? 'check' : 'cloud', 16)}<span>${stTxt}</span></div>`;
  }

  function monthNav(page, extra = '') {
    return `<header class="top">
      <div class="mnav">
        <button class="icobtn" data-act="prev" aria-label="Mês anterior">${ic('left', 18, 2.2)}</button>
        <div class="mtitle">${page ? `<span class="tiny muted" style="font-weight:700;text-transform:uppercase;letter-spacing:.04em">${page}</span>` : ''}<h1>${M.monthLabel(S.month)}</h1></div>
        <button class="icobtn" data-act="next" aria-label="Próximo mês">${ic('right', 18, 2.2)}</button>
      </div>
      <div class="grow"></div>${extra}
    </header>`;
  }

  function noMonth() {
    const keys = monthKeys().filter(k => k < S.month);
    const base = keys[keys.length - 1];
    const later = monthKeys().filter(k => k > S.month)[0];
    return `<div class="card pad empty" style="display:flex;flex-direction:column;gap:14px;align-items:center">
      <h2>${M.monthLabel(S.month)} ainda não tem orçamento</h2>
      ${base ? `<p class="muted" style="margin:0">Posso copiar o plano de ${M.monthLabel(base)}, avançando as parcelas e tirando as que terminaram.</p>
        <button class="btn primary" data-act="create-month" data-from="${base}">Criar a partir de ${M.monthLabel(base)}</button>` :
        later ? `<button class="btn ghost" data-act="goto-month" data-m="${later}">Ir para ${M.monthLabel(later)}</button>` :
          `<p class="muted" style="margin:0">Carregue os dados iniciais em Ajustes ou crie o primeiro orçamento.</p><button class="btn primary" data-act="create-month">Criar orçamento vazio</button>`}
    </div>`;
  }

  /* ---------- Painel ---------- */
  function viewPainel() {
    const md = monthDoc(S.month);
    if (!md) return monthNav('') + noMonth();
    const c = comp(S.month);
    const inc = c.income;
    const pf = inc ? c.groups.fixos.proj / inc : 0, pv = inc ? c.groups.variaveis.proj / inc : 0;
    const sobraPct = Math.max(0, 1 - pf - pv);
    const gastoPct = c.despPlan ? c.despReal / c.despPlan : 0;
    const cats = c.cats.filter(x => x.plan || x.real).sort((a, b) => b.plan - a.plan).map(x => {
      const [bg, fg] = col(x.color);
      const p = x.plan ? x.real / x.plan : 0;
      return `<button class="cat" style="background:${bg}" data-act="open-cat" data-id="${esc(x.id)}">
        <span style="display:flex;justify-content:space-between;align-items:center"><span class="ic">${esc(x.emoji || '•')}</span><span class="tiny" style="font-weight:700;color:${fg}">${Math.round(p * 100)}%</span></span>
        <span class="small" style="font-weight:700;color:${fg}">${esc(x.name)}</span>
        <b class="num" style="font-size:17px">${x.real ? brl(x.real) : '—'}</b>
        <span class="tiny" style="color:${fg}">de ${fmt(x.plan)}</span>
        <div class="track" style="background:rgba(255,255,255,.7)"><div style="width:${Math.min(100, p * 100)}%;background:${p > 1.02 ? '#C2410C' : fg}"></div></div>
      </button>`;
    }).join('');

    const alerts = [];
    const over = [];
    c.cats.forEach(x => x.items.forEach(i => { if (i.plan > 0 && i.real != null && i.real > i.plan * 1.02) over.push(i); }));
    over.sort((a, b) => (b.real - b.plan) - (a.real - a.plan)).slice(0, 3).forEach(i =>
      alerts.push(['warn', '#FFE4D6', '#9A3412', `${esc(i.name)} acima do plano`, `${fmt(i.real)} de ${fmt(i.plan)}`, '#/orcamento']));
    if (c.reviewN) alerts.push(['fatura', '#FEF3C7', '#92400E', `${c.reviewN} compra${c.reviewN > 1 ? 's' : ''} para revisar`, `Fatura · ${brl(c.review)}`, '#/fatura']);
    const ab = c.terceiros.filter(t => !t.paid && t.value);
    if (ab.length) {
      const ppl = [...new Set(ab.map(t => t.person))];
      alerts.push(['terceiros', '#E0E7FF', '#3730A3', `${brl(M.r2(ab.reduce((s, t) => s + t.value, 0)))} a receber`, ppl.slice(0, 3).join(', '), '#/terceiros']);
    }
    const fim = M.parcelas(md).filter(p => p.left === 0);
    if (fim.length) alerts.push(['parcelas', '#DCFCE7', '#166534', `${fim.length} parcela${fim.length > 1 ? 's' : ''} acaba${fim.length > 1 ? 'm' : ''} neste mês`, fim.map(p => p.name).join(', '), '#/parcelas']);
    if (!faturasOf(S.month).length) alerts.push(['fatura', '#EEF0F7', '#4A4F6A', 'Nenhuma fatura importada', 'Importe a fatura do cartão deste mês', '#/fatura']);
    if (!c.incomeRealSet) alerts.push(['plus', '#EEF0F7', '#4A4F6A', 'Renda ainda não lançada', 'Usando a renda prevista: ' + brl(c.incomePlan), '#/lancar?t=renda']);

    const inc0 = (md.income || []).map(i => `${esc(i.name)} ${fmt(i.real != null ? i.real : i.plan)}`).join(' · ');
    return monthNav('', `<a class="btn ghost hide-m" href="#/fatura">Importar fatura</a><a class="btn hide-m" href="#/lancar">${ic('plus', 18, 2.6)}Lançar</a>`) + `
    <section class="hero">
      <div class="big">
        <span class="small" style="font-weight:600;opacity:.85">Sobra para investir (previsão)</span>
        <b class="num">${brl(c.sobra)}</b>
        <div class="stack"><div style="width:${pf * 100}%;background:#A5B4FC"></div><div style="width:${pv * 100}%;background:#FCD34D"></div><div style="width:${sobraPct * 100}%;background:#6EE7B7"></div></div>
        <div class="tiny" style="display:flex;gap:16px;font-weight:600;flex-wrap:wrap"><span>Fixos ${Math.round(pf * 100)}%</span><span>Variáveis ${Math.round(pv * 100)}%</span><span>Sobra ${Math.round(sobraPct * 100)}%</span><span style="opacity:.8">No plano: ${brl(c.aportePlan)}</span></div>
      </div>
      <a class="tile" href="#/lancar?t=renda" style="background:#FEF3C7;color:#451A03">
        <span class="small" style="font-weight:600;color:#78350F">Renda do mês ${c.incomeRealSet ? '' : '(prevista)'}</span>
        <b class="num">${brl(inc)}</b>
        <span class="tiny" style="color:#78350F">${inc0}</span>
      </a>
      <a class="tile" href="#/orcamento" style="background:#FCE7F3;color:#500724">
        <span class="small" style="font-weight:600;color:#831843">Gasto até agora</span>
        <b class="num">${brl(c.despReal)}</b>
        <div class="track"><div style="width:${Math.min(100, gastoPct * 100)}%;background:#BE185D"></div></div>
        <span class="tiny" style="color:#831843">${Math.round(gastoPct * 100)}% de ${fmt(c.despPlan)}</span>
      </a>
    </section>
    <section class="split">
      <div class="card pad" style="display:flex;flex-direction:column;gap:14px">
        <div style="display:flex;justify-content:space-between;align-items:baseline"><h2>Categorias</h2><a href="#/orcamento" class="small" style="font-weight:700">Ver orçamento</a></div>
        <div class="cats">${cats || '<p class="muted">Sem categorias.</p>'}</div>
      </div>
      <div class="card pad" style="display:flex;flex-direction:column;gap:10px">
        <h2>Atenção</h2>
        ${alerts.map(([i, bg, fg, t, s, href]) => `<a class="alert" href="${href}"><span class="ic" style="background:${bg};color:${fg}">${ic(ICON[i] || i, 18)}</span><span style="display:flex;flex-direction:column;gap:2px;min-width:0"><b class="small">${t}</b><span class="tiny muted">${s}</span></span></a>`).join('') || '<p class="muted small">Tudo em dia.</p>'}
      </div>
    </section>`;
  }

  /* ---------- Orçamento ---------- */
  function viewOrcamento() {
    const md = monthDoc(S.month);
    if (!md) return monthNav('Orçamento') + noMonth();
    const c = comp(S.month);
    const diff = (p, r) => {
      if (r == null || !p) return ['', ''];
      const d = M.r2(p - r);
      return [(d >= 0 ? '' : '+') + fmt(Math.abs(d)), r > p ? 'over' : 'ok'];
    };
    let rows = '';
    for (const [g, gname, gcolor] of GROUPS) {
      const G = c.groups[g];
      rows += `<div class="grp"><span class="dot" style="background:${gcolor}"></span><h2>${gname.toUpperCase()}</h2><span class="muted num small" style="margin-left:auto">${fmt(G.real)} de ${fmt(G.plan)}</span></div>`;
      for (const cat of G.cats) {
        const open = !!S.open[cat.id];
        const [df, dc] = diff(cat.plan, cat.real || null);
        rows += `<button class="rw catrow" data-act="toggle-cat" data-id="${esc(cat.id)}" aria-expanded="${open}">
          <span style="display:flex;align-items:center;gap:8px;min-width:0">${ic('right', 14, 2.4).replace('<svg', `<svg class="caret ${open ? 'open' : ''}"`)}<span>${esc(cat.emoji || '')}</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(cat.name)}</span><span class="muted tiny" style="font-weight:500">${cat.items.length}</span></span>
          <span class="num r">${fmt(cat.plan)}</span><span class="num r">${cat.real ? fmt(cat.real) : '—'}</span><span class="num r diff ${dc}">${df}</span></button>`;
        if (open) {
          for (const it of cat.items) {
            const [d2, c2] = diff(it.plan, it.real);
            rows += `<button class="rw item ${S.sel === it.id ? 'sel' : ''}" data-act="sel-item" data-id="${esc(it.id)}">
              <span style="display:flex;align-items:center;gap:8px;min-width:0"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(it.name)}</span>${it.parc ? `<span class="chip gray" style="height:20px;font-size:11px">${it.parc.n}/${it.parc.total}</span>` : ''}</span>
              <span class="num r muted">${fmt(it.plan)}</span><span class="num r">${it.real == null ? '—' : fmt(it.real)}</span><span class="num r diff ${c2}">${d2}</span></button>`;
          }
          rows += `<button class="rw item muted small" data-act="new-item" data-cat="${esc(cat.id)}" style="font-weight:600">+ Novo item em ${esc(cat.name)}</button>`;
        }
      }
    }
    return monthNav('Orçamento', `<button class="btn ghost small" data-act="new-cat">Nova categoria</button>`) + `
    <section class="kpis">
      <div class="card kpi"><span class="l">Renda ${c.incomeRealSet ? '' : 'prevista'}</span><b class="num">${fmt(c.income)}</b></div>
      <div class="card kpi"><span class="l">Fixos · real / plano</span><b class="num">${fmt(c.groups.fixos.real)} <span class="muted small" style="font-weight:500">/ ${fmt(c.groups.fixos.plan)}</span></b></div>
      <div class="card kpi"><span class="l">Variáveis · real / plano</span><b class="num">${fmt(c.groups.variaveis.real)} <span class="muted small" style="font-weight:500">/ ${fmt(c.groups.variaveis.plan)}</span></b></div>
      <div class="card kpi"><span class="l">Aporte planejado</span><b class="num ${c.aportePlan >= 0 ? 'ok' : 'over'}">${fmt(c.aportePlan)}</b></div>
    </section>
    <section class="layout2">
      <div class="card list" style="padding:6px 0 12px">
        <div class="hd"><span>Item</span><span class="r">Plano</span><span class="r">Realizado</span><span class="r diff">Diferença</span></div>
        ${rows}
      </div>
      <aside class="card pad panel" id="itempanel">${itemPanel(c)}</aside>
    </section>`;
  }

  function itemPanel(c) {
    const md = monthDoc(S.month);
    let it = null, cat = null;
    c.cats.forEach(x => x.items.forEach(i => { if (i.id === S.sel) { it = i; cat = x; } }));
    if (!it) {
      const inc = (md.income || []);
      return `<h2>Renda do mês</h2>
        ${inc.map(i => `<div class="src"><span>${esc(i.name)}</span><span class="num">${fmt(i.real != null ? i.real : i.plan)} ${i.real == null ? '<span class="tiny muted">previsto</span>' : ''}</span></div>`).join('')}
        <a class="btn ghost small" href="#/lancar?t=renda">Lançar renda recebida</a>
        <p class="note">Toque num item para ver o que entrou nele, mudar o plano ou lançar um pagamento.</p>`;
    }
    const pen = (act, id, extra) => `<button class="icobtn" style="width:30px;height:30px;box-shadow:none" data-act="${act}" data-id="${esc(id)}"${extra || ''} aria-label="Dar nome / editar">${ic('edit', 14)}</button>`;
    const srcs = it.sources.map(s => s.kind === 'terceiro'
      ? `<div class="src"><span><span class="chip over" style="height:20px">${esc(s.ter.person)}</span> ${esc(s.ter.desc)}${s.ter.parc ? ` <span class="tiny muted">${s.ter.parc.n}/${s.ter.parc.total}</span>` : ''} <span class="tiny muted">não paga até dia ${M.TER_ITEM.dia}</span></span><b class="num">${fmt(s.value)}</b></div>`
      : s.kind === 'fatura'
      ? `<div class="src"><span title="${esc(s.line.desc)}"><span class="chip info" style="height:20px">${esc(s.bank)}</span> ${dmy(s.line.date)} ${s.line.note ? `<b>${esc(s.line.note)}</b> <span class="tiny muted">${esc(s.line.desc)}</span>` : esc(s.line.desc)}</span><span style="display:flex;gap:6px;align-items:center"><b class="num">${fmt(s.value)}</b>${pen('edit-fline', s.line.id, ` data-bank="${esc(s.bank)}"`)}</span></div>`
      : `<div class="src"><span>${s.entry.source === 'planilha' ? '<span class="chip gray" style="height:20px">planilha</span> ' : ''}${s.entry.via ? `<span class="chip info" style="height:20px">${esc(s.entry.via)}</span> ` : ''}${dmy(s.entry.date)} ${s.entry.desc ? `<b>${esc(s.entry.desc)}</b>` : 'Lançamento'}</span><span style="display:flex;gap:6px;align-items:center"><b class="num">${fmt(s.value)}</b>${pen('edit-entry', s.entry.id)}<button class="icobtn" style="width:30px;height:30px;box-shadow:none" data-act="del-entry" data-id="${esc(s.entry.id)}" aria-label="Apagar lançamento">${ic('x', 14)}</button></span></div>`).join('');
    const hist = [];
    for (let i = 1; i <= 6; i++) {
      const k = M.addMonths(S.month, -i);
      if (!monthDoc(k)) continue;
      const cc = comp(k);
      let v = null; cc.cats.forEach(x => x.items.forEach(y => { if (y.id === it.id) v = y.real; }));
      hist.push(`<span class="chip gray">${M.monthShort(k)}: ${v == null ? '—' : fmt(v)}</span>`);
    }
    return `<div style="display:flex;flex-direction:column;gap:4px">
        <span class="muted tiny" style="font-weight:600">${esc(cat.emoji)} ${esc(cat.name)}</span>
        <h2 style="font-size:22px">${esc(it.name)}</h2>
        <span class="muted small">${it.auto ? 'Automático: contas não pagas até o dia ' + M.TER_ITEM.dia : it.parc ? `Parcela ${it.parc.n} de ${it.parc.total} · termina em ${M.monthShort(M.addMonths(S.month, it.parc.total - it.parc.n))}` : 'Repete todo mês'}</span>
      </div>
      <div class="row2"><div class="mini"><span class="muted tiny">Plano</span><b class="num">${fmt(it.plan)}</b></div><div class="mini"><span class="muted tiny">Realizado</span><b class="num ${it.real > it.plan * 1.02 ? 'over' : ''}">${it.real == null ? '—' : fmt(it.real)}</b></div></div>
      ${it.auto ? `<p class="note" style="margin:0">Item automático: contas de terceiros não marcadas como pagas até o dia ${M.TER_ITEM.dia}. Marque como pago em Contas de terceiros para tirar daqui.</p>` : ''}
      <form data-form="entry" style="display:${it.auto ? 'none' : 'flex'};flex-direction:column;gap:10px">
        <label class="field">Lançar pagamento<input name="value" inputmode="decimal" placeholder="0,00" required></label>
        <div class="row2"><label class="field">Data<input type="date" name="date" value="${today()}"></label>
        <label class="field">Pago com<select name="via"><option>Conta</option><option>Pix / dinheiro</option><option>Boleto</option><option>Cartão Sicredi</option><option>Cartão Sicoob</option></select></label></div>
        <label class="field">Nome (opcional)<input name="desc" placeholder="ex.: aluguel da sala, material"></label>
        <div style="display:flex;gap:10px"><button type="button" class="btn ghost" style="flex:1" data-act="use-plan" data-v="${it.plan}">Usar o plano</button><button class="btn primary" style="flex:1">Salvar</button></div>
      </form>
      <div>${srcs || '<p class="note" style="margin:0">Nada lançado neste item ainda.</p>'}</div>
      ${hist.length ? `<div style="display:flex;flex-direction:column;gap:6px"><span class="tiny muted" style="font-weight:600">Últimos meses</span><div class="pills">${hist.join('')}</div></div>` : ''}
      <div style="display:flex;gap:10px;flex-wrap:wrap">${it.auto ? '' : '<button class="btn ghost small" data-act="edit-item">Editar item e plano</button>'}<button class="btn ghost small" data-act="close-item">Fechar</button></div>`;
  }

  /* ---------- Fatura ---------- */
  function viewFatura() {
    if (S.fatKey && Store.get(S.fatKey)) return faturaEditor();
    const all = Store.keys('fatura:').map(k => Object.assign({ key: k }, Store.get(k))).sort((a, b) => (b.month || '').localeCompare(a.month || ''));
    return `<header class="top"><h1>Importar fatura</h1></header>
      <label class="drop" id="drop">
        ${ic('fatura', 36, 1.6)}
        <b>Escolha o PDF da fatura (Sicredi ou Sicoob)</b>
        <span class="muted small">O app lê as compras, separa por cartão e coloca cada uma no item do orçamento. O que ele não reconhecer fica para você revisar.</span>
        <span class="btn primary">Escolher PDF</span>
        <input type="file" accept="application/pdf,.pdf" id="pdfin" class="sr">
      </label>
      <div id="fatmsg"></div>
      <section class="card" style="overflow:hidden">
        <div class="pad" style="padding-bottom:8px"><h2>Faturas importadas</h2></div>
        ${all.length ? `<table class="ptable"><thead><tr><th>Mês do orçamento</th><th>Banco</th><th class="r">Total</th><th>Situação</th></tr></thead><tbody>
          ${all.map(f => {
            const rev = f.lines.filter(l => !l.dest).length;
            return `<tr style="cursor:pointer" data-act="open-fat" data-key="${esc(f.key)}"><td>${M.monthLabel(f.month)}</td><td style="text-transform:capitalize">${esc(f.bank)}</td><td class="r num">${brl(f.total != null ? f.total : f.sum)}</td><td>${f.status === 'confirmed' ? '<span class="chip ok">Lançada</span>' : '<span class="chip warn">Rascunho</span>'} ${rev ? `<span class="chip over">${rev} para revisar</span>` : ''}</td></tr>`;
          }).join('')}</tbody></table>` : '<p class="empty">Nenhuma fatura ainda.</p>'}
      </section>
      <p class="note">A fatura que vence num mês entra no orçamento desse mês (a de vencimento 05/12 vai para dezembro). O pagamento da fatura anterior é ignorado. Sicoob: a leitura ainda é experimental, porque não tive uma fatura de exemplo. Se algo sair errado, me mande o PDF que eu ajusto.</p>`;
  }

  async function handlePdf(file) {
    const msg = $('#fatmsg');
    if (msg) msg.innerHTML = `<div class="banner info">Lendo ${esc(file.name)}…</div>`;
    try {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'js/vendor/pdf.worker.min.js';
      const buf = new Uint8Array(await file.arrayBuffer());
      const pages = await F.extractPages(window.pdfjsLib, buf);
      const p = F.parse(pages);
      if (!p.lines.length) throw new Error('Não encontrei compras neste PDF. Ele é uma fatura de cartão do Sicredi ou do Sicoob?');
      if (!p.month) throw new Error('Não achei a data de vencimento na fatura.');
      const key = `fatura:${p.bank}:${p.month}`;
      const old = Store.get(key);
      const prevDest = {};
      if (old) old.lines.forEach(l => { prevDest[l.id] = { dest: l.dest, why: l.why }; });
      if (!monthDoc(p.month)) {
        const keys = monthKeys().filter(k => k < p.month);
        const base = keys[keys.length - 1];
        saveMonth(p.month, base ? M.nextMonthFrom(monthDoc(base)) : { cats: [], income: [], entries: [], terceiros: [], invest: {} });
      }
      const md = monthDoc(p.month);
      const R = rules();
      p.lines.forEach(l => {
        if (prevDest[l.id]) { l.dest = prevDest[l.id].dest; l.why = prevDest[l.id].why; return; }
        const c = F.classify(l, md, R);
        l.dest = c.dest; l.why = c.why;
      });
      const doc = { bank: p.bank, month: p.month, due: p.due, total: p.total, sum: p.sum, confere: p.confere, cards: p.cards, warnings: p.warnings, lines: p.lines, status: old && old.status === 'confirmed' ? 'confirmed' : 'draft', importedAt: new Date().toISOString(), file: file.name };
      Store.put(key, doc);
      S.fatKey = key; S.month = p.month; S.fatOpen = { rev: true };
      render();
    } catch (e) {
      console.error(e);
      if (msg) msg.innerHTML = `<div class="banner err">${esc(e.message || e)}</div>`;
    }
  }

  function destOptions(md, current, newItem = true) {
    let o = `<option value="">Escolher item…</option>`;
    for (const [g, gname] of GROUPS) {
      for (const c of (md.cats || []).filter(x => x.group === g)) {
        o += `<optgroup label="${esc(gname)} · ${esc(c.name)}">` + c.items.map(i => `<option value="item:${esc(i.id)}" ${current === 'item:' + i.id ? 'selected' : ''}>${esc(c.name)} › ${esc(i.name)}</option>`).join('') + (newItem ? `<option value="newitem:${esc(c.id)}">＋ Novo item em ${esc(c.name)}…</option>` : '') + `</optgroup>`;
      }
    }
    o += `<optgroup label="Outros destinos"><option value="split">Dividir com alguém…</option><option value="ter">É de outra pessoa…</option><option value="ignore" ${current === 'ignore' ? 'selected' : ''}>Ignorar (não é gasto)</option>${newItem ? '<option value="newitem">Criar item novo…</option>' : ''}</optgroup>`;
    return o;
  }
  const destKey = d => !d ? '' : d.kind === 'item' ? 'item:' + d.itemId : d.kind === 'ignore' ? 'ignore' : d.kind === 'split' ? 'split:' + d.itemId + ':' + d.person : 'ter:' + d.person;

  function faturaEditor() {
    const f = Store.get(S.fatKey);
    const md = monthDoc(f.month) || { cats: [] };
    const cardName = fin => { const c = (f.cards || []).find(x => x.final === fin); return c ? c.tipo : ''; };
    const groups = {};
    for (const l of f.lines) {
      let gk, label, kind;
      if (!l.dest) { gk = 'rev'; label = 'Revisar'; kind = 'rev'; }
      else if (l.dest.kind === 'item') { gk = 'i:' + l.dest.itemId; label = itemLabel(md, l.dest.itemId); kind = 'orc'; }
      else if (l.dest.kind === 'split') { gk = 's:' + l.dest.itemId + ':' + l.dest.person; label = itemLabel(md, l.dest.itemId) + ' + ' + l.dest.person; kind = 'split'; }
      else if (l.dest.kind === 'ter') { gk = 't:' + l.dest.person; label = 'Terceiros › ' + l.dest.person; kind = 'ter'; }
      else { gk = 'ign'; label = 'Ignorados'; kind = 'ign'; }
      (groups[gk] = groups[gk] || { gk, label, kind, lines: [], v: 0 }).lines.push(l);
      groups[gk].v = M.r2(groups[gk].v + l.value);
    }
    const order = { rev: 0, ter: 1, split: 2, orc: 3, ign: 4 };
    const glist = Object.values(groups).sort((a, b) => order[a.kind] - order[b.kind] || b.v - a.v);
    let orc = 0, ter = 0, rev = 0, nRev = 0, nOrc = 0;
    f.lines.forEach(l => { const s = M.lineSplit(l); orc += s.own; ter += s.ter; if (!l.dest) { rev += l.value; nRev++; } else if (s.own) nOrc++; });
    const c = M.compute(monthDoc(f.month), faturasOf(f.month).map(x => x.key === S.fatKey ? Object.assign({}, x, { status: 'confirmed' }) : x), { key: f.month });
    const planOf = id => { let p = null; c.cats.forEach(x => x.items.forEach(i => { if (i.id === id) p = i; })); return p; };

    const rowsHtml = glist.map(g => {
      const open = !!S.fatOpen[g.gk];
      let st = '', cls = '';
      const it = g.kind === 'orc' || g.kind === 'split' ? planOf(g.gk.split(':')[1]) : null;
      if (g.kind === 'rev') { st = 'Revisar'; cls = 'over'; }
      else if (g.kind === 'ter') { st = 'De terceiro'; cls = 'info'; }
      else if (g.kind === 'split') { st = 'Dividida'; cls = 'info'; }
      else if (g.kind === 'ign') { st = 'Fora do orçamento'; cls = 'gray'; }
      else if (it && it.plan && it.real > it.plan * 1.02) { st = `Item acima do plano +${Math.round((it.real / it.plan - 1) * 100)}%`; cls = 'over'; }
      else if (it && it.plan) { st = 'Dentro do plano'; cls = 'ok'; }
      else { st = 'Sem plano'; cls = 'gray'; }
      const dot = { rev: '#F59E0B', ter: '#4338CA', split: '#7C3AED', orc: '#047857', ign: '#8A94A6' }[g.kind];
      let h = `<button class="fgrp" data-act="fat-toggle" data-gk="${esc(g.gk)}" aria-expanded="${open}" style="${g.kind === 'rev' ? 'background:#FFF8F2' : ''}">
        <span style="display:flex;align-items:center;gap:10px;font-weight:600;min-width:0"><span class="dot" style="background:${dot}"></span><span style="overflow:hidden;text-overflow:ellipsis">${esc(g.label)}</span></span>
        <span class="num muted r hm" style="text-align:right">${g.lines.length}</span>
        <span class="num" style="text-align:right;font-weight:600">${brl(g.v)}</span>
        <span class="num muted hm" style="text-align:right">${it ? 'plano ' + fmt(it.plan) : ''}</span>
        <span class="hm" style="text-align:right"><span class="chip ${cls}">${st}</span></span>
        ${ic('right', 16, 2.2).replace('<svg', `<svg class="caret ${open ? 'open' : ''}"`)}
      </button>`;
      if (open) h += g.lines.map(l => `<div class="fln">
          <span class="d muted num">${dmy(l.date)}</span>
          <span class="n">${l.note ? `${esc(l.note)} <span class="tiny muted" style="font-weight:400">${esc(l.desc)}</span>` : esc(l.desc)} <button type="button" class="icobtn" style="width:24px;height:24px;box-shadow:none;display:inline-grid;vertical-align:middle" data-act="edit-fline" data-id="${esc(l.id)}" data-key="${esc(S.fatKey)}" aria-label="Dar nome à compra">${ic('edit', 12)}</button>${l.why ? `<span class="tiny muted" style="display:block;font-weight:400">${esc(l.why)}</span>` : ''}</span>
          <span class="p muted num">${l.parc ? l.parc.n + '/' + l.parc.total : ''}</span>
          <span class="muted cardcol">${esc(cardName(l.card))}</span>
          <span class="v num" style="text-align:right;font-weight:600">${fmt(l.value)}</span>
          <span class="s"><select class="inp sm" data-act="fat-dest" data-id="${esc(l.id)}" aria-label="Destino de ${esc(l.desc)}">${destOptions(md, destKey(l.dest))}</select></span>
        </div>`).join('');
      return h;
    }).join('');

    const cards = (f.cards || []).map(cd => `<div class="card" style="flex:1;min-width:200px;padding:12px 16px;display:flex;justify-content:space-between;align-items:center;gap:10px" class="small"><span class="small"><b>${esc(cd.tipo)}</b> <span class="muted">${esc(cd.nome)} · final ${esc(cd.final)}</span></span><b class="num small">${brl(cd.sum)}${cd.total != null && Math.abs(cd.total - cd.sum) > 0.05 ? ` <span class="chip over">PDF: ${fmt(cd.total)}</span>` : ''}</b></div>`).join('');

    return `<header class="top">
        <button class="icobtn" data-act="fat-back" aria-label="Voltar">${ic('left', 18, 2.2)}</button>
        <div style="display:flex;flex-direction:column;gap:4px;flex:1;min-width:200px">
          <h1 style="text-transform:capitalize">Fatura ${esc(f.bank)}${f.due ? ' · vence ' + f.due.split('-').reverse().join('/') : ''}</h1>
          <span class="muted small">Entra no orçamento de <b style="color:var(--ink)">${M.monthLabel(f.month)}</b> · ${f.lines.length} lançamentos lidos do PDF</span>
        </div>
        <button class="btn danger small" data-act="fat-del">Apagar</button>
        ${f.status === 'confirmed' ? '<span class="chip ok" style="height:36px">Lançada no orçamento</span>' : `<button class="btn primary" data-act="fat-confirm">Confirmar e lançar</button>`}
      </header>
      ${(f.warnings || []).map(w => `<div class="banner warn">${esc(w)}</div>`).join('')}
      ${f.status !== 'confirmed' ? `<div class="banner info">Rascunho: confira os destinos e toque em <b>Confirmar e lançar</b>. Até lá, nada entra no orçamento.</div>` : ''}
      <section class="kpis">
        <div class="card kpi"><span class="l">Total da fatura</span><b class="num">${brl(f.total != null ? f.total : f.sum)}</b><span class="tiny ${f.confere ? 'ok' : 'over'}">${f.confere ? 'confere com o PDF' : 'soma lida: ' + brl(f.sum)}</span></div>
        <div class="card kpi"><span class="l">Vai para o orçamento</span><b class="num ok">${brl(orc)}</b><span class="tiny muted">${nOrc} compras</span></div>
        <div class="card kpi"><span class="l">De terceiros</span><b class="num" style="color:var(--primary)">${brl(ter)}</b><span class="tiny muted">compras para outras pessoas</span></div>
        <div class="card kpi"><span class="l">Para revisar</span><b class="num" style="color:#9A3412">${brl(rev)}</b><span class="tiny muted">${nRev} sem item conhecido</span></div>
      </section>
      <section style="display:flex;gap:12px;flex-wrap:wrap">${cards}</section>
      <label class="check"><input type="checkbox" data-act="remember" ${S.remember ? 'checked' : ''}> Lembrar minha escolha para a mesma loja nas próximas faturas</label>
      <section class="card" style="overflow:hidden">
        <div class="fgrp muted hm-row" style="font-size:12px;font-weight:600;cursor:default;border-top:0;min-height:40px"><span>Vai para</span><span class="hm" style="text-align:right">Compras</span><span style="text-align:right">Na fatura</span><span class="hm" style="text-align:right">Plano</span><span class="hm" style="text-align:right">Situação</span><span></span></div>
        ${rowsHtml}
      </section>`;
  }

  function setLineDest(lineId, dest, why) {
    const f = clone(Store.get(S.fatKey));
    const line = f.lines.find(l => l.id === lineId);
    line.dest = dest; line.why = why || 'escolhido por você';
    if (S.remember) {
      const key = F.normKey(line.desc);
      const isParcelTer = dest && dest.kind === 'ter' && dest.terId;
      if (key && !isParcelTer) {
        const r = clone(Store.get('rules') || { merchants: {} });
        r.merchants = r.merchants || {};
        if (dest) { const d = Object.assign({}, dest); delete d.terId; r.merchants[key] = d; } else delete r.merchants[key];
        Store.put('rules', r);
        // aplica às outras compras da mesma loja ainda sem destino
        f.lines.forEach(l => { if (!l.dest && l.id !== lineId && F.normKey(l.desc) === key && !l.parc) { l.dest = Object.assign({}, dest); l.why = 'mesma loja'; } });
      }
    }
    Store.put(S.fatKey, f);
  }

  /* ---------- Parcelas ---------- */
  function viewParcelas() {
    const md = monthDoc(S.month);
    if (!md) return monthNav('Parcelas') + noMonth();
    const ps = M.parcelas(md);
    const head = Array.from({ length: 13 }, (_, i) => M.monthShort(M.addMonths(S.month, i)).slice(0, 3)).map(m => `<span class="tiny muted" style="height:auto;background:none;text-align:center">${m}</span>`).join('');
    const subs = (md.cats || []).find(c => /assinatura/i.test(c.name));
    const terc = M.terceiros(md, faturasOf(S.month)).filter(t => t.parc);
    return monthNav('Parcelas') + `
      <section class="card" style="overflow:hidden">
        <div class="pad" style="padding-bottom:6px;display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px"><h2>Parcelamentos ativos</h2><span class="muted small">a parcela avança sozinha quando você cria o mês seguinte</span></div>
        <div class="scroll"><table class="ptable"><thead><tr><th>Item · parcela atual</th><th class="r">Valor/mês</th><th style="min-width:220px"><div class="cells">${head}</div></th><th class="r">Restante</th><th>Termina</th></tr></thead><tbody>
        ${ps.map(p => `<tr><td><b>${esc(p.name)}</b> <span class="chip gray">${p.parc.n}/${p.parc.total}</span><div class="tiny muted">${esc(p.cat.name)}</div></td><td class="r num">${fmt(p.plan)}</td>
          <td><div class="cells">${Array.from({ length: 13 }, (_, i) => `<span class="${i <= p.left ? 'on' : ''}"></span>`).join('')}</div></td>
          <td class="r num">${brl(p.restante)}</td><td>${M.monthShort(M.addMonths(S.month, p.left))}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">Nenhuma parcela ativa.</td></tr>'}
        </tbody></table></div>
      </section>
      <section class="split">
        <div class="card pad">
          <h2>Parcelas de terceiros</h2>
          ${terc.map(t => `<div class="src"><span><b>${esc(t.desc)}</b> · ${esc(t.person)} <span class="chip gray">${t.parc.n}/${t.parc.total}</span></span><span class="num">${fmt(t.value)}/mês · resta ${fmt(t.restante)}</span></div>`).join('') || '<p class="muted small">Nenhuma.</p>'}
        </div>
        <div class="card pad">
          <h2>Assinaturas ${subs ? `<span class="muted small" style="font-weight:600">${brl(subs.items.reduce((s, i) => s + (i.plan || 0), 0))}/mês</span>` : ''}</h2>
          ${subs ? subs.items.map(i => `<div class="src"><span>${esc(i.name)}</span><span class="num">${fmt(i.plan)}</span></div>`).join('') : '<p class="muted small">Sem categoria de assinaturas.</p>'}
        </div>
      </section>`;
  }

  /* ---------- Investimentos ---------- */
  function viewInvest() {
    const md = monthDoc(S.month);
    if (!md) return monthNav('Investimentos') + noMonth();
    const st = settings();
    const c = comp(S.month);
    const months = {};
    monthKeys().forEach(k => { months[k] = monthDoc(k); });
    const cart = M.carteira(st, months, S.month);
    const total = cart.reduce((s, x) => s + x.atual, 0);
    const metaSum = cart.reduce((s, x) => s + (x.meta || 0), 0);
    const inv = md.invest || {};
    const cell = (cid, f) => `<input class="inp sm num" inputmode="decimal" data-act="inv" data-c="${esc(cid)}" data-f="${f}" value="${inv[cid] && inv[cid][f] != null ? fmt(inv[cid][f]) : ''}" placeholder="0,00" aria-label="${f}">`;
    const year = S.month.slice(0, 4);
    const ys = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`).map(k => ({ k, c: monthDoc(k) ? comp(k) : null }));
    const max = Math.max(1, ...ys.map(y => y.c ? y.c.aportePlan : 0));
    return monthNav('Investimentos') + `
      <section class="kpis kpis3">
        <div class="card kpi"><span class="l">Aporte planejado</span><b class="num">${brl(c.aportePlan)}</b><span class="tiny muted">renda − fixos − variáveis</span></div>
        <div class="card kpi"><span class="l">Aportado no mês</span><b class="num ok">${brl(c.investido)}</b><span class="tiny muted">${c.aportePlan - c.investido > 0 ? 'faltam ' + brl(c.aportePlan - c.investido) : 'meta atingida'}</span></div>
        <div class="card kpi"><span class="l">Patrimônio na carteira</span><b class="num">${brl(total)}</b><span class="tiny muted">saldos iniciais em Ajustes</span></div>
      </section>
      <section class="card" style="overflow:hidden">
        <div class="pad" style="padding-bottom:6px"><h2>Carteira por classe</h2><span class="muted small">o saldo atual vira o saldo anterior do mês seguinte</span></div>
        <div class="scroll"><table class="ptable"><thead><tr><th>Classe</th><th class="r">Meta %</th><th class="r">Sugestão</th><th class="r">Saldo anterior</th><th class="r">Aporte</th><th class="r">Resgate</th><th class="r">Rendimento</th><th class="r">Atual</th></tr></thead><tbody>
        ${cart.map(x => `<tr><td>${esc(x.emoji)} ${esc(x.name)}</td><td class="r num">${x.meta != null ? Math.round(x.meta * 100) + '%' : '—'}</td><td class="r num muted">${x.meta != null ? fmt(x.meta * c.aportePlan) : '—'}</td><td class="r num">${fmt(x.anterior)}</td><td style="min-width:100px">${cell(x.id, 'aporte')}</td><td style="min-width:100px">${cell(x.id, 'resgate')}</td><td style="min-width:100px">${cell(x.id, 'rend')}</td><td class="r num"><b>${fmt(x.atual)}</b></td></tr>`).join('')}
        </tbody></table></div>
        <p class="note pad" style="margin:0;padding-top:10px">${metaSum && Math.abs(metaSum - 1) < 0.001 ? '✓ As metas somam 100%.' : `As metas ${metaSum ? 'somam ' + Math.round(metaSum * 100) + '%' : 'ainda não foram definidas'}. Defina em <a href="#/ajustes">Ajustes</a> para o app sugerir quanto aportar em cada classe.`}</p>
      </section>
      <section class="card pad">
        <h2>Aportes planejados em ${year}</h2>
        <div class="bars" style="height:200px">${ys.map(y => `<div class="b"><span class="tiny muted num">${y.c ? (y.c.aportePlan / 1000).toFixed(1).replace('.', ',') : ''}</span><div class="col" style="height:${y.c ? Math.max(2, y.c.aportePlan / max * 150) : 0}px"><div style="flex:1;background:${y.k === S.month ? '#4338CA' : '#A5B4FC'}"></div></div><span class="tiny muted">${M.MES_CURTO[+y.k.slice(5) - 1]}</span></div>`).join('')}</div>
      </section>`;
  }

  /* ---------- Terceiros ---------- */
  function viewTerceiros() {
    const md = monthDoc(S.month);
    if (!md) return monthNav('Contas de terceiros') + noMonth();
    const rows = comp(S.month).terceiros;
    let totMes = 0, aberto = 0, fut = 0;
    const per = {};
    rows.forEach(r => {
      totMes += r.value; fut += r.restante; if (!r.paid) aberto += r.value;
      const p = per[r.person] = per[r.person] || { aberto: 0, fut: 0, itens: [] };
      if (!r.paid) { p.aberto += r.value; p.itens.push(r); } p.fut += r.restante;
    });
    const wa = (name, p) => {
      const txt = `Oi, ${name}! Seguem as compras no meu cartão deste mês (${M.monthLabel(S.month)}):\n` + p.itens.map(i => `• ${i.desc}${i.parc ? ' ' + i.parc.n + '/' + i.parc.total : ''}: R$ ${fmt(i.value)}`).join('\n') + `\nTotal: R$ ${fmt(p.aberto)}`;
      return 'https://wa.me/?text=' + encodeURIComponent(txt);
    };
    return monthNav('Contas de terceiros', `<button class="btn primary small" data-act="new-ter">${ic('plus', 16, 2.6)}Compra para alguém</button>`) + `
      <p class="note" style="margin:0">Compras feitas no seu cartão para outras pessoas. Só entram no seu orçamento se não forem marcadas como pagas até o dia ${M.TER_ITEM.dia} do mês: aí vão para ${esc(M.TER_ITEM.catName)}, num item com o nome de quem deve (ex.: ${esc(M.TER_ITEM.name)} · Ayanderson).</p>
      <section class="kpis kpis3">
        <div class="card kpi"><span class="l">Parcelas deste mês</span><b class="num">${brl(totMes)}</b></div>
        <div class="card kpi"><span class="l">A receber neste mês</span><b class="num" style="color:var(--primary)">${brl(aberto)}</b></div>
        <div class="card kpi"><span class="l">Total devido com parcelas futuras</span><b class="num">${brl(aberto + fut)}</b></div>
      </section>
      <section class="split">
        <div class="card" style="overflow:hidden"><div class="scroll"><table class="ptable"><thead><tr><th>Compra</th><th>Pessoa</th><th class="r">Valor</th><th>Parcela</th><th class="r">Restante</th><th></th></tr></thead><tbody>
          ${rows.map(r => `<tr><td><b>${esc(r.desc)}</b>${r.fromFatura ? ' <span class="chip info" style="height:20px">fatura</span>' : ''}${r.split ? ' <span class="chip gray" style="height:20px">dividida</span>' : ''}${r.noOrcamento ? ' <span class="chip over" style="height:20px">no seu orçamento</span>' : ''}</td><td>${esc(r.person)}</td><td class="r num">${fmt(r.value)}</td><td class="num">${r.parc ? r.parc.n + '/' + r.parc.total : '—'}</td><td class="r num">${fmt(r.restante)}</td>
            <td style="white-space:nowrap"><button class="btn small ${r.paid ? 'ghost' : 'primary'}" data-act="ter-paid" data-id="${esc(r.id)}">${r.paid ? '✓ Pago' : 'Marcar pago'}</button>${!r.fromFatura || !String(r.id).startsWith('f:') ? ` <button class="icobtn" style="width:32px;height:32px;box-shadow:none" data-act="ter-del" data-id="${esc(r.id)}" aria-label="Apagar">${ic('x', 14)}</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">Nada neste mês.</td></tr>'}
        </tbody></table></div></div>
        <div class="card pad"><h2>Por pessoa</h2>
          ${Object.entries(per).map(([n, p]) => `<div class="person"><span class="avatar">${esc(n[0] || '?')}</span><span style="flex:1;min-width:0"><b>${esc(n)}</b><div class="tiny muted">a receber ${brl(p.aberto)} · futuro ${brl(p.fut)}</div></span>${p.aberto ? `<a class="btn ghost small" target="_blank" rel="noopener" href="${wa(n, p)}">Cobrar</a>` : '<span class="chip ok">em dia</span>'}</div>`).join('') || '<p class="muted small">Ninguém te deve neste mês.</p>'}
        </div>
      </section>`;
  }

  /* ---------- Visão anual ---------- */
  function viewAno() {
    const y = S.year || S.month.slice(0, 4);
    const ms = Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`);
    const rows = ms.map(k => {
      const md = monthDoc(k);
      if (!md) return { k, none: true };
      const c = comp(k);
      return { k, renda: c.incomeRealSet ? c.incomeReal : c.incomePlan, fx: c.groups.fixos.plan, vr: c.groups.variaveis.plan, real: c.despReal, ap: c.aportePlan };
    });
    const ok = rows.filter(r => !r.none);
    const tR = ok.reduce((s, r) => s + r.renda, 0), tD = ok.reduce((s, r) => s + r.fx + r.vr, 0);
    const max = Math.max(1, ...ok.map(r => Math.max(r.renda, r.fx + r.vr)));
    const years = [...new Set(monthKeys().map(k => k.slice(0, 4)))];
    return `<header class="top"><h1>Visão anual</h1><div class="grow"></div><div class="seg">${years.map(yy => `<button data-act="year" data-y="${yy}" class="${yy === y ? 'on' : ''}">${yy}</button>`).join('')}</div></header>
      <section class="kpis">
        <div class="card kpi"><span class="l">Renda prevista</span><b class="num">R$ ${k0(tR)}</b></div>
        <div class="card kpi"><span class="l">Despesas previstas</span><b class="num">R$ ${k0(tD)}</b></div>
        <div class="card kpi"><span class="l">Aporte previsto</span><b class="num ok">R$ ${k0(tR - tD)}</b></div>
        <div class="card kpi"><span class="l">Taxa de investimento</span><b class="num">${tR ? Math.round((tR - tD) / tR * 100) : 0}%</b></div>
      </section>
      <section class="card pad">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px"><h2>Para onde vai a renda, mês a mês</h2>
        <div class="legend"><span><i class="dot" style="background:#4338CA"></i>Fixos</span><span><i class="dot" style="background:#F59E0B"></i>Variáveis</span><span><i class="dot" style="background:#10B981"></i>Aporte</span></div></div>
        <div class="bars">${rows.map(r => r.none ? `<div class="b"><div class="col"></div><span class="tiny muted">${M.MES_CURTO[+r.k.slice(5) - 1]}</span></div>` :
          `<a class="b" href="#/painel" data-act="goto-month" data-m="${r.k}" title="${M.monthLabel(r.k)}"><span class="tiny muted num">${(r.renda / 1000).toFixed(1).replace('.', ',')}</span><div class="col" style="height:${r.renda / max * 200}px"><div style="height:${r.fx / max * 200}px;background:#4338CA"></div><div style="height:${r.vr / max * 200}px;background:#F59E0B"></div><div style="flex:1;background:#10B981"></div></div><span class="tiny muted">${M.MES_CURTO[+r.k.slice(5) - 1]}</span></a>`).join('')}</div>
      </section>
      <section class="card" style="overflow:hidden"><div class="scroll"><table class="ptable"><thead><tr><th>Mês</th><th class="r">Renda</th><th class="r">Fixos</th><th class="r">Variáveis</th><th class="r">Gasto real</th><th class="r">Aporte</th><th class="r">Taxa</th></tr></thead><tbody>
        ${rows.map(r => r.none ? `<tr><td>${M.monthLabel(r.k)}</td><td colspan="6" class="muted">sem orçamento</td></tr>` : `<tr style="cursor:pointer" data-act="goto-month" data-m="${r.k}"><td>${M.monthLabel(r.k)}</td><td class="r num">${k0(r.renda)}</td><td class="r num">${k0(r.fx)}</td><td class="r num">${k0(r.vr)}</td><td class="r num">${r.real ? k0(r.real) : '—'}</td><td class="r num ok">${k0(r.ap)}</td><td class="r num">${r.renda ? Math.round(r.ap / r.renda * 100) : 0}%</td></tr>`).join('')}
      </tbody></table></div></section>`;
  }

  /* ---------- Lançar ---------- */
  function viewLancar() {
    const md = monthDoc(S.month);
    if (!md) return monthNav('Lançar') + noMonth();
    const t = S.lancar.type;
    const types = [['despesa', 'Despesa'], ['renda', 'Renda'], ['aporte', 'Aporte'], ['terceiro', 'Terceiro']];
    const c = comp(S.month);
    let form = '';
    if (t === 'despesa') {
      const pend = []; c.cats.forEach(x => x.items.forEach(i => { if (i.real == null && i.plan > 0) pend.push(i); }));
      const sel = S.lancar.item || '';
      form = `${pend.length ? `<div style="display:flex;flex-direction:column;gap:8px"><span class="small" style="font-weight:600">Ainda sem pagamento neste mês</span><div class="pills">${pend.slice(0, 14).map(i => `<button type="button" data-act="l-pick" data-id="${esc(i.id)}" class="${sel === i.id ? 'on' : ''}">${esc(i.name)}</button>`).join('')}</div></div>` : ''}
        <label class="field">Item do orçamento<select name="item" required data-act="l-item">${destOptions(md, sel ? 'item:' + sel : '', false).replace(/<optgroup label="Outros destinos">[\s\S]*?<\/optgroup>/, '')}</select></label>
        <label class="field">Quanto você pagou?<input name="value" inputmode="decimal" placeholder="0,00" required value="${sel ? (() => { const f = findItem(md, sel); return f ? fmt(f.item.plan) : ''; })() : ''}"></label>
        <div class="row2"><label class="field">Data<input type="date" name="date" value="${today()}"></label>
        <label class="field">Pago com<select name="via"><option>Conta</option><option>Pix / dinheiro</option><option>Boleto</option><option>Cartão Sicredi</option><option>Cartão Sicoob</option></select></label></div>
        <label class="field">Nome (opcional)<input name="desc" placeholder="ex.: conta de luz"></label>`;
    } else if (t === 'renda') {
      form = `<p class="note" style="margin:0">Digite quanto entrou de fato. A previsão continua no orçamento para comparar.</p>` + (md.income || []).map(i => `<label class="field">${esc(i.name)} <span class="tiny muted" style="font-weight:500">previsto ${fmt(i.plan)}</span><input name="inc:${esc(i.id)}" inputmode="decimal" placeholder="${fmt(i.plan)}" value="${i.real != null ? fmt(i.real) : ''}"></label>`).join('') +
        `<label class="field">Outra entrada (nome)<input name="newname" placeholder="ex.: Restituição IR"></label><label class="field">Valor<input name="newval" inputmode="decimal" placeholder="0,00"></label>`;
    } else if (t === 'aporte') {
      form = `<label class="field">Classe<select name="cls">${(settings().investClasses || []).map(x => `<option value="${esc(x.id)}">${esc(x.emoji)} ${esc(x.name)}</option>`).join('')}</select></label>
        <label class="field">Quanto você investiu?<input name="value" inputmode="decimal" placeholder="0,00" required></label>
        <p class="note" style="margin:0">Planejado para o mês: ${brl(c.aportePlan)}. Já aportado: ${brl(c.investido)}.</p>`;
    } else {
      form = terForm({});
    }
    return monthNav('Lançar') + `
      <section class="card pad" style="max-width:620px;display:flex;flex-direction:column;gap:16px">
        <div class="seg" role="tablist">${types.map(([k, l]) => `<button type="button" data-act="l-type" data-t="${k}" class="${t === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        <form data-form="lancar" style="display:flex;flex-direction:column;gap:14px">${form}
          <button class="btn primary" style="min-height:50px">Salvar</button>
        </form>
      </section>`;
  }

  function terForm(v) {
    const ppl = settings().people || [];
    return `<label class="field">Pessoa<input name="person" list="ppl" required value="${esc(v.person || '')}"><datalist id="ppl">${ppl.map(p => `<option value="${esc(p)}">`).join('')}</datalist></label>
      <label class="field">O que foi comprado<input name="desc" required value="${esc(v.desc || '')}"></label>
      <div class="row2"><label class="field">Valor da parcela<input name="value" inputmode="decimal" required value="${v.value != null ? fmt(v.value) : ''}"></label>
      <label class="field">Parcela (ex.: 2/10)<input name="parc" placeholder="à vista" value="${v.parc ? v.parc.n + '/' + v.parc.total : ''}"></label></div>`;
  }

  /* ---------- Ajustes ---------- */
  function viewAjustes() {
    const st = settings();
    const cfg = Store.config();
    return `<header class="top"><h1>Ajustes</h1></header>
      <section class="split">
        <div style="display:flex;flex-direction:column;gap:16px">
          <form class="card pad" data-form="settings" style="display:flex;flex-direction:column;gap:12px">
            <h2>Investimentos: metas e saldos iniciais</h2>
            <p class="note" style="margin:0">As metas devem somar 100%. O saldo inicial é o valor de cada classe no começo de ${M.monthLabel(st.investStart || S.month)}.</p>
            <table class="ptable"><thead><tr><th>Classe</th><th class="r">Meta %</th><th class="r">Saldo inicial</th></tr></thead><tbody>
            ${(st.investClasses || []).map(x => `<tr><td>${esc(x.emoji)} ${esc(x.name)}</td><td><input class="inp sm num" name="meta:${esc(x.id)}" inputmode="decimal" value="${x.meta != null ? Math.round(x.meta * 1000) / 10 : ''}" placeholder="%"></td><td><input class="inp sm num" name="saldo:${esc(x.id)}" inputmode="decimal" value="${x.saldoInicial ? fmt(x.saldoInicial) : ''}" placeholder="0,00"></td></tr>`).join('')}
            </tbody></table>
            <label class="field">Pessoas (contas de terceiros), separadas por vírgula<input name="people" value="${esc((st.people || []).join(', '))}"></label>
            <button class="btn primary">Salvar ajustes</button>
          </form>
          <div class="card pad" style="display:flex;flex-direction:column;gap:10px">
            <h2>Lojas que o app já reconhece</h2>
            <p class="note" style="margin:0">Quando você escolhe um item para uma compra, o app guarda a loja aqui.</p>
            ${Object.entries(rules()).sort().map(([k, d]) => `<div class="src"><span><b>${esc(k)}</b> → ${esc(d.kind === 'ignore' ? 'ignorar' : d.kind === 'ter' ? 'terceiro: ' + d.person : (d.kind === 'split' ? 'dividir com ' + d.person + ': ' : '') + (d.itemId || ''))}</span><button class="icobtn" style="width:30px;height:30px;box-shadow:none" data-act="del-rule" data-k="${esc(k)}" aria-label="Esquecer">${ic('x', 14)}</button></div>`).join('') || '<p class="muted small">Nenhuma ainda.</p>'}
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:16px">
          <div class="card pad" style="display:flex;flex-direction:column;gap:10px">
            <h2>Backup</h2>
            <p class="note" style="margin:0">Baixe uma cópia de tudo ou carregue um arquivo de backup (também serve para os dados iniciais da planilha).</p>
            <button class="btn ghost" data-act="export">Baixar backup</button>
            <label class="btn ghost">Carregar backup ou dados iniciais<input type="file" accept=".json,application/json" class="sr" id="backupin"></label>
          </div>
          <div class="card pad" style="display:flex;flex-direction:column;gap:10px" id="sharebox">
            <h2>Compartilhar</h2>
            ${Store.shared ? `<p class="note" style="margin:0">Você está usando as finanças compartilhadas com você. Tudo o que você lançar aparece para a outra pessoa também.</p>` : `
            <p class="note" style="margin:0">Pessoas com estes e-mails veem e editam as mesmas finanças que você. Elas criam a própria conta no app com o e-mail cadastrado aqui.</p>
            <div id="sharelist"><p class="muted small">Carregando…</p></div>
            <form data-form="share" style="display:flex;gap:8px"><input class="inp" type="email" name="email" placeholder="e-mail da pessoa" required style="flex:1"><button class="btn primary">Adicionar</button></form>`}
          </div>
          <div class="card pad" style="display:flex;flex-direction:column;gap:10px">
            <h2>Conta</h2>
            <p class="small" style="margin:0">Conectado como <b>${esc(Store.user && Store.user.email)}</b>${Store.shared ? ' · usando finanças compartilhadas' : ''}</p>
            <p class="tiny muted" style="margin:0;word-break:break-all">Servidor: ${esc(cfg.url)}</p>
            <button class="btn ghost" data-act="change-pass">Trocar senha</button>
            <button class="btn danger" data-act="logout">Sair deste aparelho</button>
          </div>
        </div>
      </section>`;
  }

  /* ---------- janelas (modal) ---------- */
  /* ---------- Preços de supermercado ---------- */
  const P = window.Precos;
  const pct = v => v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
  const fmt3 = v => v == null ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: v < 1 ? 3 : 2 });
  const notaKeys = () => Store.keys('nota:');
  const notas = () => notaKeys().map(k => Store.get(k)).filter(Boolean);
  const catalog = () => { const c = Store.get('produtos') || {}; return { prods: c.prods || {}, alias: c.alias || {} }; };
  const SIT = { caro: ['over', 'Caro'], barato: ['ok', 'Barato'], normal: ['gray', 'Normal'] };
  const sitChip = s => s ? `<span class="chip ${SIT[s][0]}">${SIT[s][1]}</span>` : '<span class="chip info">Primeira vez</span>';
  const varTxt = v => v == null ? '<span class="muted">—</span>' : `<span class="num ${v > 0.005 ? 'over' : v < -0.005 ? 'ok' : 'muted'}" style="font-weight:700">${pct(v)}</span>`;
  const unTxt = u => ({ UN: 'un', UND: 'un', KG: 'kg', LT: 'L', L: 'L', PC: 'pc', PCT: 'pct', CX: 'cx', DZ: 'dz', BD: 'bd', FD: 'fd' }[u] || String(u || '').toLowerCase());

  function viewPrecos() {
    const pr = S.pr;
    if (pr.nota && Store.get('nota:' + pr.nota)) return notaView(Store.get('nota:' + pr.nota));
    const cat = catalog();
    const all = notas();
    const H = P.history(cat, all);
    if (pr.prod && H[pr.prod]) return prodView(H[pr.prod], cat, all);
    const month = S.month;
    const mNotas = all.filter(n => P.monthOf(n.data) === month).sort((a, b) => (b.data || '').localeCompare(a.data || ''));
    const gasto = M.r2(mNotas.reduce((s, n) => s + (n.total || 0), 0));
    const bk = P.basket(H, month);
    const rows = Object.values(H).map(h => Object.assign({ h }, P.status(h, month)));
    const q = P.normName(pr.q || '');
    const shown = rows.filter(r => !q || P.normName(r.h.nome).includes(q) || r.h.buys.some(b => P.normName(b.nome).includes(q)))
      .sort((a, b) => (!!b.cur - !!a.cur) || a.h.nome.localeCompare(b.h.nome));
    const altas = rows.filter(r => r.varPrev != null && r.varPrev > 0.005).sort((a, b) => b.varPrev - a.varPrev).slice(0, 5);
    const baixas = rows.filter(r => r.varPrev != null && r.varPrev < -0.005).sort((a, b) => a.varPrev - b.varPrev).slice(0, 5);
    const mv = (r) => `<button class="alert" style="border:0;width:100%;text-align:left;cursor:pointer;font:inherit" data-act="pr-prod" data-id="${esc(r.h.id)}"><span style="display:flex;flex-direction:column;gap:2px;min-width:0;flex:1"><b class="small">${esc(r.h.nome)}</b><span class="tiny muted">${brl(r.prev.avg)} → ${brl(r.price)} / ${unTxt(r.h.un)}</span></span>${varTxt(r.varPrev)}</button>`;

    return monthNav('Preços') + importCard() + `
      <section class="kpis">
        <div class="card kpi"><span class="l">Gasto em mercado</span><b class="num">${brl(gasto)}</b><span class="tiny muted">${mNotas.length} nota${mNotas.length === 1 ? '' : 's'} no mês</span></div>
        <div class="card kpi"><span class="l">Sua cesta vs mês anterior</span><b>${bk.v == null ? '—' : varTxt(bk.v)}</b><span class="tiny muted">${bk.n ? `${bk.n} produto${bk.n > 1 ? 's' : ''} comparado${bk.n > 1 ? 's' : ''}` : 'precisa de 2 meses de notas'}</span></div>
        <div class="card kpi"><span class="l">Subiram</span><b class="num over">${bk.up}</b><span class="tiny muted">produtos mais caros</span></div>
        <div class="card kpi"><span class="l">Caíram</span><b class="num ok">${bk.down}</b><span class="tiny muted">produtos mais baratos</span></div>
      </section>
      ${altas.length || baixas.length ? `<section class="split2">
        <div class="card pad" style="display:flex;flex-direction:column;gap:10px"><h2>Maiores altas</h2>${altas.map(mv).join('') || '<p class="muted small">Nenhum produto subiu.</p>'}</div>
        <div class="card pad" style="display:flex;flex-direction:column;gap:10px"><h2>Maiores quedas</h2>${baixas.map(mv).join('') || '<p class="muted small">Nenhum produto caiu.</p>'}</div>
      </section>` : ''}
      <section class="card" style="overflow:hidden">
        <div class="pad" style="padding-bottom:10px;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><h2 style="flex:1">Produtos</h2>
          <input class="inp" style="max-width:280px;flex:1 1 180px" type="search" name="prq" data-act="pr-q" placeholder="Buscar produto…" value="${esc(pr.q || '')}"></div>
        ${shown.length ? `<div class="scroll"><table class="ptable"><thead><tr><th>Produto</th><th class="r">Neste mês</th><th class="r hide-m2">Mês anterior</th><th class="r">Variação</th><th class="r hide-m2">Referência</th><th>Situação</th></tr></thead><tbody>
          ${shown.slice(0, 300).map(r => `<tr style="cursor:pointer" data-act="pr-prod" data-id="${esc(r.h.id)}">
            <td><b>${esc(r.h.nome)}</b><div class="tiny muted">último: ${brl(r.h.last.vu)}/${unTxt(r.h.un)} · ${dmy(r.h.last.data)} · ${esc(shortLoja(r.h.last.loja))}</div></td>
            <td class="r num">${r.cur ? brl(r.price) : '<span class="muted">—</span>'}</td>
            <td class="r num hide-m2">${r.prev ? brl(r.prev.avg) : '<span class="muted">—</span>'}</td>
            <td class="r">${varTxt(r.varPrev)}</td>
            <td class="r num hide-m2">${r.refVal != null ? brl(r.refVal) : '<span class="muted">—</span>'}</td>
            <td>${r.cur ? sitChip(r.sit) : '<span class="tiny muted">não comprou</span>'}</td></tr>`).join('')}
          </tbody></table></div>` : `<p class="empty">${all.length ? 'Nenhum produto encontrado.' : 'Importe a primeira nota de supermercado para começar o histórico.'}</p>`}
      </section>
      <section class="card" style="overflow:hidden">
        <div class="pad" style="padding-bottom:8px"><h2>Notas de ${M.monthLabel(month)}</h2></div>
        ${mNotas.length ? `<table class="ptable"><tbody>${mNotas.map(n => `<tr style="cursor:pointer" data-act="pr-nota" data-id="${esc(n.chave)}"><td>${dmy(n.data)}</td><td><b>${esc(shortLoja(n.loja))}</b><div class="tiny muted">${n.itens.length} ${n.itens.length === 1 ? 'item' : 'itens'}</div></td><td class="r num">${brl(n.total)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Nenhuma nota neste mês.</p>'}
      </section>
      <p class="note">Como ler: "Variação" compara o preço médio do mês com o do último mês em que você comprou o produto. "Referência" é o preço típico dos últimos 6 meses com compra; acima dela 8% ou mais o produto aparece como <b>Caro</b>, 5% ou mais abaixo como <b>Barato</b>. Preços de produtos a granel são por kg.</p>`;
  }
  const shortLoja = s => { s = String(s || '').replace(/\b(LTDA|EIRELI|ME|EPP|S\/?A|COMERCIO DE ALIMENTOS|COMERCIO|DE|E)\b\.?/gi, ' ').replace(/\s+/g, ' ').trim(); return s.length > 34 ? s.slice(0, 32) + '…' : s; };

  function importCard() {
    const pr = S.pr;
    return `<section class="card pad" style="display:flex;flex-direction:column;gap:12px">
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
        <h2 style="flex:1;min-width:200px">Importar nota do supermercado</h2><div class="prbtns">
        <button class="btn primary" data-act="pr-scan" ${pr.busy ? 'disabled' : ''}>${ic('M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8h3v3H7zM14 8h3v3h-3zM7 14h3v3H7zM14 14h3v3h-3z', 18)}Ler QR code</button>
        <button class="btn ghost" data-act="pr-paste" ${pr.busy ? 'disabled' : ''}>Colar nota</button>
        <label class="btn ghost" ${pr.busy ? 'style="opacity:.5;pointer-events:none"' : ''}>Foto do QR<input type="file" accept="image/*" id="prfoto" class="sr"></label>
        <label class="btn ghost" ${pr.busy ? 'style="opacity:.5;pointer-events:none"' : ''}>XML<input type="file" accept=".xml,text/xml,application/xml" id="prxml" class="sr"></label>
      </div></div>
      <form data-form="pr-link" style="display:flex;gap:8px"><input class="inp" style="flex:1;min-width:0" name="link" placeholder="ou cole aqui o link do QR code da nota" autocomplete="off"><button class="btn ghost" ${pr.busy ? 'disabled' : ''}>Buscar</button></form>
      ${pr.msg ? `<div class="banner ${pr.msg[0]}"><span>${pr.msg[1]}</span></div>` : ''}
      <details ${pr.atalho ? 'open' : ''} class="planb"><summary class="small" style="font-weight:700;cursor:pointer">Notas do Pará: atalho do iPhone que lê o QR e busca a nota</summary>
        <p class="small muted" style="margin:10px 0 6px">Instale uma vez no app Atalhos do iPhone. Depois é só rodar o atalho, apontar para o QR e voltar aqui em <b>Colar nota</b>.</p>
        <ol class="small" style="margin:0 0 6px;padding-left:20px;line-height:1.7">
          <li>Abra o app <b>Atalhos</b>, toque em <b>+</b> e dê o nome <b>Nota Finanças</b>.</li>
          <li>Adicione <b>Escanear Código QR</b> (em inglês: Scan QR or Barcode).</li>
          <li>Adicione <b>Substituir Texto</b>, ligue <b>Expressão Regular</b>. Em Localizar: <code class="cp">^https?://[^?]*sefa\\.pa\\.gov\\.br[^?]*\\?p=</code> Em Substituir por: <code class="cp">https://app.sefa.pa.gov.br/consulta-nfce-api/api/extranet/qrcode?p=</code></li>
          <li>Adicione outro <b>Substituir Texto</b> (sem expressão regular): Localizar <code class="cp">|</code> e Substituir por <code class="cp">%7C</code>.</li>
          <li>Adicione <b>Obter Conteúdo do URL</b> (usa o texto do passo anterior).</li>
          <li>Adicione <b>Copiar para Área de Transferência</b>.</li>
          <li>Adicione <b>Mostrar Notificação</b> com o texto: Nota copiada, abra o Finanças e toque em Colar nota.</li></ol>
        <p class="tiny muted" style="margin:0">Dica: em Ajustes › Acessibilidade › Toque › Toque Atrás, dá para rodar o atalho com dois toquinhos atrás do iPhone.</p>
      </details>
      <details ${pr.fail && !pr.atalho ? 'open' : ''} class="planb"><summary class="small" style="font-weight:700;cursor:pointer">${pr.fail ? 'Plano B: importar pelo texto da página da Sefaz' : 'A Sefaz não respondeu? Importar pelo texto da página'}</summary>
        <ol class="small" style="margin:10px 0;padding-left:20px;line-height:1.6">
          <li>${pr.fail ? `<a href="${esc(pr.fail)}" target="_blank" rel="noopener"><b>Abra a nota na Sefaz</b></a>` : 'Abra o link do QR code no navegador'} e espere aparecer a lista de produtos.</li>
          <li>Toque e segure no texto, escolha <b>Selecionar tudo</b> e depois <b>Copiar</b> (no PC: Ctrl+A e Ctrl+C).</li>
          <li>Volte aqui, cole no campo abaixo e toque em Ler texto.</li></ol>
        <form data-form="pr-text" style="display:flex;flex-direction:column;gap:8px"><textarea class="inp" name="txt" rows="4" style="padding:10px 12px" placeholder="Cole aqui o texto da página da nota"></textarea>
          <div><button class="btn ghost">Ler texto</button></div></form>
      </details>
    </section>`;
  }

  function chart(h) {
    const ks = h.mkeys.slice(-12);
    if (ks.length < 2) return '';
    const W = 640, Hh = 180, pl = 54, pr_ = 12, pt = 12, pb = 28;
    const vals = ks.flatMap(k => [h.months[k].min, h.months[k].max]);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (hi - lo < 0.01) { hi += 0.5; lo = Math.max(0, lo - 0.5); }
    const pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
    const x = i => pl + (W - pl - pr_) * (ks.length === 1 ? 0.5 : i / (ks.length - 1));
    const y = v => pt + (Hh - pt - pb) * (1 - (v - lo) / (hi - lo));
    const band = ks.map((k, i) => `${x(i)},${y(h.months[k].max)}`).join(' ') + ' ' + ks.map((k, i) => `${x(i)},${y(h.months[k].min)}`).reverse().join(' ');
    const line = ks.map((k, i) => `${i ? 'L' : 'M'}${x(i)},${y(h.months[k].avg)}`).join('');
    const ticks = [lo + pad, (lo + hi) / 2, hi - pad];
    return `<svg viewBox="0 0 ${W} ${Hh}" style="width:100%;height:auto;max-height:260px" role="img" aria-label="Preço médio por mês">
      ${ticks.map(t => `<line x1="${pl}" x2="${W - pr_}" y1="${y(t)}" y2="${y(t)}" stroke="#E6E8F0"/><text x="${pl - 8}" y="${y(t) + 4}" font-size="10" text-anchor="end" fill="#6B7088">${fmt(t)}</text>`).join('')}
      <polygon points="${band}" fill="#E0E7FF" opacity=".8"/>
      <path d="${line}" fill="none" stroke="#4338CA" stroke-width="2.5" stroke-linejoin="round"/>
      ${ks.map((k, i) => `<circle cx="${x(i)}" cy="${y(h.months[k].avg)}" r="4" fill="#4338CA"><title>${M.monthShort(k)}: ${brl(h.months[k].avg)}</title></circle><text x="${x(i)}" y="${Hh - 8}" font-size="10" text-anchor="${i === 0 ? 'start' : i === ks.length - 1 ? 'end' : 'middle'}" fill="#6B7088">${M.monthShort(k).replace('/20', '/')}</text>`).join('')}
    </svg>`;
  }

  function prodView(h, cat, all) {
    const st = P.status(h, h.mkeys[h.mkeys.length - 1]);
    const ks = h.mkeys.slice().reverse();
    const lojas = {};
    h.buys.slice(-30).forEach(b => { const l = shortLoja(b.loja) || '—'; (lojas[l] = lojas[l] || []).push(b.vu); });
    const lojaRows = Object.entries(lojas).map(([l, v]) => [l, v.reduce((s, x) => s + x, 0) / v.length, v.length]).sort((a, b) => a[1] - b[1]);
    const names = [...new Set(h.buys.map(b => b.nome))];
    const others = Object.entries(cat.prods).filter(([id]) => id !== h.id).map(([id, p]) => [id, p.nome, P.similar(p.nome, h.nome)]).sort((a, b) => b[2] - a[2] || a[1].localeCompare(b[1]));
    return `<header class="top"><button class="icobtn" data-act="pr-back" aria-label="Voltar">${ic('left', 18, 2.2)}</button>
        <div class="mtitle" style="flex:1"><span class="tiny muted" style="font-weight:700;text-transform:uppercase;letter-spacing:.04em">Produto</span><h1>${esc(h.nome)}</h1></div>
        <button class="btn ghost small" data-act="pr-rename" data-id="${esc(h.id)}">${ic('edit', 16)}Renomear</button></header>
      <section class="kpis">
        <div class="card kpi"><span class="l">Último preço</span><b class="num">${brl(h.last.vu)}<span class="tiny muted">/${unTxt(h.un)}</span></b><span class="tiny muted">${dmy(h.last.data)} · ${esc(shortLoja(h.last.loja))}</span></div>
        <div class="card kpi"><span class="l">Vs mês anterior</span><b>${varTxt(st.varPrev)}</b><span class="tiny muted">${st.prev ? 'antes: ' + brl(st.prev.avg) : 'sem mês anterior'}</span></div>
        <div class="card kpi"><span class="l">Referência (6 meses)</span><b class="num">${st.refVal != null ? brl(st.refVal) : '—'}</b><span class="tiny muted">${st.varRef != null ? pct(st.varRef) + ' agora' : 'ainda sem histórico'}</span></div>
        <div class="card kpi"><span class="l">Situação</span><b>${sitChip(st.sit)}</b><span class="tiny muted">${h.buys.length} compra${h.buys.length > 1 ? 's' : ''}</span></div>
      </section>
      ${h.mkeys.length > 1 ? `<section class="card pad"><h2 style="margin-bottom:8px">Preço médio por mês</h2>${chart(h)}<p class="tiny muted" style="margin:4px 0 0">A faixa clara vai do menor ao maior preço pago no mês.</p></section>` : ''}
      <section class="split">
        <div class="card" style="overflow:hidden"><div class="pad" style="padding-bottom:8px"><h2>Mês a mês</h2></div>
          <div class="scroll"><table class="ptable"><thead><tr><th>Mês</th><th class="r">Média</th><th class="r">Menor</th><th class="r">Maior</th><th class="r">Variação</th></tr></thead><tbody>
          ${ks.map((k, i) => { const x = h.months[k], p = ks[i + 1] ? h.months[ks[i + 1]] : null; return `<tr><td>${M.monthLabel(k)}</td><td class="r num"><b>${brl(x.avg)}</b></td><td class="r num">${brl(x.min)}</td><td class="r num">${brl(x.max)}</td><td class="r">${varTxt(p ? x.avg / p.avg - 1 : null)}</td></tr>`; }).join('')}
          </tbody></table></div></div>
        <div class="card pad" style="display:flex;flex-direction:column;gap:6px"><h2>Por supermercado</h2>
          ${lojaRows.map(([l, v, n], i) => `<div class="src"><span>${i === 0 && lojaRows.length > 1 ? '🏆 ' : ''}${esc(l)} <span class="tiny muted">(${n})</span></span><b class="num">${brl(v)}</b></div>`).join('')}
          <p class="tiny muted" style="margin:6px 0 0">Média das últimas compras em cada loja.</p></div>
      </section>
      <section class="card" style="overflow:hidden"><div class="pad" style="padding-bottom:8px"><h2>Compras</h2></div>
        <div class="scroll"><table class="ptable"><thead><tr><th>Data</th><th>Loja</th><th>Como veio na nota</th><th class="r">Qtd</th><th class="r">Preço</th></tr></thead><tbody>
        ${h.buys.slice().reverse().slice(0, 40).map(b => `<tr style="cursor:pointer" data-act="pr-nota" data-id="${esc(b.nota)}"><td>${dmy(b.data)}/${(b.data || '').slice(2, 4)}</td><td>${esc(shortLoja(b.loja))}</td><td class="small muted">${esc(b.nome)}</td><td class="r num">${fmt3(b.qtd)} ${unTxt(b.un)}</td><td class="r num"><b>${brl(b.vu)}</b></td></tr>`).join('')}
        </tbody></table></div></section>
      <section class="card pad" style="display:flex;flex-direction:column;gap:10px">
        <h2>É o mesmo produto que outro?</h2>
        <p class="small muted" style="margin:0">Cada supermercado escreve o nome de um jeito. Se este produto já existe com outro nome, junte os dois para o histórico ficar num lugar só. Nomes já ligados a ele: ${names.map(n => `<span class="chip gray" style="margin:2px">${esc(n)}</span>`).join('')}</p>
        <form data-form="pr-merge" style="display:flex;gap:8px;flex-wrap:wrap"><input type="hidden" name="from" value="${esc(h.id)}">
          <select class="inp" name="to" style="flex:1;min-width:200px" required><option value="">Juntar com…</option>${others.map(([id, n, s]) => `<option value="${esc(id)}">${esc(n)}${s >= 0.5 ? ' (parecido)' : ''}</option>`).join('')}</select>
          <button class="btn ghost">Juntar</button></form>
      </section>`;
  }

  function notaView(n) {
    const cat = catalog();
    const others = notas().filter(x => x.chave !== n.chave);
    const H = P.history(cat, others);
    const novos = n.itens.filter(it => it.sug && cat.prods[it.sug]).length;
    return `<header class="top"><button class="icobtn" data-act="pr-back" aria-label="Voltar">${ic('left', 18, 2.2)}</button>
        <div class="mtitle" style="flex:1"><span class="tiny muted" style="font-weight:700;text-transform:uppercase;letter-spacing:.04em">Nota de ${dmy(n.data)}/${(n.data || '').slice(0, 4)}</span><h1>${esc(shortLoja(n.loja) || 'Supermercado')}</h1></div>
        <b class="num" style="font-size:20px">${brl(n.total)}</b></header>
      ${novos ? `<div class="banner warn">${ic('warn', 18)} ${novos} produto${novos > 1 ? 's' : ''} parece${novos > 1 ? 'm' : ''} com algum que você já tem. Confira abaixo e toque em "Juntar" se for o mesmo.</div>` : ''}
      <section class="card" style="overflow:hidden">
        ${n.itens.map((it, i) => {
          const p = cat.prods[it.p];
          const j = P.judge(H[it.p], it.vu, n.data);
          const sug = it.sug && cat.prods[it.sug];
          return `<div class="nrow">
            <div class="nmain"><b class="small">${esc(p ? p.nome : it.nome)}</b>${p && P.normName(p.nome) !== P.normName(it.nome) ? `<span class="tiny muted">${esc(it.nome)}</span>` : ''}
              <span class="tiny muted num">${fmt3(it.qtd)} ${unTxt(it.un)} × <b style="color:var(--ink)">${brl(it.vu)}</b> = ${brl(it.vt)}</span></div>
            <div class="nside">${j ? `${sitChip(j.sit)}<span class="tiny muted num">${pct(j.v)} vs ${brl(j.ref)}</span>` : '<span class="chip info">Primeira vez</span>'}
              <button class="linkbtn tiny" data-act="pr-prod" data-id="${esc(it.p)}">ver histórico</button></div>
            ${sug ? `<div class="nsug tiny"><span>Parece com <b>${esc(sug.nome)}</b>. É o mesmo?</span> <button class="btn small ghost" data-act="pr-join" data-i="${i}">Sim, juntar</button><button class="btn small ghost" data-act="pr-nojoin" data-i="${i}">Não é</button></div>` : ''}
          </div>`;
        }).join('')}</section>
      <p class="tiny muted">Chave ${esc((n.chave || '').replace(/(\d{4})(?=\d)/g, '$1 '))}${n.url ? ` · <a href="${esc(n.url)}" target="_blank" rel="noopener">ver na Sefaz</a>` : ''}</p>
      <div><button class="btn danger" data-act="pr-del-nota">Apagar esta nota</button></div>`;
  }

  /* importação */
  function prMsg(kind, html) { S.pr.msg = kind ? [kind, html] : null; S.pr.busy = kind === 'info'; render(); }

  function saveNota(nota, fonte) {
    if (!nota.itens.length) throw new Error('Não encontrei os produtos nesta nota.');
    if (!nota.data) nota.data = today();
    if (!nota.chave) nota.chave = 'x' + (nota.cnpj || '') + nota.data.replace(/-/g, '') + Math.round((nota.total || 0) * 100);
    const key = 'nota:' + nota.chave;
    if (Store.get(key)) { S.pr.nota = nota.chave; prMsg(null); toast('Essa nota já tinha sido importada.'); return; }
    const cat = clone(catalog());
    const novos = P.link(cat, nota);
    nota.fonte = fonte; nota.importedAt = new Date().toISOString();
    Store.put('produtos', cat);
    Store.put(key, nota);
    S.pr.nota = nota.chave; S.pr.msg = null; S.pr.busy = false;
    S.month = P.monthOf(nota.data);
    render(); window.scrollTo(0, 0);
    toast(`Nota importada: ${nota.itens.length} ${nota.itens.length === 1 ? 'item' : 'itens'}${novos ? `, ${novos} produto${novos > 1 ? 's' : ''} novo${novos > 1 ? 's' : ''}` : ''}.`);
  }

  async function importLink(text) {
    text = String(text || '').trim();
    if (!P.isUrl(text)) {
      const ch = P.chaveFrom(text);
      return prMsg('err', ch ? 'Esse QR code só tem a chave da nota, sem o link da Sefaz. Tente colar o link que aparece ao ler o QR com a câmera do celular.' : 'Isso não parece o QR code de uma nota fiscal (NFC-e).');
    }
    const ch = P.chaveFrom(text);
    if (ch && Store.get('nota:' + ch)) { S.pr.nota = ch; prMsg(null); toast('Essa nota já tinha sido importada.'); return; }
    // A Sefaz do Pará recusa pedidos que vêm de servidores: a nota tem que ser buscada pelo próprio celular (atalho)
    if (/sefa\.pa\.gov\.br/i.test(text)) { S.pr.fail = text; S.pr.atalho = true; return prMsg('warn', 'Nota do Pará: a Sefaz do Pará só entrega a nota para o próprio celular. Use o atalho <b>Nota Finanças</b> do iPhone (veja abaixo como instalar) e depois toque em <b>Colar nota</b>.'); }
    S.pr.fail = null;
    prMsg('info', 'Buscando a nota na Sefaz… pode levar até um minuto.');
    try {
      const { data, error } = await Store.client.functions.invoke('nfce', { body: { url: text } });
      if (error) {
        let m = error.message;
        try { const b = await error.context.json(); if (b && b.error) m = b.error; } catch (e) { }
        throw new Error(m);
      }
      if (data.error) throw new Error(data.error);
      const nota = P.parseHtml(data.html, text);
      if (!nota.chave) nota.chave = ch;
      if (!nota.itens.length) {
        console.warn('NFC-e sem itens', data.url, data.html.slice(0, 3000));
        throw new Error('A Sefaz respondeu, mas não consegui ler os produtos dessa página. Se a nota é muito recente, tente de novo daqui a alguns minutos. Se continuar, me mande o link para eu ajustar a leitura.');
      }
      saveNota(nota, 'qr');
    } catch (e) {
      console.error(e);
      S.pr.fail = text;
      prMsg('err', esc(e.message || e) + '<br>Use o plano B logo abaixo.');
    }
  }

  async function decodeQr(source, w, h) {
    if ('BarcodeDetector' in window) {
      try {
        const det = decodeQr.det || (decodeQr.det = new window.BarcodeDetector({ formats: ['qr_code'] }));
        const r = await det.detect(source);
        if (r && r.length) return r[0].rawValue;
        if (!window.jsQR) return null;
      } catch (e) { /* cai para o jsQR */ }
    }
    if (!window.jsQR) return null;
    const cv = decodeQr.cv || (decodeQr.cv = document.createElement('canvas'));
    const sc = Math.min(1, 1200 / Math.max(w, h));
    cv.width = Math.round(w * sc); cv.height = Math.round(h * sc);
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(source, 0, 0, cv.width, cv.height);
    const img = cx.getImageData(0, 0, cv.width, cv.height);
    const r = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
    return r ? r.data : null;
  }

  async function importFoto(file) {
    prMsg('info', 'Procurando o QR code na foto…');
    try {
      const bmp = await createImageBitmap(file);
      let t = await decodeQr(bmp, bmp.width, bmp.height);
      if (!t) {
        // tenta um recorte do meio, onde o QR costuma estar, em resolução maior
        const cv = document.createElement('canvas');
        const s = Math.min(bmp.width, bmp.height) * 0.6;
        cv.width = cv.height = Math.min(1200, s);
        cv.getContext('2d').drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, cv.width, cv.height);
        t = await decodeQr(cv, cv.width, cv.height);
      }
      if (!t) return prMsg('err', 'Não achei o QR code na foto. Tire outra mais de perto, com o QR inteiro e bem iluminado.');
      importLink(t);
    } catch (e) { prMsg('err', 'Não consegui abrir a foto: ' + esc(e.message)); }
  }

  async function importXml(file) {
    try { saveNota(P.parseXml(await file.text()), 'xml'); } catch (e) { prMsg('err', esc(e.message || e)); }
  }

  // Câmera: fica fora do #app para não ser apagada a cada redesenho da tela
  async function openScanner() {
    const box = document.createElement('div');
    box.className = 'scanbox';
    box.innerHTML = `<div class="scanin"><div class="scanv"><video playsinline muted autoplay></video><div class="scanframe"></div></div>
      <p class="scantxt">Aponte para o QR code no rodapé do cupom</p>
      <button class="btn ghost" type="button">Cancelar</button></div>`;
    document.body.appendChild(box);
    const video = box.querySelector('video');
    let stream = null, done = false;
    const close = () => { done = true; if (stream) stream.getTracks().forEach(t => t.stop()); box.remove(); };
    box.querySelector('button').onclick = close;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      video.srcObject = stream;
      await video.play();
    } catch (e) {
      close();
      return prMsg('err', 'Não consegui abrir a câmera. Libere o acesso à câmera para este site ou use "Foto do QR".');
    }
    const tick = async () => {
      if (done) return;
      if (video.readyState >= 2 && video.videoWidth) {
        const t = await decodeQr(video, video.videoWidth, video.videoHeight).catch(() => null);
        if (t && !done) { if (navigator.vibrate) navigator.vibrate(60); close(); importLink(t); return; }
      }
      setTimeout(tick, 180);
    };
    tick();
  }

  function precosClick(a, d) {
    const pr = S.pr;
    switch (a) {
      case 'pr-scan': openScanner(); return 'stop';
      case 'pr-paste': pasteNota(); return 'stop';
      case 'pr-prod': pr.back = pr.nota; pr.prod = d.id; pr.nota = null; window.scrollTo(0, 0); return true;
      case 'pr-nota': if (!Store.get('nota:' + d.id)) return false; pr.nota = d.id; pr.prod = null; pr.back = null; window.scrollTo(0, 0); return true;
      case 'pr-back': if (pr.prod && pr.back) { pr.nota = pr.back; pr.prod = null; } else { pr.nota = null; pr.prod = null; } pr.back = null; window.scrollTo(0, 0); return true;
      case 'pr-rename': S.modal = { type: 'pr-rename', id: d.id }; return true;
      case 'pr-join': case 'pr-nojoin': {
        const n = clone(Store.get('nota:' + pr.nota)); const it = n.itens[+d.i];
        if (!it) return false;
        if (a === 'pr-nojoin') { delete it.sug; Store.put('nota:' + n.chave, n); return true; }
        const cat = clone(catalog());
        const from = it.p, to = it.sug;
        const changed = P.merge(cat, notas().map(x => x.chave === n.chave ? n : clone(x)), from, to);
        Store.put('produtos', cat);
        changed.forEach(x => Store.put('nota:' + x.chave, x));
        if (!changed.some(x => x.chave === n.chave)) Store.put('nota:' + n.chave, n);
        toast('Produtos juntados.'); return true;
      }
      case 'pr-del-nota': ask('Apagar esta nota?', 'Os preços dela saem do histórico. Você pode importar de novo depois.', 'Apagar', () => { Store.remove('nota:' + pr.nota); pr.nota = null; toast('Nota apagada.'); }, true); return 'stop';
    }
    return false;
  }

  function precosSubmit(kind, fd) {
    if (kind === 'pr-link') { importLink(fd.link); return true; }
    if (kind === 'pr-text') { importPasted(fd.txt); return true; }
    if (kind === 'pr-rename') {
      const nome = (fd.nome || '').trim(); if (!nome) return true;
      const cat = clone(catalog()); if (cat.prods[S.modal.id]) cat.prods[S.modal.id].nome = nome;
      Store.put('produtos', cat); S.modal = null; render(); return true;
    }
    if (kind === 'pr-merge') {
      if (!fd.to) return true;
      const cat = clone(catalog());
      const name = (cat.prods[fd.to] || {}).nome;
      ask('Juntar os dois produtos?', `Todo o histórico deste produto passa para "${name}".`, 'Juntar', () => {
        const changed = P.merge(cat, notas().map(clone), fd.from, fd.to);
        Store.put('produtos', cat);
        changed.forEach(x => Store.put('nota:' + x.chave, x));
        S.pr.prod = fd.to; toast('Produtos juntados.');
      });
      return true;
    }
    return false;
  }

  // Texto ou HTML colado (do plano B ou do atalho do iPhone que busca a nota na Sefaz)
  function importPasted(txt) {
    txt = String(txt || '');
    const nota = /<(table|span|div|tr)\b/i.test(txt) ? P.parseHtml(txt, S.pr.fail || '') : P.parseText(txt, S.pr.fail || '');
    if (!nota.itens.length) return prMsg('err', 'Não encontrei produtos no que foi colado. Leia o QR de novo pelo atalho, ou copie a página inteira da nota, com a lista de itens.');
    if (!nota.chave && S.pr.fail) nota.chave = P.chaveFrom(S.pr.fail);
    S.pr.fail = null; S.pr.atalho = false;
    try { saveNota(nota, 'texto'); } catch (e) { prMsg('err', esc(e.message)); }
  }

  async function pasteNota() {
    try {
      const t = await navigator.clipboard.readText();
      if (!t || !t.trim()) return prMsg('err', 'A área de transferência está vazia. Rode o atalho "Nota Finanças" de novo.');
      importPasted(t);
    } catch (e) {
      prMsg('err', 'O navegador não deixou ler a área de transferência. Toque e segure no campo do plano B, escolha Colar e toque em Ler texto.');
      S.pr.fail = S.pr.fail || ''; render();
    }
  }

  function bindPrecos() {
    const f = $('#prfoto'); if (f) f.onchange = e => { const x = e.target.files[0]; e.target.value = ''; if (x) importFoto(x); };
    const x = $('#prxml'); if (x) x.onchange = async e => { const fl = e.target.files[0]; e.target.value = ''; if (fl) importXml(fl); };
    const q = root.querySelector('[data-act="pr-q"]');
    if (q) q.oninput = () => { S.pr.q = q.value; clearTimeout(bindPrecos.t); bindPrecos.t = setTimeout(() => { render(); const el = root.querySelector('[data-act="pr-q"]'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 250); };
  }

  function modalHtml() {
    const m = S.modal;
    let body = '';
    if (m.type === 'menu') {
      body = `<h2>Mais</h2>` + NAV.filter(([r]) => !['painel', 'orcamento', 'fatura'].includes(r)).map(([r, l]) => `<a class="alert" href="#/${r}" data-act="close"><span class="ic" style="background:var(--primary-soft);color:var(--primary)">${ic(ICON[r], 18)}</span><b>${l}</b></a>`).join('') + `<div class="acts"><button class="btn ghost" data-act="close">Fechar</button></div>`;
    } else if (m.type === 'item') {
      const md = monthDoc(S.month);
      const f = m.id ? findItem(md, m.id) : null;
      const it = f ? f.item : { name: '', plan: 0 };
      body = `<h2>${f ? 'Editar item' : 'Novo item'}</h2>
        <form data-form="item" style="display:flex;flex-direction:column;gap:12px">
          <label class="field">Nome<input name="name" required value="${esc(it.name)}"></label>
          <label class="field">Categoria<select name="cat">${(md.cats || []).map(c => `<option value="${esc(c.id)}" ${(f ? f.cat.id : m.cat) === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
          <div class="row2"><label class="field">Plano do mês<input name="plan" inputmode="decimal" value="${fmt(it.plan)}"></label>
          <label class="field">Parcela atual (ex.: 3/12)<input name="parc" placeholder="não é parcelado" value="${it.parc ? it.parc.n + '/' + it.parc.total : ''}"></label></div>
          <label class="check"><input type="checkbox" name="forward" checked> Aplicar também aos meses seguintes que já existem</label>
          <div class="acts">${f ? `<button type="button" class="btn danger" data-act="del-item" style="margin-right:auto">Apagar item</button>` : ''}<button type="button" class="btn ghost" data-act="close">Cancelar</button><button class="btn primary">Salvar</button></div>
        </form>`;
    } else if (m.type === 'cat') {
      body = `<h2>Nova categoria</h2><form data-form="cat" style="display:flex;flex-direction:column;gap:12px">
        <label class="field">Nome<input name="name" required></label>
        <div class="row2"><label class="field">Emoji<input name="emoji" maxlength="4" placeholder="🏷️"></label>
        <label class="field">Grupo<select name="group"><option value="fixos">Fixos</option><option value="variaveis">Variáveis</option></select></label></div>
        <label class="check"><input type="checkbox" name="forward" checked> Criar também nos meses seguintes</label>
        <div class="acts"><button type="button" class="btn ghost" data-act="close">Cancelar</button><button class="btn primary">Criar</button></div></form>`;
    } else if (m.type === 'ter' || m.type === 'split') {
      const f = Store.get(S.fatKey);
      const line = f && f.lines.find(l => l.id === m.lineId);
      const md = monthDoc(f ? f.month : S.month);
      body = `<h2>${m.type === 'split' ? 'Dividir compra' : line ? 'Compra de outra pessoa' : 'Compra para alguém'}</h2>
        ${line ? `<p class="small muted" style="margin:0">${esc(line.desc)} · ${brl(line.value)}${line.parc ? ' · parcela ' + line.parc.n + '/' + line.parc.total : ''}</p>` : ''}
        <form data-form="${m.type}" style="display:flex;flex-direction:column;gap:12px">
          ${line ? `<label class="field">Pessoa<input name="person" list="ppl" required><datalist id="ppl">${(settings().people || []).map(p => `<option value="${esc(p)}">`).join('')}</datalist></label>
            <label class="field">Descrição<input name="desc" value="${esc(line.desc)}"></label>` : terForm({})}
          ${m.type === 'split' ? `<label class="field">Sua parte vai para o item<select name="item" required>${destOptions(md, '', false).replace(/<optgroup label="Outros destinos">[\s\S]*?<\/optgroup>/, '')}</select></label>
            <label class="field">Parte da outra pessoa (%)<input name="share" inputmode="decimal" value="50"></label>` : ''}
          <div class="acts"><button type="button" class="btn ghost" data-act="close">Cancelar</button><button class="btn primary">Salvar</button></div>
        </form>`;
    } else if (m.type === 'newitem') {
      const f = Store.get(S.fatKey);
      const md = monthDoc(f.month);
      body = `<h2>Criar item novo</h2><form data-form="newitem" style="display:flex;flex-direction:column;gap:12px">
        <label class="field">Nome do item<input name="name" required autofocus placeholder="Ex.: Roupas"></label>
        <label class="field">Categoria<select name="cat">${(md.cats || []).map(c => `<option value="${esc(c.id)}" ${m.cat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
        <label class="field">Plano do mês<input name="plan" inputmode="decimal" value="0,00"></label>
        <div class="acts"><button type="button" class="btn ghost" data-act="close">Cancelar</button><button class="btn primary">Criar e usar</button></div></form>`;
    } else if (m.type === 'entry-edit') {
      const e = ((monthDoc(S.month) || {}).entries || []).find(x => x.id === m.id) || {};
      const vias = ['Conta', 'Pix / dinheiro', 'Boleto', 'Cartão Sicredi', 'Cartão Sicoob'];
      if (e.via && !vias.includes(e.via)) vias.push(e.via);
      body = `<h2>Editar lançamento</h2><form data-form="entry-edit" style="display:flex;flex-direction:column;gap:12px">
        <label class="field">Nome<input name="desc" value="${esc(e.desc || '')}" placeholder="ex.: aluguel da sala" autofocus></label>
        <label class="field">Valor<input name="value" inputmode="decimal" required value="${e.value != null ? fmt(e.value) : ''}"></label>
        <div class="row2"><label class="field">Data<input type="date" name="date" value="${esc(e.date || today())}"></label>
        <label class="field">Pago com<select name="via"><option value="">—</option>${vias.map(v => `<option ${e.via === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label></div>
        <div class="acts"><button type="button" class="btn ghost" data-act="close">Cancelar</button><button class="btn primary">Salvar</button></div></form>`;
    } else if (m.type === 'fline-edit') {
      const f = Store.get(m.key) || { lines: [] };
      const l = f.lines.find(x => x.id === m.id) || {};
      body = `<h2>Dar nome à compra</h2><p class="small muted" style="margin:0">${esc(l.desc || '')} · ${fmt(l.value || 0)} · ${dmy(l.date)}</p><form data-form="fline-edit" style="display:flex;flex-direction:column;gap:12px">
        <label class="field">Nome<input name="note" value="${esc(l.note || '')}" placeholder="ex.: presente da Veve" autofocus></label>
        <p class="note" style="margin:0">O nome da loja continua guardado. Deixe em branco para voltar a mostrar só a loja.</p>
        <div class="acts"><button type="button" class="btn ghost" data-act="close">Cancelar</button><button class="btn primary">Salvar</button></div></form>`;
    } else if (m.type === 'pr-rename') {
      const p = catalog().prods[m.id] || {};
      body = `<h2>Renomear produto</h2><form data-form="pr-rename" style="display:flex;flex-direction:column;gap:12px">
        <label class="field">Nome<input name="nome" required value="${esc(p.nome || '')}" autofocus></label>
        <p class="note" style="margin:0">Use um nome que sirva para todos os supermercados, ex.: "Arroz Tio João 5kg".</p>
        <div class="acts"><button type="button" class="btn ghost" data-act="close">Cancelar</button><button class="btn primary">Salvar</button></div></form>`;
    } else if (m.type === 'confirm') {
      body = `<h2>${esc(m.title)}</h2><p class="small" style="margin:0">${esc(m.text)}</p><div class="acts"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn ${m.danger ? 'danger' : 'primary'}" data-act="confirm-yes">${esc(m.yes || 'Confirmar')}</button></div>`;
    } else if (m.type === 'pass') {
      body = `<h2>Nova senha</h2><form data-form="pass" style="display:flex;flex-direction:column;gap:12px"><label class="field">Senha nova (mínimo 8)<input type="password" name="p" minlength="8" required autocomplete="new-password"></label><div class="acts"><button type="button" class="btn ghost" data-act="close">Cancelar</button><button class="btn primary">Salvar</button></div></form>`;
    }
    return `<div class="modal-bg" data-act="bg"><div class="modal" role="dialog" aria-modal="true">${body}</div></div>`;
  }

  let toastT;
  function toast(t) {
    let el = $('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = t;
    clearTimeout(toastT); toastT = setTimeout(() => el.remove(), 2800);
  }
  function ask(title, text, yes, fn, danger) { S.modal = { type: 'confirm', title, text, yes, fn, danger }; render(); }

  /* ---------- roteamento e render ---------- */
  function parseHash() {
    const h = location.hash.replace(/^#\/?/, '');
    const [r, q] = h.split('?');
    S.route = NAV.find(n => n[0] === r) || r === 'lancar' ? r : 'painel';
    if (r === 'lancar' && q) { const t = new URLSearchParams(q).get('t'); if (t) S.lancar = { type: t }; }
    if (r !== 'fatura') S.fatKey = null;
    if (r !== 'precos') { S.pr.prod = null; S.pr.nota = null; }
  }

  function render() {
    const views = { painel: viewPainel, orcamento: viewOrcamento, fatura: viewFatura, parcelas: viewParcelas, investimentos: viewInvest, terceiros: viewTerceiros, ano: viewAno, precos: viewPrecos, lancar: viewLancar, ajustes: viewAjustes };
    const y = window.scrollY;
    const active = document.activeElement && document.activeElement.name;
    root.innerHTML = shell((views[S.route] || viewPainel)());
    window.scrollTo(0, y);
    if (active) { const el = root.querySelector(`[name="${CSS.escape(active)}"]`); if (el && el.tagName !== 'SELECT') el.focus(); }
    const pdf = $('#pdfin');
    if (pdf) {
      pdf.onchange = e => e.target.files[0] && handlePdf(e.target.files[0]);
      const drop = $('#drop');
      drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
      drop.ondragleave = () => drop.classList.remove('over');
      drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) handlePdf(f); };
    }
    if (S.route === 'precos') bindPrecos();
    const sl = $('#sharelist');
    if (sl) Store.listShares().then(rows => {
      if (!$('#sharelist')) return;
      $('#sharelist').innerHTML = rows.length ? rows.map(r => `<div class="src"><span>${esc(r.member_email)}</span><button class="btn ghost small" data-act="del-share" data-e="${esc(r.member_email)}">Remover</button></div>`).join('') : '<p class="muted small" style="margin:0">Ninguém ainda.</p>';
    }).catch(err => { if ($('#sharelist')) $('#sharelist').innerHTML = `<p class="small over">Não consegui ler: ${esc(err.message)}</p>`; });
    const bk = $('#backupin');
    if (bk) bk.onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        const n = Object.keys(data.docs || {}).length;
        ask('Carregar este arquivo?', `${n} registros serão gravados. Meses e faturas com o mesmo nome serão substituídos pelos do arquivo.`, 'Carregar', () => {
          Store.importAll(data);
          const ks = monthKeys();
          if (!monthDoc(S.month) && ks.length) S.month = ks.find(k => k >= currentMonthKey()) || ks[ks.length - 1];
          toast('Dados carregados.');
        });
      } catch (err) { toast('Arquivo inválido: ' + err.message); }
    };
  }
  const currentMonthKey = () => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  /* ---------- ações ---------- */
  function onClick(e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const a = el.dataset.act;
    if (a === 'bg') { if (e.target === el) { S.modal = null; render(); } return; }
    if (['remember', 'fat-dest', 'l-item', 'inv', 'pr-q'].includes(a)) return; // tratados em change
    if (el.tagName === 'A' && a !== 'goto-month' && a !== 'close') return;
    if (el.tagName === 'A' && a === 'close') { S.modal = null; return; }
    e.preventDefault();
    const d = el.dataset;
    switch (a) {
      case 'prev': S.month = M.addMonths(S.month, -1); S.sel = null; break;
      case 'next': S.month = M.addMonths(S.month, 1); S.sel = null; break;
      case 'goto-month': S.month = d.m; S.sel = null; if (S.route === 'ano') location.hash = '#/painel'; break;
      case 'menu': S.modal = { type: 'menu' }; break;
      case 'close': S.modal = null; break;
      case 'confirm-yes': { const fn = S.modal.fn; S.modal = null; fn(); break; }
      case 'create-month': {
        const doc = d.from ? M.nextMonthFrom(monthDoc(d.from)) : { cats: [], income: [{ id: 'renda', name: 'Renda', plan: 0, real: null }], entries: [], terceiros: [], invest: {} };
        saveMonth(S.month, doc); toast('Orçamento de ' + M.monthLabel(S.month) + ' criado.'); break;
      }
      case 'open-cat': S.open[d.id] = true; location.hash = '#/orcamento'; return;
      case 'toggle-cat': S.open[d.id] = !S.open[d.id]; break;
      case 'sel-item': S.sel = d.id; if (window.innerWidth <= 1000) setTimeout(() => { const p = $('#itempanel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30); break;
      case 'close-item': S.sel = null; break;
      case 'use-plan': { const inp = el.closest('form').querySelector('[name=value]'); inp.value = fmt(+d.v); return; }
      case 'edit-item': S.modal = { type: 'item', id: S.sel }; break;
      case 'new-item': S.modal = { type: 'item', cat: d.cat }; break;
      case 'new-cat': S.modal = { type: 'cat' }; break;
      case 'del-item': { const id = (S.modal && S.modal.id) || S.sel; ask('Apagar este item?', 'O item sai do orçamento deste mês e dos seguintes. Lançamentos manuais dele neste mês também são apagados.', 'Apagar', () => {
        monthKeys().filter(k => k >= S.month).forEach(k => editMonth(k, md => { md.cats.forEach(c => { c.items = c.items.filter(i => i.id !== id); }); md.entries = (md.entries || []).filter(x => x.itemId !== id); }));
        S.sel = null; toast('Item apagado.');
      }, true); return; }
      case 'edit-entry': S.modal = { type: 'entry-edit', id: d.id }; break;
      case 'edit-fline': S.modal = { type: 'fline-edit', id: d.id, key: d.key || ('fatura:' + d.bank + ':' + S.month) }; break;
      case 'del-entry': editMonth(S.month, md => { md.entries = md.entries.filter(x => x.id !== d.id); }); toast('Lançamento apagado.'); break;
      case 'open-fat': S.fatKey = d.key; S.fatOpen = { rev: true }; break;
      case 'fat-back': S.fatKey = null; break;
      case 'fat-toggle': S.fatOpen[d.gk] = !S.fatOpen[d.gk]; break;
      case 'fat-confirm': {
        const f = Store.get(S.fatKey);
        const n = f.lines.filter(l => !l.dest).length;
        const go = () => { const x = clone(Store.get(S.fatKey)); x.status = 'confirmed'; Store.put(S.fatKey, x); S.month = x.month; toast('Fatura lançada no orçamento de ' + M.monthLabel(x.month) + '.'); };
        if (n) ask('Lançar com compras sem item?', `${n} compra${n > 1 ? 's continuam' : ' continua'} em "Revisar". Elas ficam fora do orçamento até você escolher um item, o que pode fazer depois.`, 'Lançar assim mesmo', go);
        else go();
        break;
      }
      case 'fat-del': ask('Apagar esta fatura?', 'As compras dela saem do orçamento. Você pode importar o PDF de novo depois.', 'Apagar', () => { Store.remove(S.fatKey); S.fatKey = null; toast('Fatura apagada.'); }, true); return;
      case 'l-type': S.lancar = { type: d.t }; break;
      case 'l-pick': S.lancar.item = d.id; break;
      case 'year': S.year = d.y; break;
      case 'new-ter': S.modal = { type: 'ter' }; break;
      case 'ter-paid': {
        if (d.id.startsWith('f:')) editMonth(S.month, md => { md.terceirosPaid = md.terceirosPaid || {}; md.terceirosPaid[d.id] = !md.terceirosPaid[d.id]; });
        else editMonth(S.month, md => { const t = md.terceiros.find(x => x.id === d.id); if (t) t.paid = !t.paid; });
        break;
      }
      case 'ter-del': ask('Apagar esta compra?', 'Ela sai das contas de terceiros deste mês.', 'Apagar', () => editMonth(S.month, md => { md.terceiros = md.terceiros.filter(x => x.id !== d.id); }), true); return;
      case 'del-rule': { const r = clone(Store.get('rules') || { merchants: {} }); delete r.merchants[d.k]; Store.put('rules', r); break; }
      case 'export': {
        const blob = new Blob([JSON.stringify(Store.exportAll(), null, 1)], { type: 'application/json' });
        const u = URL.createObjectURL(blob); const lnk = document.createElement('a');
        lnk.href = u; lnk.download = `financas-backup-${today()}.json`; document.body.appendChild(lnk); lnk.click(); lnk.remove();
        setTimeout(() => URL.revokeObjectURL(u), 1000); return;
      }
      case 'del-share': ask('Parar de compartilhar?', `${d.e} deixa de ver e editar suas finanças.`, 'Remover', () => Store.removeShare(d.e).then(() => { toast('Compartilhamento removido.'); render(); }).catch(err => toast(err.message)), true); return;
      case 'change-pass': S.modal = { type: 'pass' }; break;
      case 'logout': ask('Sair deste aparelho?', 'Seus dados continuam guardados no servidor. Para voltar, é só entrar de novo com seu e-mail e senha.', 'Sair', async () => { await Store.signOut(); location.reload(); }); return;
      default: { const r = precosClick(a, d); if (r === true) break; return; }
    }
    render();
  }

  function onChange(e) {
    const el = e.target;
    const a = el.dataset && el.dataset.act;
    if (a === 'remember') { S.remember = el.checked; return; }
    if (a === 'fat-dest') {
      const v = el.value, id = el.dataset.id;
      if (v === 'split' || v === 'ter') { S.modal = { type: v, lineId: id }; render(); return; }
      if (v === 'newitem' || v.startsWith('newitem:')) { S.modal = { type: 'newitem', lineId: id, cat: v.slice(8) }; render(); return; }
      let dest = null;
      if (v.startsWith('item:')) dest = { kind: 'item', itemId: v.slice(5) };
      else if (v === 'ignore') dest = { kind: 'ignore' };
      setLineDest(id, dest);
      render(); return;
    }
    if (a === 'l-item') { S.lancar.item = el.value.replace(/^item:/, ''); render(); return; }
    if (a === 'inv') {
      const v = parseNum(el.value);
      editMonth(S.month, md => { md.invest = md.invest || {}; const x = md.invest[el.dataset.c] = md.invest[el.dataset.c] || {}; if (v == null) delete x[el.dataset.f]; else x[el.dataset.f] = v; });
      render(); return;
    }
  }

  function parseParc(s) {
    const m = String(s || '').match(/(\d+)\s*\/\s*(\d+)/);
    return m ? { n: +m[1], total: +m[2] } : null;
  }

  function onSubmit(e) {
    const form = e.target.closest('form[data-form]');
    if (!form) return;
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(form).entries());
    const kind = form.dataset.form;
    if (precosSubmit(kind, fd)) return;
    if (kind === 'entry') {
      const v = parseNum(fd.value); if (v == null) return toast('Valor inválido.');
      editMonth(S.month, md => { md.entries = md.entries || []; md.entries.push({ id: uid(), itemId: S.sel, value: v, date: fd.date || today(), desc: (fd.desc || '').trim(), via: fd.via, source: 'manual' }); });
      toast('Pagamento lançado.');
    } else if (kind === 'lancar') {
      const t = S.lancar.type;
      if (t === 'despesa') {
        const v = parseNum(fd.value); const itemId = (fd.item || '').replace(/^item:/, '');
        if (v == null || !itemId) return toast('Escolha o item e o valor.');
        editMonth(S.month, md => { md.entries = md.entries || []; md.entries.push({ id: uid(), itemId, value: v, date: fd.date || today(), desc: fd.desc || '', via: fd.via, source: 'manual' }); });
        S.lancar = { type: 'despesa' };
        toast('Despesa lançada em ' + itemLabel(monthDoc(S.month), itemId) + '.');
      } else if (t === 'renda') {
        editMonth(S.month, md => {
          md.income.forEach(i => { const raw = fd['inc:' + i.id]; i.real = raw === '' || raw == null ? null : parseNum(raw); });
          const nv = parseNum(fd.newval);
          if (fd.newname && nv != null) md.income.push({ id: slug(fd.newname) + '-' + uid().slice(-3), name: fd.newname, plan: 0, real: nv });
        });
        toast('Renda salva.');
      } else if (t === 'aporte') {
        const v = parseNum(fd.value); if (v == null) return toast('Valor inválido.');
        editMonth(S.month, md => { md.invest = md.invest || {}; const x = md.invest[fd.cls] = md.invest[fd.cls] || {}; x.aporte = M.r2((x.aporte || 0) + v); });
        toast('Aporte registrado.');
      } else {
        const v = parseNum(fd.value); if (v == null) return toast('Valor inválido.');
        addTerceiro(fd, v);
        toast('Compra para ' + fd.person + ' registrada.');
      }
    } else if (kind === 'item') {
      const plan = parseNum(fd.plan) || 0;
      const parc = parseParc(fd.parc);
      const m = S.modal;
      const keys = fd.forward ? monthKeys().filter(k => k >= S.month) : [S.month];
      const id = m.id || (fd.cat + '.' + slug(fd.name));
      keys.forEach((k, idx) => editMonth(k, md => {
        let it = null, from = null;
        md.cats.forEach(c => { const x = c.items.find(i => i.id === id); if (x) { it = x; from = c; } });
        const target = md.cats.find(c => c.id === fd.cat) || md.cats[0];
        if (!target) return;
        if (!it) { if (m.id && idx > 0) return; it = { id }; target.items.push(it); from = target; }
        it.name = fd.name; it.plan = plan;
        if (parc) { const p = { n: parc.n + idx, total: parc.total }; if (p.n > p.total) { from.items = from.items.filter(i => i !== it); return; } it.parc = p; } else delete it.parc;
        if (from !== target) { from.items = from.items.filter(i => i !== it); target.items.push(it); }
      }));
      S.sel = id; S.open[fd.cat] = true;
      toast('Item salvo.');
    } else if (kind === 'cat') {
      const id = slug(fd.name);
      const keys = fd.forward ? monthKeys().filter(k => k >= S.month) : [S.month];
      const colors = Object.keys(PAL);
      keys.forEach(k => editMonth(k, md => { if (!md.cats.find(c => c.id === id)) md.cats.push({ id, name: fd.name, emoji: fd.emoji || '', group: fd.group, color: colors[md.cats.length % colors.length], items: [] }); }));
      S.open[id] = true;
      toast('Categoria criada.');
    } else if (kind === 'ter' || kind === 'split') {
      const m = S.modal;
      if (m.lineId) {
        const person = (fd.person || '').trim();
        if (!person) return;
        addPerson(person);
        let dest;
        if (kind === 'split') {
          const share = Math.min(100, Math.max(0, parseNum(fd.share) ?? 50)) / 100;
          dest = { kind: 'split', itemId: (fd.item || '').replace(/^item:/, ''), person, share, desc: fd.desc };
        } else dest = { kind: 'ter', person, desc: fd.desc };
        setLineDest(m.lineId, dest);
      } else {
        const v = parseNum(fd.value); if (v == null) return toast('Valor inválido.');
        addTerceiro(fd, v);
      }
    } else if (kind === 'entry-edit') {
      const v = parseNum(fd.value); if (v == null) return toast('Valor inválido.');
      const id = S.modal.id;
      editMonth(S.month, md => { const e = (md.entries || []).find(x => x.id === id); if (e) Object.assign(e, { desc: (fd.desc || '').trim(), value: v, date: fd.date || e.date, via: fd.via || '' }); });
      toast('Lançamento atualizado.');
    } else if (kind === 'fline-edit') {
      const key = S.modal.key, f = Store.get(key);
      if (f) { const x = clone(f); const l = x.lines.find(y => y.id === S.modal.id); if (l) { const n = (fd.note || '').trim(); if (n) l.note = n; else delete l.note; Store.put(key, x); } }
      toast('Nome salvo.');
    } else if (kind === 'newitem') {
      const f = Store.get(S.fatKey);
      const id = fd.cat + '.' + slug(fd.name);
      monthKeys().filter(k => k >= f.month).forEach(k => editMonth(k, md => {
        const c = md.cats.find(x => x.id === fd.cat); if (c && !c.items.find(i => i.id === id)) c.items.push({ id, name: fd.name, plan: parseNum(fd.plan) || 0 });
      }));
      setLineDest(S.modal.lineId, { kind: 'item', itemId: id });
    } else if (kind === 'settings') {
      const st = clone(settings());
      st.investClasses.forEach(x => {
        const m = parseNum(fd['meta:' + x.id]); x.meta = m == null ? null : M.r2(m) / 100;
        x.saldoInicial = parseNum(fd['saldo:' + x.id]) || 0;
      });
      st.people = (fd.people || '').split(',').map(s => s.trim()).filter(Boolean);
      Store.put('settings', st);
      toast('Ajustes salvos.');
    } else if (kind === 'share') {
      const email = (fd.email || '').trim().toLowerCase();
      if (Store.user && email === (Store.user.email || '').toLowerCase()) return toast('Esse é o seu próprio e-mail.');
      Store.addShare(email).then(() => { toast('Compartilhado com ' + email + '.'); render(); }).catch(err => toast(/duplicate/i.test(err.message) ? 'Esse e-mail já está na lista.' : err.message));
    } else if (kind === 'pass') {
      Store.updatePassword(fd.p).then(() => toast('Senha trocada.')).catch(err => toast(err.message));
    }
    S.modal = null;
    render();
  }

  function addPerson(p) {
    const st = clone(settings());
    st.people = st.people || [];
    if (!st.people.includes(p)) { st.people.push(p); Store.put('settings', st); }
  }
  function addTerceiro(fd, v) {
    const person = fd.person.trim();
    addPerson(person);
    const parc = parseParc(fd.parc);
    const t = { id: uid(), desc: fd.desc, person, value: v, parc, paid: false, source: 'manual' };
    editMonth(S.month, md => { md.terceiros = md.terceiros || []; md.terceiros.push(t); });
    if (parc) {
      monthKeys().filter(k => k > S.month).forEach(k => {
        const diff = monthDiff(S.month, k);
        if (parc.n + diff <= parc.total) editMonth(k, md => { md.terceiros = md.terceiros || []; md.terceiros.push(Object.assign({}, t, { parc: { n: parc.n + diff, total: parc.total } })); });
      });
    }
  }
  const monthDiff = (a, b) => { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };

  /* ---------- entrada (login) ---------- */
  function authScreen(mode, msg) {
    const cfgMissing = mode === 'config';
    root.innerHTML = `<div class="auth"><div class="card">
      <div class="brand" style="padding:0"><i>${ic('investimentos', 18, 2.4).replace('currentColor', '#fff')}</i><span>Finanças</span></div>
      ${cfgMissing ? `<h2>Conectar ao Supabase</h2><p class="note" style="margin:0">Cole a URL do projeto e a chave pública (anon). Ficam só neste aparelho.</p>
        <form id="cfgf" style="display:flex;flex-direction:column;gap:12px"><label class="field">URL do projeto<input name="url" placeholder="https://xxxx.supabase.co" required></label><label class="field">Chave anon (pública)<input name="key" required></label><button class="btn primary">Continuar</button></form>`
        : `<h2>${mode === 'signup' ? 'Criar sua conta' : mode === 'reset' ? 'Recuperar senha' : mode === 'newpass' ? 'Escolha uma senha nova' : 'Entrar'}</h2>
        ${msg ? `<div class="banner ${msg.err ? 'err' : 'info'}">${esc(msg.t)}</div>` : ''}
        <form id="authf" style="display:flex;flex-direction:column;gap:12px">
          ${mode !== 'newpass' ? `<label class="field">E-mail<input type="email" name="email" required autocomplete="email"></label>` : ''}
          ${mode !== 'reset' ? `<label class="field">Senha<input type="password" name="password" required minlength="8" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}"></label>` : ''}
          <button class="btn primary">${mode === 'signup' ? 'Criar conta' : mode === 'reset' ? 'Enviar link' : mode === 'newpass' ? 'Salvar senha' : 'Entrar'}</button>
        </form>
        <div class="small" style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
          ${mode === 'login' ? `<a href="#" data-mode="signup">Primeiro acesso? Criar conta</a><a href="#" data-mode="reset">Esqueci a senha</a>` : mode !== 'newpass' ? `<a href="#" data-mode="login">Voltar para entrar</a>` : ''}
        </div>`}
    </div></div>`;
    root.querySelectorAll('[data-mode]').forEach(a => a.onclick = e => { e.preventDefault(); authScreen(a.dataset.mode); });
    const cf = $('#cfgf');
    if (cf) cf.onsubmit = e => { e.preventDefault(); const fd = new FormData(cf); Store.saveConfig(fd.get('url'), fd.get('key')); location.reload(); };
    const af = $('#authf');
    if (af) af.onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(af);
      const btn = af.querySelector('button'); btn.disabled = true;
      try {
        if (mode === 'signup') {
          const r = await Store.signUp(fd.get('email'), fd.get('password'));
          if (r.session) return start();
          return authScreen('login', { t: 'Conta criada. Abra o e-mail de confirmação que o Supabase enviou e depois entre aqui.' });
        }
        if (mode === 'reset') { await Store.resetPassword(fd.get('email')); return authScreen('login', { t: 'Se o e-mail estiver cadastrado, chega um link para trocar a senha.' }); }
        if (mode === 'newpass') { await Store.updatePassword(fd.get('password')); history.replaceState(null, '', location.pathname); return start(); }
        await Store.signIn(fd.get('email'), fd.get('password'));
        start();
      } catch (err) {
        const t = /invalid login/i.test(err.message) ? 'E-mail ou senha incorretos.' : /not confirmed/i.test(err.message) ? 'Confirme seu e-mail antes de entrar (veja a caixa de entrada).' : /signups not allowed/i.test(err.message) ? 'Novas contas estão desativadas neste app.' : err.message;
        authScreen(mode, { t, err: true });
      }
    };
  }

  async function start() {
    root.innerHTML = '<div class="auth"><p class="muted">Carregando…</p></div>';
    await Store.load();
    const ks = monthKeys();
    const cur = currentMonthKey();
    // por padrão abre o mês da próxima fatura (a fatura que vence no mês seguinte já está correndo)
    S.month = ks.includes(cur) ? cur : (ks.find(k => k >= cur) || ks[ks.length - 1] || cur);
    if (!Store.get('settings')) Store.put('settings', { people: [], investClasses: [['reserva-de-emergencia', 'Reserva de emergência', '🛟'], ['renda-fixa', 'Renda fixa', '🏦'], ['acoes-e-fiis', 'Ações e FIIs', '📈'], ['previdencia', 'Previdência', '🧓'], ['exterior', 'Exterior', '🌎'], ['cripto', 'Cripto', '🪙']].map(([id, name, emoji]) => ({ id, name, emoji, meta: null, saldoInicial: 0 })), investStart: S.month });
    parseHash();
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('submit', onSubmit);
    window.addEventListener('hashchange', () => { parseHash(); S.modal = null; render(); window.scrollTo(0, 0); });
    let rt;
    Store.on(what => {
      if (what === 'status') { const s = $('.sync'); if (s) s.outerHTML = syncHtml(); return; }
      if (what === 'remote') { clearTimeout(rt); rt = setTimeout(() => { const ae = document.activeElement; if (S.modal || (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName))) return; render(); }, 300); }
    });
    render();
    if (!ks.length) toast('Bem-vindo! Carregue os dados iniciais em Ajustes.');
  }

  async function boot() {
    if (!Store.init()) return authScreen('config');
    Store.client.auth.onAuthStateChange(evt => { if (evt === 'PASSWORD_RECOVERY') authScreen('newpass'); });
    if (/type=recovery/.test(location.hash)) { await Store.session(); return authScreen('newpass'); }
    const u = await Store.session();
    if (!u) return authScreen('login');
    start();
  }

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
  boot();
})();
