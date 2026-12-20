/* GraphMind engine — a small deterministic agent graph.
   Nodes are typed steps that transform a state object; condition nodes route.
   Pure functions, no DOM, so the same engine runs in Node tests. */

export const NODE_TYPES = {
  start: { label: { ar: 'بداية', en: 'Start' }, hasNext: true },
  transform: { label: { ar: 'تحويل', en: 'Transform' }, hasNext: true },
  condition: { label: { ar: 'شرط', en: 'Condition' }, hasNext: false },
  tool: { label: { ar: 'أداة', en: 'Tool' }, hasNext: true },
  end: { label: { ar: 'نهاية', en: 'End' }, hasNext: false }
};

export const TRANSFORMS = {
  upper: { ar: 'حروف كبيرة', en: 'Uppercase', run: (s) => s.toUpperCase() },
  lower: { ar: 'حروف صغيرة', en: 'Lowercase', run: (s) => s.toLowerCase() },
  trim: { ar: 'إزالة المسافات الزائدة', en: 'Trim', run: (s) => s.replace(/\s+/g, ' ').trim() },
  numbers: { ar: 'استخراج الأرقام', en: 'Extract numbers', run: (s) => (s.match(/-?\d+(?:\.\d+)?/g) || []).join(', ') },
  words: { ar: 'عدد الكلمات', en: 'Word count', run: (s) => String((s.trim().match(/\S+/g) || []).length) },
  reverse: { ar: 'عكس النص', en: 'Reverse text', run: (s) => [...s].reverse().join('') },
  template: { ar: 'قالب نصي', en: 'Template', run: (s, arg) => (arg || '{text}').replace(/\{text\}/g, s) }
};

export const CONDITIONS = {
  contains: { ar: 'يحتوي على', en: 'contains', test: (s, arg) => s.includes(arg || '') },
  regex: { ar: 'يطابق تعبيرًا', en: 'matches regex', test: (s, arg) => { try { return new RegExp(arg || '.', 'i').test(s); } catch (e) { return false; } } },
  longerThan: { ar: 'أطول من (حرف)', en: 'longer than', test: (s, arg) => s.length > Number(arg || 0) },
  hasNumber: { ar: 'يحتوي رقمًا', en: 'has a number', test: (s, arg) => /\d/.test(s) }
};

export const TOOLS = {
  wordFreq: {
    ar: 'أكثر الكلمات تكرارًا',
    en: 'Top word frequency',
    run: (s) => {
      const words = (s.toLowerCase().match(/[\p{L}\p{N}']+/gu) || []);
      const freq = new Map();
      for (const w of words) freq.set(w, (freq.get(w) || 0) + 1);
      return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([w, n]) => `${w}:${n}`).join(', ');
    }
  },
  checksum: {
    ar: 'بصمة رقمية (FNV-1a)',
    en: 'Checksum (FNV-1a)',
    run: (s) => {
      let h = 0x811c9dc5;
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
      }
      return h.toString(16).padStart(8, '0');
    }
  },
  tokens: {
    ar: 'تقدير التوكنات',
    en: 'Token estimate',
    run: (s) => String(Math.ceil(s.length / 4))
  }
};

/** Run a graph from its start node. Returns every step so the UI can replay it. */
export function runGraph(graph, input, { maxSteps = 40 } = {}) {
  const nodes = new Map(graph.nodes.map((n) => [n.id, n]));
  const start = graph.nodes.find((n) => n.type === 'start') || graph.nodes[0];
  const log = [];
  const path = [];
  let state = { text: String(input ?? ''), vars: {} };
  let current = start;
  let steps = 0;
  const visited = new Map();

  if (!start) return { log, path, state, error: 'no nodes' };

  while (current && steps < maxSteps) {
    steps++;
    const seen = visited.get(current.id) || 0;
    visited.set(current.id, seen + 1);
    if (seen > 2) {
      log.push({ nodeId: current.id, name: current.name, type: current.type, note: 'stopped: node visited too many times', state: { ...state } });
      return { log, path, state, error: 'loop' };
    }
    path.push(current.id);

    if (current.type === 'transform') {
      const t = TRANSFORMS[current.op] || TRANSFORMS.trim;
      state = { ...state, text: t.run(state.text, current.arg) };
      log.push({ nodeId: current.id, name: current.name, type: current.type, note: `text → "${state.text}"`, state: { ...state } });
      current = nodes.get(current.next);
      continue;
    }

    if (current.type === 'tool') {
      const tool = TOOLS[current.op] || TOOLS.tokens;
      const out = tool.run(state.text);
      state = { ...state, vars: { ...state.vars, [current.varName || 'tool']: out } };
      log.push({ nodeId: current.id, name: current.name, type: current.type, note: `${current.op} → ${out}`, state: { ...state } });
      current = nodes.get(current.next);
      continue;
    }

    if (current.type === 'condition') {
      const cond = CONDITIONS[current.op] || CONDITIONS.contains;
      const result = cond.test(state.text, current.arg);
      log.push({ nodeId: current.id, name: current.name, type: current.type, note: `${current.op}("${current.arg}") → ${result}`, state: { ...state } });
      current = nodes.get(result ? current.trueNext : current.falseNext);
      continue;
    }

    if (current.type === 'end') {
      log.push({ nodeId: current.id, name: current.name, type: current.type, note: 'end', state: { ...state } });
      return { log, path, state };
    }

    // start node
    log.push({ nodeId: current.id, name: current.name, type: current.type, note: 'start', state: { ...state } });
    current = nodes.get(current.next);
  }

  return { log, path, state, error: steps >= maxSteps ? 'max steps' : undefined };
}

/** Validate a graph: every edge must point at an existing node, and there must be an end. */
export function validateGraph(graph) {
  const ids = new Set(graph.nodes.map((n) => n.id));
  const problems = [];
  for (const n of graph.nodes) {
    if (n.type === 'condition') {
      if (n.trueNext && !ids.has(n.trueNext)) problems.push(`${n.name}: trueNext → ${n.trueNext}`);
      if (n.falseNext && !ids.has(n.falseNext)) problems.push(`${n.name}: falseNext → ${n.falseNext}`);
    } else if (n.type !== 'end' && n.next && !ids.has(n.next)) {
      problems.push(`${n.name}: next → ${n.next}`);
    }
  }
  if (!graph.nodes.some((n) => n.type === 'end')) problems.push('no end node');
  return problems;
}

export function demoGraph() {
  return {
    name: 'Classifier',
    nodes: [
      { id: 'n1', type: 'start', name: 'Start', next: 'n2' },
      { id: 'n2', type: 'transform', name: 'Clean text', op: 'trim', next: 'n3' },
      { id: 'n3', type: 'condition', name: 'Mentions a price?', op: 'regex', arg: '\\d+\\s?(egp|usd|\\$|price)', trueNext: 'n4', falseNext: 'n5' },
      { id: 'n4', type: 'tool', name: 'Number fingerprint', op: 'checksum', varName: 'fingerprint', next: 'n6' },
      { id: 'n5', type: 'tool', name: 'Top words', op: 'wordFreq', varName: 'keywords', next: 'n6' },
      { id: 'n6', type: 'transform', name: 'Wrap answer', op: 'template', arg: 'Answer: {text}', next: 'n7' },
      { id: 'n7', type: 'end', name: 'End' }
    ]
  };
}
