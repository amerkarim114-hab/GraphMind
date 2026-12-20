import { runGraph, validateGraph, demoGraph, NODE_TYPES, TRANSFORMS, CONDITIONS, TOOLS } from './engine.js';

const $ = (s) => document.querySelector(s);
let lang = 'ar';
const STORE = 'graphmind.graph.v1';

const I18N = {
  ar: {
    role: 'باني المشروع', tagline: 'رسم بياني للوكيل، خطوة بخطوة', docs: 'التوثيق',
    eyebrow: 'حالة حقيقية، لا رسم توضيحي',
    title: 'ابنِ مسار الوكيل، وشغّله خطوة بخطوة',
    lede: 'عُقد تحويل وأدوات وشروط تتحوّل على حالة فعلية. شغّل المسار وشوف كل خطوة، القيمة اللي اتغيّرت، والقرار اللي اتاخد — مع حماية من الحلقات.',
    runTitle: 'التشغيل', inputLabel: 'نص الدخل', run: 'شغّل', resetDemo: 'رجّع المثال',
    stateTitle: 'الحالة', graphTitle: 'الرسم البياني', addNode: '+ عقدة',
    exportGraph: 'صدّر JSON', importGraph: 'استورد',
    logTitle: 'سجل الخطوات', logEmpty: 'اضغط «شغّل» لعرض الخطوات.',
    foot: 'مشروع من مشاريع Eng Amer Karim', hub: 'الموقع الرئيسي',
    next: 'التالي', trueNext: 'لو الشرط صح', falseNext: 'لو الشرط غلط', op: 'العملية', arg: 'الوسيط',
    varName: 'اسم المتغير', name: 'الاسم', type: 'النوع', del: 'حذف',
    ran: 'خطوات', loop: 'توقف: حلقة مكتشفة', ok: 'الرسم سليم', problems: 'مشاكل في الرسم: ',
    saved: 'محفوظ على جهازك'
  },
  en: {
    role: 'Project author', tagline: 'Agent graph, step by step', docs: 'Docs',
    eyebrow: 'Real state, not an illustration',
    title: 'Build the agent path and run it step by step',
    lede: 'Transform, tool and condition nodes that act on real state. Run the path and see every step, the value that changed, and the decision that was taken — with loop protection.',
    runTitle: 'Run', inputLabel: 'Input text', run: 'Run', resetDemo: 'Restore the demo',
    stateTitle: 'State', graphTitle: 'Graph', addNode: '+ Node',
    exportGraph: 'Export JSON', importGraph: 'Import',
    logTitle: 'Step log', logEmpty: 'Press “Run” to see the steps.',
    foot: 'A project by Eng Amer Karim', hub: 'Main site',
    next: 'Next', trueNext: 'If true', falseNext: 'If false', op: 'Operation', arg: 'Argument',
    varName: 'Variable name', name: 'Name', type: 'Type', del: 'Delete',
    ran: 'steps', loop: 'stopped: loop detected', ok: 'Graph is valid', problems: 'Graph problems: ',
    saved: 'Saved on your device'
  }
};
const T = (k) => I18N[lang][k] || k;

let graph = load();

function load() {
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* fall through to the demo */ }
  return demoGraph();
}
function save() {
  localStorage.setItem(STORE, JSON.stringify(graph));
}

/* ---------------- editor ---------------- */
function nodeOptions(selected, includeEmpty = true) {
  const opts = includeEmpty ? [`<option value="">${lang === 'ar' ? '— لا شيء —' : '— none —'}</option>`] : [];
  for (const n of graph.nodes) {
    opts.push(`<option value="${n.id}" ${n.id === selected ? 'selected' : ''}>${n.name}</option>`);
  }
  return opts.join('');
}

function opOptions(kind, selected) {
  const table = kind === 'condition' ? CONDITIONS : kind === 'tool' ? TOOLS : TRANSFORMS;
  return Object.entries(table).map(([k, v]) =>
    `<option value="${k}" ${k === selected ? 'selected' : ''}>${v[lang]}</option>`).join('');
}

function renderGraph() {
  const wrap = $('#nodes');
  wrap.innerHTML = '';
  graph.nodes.forEach((n, index) => {
    const card = document.createElement('div');
    card.className = 'node-card';
    card.dataset.id = n.id;
    const typeLabel = NODE_TYPES[n.type].label[lang];
    const showOp = ['transform', 'tool', 'condition'].includes(n.type);
    card.innerHTML = `
      <div class="node-head">
        <span class="type-chip ${n.type}">${typeLabel}</span>
        <input class="nm" value="${n.name.replace(/"/g, '&quot;')}" />
        <button class="mini" data-act="del">${T('del')}</button>
      </div>
      <div class="node-grid">
        ${showOp ? `<label class="field"><span>${T('op')}</span>
          <select data-field="op">${opOptions(n.type, n.op)}</select></label>` : ''}
        ${showOp ? `<label class="field"><span>${T('arg')}</span>
          <input data-field="arg" value="${(n.arg || '').replace(/"/g, '&quot;')}" /></label>` : ''}
        ${n.type === 'tool' ? `<label class="field"><span>${T('varName')}</span>
          <input data-field="varName" value="${(n.varName || '').replace(/"/g, '&quot;')}" /></label>` : ''}
        ${n.type === 'condition' ? `
          <label class="field"><span>${T('trueNext')}</span><select data-field="trueNext">${nodeOptions(n.trueNext)}</select></label>
          <label class="field"><span>${T('falseNext')}</span><select data-field="falseNext">${nodeOptions(n.falseNext)}</select></label>` : ''}
        ${n.type !== 'condition' && n.type !== 'end' ? `
          <label class="field wide"><span>${T('next')}</span><select data-field="next">${nodeOptions(n.next)}</select></label>` : ''}
      </div>`;
    card.querySelector('input.nm').addEventListener('input', (e) => {
      n.name = e.target.value;
      save();
      refreshSelects();
    });
    card.querySelectorAll('[data-field]').forEach((el) => {
      el.addEventListener('change', () => {
        n[el.dataset.field] = el.value;
        save();
        if (el.dataset.field === 'op') renderGraph();
      });
    });
    card.querySelector('[data-act="del"]').onclick = () => {
      graph.nodes = graph.nodes.filter((x) => x.id !== n.id);
      for (const other of graph.nodes) {
        if (other.next === n.id) other.next = '';
        if (other.trueNext === n.id) other.trueNext = '';
        if (other.falseNext === n.id) other.falseNext = '';
      }
      save();
      renderGraph();
    };
    wrap.appendChild(card);
  });
  validate();
}

function refreshSelects() {
  // keep the dropdown labels in sync when a node is renamed
  document.querySelectorAll('select[data-field]').forEach((sel) => {
    const current = sel.value;
    const field = sel.dataset.field;
    if (field === 'op') return;
    sel.innerHTML = nodeOptions(current);
  });
}

function validate() {
  const problems = validateGraph(graph);
  $('#graph-note').textContent = problems.length ? T('problems') + problems.join(' · ') : T('ok');
  $('#graph-note').style.color = problems.length ? 'var(--gold)' : 'var(--mut)';
  return problems;
}

/* ---------------- run ---------------- */
let playing = null;

function run() {
  if (playing) {
    clearInterval(playing);
    playing = null;
  }
  const input = $('#in-input').value;
  const result = runGraph(graph, input);
  const log = $('#log');
  log.innerHTML = '';
  $('#state-out').textContent = JSON.stringify(result.state, null, 2);
  $('#run-note').textContent = `${result.log.length} ${T('ran')}` + (result.error === 'loop' ? ' — ' + T('loop') : '');

  document.querySelectorAll('.node-card').forEach((c) => c.classList.remove('active', 'passed'));

  let i = 0;
  playing = setInterval(() => {
    if (i >= result.log.length) {
      clearInterval(playing);
      playing = null;
      document.querySelectorAll('.node-card').forEach((c) => c.classList.remove('active'));
      return;
    }
    const step = result.log[i];
    const li = document.createElement('li');
    li.innerHTML = `<b>${step.name}</b> <span>${step.note}</span>`;
    log.appendChild(li);
    log.scrollTop = log.scrollHeight;
    document.querySelectorAll('.node-card').forEach((c) => {
      c.classList.toggle('active', c.dataset.id === step.nodeId);
      if (c.dataset.id === step.nodeId) c.classList.add('passed');
    });
    $('#state-out').textContent = JSON.stringify(step.state, null, 2);
    i++;
  }, 420);
}

/* ---------------- wiring ---------------- */
function applyLang(next) {
  lang = next;
  document.documentElement.lang = next;
  document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const v = I18N[lang][el.dataset.i18n];
    if (typeof v === 'string') el.textContent = v;
  });
  $('#btn-lang').textContent = next === 'ar' ? 'EN' : 'ع';
  document.title = next === 'ar' ? 'GraphMind — Eng Amer Karim | رسم بياني للوكيل'
                                 : 'GraphMind — Eng Amer Karim | Agent graph';
  renderGraph();
}

function addNode() {
  const id = 'n' + (Date.now() % 100000);
  graph.nodes.splice(graph.nodes.length - 1, 0, { id, type: 'transform', name: 'New step', op: 'trim', next: '' });
  save();
  renderGraph();
}

function init() {
  applyLang('ar');
  $('#btn-lang').onclick = () => applyLang(lang === 'ar' ? 'en' : 'ar');
  $('#btn-theme').onclick = () => {
    document.body.dataset.theme = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
    $('#btn-theme').textContent = document.body.dataset.theme === 'dark' ? '☾' : '☀';
  };
  $('#btn-run').onclick = run;
  $('#btn-reset').onclick = () => {
    graph = demoGraph();
    save();
    renderGraph();
  };
  $('#btn-add').onclick = addNode;
  $('#btn-export').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(graph, null, 2)], { type: 'application/json' }));
    a.download = 'graphmind-graph.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  $('#in-import').onchange = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (Array.isArray(data.nodes) && data.nodes.length) {
        graph = data;
        save();
        renderGraph();
      }
    } catch (err) { /* ignore bad files */ }
  };
  renderGraph();
}

init();
