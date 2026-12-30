/* MetaFit Pro — interface (React + htm, sem etapa de build) */
(function () {
  const { useState, useEffect, useRef, useMemo, useCallback } = React;
  const html = htm.bind(React.createElement);
  const D = window.MF_DATA;
  const M = window.MF;
  const { Store, Photos, AI, metrics, r0, r1, dkey, fmtD, WD, WDL } = M;

  // ---------- ícones (Lucide, embutidos) ----------
  function I({ n, s = 20, className = '' }) {
    const nodes = (window.MF_ICONS || {})[n] || [];
    return React.createElement('svg', { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', className: 'shrink-0 ' + className, 'aria-hidden': true },
      nodes.map(([tag, attrs], i) => React.createElement(tag, Object.assign({ key: i }, attrs))));
  }

  // ícones só de apresentação
  Object.assign(window.MF_ICONS || {}, {
    ChevronDown: [['path', { d: 'm6 9 6 6 6-6' }]],
    Heart: [['path', { d: 'M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.700-2-4.5-2A5.500 5.500 0 0 0 2 8.500c0 2.300 1.500 4 3 5.500l7 7Z' }]],
    Activity: [['path', { d: 'M22 12h-4l-3 9L9 3l-3 9H2' }]],
  });

  // ---------- estado global ----------
  function useStore() {
    const [, force] = useState(0);
    useEffect(() => { const f = () => force(x => x + 1); Store.listeners.add(f); return () => Store.listeners.delete(f); }, []);
    return Store.S;
  }
  let toastFn = () => { };
  const toast = (msg, kind = 'ok') => toastFn(msg, kind);
  let confirmFn = () => { };
  const ask = (text, okLabel = 'Confirmar') => new Promise(res => confirmFn({ text, okLabel, res }));

  // ---------- peças de UI ----------
  const Card = ({ children, className = '' }) => html`<section className=${'card ' + className}>${children}</section>`;
  const Btn = ({ children, onClick, kind = 'pri', className = '', disabled, type = 'button', title }) => html`<button type=${type} title=${title} disabled=${disabled} onClick=${onClick} className=${'btn btn-' + kind + ' ' + className}>${children}</button>`;
  const Field = ({ label, children, hint, as = 'label' }) => React.createElement(as, { className: 'block', role: as === 'div' ? 'group' : undefined, 'aria-label': as === 'div' ? label : undefined }, html`<span className="lbl">${label}</span>`, children, hint ? html`<span className="hint">${hint}</span>` : null);
  const Num = ({ value, onChange, step = 'any', min, max, placeholder, id }) => html`<input id=${id} className="inp" type="number" inputMode="decimal" step=${step} min=${min} max=${max} placeholder=${placeholder} value=${value ?? ''} onChange=${e => onChange(e.target.value === '' ? '' : +e.target.value)} />`;
  const Seg = ({ options, value, onChange }) => html`<div className="seg">${options.map(([v, l]) => html`<button type="button" key=${v} className=${value === v ? 'on' : ''} onClick=${() => onChange(v)}>${l}</button>`)}</div>`;
  const Chip = ({ on, children, onClick }) => html`<button type="button" className=${'chip ' + (on ? 'on' : '')} onClick=${onClick}>${children}</button>`;
  const Title = ({ children, sub, right }) => html`<div className="title flex items-end justify-between gap-3 mb-4 flex-wrap"><div><h1 className="h1">${children}</h1>${sub ? html`<p className="muted mt-1">${sub}</p>` : null}</div>${right}</div>`;
  const GiBadge = ({ gi }) => html`<span className=${'badge gi-' + (gi === 'Alto' ? 'a' : gi === 'Médio' ? 'm' : 'b')}>IG ${gi || '—'}</span>`;

  function Ring({ value, max, label, unit, color, size = 100 }) {
    const pct = Math.max(0, Math.min(1, max ? value / max : 0));
    const R = 44, C = 2 * Math.PI * R;
    return html`<div className="rng" style=${{ width: size }}>
      <svg viewBox="0 0 100 100" width=${size} height=${size}><circle cx="50" cy="50" r=${R} fill="none" stroke="var(--line)" strokeWidth="9" /><circle cx="50" cy="50" r=${R} fill="none" stroke=${color} strokeWidth="9" strokeLinecap="round" strokeDasharray=${C} strokeDashoffset=${C * (1 - pct)} transform="rotate(-90 50 50)" style=${{ transition: 'stroke-dashoffset .6s' }} /></svg>
      <div className="ring-in"><b>${r0(value)}</b><small>de ${r0(max)} ${unit}</small></div>
      <div className="ring-l">${label}</div></div>`;
  }
  function Bar({ value, max, color = 'var(--pri)' }) {
    const pct = Math.max(0, Math.min(100, max ? value / max * 100 : 0));
    return html`<div className="bar"><i style=${{ transform: 'translateX(' + (pct - 100) + '%)', background: color }}></i></div>`;
  }

  function Modal({ open, onClose, title, children, wide }) {
    useEffect(() => {
      if (!open) return;
      const k = e => { if (e.key === 'Escape') onClose(); };
      addEventListener('keydown', k); return () => removeEventListener('keydown', k);
    }, [open]);
    if (!open) return null;
    return html`<div className="modal-bg" onClick=${e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className=${'modal ' + (wide ? 'wide' : '')} role="dialog" aria-modal="true" aria-label=${title}>
        <div className="flex items-center justify-between mb-3 gap-2"><h2 className="h2">${title}</h2><button className="icon-btn" onClick=${onClose} aria-label="Fechar"><${I} n="X" /></button></div>
        ${children}
      </div></div>`;
  }

  // ---------- cartão recolhível e segmentos ----------
  function Fold({ icon, title, sub, children, open, id }) {
    return html`<details id=${id} className="fold" open=${open}>
      <summary><span className="fold-ic"><${I} n=${icon} /></span><span className="fold-t"><b>${title}</b>${sub ? html`<small>${sub}</small>` : null}</span><${I} n="ChevronDown" /></summary>
      <div className="fold-body">${children}</div></details>`;
  }
  const SubNav = ({ items, value, go }) => html`<div className="subnav">${items.map(([r, l]) => html`<button key=${r} className=${value === r ? 'on' : ''} aria-current=${value === r ? 'page' : undefined} onClick=${() => go(r)}>${l}</button>`)}</div>`;

  // ---------- gráficos SVG ----------
  function useWidth(ref) {
    const [w, setW] = useState(600);
    useEffect(() => {
      if (!ref.current) return;
      const ro = new ResizeObserver(es => { const cw = es[0].contentRect.width; if (cw > 0) setW(cw); });
      ro.observe(ref.current); return () => ro.disconnect();
    }, []);
    return w;
  }
  function LineChart({ series, height = 200, unit = '', goal }) {
    const ref = useRef(null);
    const w = useWidth(ref);
    const pts = series.flatMap(s => s.points);
    if (!pts.length) return html`<div ref=${ref} className="empty">Sem dados ainda. Registre para ver o gráfico.</div>`;
    const xs = [...new Set(pts.map(p => p.x))].sort();
    const ysAll = pts.map(p => p.y).concat(goal != null ? [goal] : []);
    let ymin = Math.min(...ysAll), ymax = Math.max(...ysAll);
    if (ymin === ymax) { ymin -= 1; ymax += 1; }
    const padY = (ymax - ymin) * 0.12; ymin -= padY; ymax += padY;
    const L = 40, R = 12, T = 12, B = 26, W = Math.max(260, w), H = height;
    const X = x => xs.length === 1 ? (L + (W - L - R) / 2) : L + (xs.indexOf(x) / (xs.length - 1)) * (W - L - R);
    const Y = y => T + (1 - (y - ymin) / (ymax - ymin)) * (H - T - B);
    const ticks = [0, 0.5, 1].map(t => ymin + padY + t * (ymax - ymin - 2 * padY));
    const xl = xs.length <= 6 ? xs : [xs[0], xs[Math.floor(xs.length / 2)], xs[xs.length - 1]];
    return html`<div ref=${ref} className="w-full"><svg width=${W} height=${H} className="block" role="img" aria-label="Gráfico">
      ${ticks.map((t, i) => html`<g key=${'t' + i}><line x1=${L} x2=${W - R} y1=${Y(t)} y2=${Y(t)} stroke="var(--line)" /><text x=${L - 6} y=${Y(t) + 4} textAnchor="end" className="ax">${r1(t)}</text></g>`)}
      ${goal != null ? html`<line x1=${L} x2=${W - R} y1=${Y(goal)} y2=${Y(goal)} stroke="var(--ink2)" strokeDasharray="4 4" />` : null}
      ${xl.map(x => html`<text key=${'x' + x} x=${X(x)} y=${H - 6} textAnchor="middle" className="ax">${fmtD(x)}</text>`)}
      ${series.map((s, si) => {
      const p = s.points.slice().sort((a, b) => a.x < b.x ? -1 : 1);
      const d = p.map((q, i) => (i ? 'L' : 'M') + X(q.x).toFixed(1) + ' ' + Y(q.y).toFixed(1)).join(' ');
      return html`<g key=${si}><path d=${d} fill="none" stroke=${s.color} strokeWidth="2.5" strokeLinejoin="round" />${p.map((q, i) => html`<circle key=${i} cx=${X(q.x)} cy=${Y(q.y)} r="3.5" fill=${s.color}><title>${fmtD(q.x)}: ${q.y} ${unit}</title></circle>`)}${p.length ? html`<text x=${Math.min(X(p[p.length - 1].x), W - R - 2)} y=${Y(p[p.length - 1].y) - 8} textAnchor="end" className="ax" fill=${s.color} style=${{ fill: s.color, fontWeight: 700 }}>${p[p.length - 1].y}${unit}</text>` : null}</g>`;
    })}
    </svg>${series.length > 1 ? html`<div className="flex gap-4 flex-wrap mt-1">${series.map(s => html`<span key=${s.name} className="leg"><i style=${{ background: s.color }}></i>${s.name}</span>`)}</div>` : null}</div>`;
  }
  function DayBars({ rows, target, color, unit }) {
    const max = Math.max(target * 1.25, ...rows.map(r => r.v), 1);
    return html`<div className="daybars">${rows.map(r => html`<div key=${r.k} className="db-col" title=${fmtD(r.k) + ': ' + r0(r.v) + ' ' + unit}>
      <div className="db-track"><div className="db-goal" style=${{ bottom: (target / max * 100) + '%' }}></div><div className="db-fill" style=${{ height: (r.v / max * 100) + '%', background: r.v > target * 1.1 ? 'var(--warn)' : color }}></div></div>
      <span>${fmtD(r.k).slice(0, 2)}</span></div>`)}</div>`;
  }

  // ---------- fotos guardadas ----------
  function PhotoThumb({ id, className = '' }) {
    const [src, setSrc] = useState(null);
    useEffect(() => { let on = true; if (id) Photos.get(id).then(s => { if (on) setSrc(s); }); return () => { on = false; }; }, [id]);
    if (!src) return null;
    return html`<img src=${src} alt="Foto" className=${'object-cover ' + className} />`;
  }

  // ---------- timer ----------
  function beep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.25, 0.5].forEach(t => { const o = ctx.createOscillator(); const g = ctx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(0.25, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.22); });
    } catch (e) { }
    try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { }
  }
  function useCountdown() {
    const [end, setEnd] = useState(null);
    const [left, setLeft] = useState(0);
    const [paused, setPaused] = useState(null);
    useEffect(() => {
      if (!end || paused != null) return;
      const t = setInterval(() => {
        const l = Math.max(0, Math.round((end - Date.now()) / 1000));
        setLeft(l);
        if (l <= 0) { clearInterval(t); setEnd(null); beep(); }
      }, 250);
      return () => clearInterval(t);
    }, [end, paused]);
    return {
      left: paused != null ? paused : left, running: !!end && paused == null, active: !!end,
      start: s => { setPaused(null); setEnd(Date.now() + s * 1000); setLeft(s); },
      pause: () => { if (end) { setPaused(left); } },
      resume: () => { if (paused != null) { setEnd(Date.now() + paused * 1000); setPaused(null); } },
      stop: () => { setEnd(null); setPaused(null); setLeft(0); },
      add: s => { if (paused != null) setPaused(x => x + s); else if (end) setEnd(e => e + s * 1000); },
    };
  }
  const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');



  // ---------- esteira 12-3-30 (inclinação 12%, ~4,8 km/h, 30 min) com subida gradual ----------
  const T1230 = [
    { n: 'Leve', inc: 6, kmh: 4.5, min: 15 },
    { n: 'Médio', inc: 8, kmh: 4.5, min: 20 },
    { n: 'Forte', inc: 10, kmh: 4.8, min: 25 },
    { n: '12-3-30', inc: 12, kmh: 4.8, min: 30 },
  ];
  function Esteira1230({ onDone }) {
    const S = useStore();
    const done = +S.settings.t1230Done || 0;
    const auto = Math.min(3, Math.floor(done / 3)); // sobe de nível a cada 3 sessões concluídas
    const [lv, setLv] = useState(auto);
    const L = T1230[lv];
    const t = useCountdown();
    const [started, setStarted] = useState(false);
    const record = mins => {
      if (mins < 1) { toast('Menos de 1 minuto: não registrei.', 'warn'); return; }
      const k = dkey();
      Store.setDay(k, x => Object.assign({}, x, { cardio: (x.cardio || []).concat({ type: '12-3-30', min: mins, inc: L.inc, kmh: L.kmh, at: Date.now() }) }));
      if (mins >= L.min) Store.update('settings', st => Object.assign({}, st, { t1230Done: (+st.t1230Done || 0) + 1 }));
      if (onDone) onDone(mins);
      if (mins >= L.min) confetti();
      toast(mins + ' min de esteira registrados.');
    };
    useEffect(() => { if (started && !t.active) { setStarted(false); record(L.min); } }, [t.active]);
    return html`<${Card} className="tread">
      <div className="flex items-center justify-between gap-2 flex-wrap"><h3 className="h3 flex items-center gap-2"><${I} n="TrendingUp" />Esteira 12-3-30</h3><span className="pill">${done} ${done === 1 ? 'sessão feita' : 'sessões feitas'}</span></div>
      <p className="muted text-sm mt-1">Caminhada inclinada que viralizou: queima gordura sem impacto nos joelhos. Você começa mais leve e sobe de nível a cada 3 sessões completas.</p>
      <div className="mt-3"><${Seg} options=${T1230.map((x, i) => [i, x.n])} value=${lv} onChange=${v => { if (!t.active) setLv(v); }} /></div>
      <div className="tread-grid mt-3">
        <div><small>Inclinação</small><b>${L.inc}%</b></div>
        <div><small>Velocidade</small><b>${String(L.kmh).replace('.', ',')} km/h</b><small>${(L.kmh / 1.609).toFixed(1).replace('.', ',')} mph</small></div>
        <div><small>Tempo</small><b>${L.min} min</b></div>
      </div>
      <div className="flex items-center gap-3 mt-3 flex-wrap">
        <b className="timer">${t.active ? mmss(t.left) : mmss(L.min * 60)}</b>
        ${!t.active ? html`<${Btn} kind="hot" onClick=${() => { setStarted(true); t.start(L.min * 60); }}><${I} n="Play" s=${16} />Começar</${Btn}>` : html`${t.running ? html`<${Btn} kind="soft" onClick=${t.pause}><${I} n="Pause" s=${16} />Pausar</${Btn}>` : html`<${Btn} kind="soft" onClick=${t.resume}><${I} n="Play" s=${16} />Continuar</${Btn}>`}<${Btn} kind="ghost" onClick=${() => { const m = Math.round((L.min * 60 - t.left) / 60); setStarted(false); t.stop(); record(m); }}>Encerrar</${Btn}>`}
      </div>
      <ul className="text-sm muted mt-3 space-y-1">
        <li>• Não se segure no corrimão: tira o esforço e força os ombros.</li>
        <li>• Passos curtos, corpo reto, olhando para a frente. Aqueça 3 min sem inclinação.</li>
        <li>• Ritmo certo: dá para falar frases curtas. Se faltar ar, baixe a inclinação.</li>
        <li>• Tontura, dor no peito ou na panturrilha: pare na hora.</li>
      </ul>
    </${Card}>`;
  }


  // ---------- consentimento antes de enviar a primeira foto para a IA ----------
  const photoConsent = async () => {
    if (Store.S.settings.aiPhotoConsent) return true;
    const ok = await ask('Para analisar fotos, o MetaFit envia a imagem ao Claude, uma IA da Anthropic. Vão junto suas restrições alimentares e, na foto de suplemento, sexo, idade, peso, objetivo, dieta, remédios, gestação, doença nos rins e os suplementos que você já toma. A resposta é uma estimativa e não substitui médico ou nutricionista. Você pode desligar a IA em Perfil, Ajustes.', 'Concordo');
    if (ok) Store.update('settings', s => Object.assign({}, s, { aiPhotoConsent: Date.now() }));
    return ok;
  };

  // ---------- suplementos e vitaminas ----------
  const nrm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const findSupp = q => { const n = nrm(q); if (!n) return null; return D.SUPPS.find(x => nrm(x.name).includes(n) || n.includes(nrm(x.name)) || x.alias.some(a => n.includes(nrm(a)) || nrm(a).includes(n))) || null; };
  const EV = { forte: ['Evidência forte', 'gi-b'], moderada: ['Evidência moderada', 'gi-m'], fraca: ['Evidência fraca', 'gi-a'] };
  const VERD = { manter: 'Vale manter', opcional: 'Opcional', cortar: 'Eu cortaria' };
  const TIMES = [['manha', 'Manhã'], ['almoco', 'Almoço'], ['tarde', 'Tarde'], ['noite', 'Noite']];
  function suppAlerts(list, p) {
    const a = [], meds = p.meds || [];
    const glu = list.filter(x => x.glu || (D.SUPPS.find(y => y.id === x.base) || {}).glu);
    if ((meds.includes('insulina') || meds.includes('sulfonilureia')) && glu.length) a.push('Você usa remédio de diabetes e toma ' + glu.map(x => x.name).join(', ') + ', que também baixa(m) a glicose. Risco de hipoglicemia: fale com seu médico antes de continuar.');
    else if (glu.length >= 2) a.push(glu.map(x => x.name).join(', ') + ' podem baixar a glicose juntos. Se sentir tremedeira, suor frio ou fraqueza, coma algo e avise o médico.');
    if (p.pregnant && list.some(x => ['berberina', 'cardo', 'cafeina', 'vitd'].includes(x.base))) a.push('Na gestação ou amamentação, confirme cada suplemento com o obstetra. Berberina é contraindicada.');
    if (p.kidney && list.some(x => ['creatina', 'magnesio', 'cromo', 'whey'].includes(x.base))) a.push('Com doença nos rins, creatina, magnésio, cromo e proteína extra só com orientação do nefrologista.');
    return a;
  }
  function SuppInfo({ s }) {
    const ev = EV[s.ev] || EV.fraca;
    return html`<div className="space-y-2 text-sm">
      <div className="flex gap-2 flex-wrap"><span className=${'badge ' + ev[1]}>${ev[0]}</span><span className=${'badge ' + (s.verdict === 'cortar' ? 'gi-a' : s.verdict === 'manter' ? 'gi-b' : 'gi-m')}>${VERD[s.verdict] || 'Opcional'}</span>${s.glu ? html`<span className="badge gi-m">Pode baixar a glicose</span>` : null}</div>
      <p><b>Para que serve:</b> ${s.what}</p>
      ${s.dose ? html`<p><b>Dose:</b> ${s.dose}</p>` : null}
      ${s.how ? html`<p><b>Como tomar:</b> ${s.how}</p>` : null}
      ${s.care ? html`<p><b>Cuidados:</b> ${s.care}</p>` : null}
      ${(s.interactions || []).length ? html`<p><b>Com o que você toma:</b> ${s.interactions.join(' ')}</p>` : null}
      ${s.why ? html`<p><b>Para você:</b> ${s.why}</p>` : null}
    </div>`;
  }
  function Supplements() {
    const S = useStore(), p = S.profile, k = dkey(), day = Store.day(k);
    const list = (S.settings.supps || []);
    const taken = day.supps || [];
    const [res, setRes] = useState(null);
    const [busy, setBusy] = useState(false);
    const [q, setQ] = useState('');
    const [time, setTime] = useState('manha');
    const [open, setOpen] = useState(null);
    const camRef = useRef(null), galRef = useRef(null);
    const canAI = AI.ready && S.settings.ai;
    const save = l => Store.update('settings', st => Object.assign({}, st, { supps: l }));
    const add = () => { if (!res) return; save(list.concat(Object.assign({}, res, { sid: 's' + Date.now().toString(36), time }))); setRes(null); setQ(''); toast(res.name + ' adicionado aos seus suplementos.'); };
    const fromBase = b => Object.assign({}, b, { base: b.id, by: 'guia' });
    const lookup = async () => {
      const b = findSupp(q);
      if (b) { setRes(fromBase(b)); return; }
      if (!canAI) { toast('Não achei no guia. Com o Claude ligado, ele explica qualquer suplemento.', 'warn'); return; }
      setBusy(true);
      try { const r = await AI.supplement(q, p, list.map(x => x.name)); if (r) { const b2 = findSupp(r.name); setRes(Object.assign(r, { base: b2 ? b2.id : null })); } else toast('Não reconheci como suplemento.', 'warn'); }
      catch (e) { const t = AI.errText(e); if (t) toast(t, 'bad'); }
      setBusy(false);
    };
    const onFile = async file => {
      if (!file) return;
      if (!canAI || !AI.images) { toast('A foto precisa do Claude ligado. Digite o nome do suplemento.', 'warn'); return; }
      if (!(await photoConsent())) { toast('Foto não enviada. Você pode digitar o nome do suplemento.', 'warn'); return; }
      setBusy(true);
      try {
        const img = await M.shrink(file, 1400, 0.85);
        const r = await AI.supplement(img, p, list.map(x => x.name));
        if (r) { const b2 = findSupp(r.name); setRes(Object.assign(r, { base: b2 ? b2.id : null })); } else toast('Não parece um suplemento ou vitamina. Tente uma foto mais de perto do rótulo.', 'warn');
      } catch (e) { const t = AI.errText(e); if (t) toast(t, 'bad'); }
      setBusy(false);
    };
    const toggle = sid => Store.setDay(k, d => Object.assign({}, d, { supps: (d.supps || []).includes(sid) ? d.supps.filter(x => x !== sid) : (d.supps || []).concat(sid) }));
    const alerts = suppAlerts(list, p);
    return html`<div>
      <${Title} sub="O que é, se vale a pena e os cuidados">Suplementos</${Title}>
      <${Card}>
        <div className="grid gap-2"><${Btn} kind="hot" onClick=${() => camRef.current.click()} disabled=${busy}><${I} n="Camera" s=${18} />Fotografar o pote</${Btn}><${Btn} kind="soft" onClick=${() => galRef.current.click()} disabled=${busy}><${I} n="Image" s=${18} />Da galeria</${Btn}></div>
        <input ref=${camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange=${e => { onFile(e.target.files[0]); e.target.value = ''; }} />
        <input ref=${galRef} type="file" accept="image/*" className="hidden" onChange=${e => { onFile(e.target.files[0]); e.target.value = ''; }} />
        <form className="flex gap-2 mt-3" onSubmit=${e => { e.preventDefault(); lookup(); }}><input className="inp" placeholder="Ou digite: creatina, vitamina D, berberina…" value=${q} onChange=${e => setQ(e.target.value)} /><${Btn} kind="soft" type="submit" disabled=${busy || !q.trim()}>Ver</${Btn}></form>
        ${busy ? html`<p className="muted mt-3 flex items-center gap-2"><span className="spin"></span>Lendo o rótulo…</p>` : null}
        ${res ? html`<div className="panel mt-4"><h3 className="h3">${res.name}${res.brand ? html` <span className="muted text-sm">· ${res.brand}</span>` : null}</h3><div className="mt-2"><${SuppInfo} s=${res} /></div>
          <div className="flex items-center gap-2 mt-3 flex-wrap"><span className="text-sm">Quando você toma:</span><${Seg} options=${TIMES} value=${time} onChange=${setTime} /></div>
          <div className="flex gap-2 mt-3 flex-wrap"><${Btn} onClick=${add}><${I} n="Plus" s=${16} />Adicionar aos meus suplementos</${Btn}><${Btn} kind="ghost" onClick=${() => setRes(null)}>Fechar</${Btn}></div></div>` : null}
        <p className="text-xs muted mt-3">${canAI ? 'A foto é lida pelo Claude e conta no seu limite diário de análises.' : 'Sem o Claude, o app usa o guia com os 16 suplementos mais comuns.'} Informação para orientação: confirme com seu médico, principalmente se usa remédios.</p>
      </${Card}>
      ${alerts.map((a, i) => html`<p key=${i} className="warn-box text-sm mt-4">${a}</p>`)}
      <${Card} className="mt-4"><h2 className="h2 flex items-center gap-2"><${I} n="Pill" />Meus suplementos</h2>
        ${list.length ? html`<ul className="mt-3 space-y-2">${list.map(x => html`<li key=${x.sid} className="supp">
          <button className=${'supp-check ' + (taken.includes(x.sid) ? 'on' : '')} aria-label=${'Tomei ' + x.name} onClick=${() => toggle(x.sid)}><${I} n="Check" s=${18} /></button>
          <button className="flex-1 text-left min-w-0" onClick=${() => setOpen(open === x.sid ? null : x.sid)}><b>${x.name}</b><span className="block text-sm muted truncate">${(TIMES.find(t => t[0] === x.time) || [0, ''])[1]}${x.dose ? ' · ' + x.dose : ''} · ${VERD[x.verdict] || 'Opcional'}</span></button>
          <button className="icon-btn" aria-label="Remover" onClick=${async () => { if (await ask('Tirar "' + x.name + '" da lista?')) save(list.filter(y => y.sid !== x.sid)); }}><${I} n="Trash2" s=${18} /></button>
          ${open === x.sid ? html`<div className="w-full mt-2"><${SuppInfo} s=${x} /></div>` : null}
        </li>`)}</ul>
        <p className="text-sm muted mt-3">${taken.length} de ${list.length} tomados hoje.</p>` : html`<p className="muted mt-2">Nenhum ainda. Fotografe o pote ou digite o nome acima.</p>`}
      </${Card}>
      <div className="mt-4"><${Fold} icon="Sparkles" title="Guia rápido" sub="Os 16 mais comuns, sem enrolação">
        <div className="grid sm:grid-cols-2 gap-2">${D.SUPPS.map(b => html`<button key=${b.id} className="fav" onClick=${() => { setRes(fromBase(b)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><span>${b.name}</span><span className=${'badge ' + EV[b.ev][1]}>${b.ev}</span></button>`)}</div>
      </${Fold}></div>
    </div>`;
  }
  // cartão na tela Hoje
  function SuppToday({ k, go }) {
    const S = useStore(), list = S.settings.supps || [], day = Store.day(k), taken = day.supps || [];
    const toggle = sid => Store.setDay(k, d => Object.assign({}, d, { supps: (d.supps || []).includes(sid) ? d.supps.filter(x => x !== sid) : (d.supps || []).concat(sid) }));
    return html`<${Card}>
      <div className="flex items-center justify-between gap-2"><h2 className="h2 flex items-center gap-2"><${I} n="Pill" />Suplementos</h2>${list.length ? html`<b>${taken.length}/${list.length}</b>` : null}</div>
      ${list.length ? html`<div className="flex flex-wrap gap-2 mt-3">${list.map(x => html`<${Chip} key=${x.sid} on=${taken.includes(x.sid)} onClick=${() => toggle(x.sid)}>${taken.includes(x.sid) ? '✓ ' : ''}${x.name}</${Chip}>`)}</div>` : html`<p className="muted text-sm mt-2">Fotografe seus potes e o app diz o que vale a pena tomar.</p>`}
      <${Btn} kind="soft" className="mt-3" onClick=${() => go('suplementos')}><${I} n="Camera" s=${16} />${list.length ? 'Ver e adicionar' : 'Fotografar suplemento'}</${Btn}>
    </${Card}>`;
  }

  // ---------- guia do exercício (para leigos) ----------
  const ytUrl = name => 'https://www.youtube.com/results?search_query=' + encodeURIComponent('como fazer ' + name + ' academia execução correta');
  function GuideBody({ exId }) {
    const ex = D.EXERCISES[exId]; const g = D.GUIDE[exId];
    if (!ex || !g) return null;
    return html`<div className="space-y-3">
      <div className="flex gap-2 flex-wrap"><span className="badge gi-b">${g[0]}</span><span className="badge" style=${{ background: 'var(--soft)' }}>${ex.equip}</span></div>
      <ol className="steps">${g[1].map((t, i) => html`<li key=${i}><b>${i + 1}</b><span>${t}</span></li>`)}</ol>
      <p className="flag warn"><b>Erro comum:</b> ${g[2]}</p>
      <p className="text-sm muted">Dica: ${ex.tip} Respire: solte o ar ao fazer força, puxe o ar na volta.</p>
      <a className="btn btn-hot w-full" href=${ytUrl(ex.name)} target="_blank" rel="noopener"><${I} n="Play" s=${18} />Ver vídeo de como fazer</a>
      <p className="text-xs muted">Abre no YouTube vídeos de professores mostrando a execução. Na dúvida, peça ajuda ao instrutor da academia na primeira vez.</p>
    </div>`;
  }
  function GuideModal({ exId, onClose }) {
    return html`<${Modal} open=${!!exId} onClose=${onClose} title=${exId ? (D.EXERCISES[exId] || {}).name || '' : ''}>${exId ? html`<${GuideBody} exId=${exId} />` : null}</${Modal}>`;
  }
  function GuideLibrary() {
    const [g, setG] = useState('todos');
    const [open, setOpen] = useState(null);
    const groups = ['todos'].concat([...new Set(Object.values(D.EXERCISES).map(e => e.group))]);
    const list = Object.values(D.EXERCISES).filter(e => g === 'todos' || e.group === g);
    return html`<${Card} className="mt-4">
      <h2 className="h2 flex items-center gap-2"><${I} n="Dumbbell" />Guia dos aparelhos</h2>
      <p className="muted text-sm mt-1">Toque num exercício para ver o passo a passo, o erro mais comum e o vídeo.</p>
      <div className="flex gap-2 flex-wrap mt-3">${groups.map(x => html`<${Chip} key=${x} on=${g === x} onClick=${() => setG(x)}>${x === 'todos' ? 'Todos' : x[0].toUpperCase() + x.slice(1)}</${Chip}>`)}</div>
      <div className="grid sm:grid-cols-2 gap-2 mt-3">${list.map(e => html`<button key=${e.id} className="fav" onClick=${() => setOpen(e.id)}><span>${e.name}</span><span className="muted text-sm">${e.equip}</span></button>`)}</div>
      <${GuideModal} exId=${open} onClose=${() => setOpen(null)} />
    </${Card}>`;
  }


  // ---------- comemoração, sequência e conquistas ----------
  function confetti() {
    try { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; } catch (e) { }
    const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
    const colors = ['#ff6a3d', '#1638b5', '#5be3b4', '#ffd166', '#8cc8ff', '#ff8fb1'];
    for (let i = 0; i < 90; i++) {
      const c = document.createElement('i');
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = colors[i % colors.length];
      c.style.animationDelay = (Math.random() * 0.5) + 's';
      c.style.animationDuration = (1.8 + Math.random() * 1.4) + 's';
      c.style.transform = 'rotate(' + Math.random() * 360 + 'deg)';
      if (i % 3 === 0) c.style.borderRadius = '50%';
      box.appendChild(c);
    }
    document.body.appendChild(box); setTimeout(() => box.remove(), 3600);
  }
  function streak(all) {
    let n = 0, k = dkey();
    const has = d => d && ((d.meals || []).length || (d.workout && d.workout.done) || (d.cardio || []).length || (d.water || 0) > 0);
    if (!has(all[k])) k = M.addDays(k, -1);
    while (has(all[k])) { n++; k = M.addDays(k, -1); }
    return n;
  }
  function badges(S) {
    const all = Store.allDays(), p = S.profile, m = metrics(p);
    const days = Object.values(all);
    const treinos = days.filter(d => d.workout && d.workout.done).length;
    const aguaOk = days.filter(d => (d.water || 0) >= m.waterMl).length;
    const protOk = days.filter(d => M.sum(d.meals || []).p >= m.protein * 0.95).length;
    const fotos = days.reduce((a, d) => a + (d.meals || []).filter(x => x.photoId).length, 0);
    const evo = S.evo.filter(e => !e.deleted && +e.weight).sort((a, b) => a.date < b.date ? -1 : 1);
    const lost = evo.length ? (+p.startWeight || evo[0].weight) - evo[evo.length - 1].weight : 0;
    const st = streak(all);
    return [
      ['primeiro-treino', 'Primeiro treino', 'Finalizou o 1º treino', treinos >= 1, 'Dumbbell'],
      ['5-treinos', 'Pegou o ritmo', '5 treinos finalizados', treinos >= 5, 'Dumbbell'],
      ['20-treinos', 'Rato de academia', '20 treinos finalizados', treinos >= 20, 'Trophy'],
      ['sequencia-7', 'Semana firme', '7 dias seguidos registrando', st >= 7, 'Flame'],
      ['sequencia-30', 'Hábito formado', '30 dias seguidos registrando', st >= 30, 'Flame'],
      ['agua-3', 'Bem hidratado', 'Bateu a meta de água em 3 dias', aguaOk >= 3, 'Droplet'],
      ['proteina-5', 'Proteína em dia', 'Bateu a meta de proteína em 5 dias', protOk >= 5, 'Award'],
      ['foto-10', 'Fotógrafo do prato', '10 pratos registrados por foto', fotos >= 10, 'Camera'],
      ['menos-2', 'Primeiros −2 kg', 'Perdeu 2 kg desde o início', lost >= 2, 'TrendingUp'],
      ['menos-5', 'Menos 5 kg', 'Perdeu 5 kg desde o início', lost >= 5, 'TrendingUp'],
      ['menos-10', 'Menos 10 kg', 'Perdeu 10 kg desde o início', lost >= 10, 'Trophy'],
    ].map(([id, name, desc, ok, icon]) => ({ id, name, desc, ok: !!ok, icon }));
  }
  // avisa e comemora conquistas novas e metas do dia
  function useCelebrations(S) {
    useEffect(() => {
      const S = Store.S;
      if (!S.settings.wizardDone) return;
      const got = badges(S).filter(b => b.ok).map(b => b.id);
      const seen = S.settings.badgesSeen;
      if (!seen) { Store.update('settings', st => Object.assign({}, st, { badgesSeen: got })); return; }
      const fresh = got.filter(id => !seen.includes(id));
      if (fresh.length) {
        const b = badges(S).find(x => x.id === fresh[0]);
        confetti(); toast('Conquista desbloqueada: ' + b.name + '!');
        Store.update('settings', st => Object.assign({}, st, { badgesSeen: (st.badgesSeen || []).concat(fresh) }));
      }
      const k = dkey(), d = Store.day(k), m = metrics(S.profile), flags = d.flags || {};
      const hit = [];
      if (!flags.agua && d.water >= m.waterMl) hit.push(['agua', 'Meta de água batida hoje!']);
      if (!flags.prot && M.sum(d.meals).p >= m.protein * 0.95) hit.push(['prot', 'Meta de proteína batida hoje!']);
      if (hit.length) {
        confetti(); toast(hit.map(h => h[1]).join(' '));
        Store.setDay(k, x => Object.assign({}, x, { flags: Object.assign({}, x.flags || {}, Object.fromEntries(hit.map(h => [h[0], true]))) }));
      }
    }, [S.months, S.evo, S.settings.wizardDone]);
  }
  const CHEER = ['Bora que hoje é dia de evoluir.', 'Um prato de cada vez, um treino de cada vez.', 'Constância vence pressa.', 'Seu eu de daqui a 3 meses agradece.', 'Água, proteína e movimento. O resto é detalhe.', 'Hoje conta. Bora!', 'Pequenas vitórias todo dia.'];

  // ---------- música (Spotify) ----------
  const PLAYLISTS = [
    { id: '37i9dQZF1DX76Wlfdnj7AP', name: 'Beast Mode', desc: 'Oficial do Spotify, pesada para musculação' },
    { id: '12kNrq0RnI0Y1s4UfxmYro', name: 'Top músicas para treinar', desc: 'Eletrônicas e hits para malhar' },
    { id: '7AHeqG1gNGAz7W5TMi2UI8', name: 'Academia animada', desc: 'Nacionais e internacionais, funk e pop' },
    { id: '0XZEUrtvGcOwlvB5LVLhca', name: 'Treino: as melhores', desc: 'Treino pesado e motivação' },
  ];
  function parseSpotify(url) {
    const m = String(url || '').match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(playlist|album|artist|track|show)\/([A-Za-z0-9]{10,40})/);
    return m ? { type: m[1], id: m[2] } : null;
  }
  function MusicCard() {
    const S = useStore();
    const [open, setOpen] = useState(false);
    const [link, setLink] = useState('');
    const cur = S.settings.music || null;
    const canEmbed = !!window.MF_WEB;
    const pick = mus => { Store.update('settings', st => Object.assign({}, st, { music: mus })); setOpen(false); };
    const url = mus => 'https://open.spotify.com/' + (mus.type || 'playlist') + '/' + mus.id;
    return html`<${Card} className="music">
      <div className="flex items-center justify-between gap-2 flex-wrap"><h3 className="h3 flex items-center gap-2"><span className="music-ic"><${I} n="Music" s=${18} /></span>Música do treino</h3>
        <div className="flex gap-2">${cur ? html`<a className="btn btn-ghost" href=${url(cur)} target="_blank" rel="noopener"><${I} n="ExternalLink" s=${16} />Abrir no Spotify</a>` : null}<${Btn} kind="soft" onClick=${() => setOpen(!open)}>${cur ? 'Trocar' : 'Escolher música'}</${Btn}></div></div>
      ${cur && canEmbed && !open ? html`<iframe className="spotify" title="Player do Spotify" src=${'https://open.spotify.com/embed/' + (cur.type || 'playlist') + '/' + cur.id + '?theme=0'} height="152" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>` : null}
      ${cur && !canEmbed && !open ? html`<p className="muted text-sm mt-2">Tocando pelo app do Spotify: ${cur.name}. Toque em "Abrir no Spotify".</p>` : null}
      ${open ? html`<div className="mt-3 space-y-2">
        ${PLAYLISTS.map(pl => html`<button key=${pl.id} className=${'fav w-full ' + (cur && cur.id === pl.id ? 'on' : '')} onClick=${() => pick(Object.assign({ type: 'playlist' }, pl))}><span><b>${pl.name}</b><br/><span className="muted text-sm">${pl.desc}</span></span><${I} n="Play" s=${18} /></button>`)}
        <form className="flex gap-2 mt-2" onSubmit=${e => { e.preventDefault(); const m = parseSpotify(link); if (!m) { toast('Cole um link do Spotify (playlist, álbum ou artista).', 'warn'); return; } pick({ type: m.type, id: m.id, name: 'Sua playlist' }); setLink(''); }}><input className="inp" placeholder="Ou cole o link da sua playlist do Spotify" value=${link} onChange=${e => setLink(e.target.value)} /><${Btn} kind="soft" type="submit">Usar</${Btn}></form>
        ${cur ? html`<button className="link text-sm" onClick=${() => pick(null)}>Tirar a música</button>` : null}
        <p className="text-xs muted">${canEmbed ? 'Logado no Spotify no celular, toca a música inteira; sem login, toca trechos de 30 segundos.' : 'Aqui dentro do Claude o player não abre; a música toca no app do Spotify.'}</p>
      </div>` : null}
    </${Card}>`;
  }

  // ---------- recomendação: o que comer e beber agora ----------
  function Recommend({ k, compact }) {
    const S = useStore();
    const p = S.profile;
    const day = Store.day(k);
    const tot = M.sum(day.meals);
    const hour = new Date().getHours();
    const [seed, setSeed] = useState(0);
    const [ai, setAi] = useState(null);
    const [busy, setBusy] = useState(false);
    const base = useMemo(() => M.recommend(p, tot, hour, day.water), [seed, day.meals.length, day.water, Math.round(tot.kcal), metrics(p).kcal, p.goal, (p.restrictions || []).join(), hour]);
    const r = ai || base;
    const meal = ai ? ai.meal : base.meal;
    const askAI = async () => {
      setBusy(true);
      try { setAi(await AI.recommend(p, tot, hour)); } catch (e) { const t = e && e.code === 'invalid_json' ? 'A sugestão do Claude tinha algo que você não come. Mantive a sugestão do app.' : AI.errText(e); if (t) toast(t, 'bad'); } finally { setBusy(false); }
    };
    const log = () => { if (!meal) return; Store.setDay(k, x => Object.assign({}, x, { meals: x.meals.concat(M.buildMeal(meal.items, { name: meal.name, source: 'recomendacao' })) })); toast('Registrado: ' + meal.name); setAi(null); setSeed(x => x + 1); };
    return html`<${Card} className="rec">
      <div className="flex items-start justify-between gap-2 flex-wrap"><h2 className="h2 flex items-center gap-2"><${I} n="Sparkles" />O que comer agora</h2><span className="muted text-sm">${base.left > 0 ? 'Restam ' + base.left + ' kcal e ' + Math.max(0, base.protLeft) + ' g de proteína' : 'Meta de hoje atingida'}</span></div>
      ${meal ? html`<div className="rec-meal mt-3"><span className="eyebrow">${ai ? 'Sugestão do Claude' : base.label}</span><h3 className="h3">${meal.name}</h3>
        <p className="text-sm mt-1">${meal.items.map(i => i.name + ' ' + i.g + (i.group === 'bebida' ? ' ml' : ' g')).join(' · ')}</p>
        <p className="text-sm font-semibold mt-1">${meal.kcal} kcal · ${r0(meal.p)} g de proteína <${GiBadge} gi=${meal.gi} /></p>
        ${ai && ai.why ? html`<p className="text-sm mt-1">${ai.why}</p>` : null}</div>` : null}
      <div className="rec-drink mt-3"><${I} n="Droplet" s=${18} className="text-water" /><div><b>Para beber: ${r.drink.name}</b><p className="text-sm muted">${r.drink.why}</p></div></div>
      ${!compact ? html`<p className="text-sm mt-3 muted">${r.avoid}</p>` : null}
      <div className="flex gap-2 mt-3 flex-wrap">${meal ? html`<${Btn} onClick=${log}><${I} n="Check" s=${16} />Comi isso</${Btn}>` : null}<${Btn} kind="soft" onClick=${() => { setAi(null); setSeed(x => x + 1); }}><${I} n="Repeat" s=${16} />Outra opção</${Btn}>${AI.ready && S.settings.ai ? html`<${Btn} kind="ghost" disabled=${busy} onClick=${askAI}><${I} n="Sparkles" s=${16} />${busy ? 'Pensando…' : 'Pedir ao Claude'}</${Btn}>` : null}</div>
    </${Card}>`;
  }

  // ---------- questionário inicial ----------
  function Wizard({ onDone }) {
    const S = useStore();
    const [f, setF] = useState(() => Object.assign({}, S.profile));
    const [step, setStep] = useState(0);
    const set = (k, v) => setF(x => Object.assign({}, x, { [k]: v }));
    const m = metrics(f);
    const goal = D.GOALS[f.goal] || D.GOALS.gordura;
    const finish = async () => {
      if (Store.S.plan && Store.S.plan.by === 'claude' && !(await ask('Seu treino atual foi adaptado pelo Claude. Montar um novo pelo questionário?', 'Montar novo'))) { onDone(); return; }
      const fields = {}; ['name', 'sex', 'age', 'weight', 'height', 'goalWeight', 'goal', 'level', 'gymDays', 'workoutMin', 'diet', 'vegetarian', 'meds', 'pregnant', 'kidney', 'restrictions', 'favorites'].forEach(k2 => { fields[k2] = f[k2]; });
      const prof = Object.assign({}, Store.S.profile, fields, { goalRate: goal.rate, cardioMin: Math.min(30, goal.cardio < 20 ? 20 : goal.cardio), startWeight: S.evo.some(e => !e.deleted && +e.weight) ? Store.S.profile.startWeight : f.weight });
      Store.set('profile', prof);
      if (prof.name) Store.renameProfile(Store.pid, prof.name);
      Store.set('plan', Object.assign(M.makePlan(prof), Store.S.plan && Store.S.plan.createdAt ? { createdAt: Store.S.plan.createdAt } : {}));
      if (Store.S.menu) { Store.set('menu', M.generateMenu(prof)); Store.set('shop', { checked: {}, extra: (Store.S.shop || {}).extra || [] }); }
      Store.update('settings', s => Object.assign({}, s, { wizardDone: true, onboarded: true }));
      toast('Plano montado para: ' + goal.label + '.');
      onDone();
    };
    const steps = [
      html`<div className="space-y-4"><p className="lead">Vamos montar seu plano. São 7 perguntas rápidas.</p>
        <${Field} label="Seu nome"><input className="inp" value=${f.name || ''} onChange=${e => set('name', e.target.value)} placeholder="Ex.: Ana" /></${Field}>
        <${Field} as="div" label="Sexo"><${Seg} options=${[['m', 'Masculino'], ['f', 'Feminino']]} value=${f.sex} onChange=${v => set('sex', v)} /></${Field}>
        <${Field} label="Idade"><${Num} value=${f.age} onChange=${v => set('age', v)} /></${Field}></div>`,
      html`<div className="space-y-4"><div className="grid grid-cols-2 gap-3"><${Field} label="Peso (kg)"><${Num} value=${f.weight} onChange=${v => set('weight', v)} step="0.1" /></${Field}><${Field} label="Altura (cm)"><${Num} value=${f.height} onChange=${v => set('height', v)} /></${Field}></div>
        <div className="imc-box"><span>Seu IMC</span><b>${m.imc}</b><span>${m.imcLabel}</span>
          <div className="imc-scale"><i style=${{ left: Math.max(0, Math.min(100, (m.imc - 15) / 30 * 100)) + '%' }}></i></div>
          <div className="imc-legend"><span>18,5</span><span>25</span><span>30</span><span>35</span><span>40</span></div></div>
        <${Field} label="Peso que quer chegar (kg)"><${Num} value=${f.goalWeight} onChange=${v => set('goalWeight', v)} step="0.1" /></${Field}></div>`,
      html`<div className="space-y-3"><p className="lead">Qual é o seu foco?</p>${Object.entries(D.GOALS).map(([k, g]) => html`<button key=${k} className=${'opt ' + (f.goal === k ? 'on' : '')} onClick=${() => set('goal', k)}><b>${g.label}</b><span>${g.desc}</span></button>`)}</div>`,
      html`<div className="space-y-3"><p className="lead">Qual dieta você quer seguir?</p>${Object.entries(D.DIETS).map(([k, d]) => html`<button key=${k} className=${'opt ' + ((f.diet || 'equilibrada') === k ? 'on' : '')} onClick=${() => set('diet', k)}><b>${d.label}</b><span>${d.desc}</span></button>`)}
        <label className="check"><input type="checkbox" checked=${!!f.vegetarian} onChange=${e => set('vegetarian', e.target.checked)} /> Sou vegetariano (não como carne, frango nem peixe)</label>
        <div className="panel text-sm space-y-2"><b>Para sua segurança, marque se for o seu caso:</b>
          ${[['insulina', 'Uso insulina'], ['sulfonilureia', 'Uso glibenclamida, glimepirida ou gliclazida'], ['sglt2', 'Uso dapagliflozina (Forxiga) ou empagliflozina (Jardiance)']].map(([k, l]) => html`<label key=${k} className="check"><input type="checkbox" checked=${(f.meds || []).includes(k)} onChange=${e => set('meds', e.target.checked ? (f.meds || []).concat(k) : (f.meds || []).filter(x => x !== k))} /> ${l}</label>`)}
          ${f.sex === 'f' ? html`<label className="check"><input type="checkbox" checked=${!!f.pregnant} onChange=${e => set('pregnant', e.target.checked)} /> Estou grávida ou amamentando</label>` : null}
          <label className="check"><input type="checkbox" checked=${!!f.kidney} onChange=${e => set('kidney', e.target.checked)} /> Tenho doença nos rins</label></div>
        ${m.warn.map((w, i) => html`<p key=${i} className="warn-box text-sm">${w}</p>`)}</div>`,
      html`<div className="space-y-4"><p className="lead">O que você come?</p>
        <${Field} as="div" label="O que você NÃO come ou não pode comer"><div className="flex flex-wrap gap-2">${D.RESTR_SUGGEST.map(r => html`<${Chip} key=${r} on=${(f.restrictions || []).includes(r)} onClick=${() => set('restrictions', (f.restrictions || []).includes(r) ? f.restrictions.filter(x => x !== r) : (f.restrictions || []).concat(r))}>${r}</${Chip}>`)}</div></${Field}>
        <${Field} as="div" label="O que você gosta de comer (o cardápio prioriza)"><div className="flex flex-wrap gap-2">${D.FAV_SUGGEST.concat(['peixe', 'abacate', 'legumes', 'frutas']).filter((x, i, a) => a.indexOf(x) === i).map(r => html`<${Chip} key=${r} on=${(f.favorites || []).includes(r)} onClick=${() => set('favorites', (f.favorites || []).includes(r) ? f.favorites.filter(x => x !== r) : (f.favorites || []).concat(r))}>${r}</${Chip}>`)}</div></${Field}>
        <p className="text-xs muted">Dá para escrever outros alimentos depois, em Perfil › Alimentação.</p></div>`,
      html`<div className="space-y-3"><p className="lead">Qual sua experiência com musculação?</p>${[['nunca', 'Nunca treinei', 'Só máquinas guiadas, 3 séries e passo a passo de cada aparelho'], ['iniciante', 'Comecei há pouco', 'Menos de 6 meses: prioriza máquinas'], ['intermediario', 'Já treino', 'Mais de 6 meses: inclui barra e halteres']].map(([k, l, d]) => html`<button key=${k} className=${'opt ' + (f.level === k ? 'on' : '')} onClick=${() => set('level', k)}><b>${l}</b><span>${d}</span></button>`)}</div>`,
      html`<div className="space-y-4"><${Field} as="div" label="Dias que você pode ir à academia"><div className="flex flex-wrap gap-2">${[1, 2, 3, 4, 5, 6, 0].map(d => html`<${Chip} key=${d} on=${f.gymDays.includes(d)} onClick=${() => set('gymDays', f.gymDays.includes(d) ? f.gymDays.filter(x => x !== d) : f.gymDays.concat(d))}>${WD[d]}</${Chip}>`)}</div></${Field}>
        <${Field} as="div" label="Quanto tempo por treino"><${Seg} options=${[[45, '45 min'], [60, '60 min'], [90, '90 min']]} value=${f.workoutMin} onChange=${v => set('workoutMin', v)} /></${Field}></div>`,
      html`<div className="space-y-3"><p className="lead">Seu plano está pronto.</p>
        <div className="grid grid-cols-2 gap-2">${[['IMC', m.imc + ' · ' + m.imcLabel], ['Comer por dia', metrics(Object.assign({}, f, { goalRate: goal.rate })).kcal + ' kcal'], ['Proteína', m.protein + ' g'], ['Dieta', m.dietLabel + (m.carbMax ? ' (até ' + m.carb + ' g carbo)' : '')], ['Água', m.waterL + ' L']].map(([l, v]) => html`<div key=${l} className="stat"><span>${l}</span><b className="text-lg">${v}</b></div>`)}</div>
        <div className="panel text-sm"><b>${goal.label}:</b> ${D.SPLITS[Math.min(Math.max(f.gymDays.length, 1), 6)].name}, ${f.gymDays.length} dias, ${goal.reps || '6-12'} repetições, descanso de ${goal.restC}s nos exercícios grandes e ${goal.cardio < 20 ? 20 : goal.cardio} min de cardio no fim.${f.level !== 'intermediario' ? ' Máquinas guiadas no lugar de barra livre, mais seguras para começar.' : ''}</div>
        ${m.warn.map((w, i) => html`<p key=${i} className="warn-box text-sm">${w}</p>`)}
        <p className="text-xs muted">Estimativas para orientação, não substituem médico ou nutricionista. Com diabetes, pressão alta, doença nos rins ou gestação, confirme o plano com seu médico.</p></div>`,
    ];
    const canNext = step === 1 ? f.weight > 30 && f.height > 120 : step === 0 ? f.age > 12 : step === 6 ? f.gymDays.length > 0 : true;
    return html`<div className="modal-bg"><div className="modal wiz" role="dialog" aria-modal="true" aria-label="Montar meu plano">
      <div className="flex items-center justify-between gap-2"><div className="wiz-dots">${steps.map((_, i) => html`<i key=${i} className=${i <= step ? 'on' : ''}></i>`)}</div><button className="icon-btn" aria-label="Fechar" onClick=${onDone}><${I} n="X" /></button></div>
      <h2 className="h1 mt-3 mb-4">${['Sobre você', 'Seu corpo', 'Seu objetivo', 'Sua dieta', 'Sua alimentação', 'Sua experiência', 'Sua rotina', 'Resumo'][step]}</h2>
      ${steps[step]}
      <div className="flex gap-2 mt-6 justify-between">${step > 0 ? html`<${Btn} kind="ghost" onClick=${() => setStep(step - 1)}><${I} n="ChevronLeft" s=${16} />Voltar</${Btn}>` : html`<span></span>`}${step < steps.length - 1 ? html`<${Btn} disabled=${!canNext} onClick=${() => setStep(step + 1)}>Continuar<${I} n="ChevronRight" s=${16} /></${Btn}>` : html`<${Btn} kind="hot" onClick=${finish}><${I} n="Check" s=${16} />Começar</${Btn}>`}</div>
    </div></div>`;
  }

  // ---------- pessoas da casa (perfis) ----------
  function PeopleModal({ open, onClose, go }) {
    useStore();
    const [name, setName] = useState('');
    const [edit, setEdit] = useState(null);
    return html`<${Modal} open=${open} onClose=${onClose} title="Quem está usando?">
      <p className="muted text-sm mb-3">Cada pessoa tem o próprio perfil, restrições, cardápio, treino e histórico.</p>
      <div className="space-y-2">${Store.profiles.map(pf => html`<div key=${pf.id} className="flex gap-2 items-center">
        ${edit === pf.id ? html`<form className="flex gap-2 flex-1" onSubmit=${e => { e.preventDefault(); const v = e.target.elements.nm.value.trim(); if (v) Store.renameProfile(pf.id, v); setEdit(null); }}><input name="nm" className="inp" defaultValue=${Store.profileName(pf.id)} autoFocus /><${Btn} type="submit" kind="soft"><${I} n="Check" s=${16} /></${Btn}></form>`
        : html`<button className=${'person flex-1 ' + (pf.id === Store.pid ? 'on' : '')} onClick=${async () => { await Store.switchTo(pf.id); onClose(); go('hoje'); toast('Agora usando: ' + Store.profileName(pf.id) + '.'); }}><span className="av">${Store.profileName(pf.id).slice(0, 1).toUpperCase()}</span><span className="flex-1 text-left font-semibold">${Store.profileName(pf.id)}</span>${pf.id === Store.pid ? html`<span className="text-sm">em uso</span>` : null}</button><button className="icon-btn" aria-label=${'Renomear ' + Store.profileName(pf.id)} onClick=${() => setEdit(pf.id)}><${I} n="User" s=${18} /></button>`}
      </div>`)}</div>
      <form className="flex gap-2 mt-4" onSubmit=${async e => { e.preventDefault(); const v = name.trim(); if (!v) return; setName(''); onClose(); await Store.addProfile(v); go('hoje'); toast('Perfil de ' + v + ' criado. Responda o questionário.'); }}><input className="inp" placeholder="Nome da pessoa (ex.: João)" value=${name} onChange=${e => setName(e.target.value)} /><${Btn} type="submit" kind="hot"><${I} n="Plus" s=${16} />Adicionar</${Btn}></form>
      <${Btn} kind="ghost" className="mt-3 w-full" onClick=${() => { onClose(); go('perfil'); }}><${I} n="User" s=${16} />Meu perfil e preferências</${Btn}>
    </${Modal}>`;
  }

  // =====================================================================
  // HOJE
  // =====================================================================
  // animação: número do placar sobe contando (400 ms; direto se o usuário pede menos movimento)
  function CountUp({ value }) {
    const still = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return true; } };
    const [n, setN] = useState(() => still() ? value : 0);
    const cur = useRef(n);
    useEffect(() => {
      if (still()) { cur.current = value; setN(value); return; }
      const from = cur.current, t0 = performance.now();
      let id = requestAnimationFrame(function step(t) {
        const x = Math.max(0, Math.min(1, (t - t0) / 400));
        cur.current = Math.round(from + (value - from) * (1 - Math.pow(1 - x, 3)));
        setN(cur.current);
        if (x < 1) id = requestAnimationFrame(step);
      });
      return () => cancelAnimationFrame(id);
    }, [value]);
    return n.toLocaleString('pt-BR');
  }

  function Dial({ pct, color, children }) {
    const C = 2 * Math.PI * 25, v = Math.max(0, Math.min(1, pct || 0));
    return html`<span className="dial"><svg className="r" viewBox="0 0 56 56" width="56" height="56" aria-hidden="true"><circle cx="28" cy="28" r="25" fill="none" stroke="#E9EDE3" strokeWidth="6" />${v > 0 ? html`<circle cx="28" cy="28" r="25" fill="none" stroke=${color} strokeWidth="6" strokeLinecap="round" strokeDasharray=${C} strokeDashoffset=${C * (1 - v)} transform="rotate(-90 28 28)" />` : null}</svg>${children}</span>`;
  }
  function Today({ go }) {
    const S = useStore();
    const p = S.profile, m = metrics(p);
    const k = dkey();
    const day = Store.day(k);
    const tot = M.sum(day.meals);
    const lastEvo = S.evo.filter(e => !e.deleted).slice().sort((a, b) => a.date < b.date ? 1 : -1).find(e => +e.weight);
    const plan = S.plan;
    const wd = new Date().getDay();
    const sched = plan ? M.scheduleMap(p, plan) : {};
    const todayIdx = sched[wd];
    const isGym = (p.gymDays || []).includes(wd);
    const gymDay = isGym && plan && todayIdx >= 0 ? plan.days[todayIdx] : null;
    const done = !!day.workout?.done;
    const lost = lastEvo ? r1((p.startWeight || p.weight) - lastEvo.weight) : 0;
    const left = m.kcal - tot.kcal;
    const hour = new Date().getHours();
    const hello = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
    const n = streak(Store.allDays());
    const supps = S.settings.supps || [], taken = (day.supps || []).filter(x => supps.some(y => y.sid === x)).length;
    const got = badges(S).filter(b => b.ok).length;
    const water = ml => Store.setDay(k, d => Object.assign({}, d, { water: Math.max(0, d.water + ml) }));
    const openWater = () => { const el = document.getElementById('f-agua'); if (el) { el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } };
    return html`<div>
      <section className="hoje-hero" aria-label="Resumo do dia">
        <h1 className="hello">${hello}${p.name ? ', ' + p.name : ''}</h1>
        <p className="hoje-date">${WDL[wd]}, ${fmtD(k)}</p>
        <div className="hero-num">
          <p>${left >= 0 ? 'Ainda dá para comer' : 'Passou da meta em'}</p>
          <p className=${'score ' + (left < 0 ? 'over' : '')}><${CountUp} value=${Math.abs(r0(left))} /><small>kcal</small></p>
          <p className="hoje-date">de ${m.kcal.toLocaleString('pt-BR')} kcal no dia</p>
        </div>
        ${n >= 2 ? html`<div className="pill-row"><span className="streak"><${I} n="Flame" s=${16} />${n} dias seguidos</span></div>` : null}
      </section>
      <div className="rings3">
        <button className="mini" onClick=${() => go('comida')}><${Dial} pct=${tot.p / m.protein} color="var(--brand)"><${I} n="Utensils" /></${Dial}><b>${r0(tot.p)}/${m.protein} g</b><small>Proteína</small></button>
        <button className="mini" onClick=${openWater}><${Dial} pct=${day.water / m.waterMl} color="var(--water)"><${I} n="Droplet" className="text-water" /></${Dial}><b>${String(r1(day.water / 1000)).replace('.', ',')}/${String(r1(m.waterMl / 1000)).replace('.', ',')} L</b><small>Água</small></button>
        <button className="mini" onClick=${() => go('treino')}><${Dial} pct=${done ? 1 : 0} color="var(--sun)"><${I} n=${done ? 'Check' : 'Activity'} /></${Dial}><b>${done ? 'Feito' : gymDay ? 'A fazer' : 'Descanso'}</b><small>Treino</small></button>
      </div>
      <div className="actions">
        <button className="act main-act" onClick=${() => go('comida', { scan: true })}><span className="fold-ic"><${I} n="Camera" /></span><span>Registrar comida</span><span><${I} n="ChevronRight" /></span></button>
        <button className="act" onClick=${() => go('treino')}><span className="fold-ic"><${I} n="Activity" /></span><span>Treino de hoje</span></button>
        <button className="act" onClick=${() => go('suplementos')}><span className="fold-ic"><${I} n="Pill" /></span><span>Suplementos</span></button>
      </div>
      ${!S.settings.onboarded ? html`<${Card} className="mb-4 welcome"><b>Falta montar o seu plano</b><p className="mt-1">São 7 perguntas rápidas para ajustar metas, cardápio e treino a você.</p><div className="flex gap-2 mt-3 flex-wrap"><${Btn} onClick=${() => go('perfil', { wizard: true })}>Montar meu plano</${Btn}><${Btn} kind="ghost" onClick=${() => Store.update('settings', s => Object.assign({}, s, { onboarded: true }))}>Agora não</${Btn}></div></${Card}>` : null}
      <h2 className="sec">Mais do seu dia</h2>
      <div className="stack">
        <${Fold} icon="Sparkles" title="O que comer agora" sub="Uma sugestão que cabe no seu dia"><${Recommend} k=${k} compact /></${Fold}>
        <${Fold} id="f-agua" icon="Droplet" title="Água" sub=${String(r1(day.water / 1000)).replace('.', ',') + ' de ' + String(m.waterL).replace('.', ',') + ' L'}>
          <${Bar} value=${day.water} max=${m.waterMl} color="var(--water)" />
          <div className="grid grid-cols-3 gap-2 mt-3">${[250, 500, 750].map(ml => html`<${Btn} key=${ml} kind="soft" onClick=${() => water(ml)}>+${ml} ml</${Btn}>`)}</div>
          <${Btn} kind="ghost" className="mt-2 w-full" onClick=${() => water(-250)}><${I} n="Minus" s=${16} />Desfazer 250 ml</${Btn}>
        </${Fold}>
        <${Fold} icon="Utensils" title="Refeições de hoje" sub=${day.meals.length + (day.meals.length === 1 ? ' registrada' : ' registradas') + ' · carbo ' + r0(tot.c) + ' de ' + m.carb + ' g'}>
          ${day.meals.length ? html`<ul className="divide">${day.meals.map(ml => html`<li key=${ml.id} className="py-2 flex justify-between gap-2"><span className="truncate">${ml.name}</span><span className="muted whitespace-nowrap">${ml.kcal} kcal</span></li>`)}</ul>` : html`<p className="muted">Nada registrado ainda. Uma foto do prato já resolve.</p>`}
          <${Btn} kind="soft" className="mt-3 w-full" onClick=${() => go('comida')}>Abrir diário</${Btn}>
        </${Fold}>
        <${Fold} icon="Activity" title=${gymDay ? gymDay.name : 'Dia de descanso'} sub=${done ? 'Concluído hoje' : gymDay ? gymDay.exercises.length + ' exercícios + ' + p.cardioMin + ' min de cardio' : 'Uma caminhada leve ajuda'}>
          ${gymDay && !done ? html`<${Btn} className="w-full" onClick=${() => go('treino', { start: true })}><${I} n="Play" s=${18} />Começar treino</${Btn}>` : html`<p className="muted mb-3">${done ? 'Muito bem, treino de hoje feito.' : isGym ? 'Monte seu treino na aba Treinar.' : 'Caminhar 30 min ajuda na recuperação e na glicemia.'}</p><${Btn} kind="soft" className="w-full" onClick=${() => go('treino')}>Ver treino da semana</${Btn}>`}
        </${Fold}>
        <${Fold} icon="Scale" title="Peso" sub=${lastEvo ? lastEvo.weight + ' kg em ' + fmtD(lastEvo.date) + (lost > 0 ? ' · −' + lost + ' kg' : '') : 'Nenhuma pesagem ainda'}>
          <p className="muted">IMC ${m.imc} · ${m.imcLabel}. Pese-se toda semana no mesmo horário.</p>
          <${Btn} kind="soft" className="mt-3 w-full" onClick=${() => go('evolucao', { add: true })}><${I} n="Plus" s=${16} />Registrar peso e medidas</${Btn}>
        </${Fold}>
        <${Fold} icon="Pill" title="Tomou hoje?" sub=${supps.length ? taken + ' de ' + supps.length + ' suplementos' : 'Nenhum suplemento cadastrado'}><${SuppToday} k=${k} go=${go} /></${Fold}>
        <${Fold} icon="Trophy" title="Conquistas" sub=${got + ' desbloqueadas'}>
          <div className="badges">${badges(S).map(b => html`<div key=${b.id} className=${'badge-card ' + (b.ok ? 'ok' : '')}><span className="b-ic"><${I} n=${b.ok ? b.icon : 'Lock'} s=${20} /></span><b>${b.name}</b><small>${b.desc}</small></div>`)}</div>
        </${Fold}>
      </div>
      <p className="cheer">${CHEER[new Date().getDate() % CHEER.length]}</p>
    </div>`;
  }

  // =====================================================================
  // DIÁRIO + SCANNER
  // =====================================================================
  function MealEditor({ draft, setDraft, onSave, onCancel }) {
    const items = draft.items;
    const tot = M.sum(items);
    const gi = draft.giLocked || M.glycemic(items);
    const pl = draft.plateLocked || M.plate(items);
    const verdict = M.plateVerdict(pl);
    const setItem = (i, patch) => {
      const it = items[i];
      const base = it.per || (it.g > 0 ? { kcal: it.kcal / it.g, p: it.p / it.g, c: it.c / it.g, f: it.f / it.g } : { kcal: 0, p: 0, c: 0, f: 0 });
      let next = Object.assign({}, it, patch, { per: base });
      if (patch.g != null) { const g = +patch.g || 0; next = Object.assign(next, { kcal: r0(base.kcal * g), p: r1(base.p * g), c: r1(base.c * g), f: r1(base.f * g) }); }
      setDraft(Object.assign({}, draft, { items: items.map((x, j) => j === i ? next : x), giLocked: null, plateLocked: null }));
    };
    return html`<div>
      <${Field} label="Nome da refeição"><input className="inp" value=${draft.name} onChange=${e => setDraft(Object.assign({}, draft, { name: e.target.value }))} /></${Field}>
      <div className="mt-3 overflow-x-auto"><table className="tbl"><thead><tr><th>Alimento</th><th>g</th><th>kcal</th><th>P</th><th>C</th><th>G</th><th></th></tr></thead><tbody>
        ${items.map((it, i) => html`<tr key=${i}><td className="min-w-[8rem]">${it.name}</td><td><input className="inp sm" type="number" inputMode="decimal" value=${it.g} onChange=${e => setItem(i, { g: +e.target.value })} /></td><td>${it.kcal}</td><td>${r0(it.p)}</td><td>${r0(it.c)}</td><td>${r0(it.f)}</td><td><button className="icon-btn" aria-label="Remover" onClick=${() => setDraft(Object.assign({}, draft, { items: items.filter((x, j) => j !== i), giLocked: null, plateLocked: null }))}><${I} n="Trash2" s=${16} /></button></td></tr>`)}
        <tr className="font-bold"><td>Total</td><td></td><td>${r0(tot.kcal)}</td><td>${r0(tot.p)}</td><td>${r0(tot.c)}</td><td>${r0(tot.f)}</td><td></td></tr>
      </tbody></table></div>
      <${FoodPicker} onAdd=${it => setDraft(Object.assign({}, draft, { items: items.concat(it), giLocked: null, plateLocked: null }))} />
      <div className="grid sm:grid-cols-2 gap-3 mt-4">
        <div className="panel"><div className="flex items-center justify-between"><b>Impacto glicêmico</b><${GiBadge} gi=${gi} /></div><p className="text-sm mt-2">${draft.tip || M.tipFor({ p: tot.p, gi, plate: pl })}</p>${(draft.warnings || []).length ? html`<p className="bad-t text-sm mt-2">Atenção: ${draft.warnings.join(', ')}</p>` : null}</div>
        <${PlateCheck} pl=${pl} verdict=${verdict} />
      </div>
      <div className="flex gap-2 mt-4 flex-wrap"><${Btn} onClick=${() => onSave(Object.assign({}, draft, { gi, plate: pl }))} disabled=${!items.length}><${I} n="Check" s=${18} />${draft.editId ? 'Salvar alterações' : 'Salvar no diário'}</${Btn}><${Btn} kind="ghost" onClick=${onCancel}>Cancelar</${Btn}></div>
    </div>`;
  }
  function PlateCheck({ pl, verdict }) {
    const segs = [['Vegetais', pl.veg, 50, 'var(--sup)'], ['Proteína', pl.prot, 25, 'var(--pri)'], ['Carboidrato', pl.carb, 25, 'var(--warn)']];
    return html`<div className="panel"><div className="flex items-center justify-between"><b>Método do prato</b><span className=${'badge ' + (verdict.ok ? 'gi-b' : 'gi-m')}>${verdict.ok ? 'Bateu' : 'Ajustar'}</span></div>
      <div className="flex items-center gap-4 mt-2">
        <svg viewBox="0 0 42 42" width="76" height="76" aria-hidden="true">${(() => { let acc = 0; const tot = Math.max(1, pl.veg + pl.prot + pl.carb + pl.outros); return [[pl.veg, 'var(--sup)'], [pl.prot, 'var(--pri)'], [pl.carb, 'var(--warn)'], [pl.outros, 'var(--ink2)']].map(([v, c], i) => { const len = v / tot * 100; const el = html`<circle key=${i} cx="21" cy="21" r="15.9" fill="none" stroke=${c} strokeWidth="7" strokeDasharray=${len + ' ' + (100 - len)} strokeDashoffset=${25 - acc} />`; acc += len; return el; }); })()}</svg>
        <div className="flex-1 text-sm space-y-1">${segs.map(([l, v, goal, c]) => html`<div key=${l} className="flex justify-between"><span className="leg"><i style=${{ background: c }}></i>${l}</span><span><b>${v}%</b> <span className="muted">/ ${goal}%</span></span></div>`)}</div>
      </div><p className="text-sm mt-2">${verdict.text}</p></div>`;
  }
  function FoodPicker({ onAdd }) {
    const [q, setQ] = useState('');
    const [sel, setSel] = useState(null);
    const [unit, setUnit] = useState(null);
    const [qty, setQty] = useState(1);
    const res = q.length >= 2 ? D.FOODS.filter(f => M.norm(f.name).includes(M.norm(q))).slice(0, 8) : [];
    const portions = sel ? D.portionsFor(sel) : [];
    const isDrink = sel && sel.group === 'bebida';
    const grams = !sel ? 0 : unit ? (+qty || 0) * unit.g : (+qty || 0);
    const pick = f => { setSel(f); setQ(''); const ps = D.portionsFor(f); setUnit(ps[0] || null); setQty(ps[0] ? 1 : 100); };
    // frase livre ("copo de leite com café e 1 colher de açúcar"): calcula e adiciona tudo
    const [busy, setBusy] = useState(false);
    const phrase = !sel && q.trim().length >= 3 && (/\s/.test(q.trim()) || !res.length);
    const calc = async () => {
      const txt = q.trim(); if (!txt) return;
      let items = [];
      if (AI.ready && Store.S.settings.ai) {
        setBusy(true);
        try { items = (await AI.parseText(txt, Store.S.profile)).items; } catch (e) { items = []; }
        setBusy(false);
      }
      if (!items.length) { const r = M.parseText(txt); items = r.items; if (r.unknown.length) toast('Não reconheci: ' + r.unknown.join(', ') + '. Busque esse item pelo nome.', 'warn'); }
      if (!items.length) { toast('Não consegui calcular. Tente pelo nome, ex.: "leite".', 'warn'); return; }
      onAdd(items); setQ(''); toast(items.length + (items.length === 1 ? ' item adicionado.' : ' itens adicionados.'));
    };
    return html`<div className="mt-3 panel"><b className="text-sm">Adicionar comida ou bebida</b>
      <div className="relative mt-2"><input className="inp" enterKeyHint="go" placeholder="Busque (arroz, café…) ou escreva: copo de leite com café" value=${sel ? sel.name : q} onChange=${e => { setSel(null); setQ(e.target.value); }} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); if (res.length && !/\s/.test(q.trim())) pick(res[0]); else calc(); } }} />
        ${!sel && res.length ? html`<ul className="drop">${res.map(f => html`<li key=${f.id}><button type="button" onClick=${() => pick(f)}>${f.name} <span className="muted">${f.kcal} kcal/100 ${f.group === 'bebida' ? 'ml' : 'g'}</span></button></li>`)}</ul>` : null}</div>
      ${phrase ? html`<${Btn} kind="soft" className="mt-2 w-full" onClick=${calc} disabled=${busy}>${busy ? html`<span className="spin"></span>` : html`<${I} n="Plus" s=${16} />`}Calcular e adicionar: “${q.trim().slice(0, 40)}”</${Btn}>` : null}
      ${sel ? html`<div className="mt-2 space-y-2">
        <div className="flex flex-wrap gap-2">${portions.map(pt => html`<${Chip} key=${pt.label} on=${unit && unit.label === pt.label} onClick=${() => { setUnit(pt); setQty(1); }}>${pt.label}</${Chip}>`)}<${Chip} on=${!unit} onClick=${() => { setUnit(null); setQty(100); }}>${isDrink ? 'ml' : 'gramas'}</${Chip}></div>
        <div className="flex gap-2 items-center flex-wrap"><div className="qty"><button type="button" aria-label="Menos" onClick=${() => setQty(x => Math.max(unit ? 0.5 : 10, (+x || 0) - (unit ? 0.5 : 10)))}><${I} n="Minus" s=${16} /></button><input type="number" inputMode="decimal" value=${qty} onChange=${e => setQty(e.target.value)} aria-label="Quantidade" /><button type="button" aria-label="Mais" onClick=${() => setQty(x => (+x || 0) + (unit ? 0.5 : 10))}><${I} n="Plus" s=${16} /></button></div>
          <span className="muted text-sm">${unit ? unit.label + ' = ' + r0(grams) + (isDrink ? ' ml' : ' g') : ''} · ${r0(sel.kcal * grams / 100)} kcal · P ${r0(sel.p * grams / 100)} g</span>
          <${Btn} kind="soft" disabled=${!grams} onClick=${() => { onAdd(M.foodMacro(sel, grams)); setSel(null); }}><${I} n="Plus" s=${16} />Adicionar</${Btn}></div></div>` : null}
    </div>`;
  }
  const slotName = () => { const h = new Date().getHours(); return h < 10 ? 'Café da manhã' : h < 15 ? 'Almoço' : h < 18 ? 'Lanche' : h < 22 ? 'Jantar' : 'Ceia'; };
  // alimentos que a pessoa mais registra nos últimos 30 dias (1 toque para adicionar)
  function frequentFoods() {
    const all = Store.allDays(), cnt = {}, last = {};
    Object.keys(all).sort().slice(-30).forEach(k => (all[k].meals || []).forEach(ml => (ml.items || []).forEach(it => { cnt[it.name] = (cnt[it.name] || 0) + 1; last[it.name] = it; })));
    return Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 10).map(n => last[n]);
  }
  function TextLog({ onDraft }) {
    const S = useStore();
    const [t, setT] = useState('');
    const [busy, setBusy] = useState(false);
    const go = async () => {
      if (!t.trim()) return;
      if (AI.ready && S.settings.ai) {
        setBusy(true);
        try { const r = await AI.parseText(t, S.profile); onDraft({ name: r.name, items: r.items, tip: r.tip, warnings: r.warnings, source: 'texto-ia' }); setT(''); }
        catch (e) { const msg = AI.errText(e); if (msg) toast(msg + ' Usei o leitor offline.', 'warn'); offline(); }
        finally { setBusy(false); }
      } else offline();
    };
    const offline = () => { const r = M.parseText(t); if (r.unknown.length) toast('Não reconheci: ' + r.unknown.join(', ') + '. Adicione pela busca.', 'warn'); onDraft({ name: slotName(), items: r.items, source: 'texto' }); setT(''); };
    const freq = frequentFoods();
    return html`<div className="mt-4 quick"><b className="h3">O que você comeu ou bebeu?</b>
      <div className="flex gap-2 flex-wrap mt-2"><textarea className="inp flex-1 min-w-[14rem]" rows="2" enterKeyHint="go" placeholder="Escreva do seu jeito: 2 ovos, 1 pão e café com leite" value=${t} onChange=${e => setT(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } }}></textarea>
      <${Btn} kind="hot" onClick=${go} disabled=${busy || !t.trim()}>${busy ? html`<span className="spin"></span>` : html`<${I} n="Plus" s=${16} />`}Adicionar</${Btn}></div>
      ${freq.length ? html`<div className="mt-3"><span className="lbl">Mais registrados (1 toque)</span><div className="flex flex-wrap gap-2">${freq.map(it => html`<${Chip} key=${it.name} onClick=${() => onDraft({ name: slotName(), items: [Object.assign({}, it)], source: 'rapido' })}>${it.name.replace(/\s*\(.*\)/, '')} · ${it.g}${/bebida/.test(it.group || '') ? ' ml' : ' g'}</${Chip}>`)}</div></div>` : null}
      <p className="text-xs muted mt-2">Depois de adicionar, dá para mudar as gramas, tirar ou incluir itens antes de salvar.</p></div>`;
  }

  function Diary({ params, go }) {
    const S = useStore();
    const p = S.profile, m = metrics(p);
    const [k, setK] = useState(dkey());
    const day = Store.day(k);
    const tot = M.sum(day.meals);
    const [draft, setDraft] = useState(null);
    const [busy, setBusy] = useState(false);
    const [stream, setStream] = useState('');
    const [preview, setPreview] = useState(null);
    const camRef = useRef(null), galRef = useRef(null);
    const ctlRef = useRef(null);
    useEffect(() => { if (params && params.scan && camRef.current) { /* aguarda o toque do usuário */ } }, []);

    async function onFile(file) {
      if (!file) return;
      let shr;
      try { shr = await M.shrink(file, 1200, 0.8); } catch (e) { toast('Não consegui ler essa imagem.', 'bad'); return; }
      const thumb = await M.shrink(file, 420, 0.7);
      setPreview(thumb.dataUrl);
      const photoId = 'meal-' + M.uid();
      await Photos.put(photoId, thumb.dataUrl).catch(() => { });
      const aiOn = AI.ready && AI.images && S.settings.ai;
      if (aiOn && await photoConsent()) {
        setBusy(true); setStream('');
        ctlRef.current = new AbortController();
        try {
          const r = await AI.analyzePhoto(shr.blob, p, ({ text }) => setStream(text));
          if (!r.items.length) { toast(r.tip || 'Nenhum alimento identificado.', 'bad'); setDraft({ name: 'Refeição', items: [], photoId, source: 'foto' }); }
          else setDraft({ name: r.items.slice(0, 3).map(x => x.name.split(' ')[0]).join(', '), items: r.items, giLocked: r.gi, plateLocked: r.plate, tip: r.tip, warnings: r.warnings, photoId, source: 'foto-ia' });
        } catch (e) {
          const t = AI.errText(e); if (t) toast(t, 'bad');
          setDraft({ name: 'Refeição da foto', items: [], photoId, source: 'foto' });
        } finally { setBusy(false); }
      } else {
        toast(aiOn ? 'Foto não enviada: monte o prato pela busca abaixo.' : 'Claude indisponível nesta visualização: monte o prato pela busca abaixo.', 'warn');
        setDraft({ name: 'Refeição da foto', items: [], photoId, source: 'foto' });
      }
    }
    function save(d) {
      const meal = M.buildMeal(d.items, { name: d.name || 'Refeição', gi: d.gi, plate: d.plate, tip: d.tip, photoId: d.photoId, source: d.source });
      if (d.editId) {
        Object.assign(meal, { id: d.editId, time: d.time || meal.time });
        Store.setDay(k, x => Object.assign({}, x, { meals: x.meals.map(o => o.id === d.editId ? meal : o) }));
        setDraft(null); setPreview(null); toast('Refeição atualizada.'); return;
      }
      Store.setDay(k, x => Object.assign({}, x, { meals: x.meals.concat(meal) }));
      setDraft(null); setPreview(null); toast('Refeição salva.');
    }
    const edit = ml => { setPreview(null); setDraft({ editId: ml.id, time: ml.time, name: ml.name, items: (ml.items || []).map(x => Object.assign({}, x)), photoId: ml.photoId, source: ml.source }); setTimeout(() => { const el = document.querySelector('.scan'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50); };
    const favAdd = f => { Store.setDay(k, x => Object.assign({}, x, { meals: x.meals.concat(M.buildMeal(f.items, { name: f.name, source: 'favorito' })) })); toast(f.name + ' registrado.'); };
    const favs = S.favs.filter(f => !f.deleted);
    const isFav = ml => favs.some(f => f.name === ml.name && f.kcal === ml.kcal);
    const toggleFav = ml => {
      if (isFav(ml)) Store.set('favs', S.favs.map(f => !f.deleted && f.name === ml.name && f.kcal === ml.kcal ? { id: f.id, deleted: true } : f));
      else { Store.set('favs', S.favs.concat({ id: M.uid(), name: ml.name, items: ml.items, kcal: ml.kcal, p: ml.p })); toast('Salvo nos favoritos.'); }
    };
    return html`<div>
      <${Title} right=${html`<div className="flex items-center gap-1"><button className="icon-btn" aria-label="Dia anterior" onClick=${() => setK(M.addDays(k, -1))}><${I} n="ChevronLeft" /></button><input type="date" className="inp w-auto" value=${k} max=${dkey()} onChange=${e => e.target.value && setK(e.target.value)} /><button className="icon-btn" aria-label="Próximo dia" disabled=${k >= dkey()} onClick=${() => setK(M.addDays(k, 1))}><${I} n="ChevronRight" /></button></div>`}>Diário</${Title}>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <${Card} className="scan">
            <h2 className="h2">Registrar refeição</h2>
            <p className="muted text-sm mt-1">${AI.ready && AI.images && S.settings.ai ? 'Tire uma foto: o Claude estima calorias, proteína e o impacto na glicemia.' : 'Escreva o que comeu ou monte o prato pela busca. O app faz as contas.'} São estimativas, não orientação médica.</p>
            <${Btn} kind="hot" className="w-full mt-3" onClick=${() => camRef.current.click()} disabled=${busy}><${I} n="Camera" s=${18} />Tirar foto do prato</${Btn}>
            <div className="grid grid-cols-2 gap-2 mt-2"><${Btn} kind="ghost" onClick=${() => galRef.current.click()} disabled=${busy}><${I} n="Image" s=${18} />Galeria</${Btn}><${Btn} kind="ghost" onClick=${() => setDraft({ name: slotName(), items: [], source: 'manual' })} disabled=${busy}><${I} n="Plus" s=${18} />Manual</${Btn}></div>
            <input ref=${camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange=${e => { onFile(e.target.files[0]); e.target.value = ''; }} />
            <input ref=${galRef} type="file" accept="image/*" className="hidden" onChange=${e => { onFile(e.target.files[0]); e.target.value = ''; }} />
            ${!draft && !busy ? html`<${TextLog} onDraft=${d => setDraft(d)} />` : null}
            ${preview || busy ? html`<div className="flex gap-4 mt-4 items-start flex-wrap">${preview ? html`<img src=${preview} alt="Prato" className="w-40 h-40 object-cover rounded-xl" />` : null}${busy ? html`<div className="flex-1 min-w-[12rem]"><p className="font-semibold flex items-center gap-2"><span className="spin"></span>Analisando o prato…</p><p className="muted text-sm mt-1">${stream ? 'Recebendo ' + stream.length + ' caracteres da análise' : 'Pode levar de 10 a 40 segundos.'}</p></div>` : null}</div>` : null}
            ${draft && !busy ? html`<div className="mt-4"><${MealEditor} draft=${draft} setDraft=${setDraft} onSave=${save} onCancel=${() => { setDraft(null); setPreview(null); }} /></div>` : null}
          </${Card}>
          <${Card}>
            <div className="flex items-center justify-between flex-wrap gap-2"><h2 className="h2">Refeições de ${k === dkey() ? 'hoje' : fmtD(k)}</h2><b>${r0(tot.kcal)} / ${m.kcal} kcal · ${r0(tot.p)} / ${m.protein} g prot.</b></div>
            <${Bar} value=${tot.kcal} max=${m.kcal} />
            ${day.meals.length ? html`<ul className="mt-3 space-y-3">${day.meals.map(ml => html`<li key=${ml.id} className="meal">
              ${ml.photoId ? html`<${PhotoThumb} id=${ml.photoId} className="w-16 h-16 rounded-lg" />` : html`<div className="w-16 h-16 rounded-lg ph"><${I} n="Utensils" /></div>`}
              <div className="flex-1 min-w-0"><div className="flex items-center gap-2 flex-wrap"><b className="truncate">${ml.name}</b><${GiBadge} gi=${ml.gi} /></div>
                <p className="text-sm muted">${ml.time || ''} · ${ml.kcal} kcal · P ${r0(ml.p)} g · C ${r0(ml.c)} g · G ${r0(ml.f)} g</p>
                <p className="text-sm mt-1">${ml.tip}</p></div>
              <div className="flex flex-col gap-1"><button className="icon-btn" aria-label="Editar" onClick=${() => edit(ml)}><${I} n="Pencil" s=${18} /></button><button className=${'icon-btn ' + (isFav(ml) ? 'text-pri' : '')} aria-label="Favoritar" onClick=${() => toggleFav(ml)}><${I} n="Star" s=${18} /></button><button className="icon-btn" aria-label="Apagar" onClick=${async () => { if (await ask('Apagar "' + ml.name + '" deste dia?', 'Apagar')) { Store.setDay(k, x => Object.assign({}, x, { meals: x.meals.filter(y => y.id !== ml.id), deleted: (x.deleted || []).concat(ml.id) })); if (ml.photoId) Photos.del(ml.photoId); } }}><${I} n="Trash2" s=${18} /></button></div>
            </li>`)}</ul>` : html`<p className="empty">Nenhuma refeição registrada neste dia.</p>`}
          </${Card}>
        </div>
        <div className="stack">
          ${k === dkey() ? html`<${Fold} icon="Sparkles" title="O que comer agora" sub="Sugestão que cabe no seu dia"><${Recommend} k=${k} /></${Fold}>` : null}
          <${Fold} icon="Star" title="Favoritos" sub="Registre de novo com um toque">
            ${favs.length ? html`<ul className="mt-2 space-y-2">${favs.map(f => html`<li key=${f.id} className="flex items-center gap-2"><button className="fav flex-1" onClick=${() => favAdd(f)}><span className="truncate">${f.name}</span><span className="muted text-sm">${f.kcal} kcal</span></button><button className="icon-btn" aria-label="Tirar dos favoritos" onClick=${() => Store.set('favs', S.favs.map(x => x.id === f.id ? { id: x.id, deleted: true } : x))}><${I} n="X" s=${16} /></button></li>`)}</ul>` : html`<p className="muted mt-2 text-sm">Toque na estrela de uma refeição para salvar e registrar de novo com 1 toque.</p>`}
          </${Fold}>
          <${Fold} icon="Droplet" title="Água" sub=${r1(day.water / 1000) + ' de ' + m.waterL + ' L'}>
            <${Bar} value=${day.water} max=${m.waterMl} color="var(--water)" />
            <div className="grid grid-cols-3 gap-2 mt-3">${[200, 300, 500].map(ml => html`<${Btn} key=${ml} kind="soft" onClick=${() => Store.setDay(k, d => Object.assign({}, d, { water: d.water + ml }))}>+${ml}</${Btn}>`)}</div>
            <${Btn} kind="ghost" className="mt-2 w-full" onClick=${() => Store.setDay(k, d => Object.assign({}, d, { water: Math.max(0, d.water - 200) }))}>−200 ml</${Btn}>
          </${Fold}>
          ${S.menu && M.mondayOf(k) === S.menu.weekStart ? html`<${Fold} icon="CalendarDays" title="Do cardápio de hoje">${(() => { const di = (new Date(k + 'T12:00').getDay() + 6) % 7; const meals = S.menu.days[di] || []; return html`<ul className="mt-2 space-y-2">${meals.map(ml => html`<li key=${ml.id}><button className="fav w-full" onClick=${() => { Store.setDay(k, x => Object.assign({}, x, { meals: x.meals.concat(M.buildMeal(ml.items, { name: ml.name, source: 'cardapio' })) })); toast('Registrado: ' + ml.name); }}><span className="truncate"><span className="muted">${ml.slotLabel}:</span> ${ml.name}</span><span className="muted text-sm">${ml.kcal}</span></button></li>`)}</ul>`; })()}</${Fold}>` : null}
        </div>
      </div></div>`;
  }

  // =====================================================================
  // CARDÁPIO
  // =====================================================================
  function Menu() {
    const S = useStore();
    const p = S.profile, m = metrics(p);
    const menu = S.menu;
    const todayIdx = (new Date().getDay() + 6) % 7;
    const [di, setDi] = useState(todayIdx);
    const [shop, setShop] = useState(false);
    const [busy, setBusy] = useState(false);
    const [prog, setProg] = useState(0);
    const genOffline = () => { Store.set('menu', M.generateMenu(p)); Store.set('shop', { checked: {}, extra: S.shop.extra || [] }); toast('Cardápio da semana gerado.'); };
    const genAI = async () => {
      if (menu && !(await ask('Gerar um cardápio novo com o Claude substitui o atual. Continuar?', 'Gerar'))) return;
      setBusy(true); setProg(0);
      try { const mn = await AI.menu(p, ({ text }) => setProg(text.length)); Store.set('menu', mn); Store.set('shop', { checked: {}, extra: S.shop.extra || [] }); toast('Cardápio personalizado pelo Claude.'); }
      catch (e) { const t = e && e.code === 'invalid_json' ? 'O cardápio do Claude saiu fora da meta ou com algo que você não come.' : AI.errText(e); if (t) toast(t + ' Seu cardápio atual foi mantido.', 'warn'); if (!menu) genOffline(); }
      finally { setBusy(false); }
    };
    const dayTot = menu ? M.sum(menu.days[di] || []) : null;
    const groups = useMemo(() => menu ? M.shoppingList(menu) : {}, [menu]);
    const stale = menu && (menu.sig ? menu.sig !== M.dietSig(p) : ((p.diet && p.diet !== 'equilibrada') || p.vegetarian));
    return html`<div>
      ${stale ? html`<div className="warn-box mb-4 flex items-center justify-between gap-2 flex-wrap"><span>Você mudou a dieta ou o que come. Este cardápio é do jeito antigo.</span><${Btn} kind="hot" onClick=${genOffline}><${I} n="RefreshCw" s=${16} />Refazer cardápio</${Btn}></div>` : null}
      <${Title} sub=${m.kcal + ' kcal e ' + m.protein + ' g de proteína por dia'} right=${html`<div className="flex gap-2 flex-wrap">${menu ? html`<${Btn} kind="soft" onClick=${() => setShop(true)}><${I} n="ShoppingCart" s=${18} />Lista de compras</${Btn}>` : null}</div>`}>Cardápio da semana</${Title}>
      <div className="mb-4"><${Fold} key=${menu ? 'has' : 'none'} icon="RefreshCw" title=${menu ? 'Gerar outro cardápio' : 'Criar meu cardápio'} sub="Respeita o que você come e não come" open=${!menu || undefined}>
        <div className="flex gap-2 flex-wrap items-center">
          ${AI.ready && S.settings.ai ? html`<${Btn} onClick=${genAI} disabled=${busy}><${I} n="Sparkles" s=${18} />${busy ? 'Montando…' : menu ? 'Novo cardápio com o Claude' : 'Gerar com o Claude'}</${Btn}>` : null}
          <${Btn} kind=${AI.ready && S.settings.ai ? 'soft' : 'pri'} onClick=${async () => { if (!menu || await ask('Gerar um cardápio novo substitui o atual. Continuar?', 'Gerar')) genOffline(); }} disabled=${busy}><${I} n="RefreshCw" s=${18} />${menu ? 'Novo cardápio (offline)' : 'Gerar cardápio'}</${Btn}>
          ${busy ? html`<span className="muted text-sm flex items-center gap-2"><span className="spin"></span>${prog ? prog + ' caracteres recebidos' : 'O Claude está pensando (até 1 min)…'}</span>` : null}
        </div>
        ${menu ? html`<p className="muted text-sm mt-2">Gerado ${menu.by === 'claude' ? 'pelo Claude' : 'pelo motor offline'} em ${new Date(menu.createdAt).toLocaleDateString('pt-BR')} · ${(p.restrictions || []).length ? 'sem: ' + p.restrictions.join(', ') : 'sem restrições cadastradas'}</p>` : null}
      </${Fold}></div>
      ${menu ? html`
        <div className="tabs mb-4">${WD.map((_, i) => { const lbl = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'][i]; return html`<button key=${i} className=${di === i ? 'on' : ''} onClick=${() => setDi(i)}>${lbl}${i === todayIdx ? ' •' : ''}</button>`; })}</div>
        <div className="flex items-center gap-3 mb-3 flex-wrap"><b>${r0(dayTot.kcal)} kcal</b><span className="muted">P ${r0(dayTot.p)} g · C ${r0(dayTot.c)} g · G ${r0(dayTot.f)} g</span></div>
        <div className="grid gap-4 md:grid-cols-2">${(menu.days[di] || []).map((ml, mi) => html`<${Card} key=${ml.id}>
          <div className="flex items-start justify-between gap-2"><div><span className="eyebrow">${ml.slotLabel}</span><h3 className="h3 mt-1">${ml.name}</h3></div><${GiBadge} gi=${ml.gi} /></div>
          <ul className="mt-2 text-sm space-y-1">${ml.items.map((it, i) => html`<li key=${i} className="flex justify-between gap-2"><span>${it.name}</span><span className="muted whitespace-nowrap">${it.g} g</span></li>`)}</ul>
          <p className="text-sm mt-2 font-semibold">${ml.kcal} kcal · P ${r0(ml.p)} g · C ${r0(ml.c)} g · G ${r0(ml.f)} g</p>
          <div className="flex gap-2 mt-3 flex-wrap"><${Btn} kind="soft" onClick=${() => { Store.set('menu', M.swapMeal(menu, di, mi, p)); toast('Prato trocado por um equivalente.'); }}><${I} n="Repeat" s=${16} />Trocar este prato</${Btn}><${Btn} kind="ghost" onClick=${() => { Store.setDay(dkey(), x => Object.assign({}, x, { meals: x.meals.concat(M.buildMeal(ml.items, { name: ml.name, source: 'cardapio' })) })); toast('Registrado no diário de hoje.'); }}><${I} n="Check" s=${16} />Comi hoje</${Btn}></div>
        </${Card}>`)}</div>` : html`<${Card}><p className="empty">Gere o cardápio para ver a semana completa com café, almoço, lanche e jantar.</p></${Card}>`}
      <${Modal} open=${shop} onClose=${() => setShop(false)} title="Lista de compras da semana" wide>
        <${ShopList} groups=${groups} />
      </${Modal}>
    </div>`;
  }
  function ShopList({ groups }) {
    const S = useStore();
    const checked = S.shop.checked || {};
    const [extra, setExtra] = useState('');
    const toggle = n => Store.set('shop', Object.assign({}, S.shop, { checked: Object.assign({}, checked, { [n]: !checked[n] }) }));
    const all = Object.values(groups).flat();
    const done = all.filter(x => checked[x.name]).length + (S.shop.extra || []).filter(x => checked['+' + x]).length;
    const total = all.length + (S.shop.extra || []).length;
    const copy = async () => {
      const txt = Object.entries(groups).map(([g, l]) => g + '\n' + l.map(x => (checked[x.name] ? '[x] ' : '[ ] ') + x.name + ' — ' + x.qty).join('\n')).join('\n\n') + ((S.shop.extra || []).length ? '\n\nExtras\n' + S.shop.extra.map(x => '[ ] ' + x).join('\n') : '');
      try { await navigator.clipboard.writeText(txt); toast('Lista copiada.'); } catch (e) { toast('Não consegui copiar.', 'bad'); }
    };
    return html`<div>
      <div className="flex items-center justify-between gap-2 mb-3 flex-wrap"><span className="muted">${done} de ${total} itens no carrinho</span><div className="flex gap-2"><${Btn} kind="soft" onClick=${copy}><${I} n="Copy" s=${16} />Copiar</${Btn}><${Btn} kind="ghost" onClick=${() => Store.set('shop', Object.assign({}, S.shop, { checked: {} }))}>Desmarcar tudo</${Btn}></div></div>
      <${Bar} value=${done} max=${total || 1} color="var(--sup)" />
      <div className="grid md:grid-cols-2 gap-4 mt-4">${Object.entries(groups).map(([g, l]) => html`<div key=${g}><h3 className="h3 mb-2">${g}</h3><ul className="space-y-1">${l.map(x => html`<li key=${x.name}><label className=${'check ' + (checked[x.name] ? 'done' : '')}><input type="checkbox" checked=${!!checked[x.name]} onChange=${() => toggle(x.name)} /><span className="flex-1">${x.name}</span><span className="muted text-sm">${x.qty}</span></label></li>`)}</ul></div>`)}
        <div><h3 className="h3 mb-2">Extras</h3><ul className="space-y-1">${(S.shop.extra || []).map(x => html`<li key=${x}><label className=${'check ' + (checked['+' + x] ? 'done' : '')}><input type="checkbox" checked=${!!checked['+' + x]} onChange=${() => toggle('+' + x)} /><span className="flex-1">${x}</span><button className="icon-btn" aria-label="Remover" onClick=${e => { e.preventDefault(); Store.set('shop', Object.assign({}, S.shop, { extra: S.shop.extra.filter(y => y !== x) })); }}><${I} n="X" s=${14} /></button></label></li>`)}</ul>
          <form className="flex gap-2 mt-2" onSubmit=${e => { e.preventDefault(); const v = extra.trim(); if (v && !(S.shop.extra || []).includes(v)) Store.set('shop', Object.assign({}, S.shop, { extra: (S.shop.extra || []).concat(v) })); setExtra(''); }}><input className="inp" placeholder="Adicionar item" value=${extra} onChange=${e => setExtra(e.target.value)} /><${Btn} kind="soft" type="submit"><${I} n="Plus" s=${16} /></${Btn}></form></div>
      </div></div>`;
  }

  // =====================================================================
  // TREINO
  // =====================================================================
  function Workout({ params }) {
    const S = useStore();
    const p = S.profile;
    const plan = S.plan;
    const k = dkey();
    const day = Store.day(k);
    const [busy, setBusy] = useState(false);
    const [view, setView] = useState(day.workout && !day.workout.done ? 'live' : 'plan');
    const [pick, setPick] = useState(null);
    const [guide, setGuide] = useState(null);
    useEffect(() => { if (!plan) Store.set('plan', M.makePlan(p)); }, []);
    useEffect(() => { if (params && params.start && plan) startToday(); }, [plan ? 1 : 0]);
    if (!plan) return html`<p className="empty">Montando seu treino…</p>`;
    const sched = M.scheduleMap(p, plan);
    const ph = M.phase(plan);
    const wd = new Date().getDay();
    async function startDay(idx) {
      if (day.workout && day.workout.done && !(await ask('Você já concluiu o treino de hoje (' + day.workout.name + '). Começar outro substitui esse registro e as cargas anotadas. Continuar?', 'Substituir'))) return;
      if (day.workout && !day.workout.done) {
        if (day.workout.planIdx === idx) { setView('live'); return; }
        if (!(await ask('Você tem um treino em andamento hoje (' + day.workout.name + '). Trocar por outro apaga as séries anotadas. Continuar?', 'Trocar treino'))) { setView('live'); return; }
      }
      const d = plan.days[idx];
      const w = { name: d.name, planIdx: idx, startedAt: Date.now(), done: false, light: !!ph.light, load: ph.load, cardioMin: 0, exercises: d.exercises.map(e => { const sets = Math.max(1, e.sets + ph.setsAdd); const sug = M.suggestLoad(e.exId, M.repsFor(e.reps, ph, e.exId), k); const st = sug ? null : M.startLoad(e.exId, p); return { exId: e.exId, rest: e.rest, reps: M.repsFor(e.reps, ph, e.exId), sets: Array.from({ length: sets }, () => ({ kg: sug ? r1(sug.next * ph.load) : st && st.kg ? r1(st.kg * ph.load) : '', reps: '', done: false })) }; }) };
      Store.setDay(k, x => Object.assign({}, x, { workout: w }));
      setView('live');
    }
    function startToday() {
      if (day.workout && !day.workout.done) { setView('live'); return; }
      if (day.workout && day.workout.done) { toast('Treino de hoje já concluído. Para fazer outro, toque em Iniciar num dos treinos.'); return; }
      const idx = sched[wd];
      if (idx >= 0) startDay(idx); else setPick(true);
    }
    const adapt = async () => {
      setBusy(true);
      try { const np = await AI.adaptPlan(p, plan); Store.set('plan', np); toast('Treino adaptado pelo Claude.'); }
      catch (e) { const t = AI.errText(e); if (t) toast(t, 'bad'); }
      finally { setBusy(false); }
    };
    if (view === 'live' && day.workout) return html`<${LiveWorkout} k=${k} onExit=${() => setView('plan')} />`;
    const sortedDays = (p.gymDays || []).slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    return html`<div>
      <${Title} sub=${plan.split + ' · ' + sortedDays.map(d => WD[d]).join(', ') + ' · ' + p.workoutMin + ' min'}>Treinar</${Title}>
      <${Card} className="hero mb-4">
        <p className="text-sm font-bold muted">${day.workout?.done ? 'Feito hoje' : sched[wd] >= 0 ? 'Treino de hoje' : 'Hoje é descanso'}</p>
        <p className="big font-extrabold mt-1">${day.workout ? day.workout.name : sched[wd] >= 0 ? plan.days[sched[wd]].name : 'Respire e recupere'}</p>
        <p className="muted text-sm mt-1">${sched[wd] >= 0 ? plan.days[sched[wd]].exercises.length + ' exercícios com passo a passo' : 'Se quiser se mexer, escolha um treino.'}</p>
        <${Btn} kind="hot" className="w-full mt-4" onClick=${startToday}><${I} n="Play" s=${18} />${day.workout && !day.workout.done ? 'Continuar treino' : 'Treinar agora'}</${Btn}>
      </${Card}>
      <h2 className="sec">Sua semana</h2>
      <div className="stack">${plan.days.map((d, i) => { const wds = Object.entries(sched).filter(([, v]) => v === i).map(([w]) => WD[w]); return html`<${Fold} key=${i} icon="CalendarDays" title=${d.name} sub=${(wds.join(', ') || 'Extra') + ' · ' + d.exercises.length + ' exercícios'}>
        <ul className="text-sm divide">${d.exercises.map((e, j) => { const ex = D.EXERCISES[e.exId]; const sug = M.suggestLoad(e.exId, M.repsFor(e.reps, ph, e.exId), M.addDays(k, 1)); return html`<li key=${j} className="py-2 flex justify-between items-center gap-2"><button className="link py-2" onClick=${() => setGuide(e.exId)}>${ex.name}</button><span className="muted">${Math.max(1, e.sets + ph.setsAdd)}×${M.repsFor(e.reps, ph, e.exId)} · ${sug ? sug.next + ' kg' : (M.startLoad(e.exId, p) || {}).label || '—'}</span></li>`; })}</ul>
        <${Btn} kind="soft" className="w-full mt-3" onClick=${() => startDay(i)}><${I} n="Play" s=${16} />Iniciar este treino</${Btn}>
      </${Fold}>`; })}</div>
      ${sortedDays.length > plan.days.length ? html`<p className="muted mt-3 text-sm">Dias além da divisão (${sortedDays.slice(plan.days.length).map(d => WD[d]).join(', ')}): caminhada ou bike leve de ${Math.min(30, (p.cardioMin || 20) + 10)} min e alongamento.</p>` : null}
      <h2 className="sec mt-6">Extras</h2>
      <div className="stack">
        <${Fold} icon="TrendingUp" title="Caminhada na esteira 12-3-30" sub="Sem impacto, sobe aos poucos"><${Esteira1230} /></${Fold}>
        <${Fold} icon="Music" title="Música do treino" sub="Sua playlist do Spotify"><${MusicCard} /></${Fold}>
        <${Fold} icon="Dumbbell" title="Guia dos aparelhos" sub="Como fazer cada exercício"><${GuideLibrary} /></${Fold}>
        <${Fold} icon="RefreshCw" title=${'Seu plano · semana ' + ph.week + ' de 8'} sub=${ph.name}>
          <p className="muted text-sm">${ph.week <= 4 ? 'Faixas de repetição mais altas e progressão de carga quando bater o topo da faixa.' : ph.week <= 7 ? 'Repetições um pouco mais baixas, cargas mais pesadas.' : 'Semana leve: menos séries e cerca de 85% da carga para recuperar.'}</p>
          ${plan.notes ? html`<p className="panel text-sm mt-3"><b>${plan.by === 'claude' ? 'Ajustes do Claude' : 'Observação'}:</b> ${plan.notes}</p>` : null}
          <div className="flex gap-2 flex-wrap mt-3">${AI.ready && S.settings.ai ? html`<${Btn} kind="soft" onClick=${adapt} disabled=${busy}><${I} n="Sparkles" s=${16} />${busy ? 'Adaptando…' : 'Adaptar com o Claude'}</${Btn}>` : null}<${Btn} kind="ghost" onClick=${async () => { if (await ask('Remontar a divisão a partir dos seus dias de academia? O histórico de cargas continua salvo.', 'Remontar')) { Store.set('plan', M.makePlan(p)); toast('Divisão remontada.'); } }}><${I} n="RefreshCw" s=${16} />Remontar divisão</${Btn}></div>
        </${Fold}>
      </div>
      <${GuideModal} exId=${guide} onClose=${() => setGuide(null)} />
      <${Modal} open=${!!pick} onClose=${() => setPick(null)} title="Hoje não é dia de treino. Qual fazer?">
        <div className="space-y-2">${plan.days.map((d, i) => html`<button key=${i} className="fav w-full" onClick=${() => { setPick(null); startDay(i); }}><span>${d.name}</span><span className="muted text-sm">${d.exercises.length} exercícios</span></button>`)}</div>
      </${Modal}>
    </div>`;
  }

  function LiveWorkout({ k, onExit }) {
    const S = useStore();
    const p = S.profile;
    const day = Store.day(k);
    const w = day.workout;
    const rest = useCountdown();
    const cardio = useCountdown();
    const [cardioSet, setCardioSet] = useState(() => M.cardioFor(p, Store.S.plan));
    const [swap, setSwap] = useState(null);
    const [guide, setGuide] = useState(null);
    const [elapsed, setElapsed] = useState(0);
    useEffect(() => { const t = setInterval(() => setElapsed(Math.floor((Date.now() - w.startedAt) / 1000)), 1000); return () => clearInterval(t); }, [w.startedAt]);
    const upd = fn => Store.setDay(k, x => Object.assign({}, x, { workout: fn(x.workout) }));
    const setSet = (ei, si, patch) => upd(wk => Object.assign({}, wk, { exercises: wk.exercises.map((e, i) => i !== ei ? e : Object.assign({}, e, { sets: e.sets.map((s, j) => j !== si ? s : Object.assign({}, s, patch)) })) }));
    const toggleDone = (ei, si) => {
      const s = w.exercises[ei].sets[si];
      const ex = D.EXERCISES[w.exercises[ei].exId];
      const auto = s.reps === '';
      const reps = auto ? (+String(w.exercises[ei].reps).split('-')[0] || 8) : s.reps;
      setSet(ei, si, { done: !s.done, reps, repsAuto: auto && !s.done ? true : s.repsAuto && !auto ? false : s.repsAuto });
      if (!s.done) rest.start(w.exercises[ei].rest || (ex.type === 'c' ? 90 : 60));
    };
    const totalSets = w.exercises.reduce((a, e) => a + e.sets.length, 0);
    const doneSets = w.exercises.reduce((a, e) => a + e.sets.filter(s => s.done).length, 0);
    const vol = w.exercises.reduce((a, e) => a + e.sets.filter(s => s.done).reduce((b, s) => b + (+s.kg || 0) * (+s.reps || 0), 0), 0);
    const finish = async () => {
      if (doneSets < totalSets && !(await ask('Ainda faltam ' + (totalSets - doneSets) + ' séries. Finalizar mesmo assim?', 'Finalizar'))) return;
      upd(wk => Object.assign({}, wk, { done: true, finishedAt: Date.now(), durationMin: Math.round((Date.now() - wk.startedAt) / 60000) }));
      confetti(); toast('Treino concluído! Volume total: ' + r0(vol) + ' kg.');
      onExit();
    };
    const cancel = async () => { if (await ask('Descartar o treino de hoje? As cargas anotadas serão apagadas.', 'Descartar')) { Store.setDay(k, x => Object.assign({}, x, { workout: null })); onExit(); } };
    return html`<div className="pb-28">
      <${Title} sub=${mmss(elapsed) + ' de treino · ' + doneSets + '/' + totalSets + ' séries · ' + r0(vol) + ' kg de volume'} right=${html`<div className="flex gap-2"><${Btn} kind="ghost" onClick=${onExit}><${I} n="ChevronLeft" s=${16} />Plano</${Btn}><${Btn} kind="ghost" onClick=${cancel}><${I} n="Trash2" s=${16} /></${Btn}></div>`}>${w.name}</${Title}>
      <${Bar} value=${doneSets} max=${totalSets} color="var(--sup)" />
      <div className="mt-4"><${MusicCard} /></div>
      <div className="safety mt-4"><${I} n="AlertTriangle" s=${18} /><span>Aqueça 5 min na bike ou esteira e faça 1 série leve (metade da carga) no primeiro exercício. Solte o ar na hora da força e puxe na volta, nunca prenda a respiração. Beba água a cada 2 ou 3 exercícios.</span></div>
      <div className="space-y-4 mt-4">${w.exercises.map((e, ei) => {
      const ex = D.EXERCISES[e.exId] || { name: e.exId, alts: [], tip: '' };
      const sug = M.suggestLoad(e.exId, e.reps, k);
      const allDone = e.sets.every(s => s.done);
      return html`<${Card} key=${ei + e.exId} className=${allDone ? 'opacity-70' : ''}>
        <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="h3">${ei + 1}. ${ex.name}</h3><p className="muted text-sm">${e.sets.length}×${e.reps} · descanso ${e.rest || (ex.type === 'c' ? 90 : 60)}s · ${ex.group}</p></div>
          <div className="flex gap-1 flex-wrap justify-end"><${Btn} kind="soft" onClick=${() => setGuide(e.exId)} title="Como fazer"><${I} n="Play" s=${16} />Como fazer</${Btn}><${Btn} kind="ghost" onClick=${() => setSwap(ei)} title="Substituir exercício"><${I} n="Repeat" s=${16} />Trocar</${Btn}></div></div>
        ${sug ? html`<p className=${'text-sm mt-2 ' + (sug.up ? 'ok-t font-semibold' : 'muted')}>Último treino (${fmtD(sug.last.date)}): ${sug.last.sets.filter(s => s.done).map(s => s.kg + 'kg×' + s.reps).join(', ')}${sug.up ? ' → bateu o topo da faixa: suba para ' + sug.next + ' kg' : ' → repita ' + sug.maxKg + ' kg e tente mais repetições'}</p>` : html`<p className="text-sm mt-2"><b>Carga inicial sugerida: ${(M.startLoad(e.exId, p) || {}).label || 'peso do corpo'}.</b> <span className="muted">Se as repetições saírem fáceis, suba um pouco na próxima série; se não completar com boa postura, desça. Máquinas variam de uma academia para outra.</span></p>`}
        <p className="text-sm mt-1">${ex.tip}</p>
        <div className="sets mt-3"><span className="muted">Série</span><span className="muted">Carga (kg)</span><span className="muted">Reps</span><span></span>
          ${e.sets.map((s, si) => html`<${React.Fragment} key=${si}><span className="font-bold">${si + 1}</span>
            <input className="inp sm" type="number" inputMode="decimal" step="0.5" value=${s.kg} placeholder=${sug ? String(sug.next) : 'kg'} onChange=${ev => setSet(ei, si, { kg: ev.target.value === '' ? '' : +ev.target.value })} aria-label=${'Carga série ' + (si + 1)} />
            <input className="inp sm" type="number" inputMode="numeric" value=${s.reps} placeholder=${String(e.reps).split('-').pop()} onChange=${ev => setSet(ei, si, { reps: ev.target.value === '' ? '' : +ev.target.value, repsAuto: false })} aria-label=${'Repetições série ' + (si + 1)} />
            <button className=${'done-btn ' + (s.done ? 'on' : '')} onClick=${() => toggleDone(ei, si)} aria-label=${'Concluir série ' + (si + 1)}><${I} n="Check" s=${20} /></button></${React.Fragment}>`)}
        </div>
        <div className="flex gap-2 mt-2"><${Btn} kind="ghost" onClick=${() => upd(wk => Object.assign({}, wk, { exercises: wk.exercises.map((x, i) => i !== ei ? x : Object.assign({}, x, { sets: x.sets.concat({ kg: x.sets[x.sets.length - 1]?.kg ?? '', reps: '', done: false }) })) }))}><${I} n="Plus" s=${14} />Série</${Btn}>${e.sets.length > 1 ? html`<${Btn} kind="ghost" onClick=${() => upd(wk => Object.assign({}, wk, { exercises: wk.exercises.map((x, i) => i !== ei ? x : Object.assign({}, x, { sets: x.sets.slice(0, -1) })) }))}><${I} n="Minus" s=${14} />Série</${Btn}>` : null}</div>
      </${Card}>`;
    })}</div>
      <${Card} className="mt-4">
        <h3 className="h3 flex items-center gap-2"><${I} n="Bike" />Cardio pós-treino</h3>
        <p className="muted text-sm">Bike, elíptico ou caminhada na esteira inclinada, num ritmo em que você ainda consegue falar frases curtas. ${(+p.weight || 80) / Math.pow((+p.height || 170) / 100, 2) >= 30 ? 'Por enquanto evite corrida e saltos para poupar os joelhos.' : ''} O tempo começa menor e sobe 5 min por semana.</p>
        <div className="flex items-center gap-3 mt-3 flex-wrap">
          <${Seg} options=${[[15, '15 min'], [20, '20 min'], [25, '25 min'], [30, '30 min']]} value=${cardioSet} onChange=${setCardioSet} />
          <b className="timer">${cardio.active ? mmss(cardio.left) : mmss(cardioSet * 60)}</b>
          ${!cardio.active ? html`<${Btn} onClick=${() => cardio.start(cardioSet * 60)}><${I} n="Play" s=${16} />Iniciar</${Btn}>` : html`${cardio.running ? html`<${Btn} kind="soft" onClick=${cardio.pause}><${I} n="Pause" s=${16} />Pausar</${Btn}>` : html`<${Btn} kind="soft" onClick=${cardio.resume}><${I} n="Play" s=${16} />Continuar</${Btn}>`}<${Btn} kind="ghost" onClick=${() => { const doneMin = Math.round((cardioSet * 60 - cardio.left) / 60); cardio.stop(); upd(wk => Object.assign({}, wk, { cardioMin: (wk.cardioMin || 0) + doneMin })); toast(doneMin + ' min de cardio registrados.'); }}>Encerrar</${Btn}>`}
        </div>
        ${w.cardioMin ? html`<p className="ok-t text-sm mt-2 font-semibold">${w.cardioMin} min de cardio registrados.</p>` : null}
        <${Btn} kind="ghost" className="mt-2" onClick=${() => upd(wk => Object.assign({}, wk, { cardioMin: Math.max(wk.cardioMin || 0, cardioSet) }))}>Marcar ${cardioSet} min como feitos</${Btn}>
      </${Card}>
      <p className="muted text-sm mt-4">Ou faça o cardio na esteira 12-3-30:</p>
      <div className="mt-2"><${Esteira1230} onDone=${mins => upd(wk => Object.assign({}, wk, { cardioMin: (wk.cardioMin || 0) + mins }))} /></div>
      <${Btn} className="w-full mt-4" onClick=${finish}><${I} n="Check" s=${18} />Finalizar treino</${Btn}>
      ${rest.active ? html`<div className="rest" role="status"><div><span className="text-sm">Descanso</span><b className="timer">${mmss(rest.left)}</b></div><div className="flex gap-2"><button className="icon-btn light" onClick=${() => rest.add(15)}>+15s</button><button className="icon-btn light" onClick=${rest.running ? rest.pause : rest.resume} aria-label="Pausar descanso"><${I} n=${rest.running ? 'Pause' : 'Play'} /></button><button className="icon-btn light" onClick=${rest.stop} aria-label="Pular descanso"><${I} n="X" /></button></div></div>` : null}
      <${GuideModal} exId=${guide} onClose=${() => setGuide(null)} />
      <${Modal} open=${swap != null} onClose=${() => setSwap(null)} title="Substituir exercício">
        ${swap != null ? (() => {
        const cur = D.EXERCISES[w.exercises[swap].exId];
        const alts = [...new Set((cur.alts || []).concat(Object.values(D.EXERCISES).filter(x => x.group === cur.group && x.id !== cur.id).map(x => x.id)))].filter(id => id !== cur.id).map(id => D.EXERCISES[id]).filter(Boolean);
        return html`<p className="muted text-sm mb-3">Aparelho ocupado? Troque por um que trabalha ${cur.group}.</p><div className="space-y-2">${alts.map(a => html`<button key=${a.id} className="fav w-full" onClick=${() => { upd(wk => Object.assign({}, wk, { exercises: wk.exercises.map((x, i) => i !== swap ? x : Object.assign({}, x, { exId: a.id, rest: x.rest, sets: x.sets.map(s => Object.assign({}, s, { kg: s.done ? s.kg : '' })) })) })); setSwap(null); toast('Trocado por ' + a.name + '.'); }}><span>${a.name}</span><span className="muted text-sm">${a.equip}</span></button>`)}</div>`;
      })() : null}
      </${Modal}>
    </div>`;
  }

  // =====================================================================
  // EVOLUÇÃO + HISTÓRICO
  // =====================================================================
  function EvoForm({ onDone }) {
    const S = useStore();
    const [f, setF] = useState({ date: dkey(), weight: '', waist: '', abd: '', arm: '', thigh: '', glucose: '', sys: '', dia: '', notes: '' });
    const [photos, setPhotos] = useState([]);
    const set = (k, v) => setF(Object.assign({}, f, { [k]: v }));
    const flags = M.healthFlags(f);
    const addPhoto = async file => { if (!file) return; try { const s = await M.shrink(file, 900, 0.75); setPhotos(ph => ph.concat(s.dataUrl)); } catch (e) { toast('Imagem inválida.', 'bad'); } };
    const save = async e => {
      e.preventDefault();
      const has = ['weight', 'waist', 'abd', 'arm', 'thigh', 'glucose', 'sys', 'dia'].some(k => f[k] !== '') || f.notes || photos.length;
      if (!has) { toast('Preencha pelo menos um campo.', 'warn'); return; }
      if (f.weight !== '' && (+f.weight < 30 || +f.weight > 350)) { toast('Peso fora da faixa (30 a 350 kg). Confira o valor.', 'warn'); return; }
      if (f.glucose !== '' && (+f.glucose < 20 || +f.glucose > 600)) { toast('Glicemia fora da faixa. Confira o valor.', 'warn'); return; }
      if ((f.sys !== '' || f.dia !== '') && (+f.sys < 70 || +f.sys > 260 || +f.dia < 40 || +f.dia > 160)) { toast('Pressão fora da faixa ou incompleta. Preencha as duas.', 'warn'); return; }
      const ids = [];
      for (const d of photos) { const id = 'evo-' + M.uid(); await Photos.put(id, d).catch(() => { }); ids.push(id); }
      const entry = Object.assign({ id: M.uid() }, f, { photoIds: ids });
      Store.set('evo', S.evo.concat(entry));
      if (f.weight !== '' && f.date >= (S.evo.filter(x => !x.deleted && +x.weight).map(x => x.date).sort().pop() || '')) Store.set('profile', Object.assign({}, S.profile, { weight: +f.weight }));
      toast('Evolução registrada.');
      onDone();
    };
    return html`<form onSubmit=${save} className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <${Field} label="Data"><input className="inp" type="date" value=${f.date} max=${dkey()} onChange=${e => set('date', e.target.value)} /></${Field}>
        <${Field} label="Peso (kg)"><${Num} value=${f.weight} onChange=${v => set('weight', v)} step="0.1" /></${Field}>
        <${Field} label="Cintura (cm)"><${Num} value=${f.waist} onChange=${v => set('waist', v)} step="0.5" /></${Field}>
        <${Field} label="Abdômen (cm)"><${Num} value=${f.abd} onChange=${v => set('abd', v)} step="0.5" /></${Field}>
        <${Field} label="Braço (cm)"><${Num} value=${f.arm} onChange=${v => set('arm', v)} step="0.5" /></${Field}>
        <${Field} label="Coxa (cm)"><${Num} value=${f.thigh} onChange=${v => set('thigh', v)} step="0.5" /></${Field}>
        <${Field} label="Glicemia jejum (mg/dL)"><${Num} value=${f.glucose} onChange=${v => set('glucose', v)} /></${Field}>
        <${Field} label="Pressão sistólica"><${Num} value=${f.sys} onChange=${v => set('sys', v)} placeholder="120" /></${Field}>
        <${Field} label="Pressão diastólica"><${Num} value=${f.dia} onChange=${v => set('dia', v)} placeholder="80" /></${Field}>
      </div>
      ${flags.map(([k2, t], i) => html`<p key=${i} className=${'flag ' + k2}>${t}</p>`)}
      <${Field} label="Notas pessoais"><textarea className="inp" rows="2" value=${f.notes} onChange=${e => set('notes', e.target.value)} placeholder="Como se sentiu, sono, energia…"></textarea></${Field}>
      <div><span className="lbl">Fotos de progresso (ficam só neste aparelho e no backup)</span><div className="flex gap-2 flex-wrap mt-1">${photos.map((d, i) => html`<img key=${i} src=${d} className="w-20 h-20 object-cover rounded-lg" alt="Progresso" />`)}<label className="btn btn-soft cursor-pointer"><${I} n="Camera" s=${16} />Foto<input type="file" accept="image/*" className="hidden" onChange=${e => { addPhoto(e.target.files[0]); e.target.value = ''; }} /></label></div></div>
      <div className="flex gap-2"><${Btn} type="submit"><${I} n="Check" s=${18} />Salvar</${Btn}><${Btn} kind="ghost" onClick=${onDone}>Cancelar</${Btn}></div>
    </form>`;
  }

  function Evolution({ params, only }) {
    const S = useStore();
    const p = S.profile, m = metrics(p);
    const [add, setAdd] = useState(!!(params && params.add));
    const [sel, setSel] = useState(null);
    const [month, setMonth] = useState(dkey().slice(0, 7));
    const evo = S.evo.filter(e => !e.deleted).sort((a, b) => a.date < b.date ? -1 : 1);
    const wPts = evo.filter(e => +e.weight).map(e => ({ x: e.date, y: +e.weight }));
    const imcPts = wPts.map(q => ({ x: q.x, y: r1(q.y / Math.pow(p.height / 100, 2)) }));
    const all = Store.allDays();
    const last14 = Array.from({ length: 14 }, (_, i) => M.addDays(dkey(), i - 13));
    const kcalRows = last14.map(k => ({ k, v: M.sum((all[k] || {}).meals || []).kcal }));
    const protRows = last14.map(k => ({ k, v: M.sum((all[k] || {}).meals || []).p }));
    const loggedDays = kcalRows.filter(r => r.v > 0);
    const consist = loggedDays.length ? Math.round(loggedDays.filter(r => Math.abs(r.v - m.kcal) <= m.kcal * 0.1).length / loggedDays.length * 100) : 0;
    const usedEx = useMemo(() => { const set = {}; Object.values(all).forEach(d => (d.workout?.exercises || []).forEach(e => { if (e.sets.some(s => s.done && +s.kg)) set[e.exId] = (set[e.exId] || 0) + 1; })); return Object.keys(set).sort((a, b) => set[b] - set[a]); }, [S.months]);
    const [exSel, setExSel] = useState(null);
    const exId = exSel || usedEx[0];
    const gPts = evo.filter(e => +e.glucose).map(e => ({ x: e.date, y: +e.glucose }));
    const sysPts = evo.filter(e => +e.sys).map(e => ({ x: e.date, y: +e.sys }));
    const diaPts = evo.filter(e => +e.dia).map(e => ({ x: e.date, y: +e.dia }));
    const waistPts = evo.filter(e => +e.waist).map(e => ({ x: e.date, y: +e.waist }));
    const abdPts = evo.filter(e => +e.abd).map(e => ({ x: e.date, y: +e.abd }));
    const lost = wPts.length ? r1((+p.startWeight || wPts[0].y) - wPts[wPts.length - 1].y) : 0;
    return html`<div>
      <${Title} sub=${only === 'glicose' ? 'Jejum e pressão arterial' : 'Seu peso e sua constância'} right=${html`<${Btn} onClick=${() => setAdd(true)}><${I} n="Plus" s=${18} />Registrar</${Btn}>`}>${only === 'glicose' ? 'Glicose' : 'Evolução'}</${Title}>
      ${only === 'glicose' ? html`<div>
        <${Card} className="hero mb-4"><p className="text-sm font-bold muted">Última glicemia em jejum</p>
          ${gPts.length ? html`<p className="score">${gPts[gPts.length - 1].y}<small>mg/dL</small></p><p className="muted text-sm">em ${fmtD(gPts[gPts.length - 1].x)}</p>` : html`<p className="big font-extrabold mt-1">Sem registro</p><p className="muted text-sm mt-1">Toque em Registrar para anotar a medida do seu aparelho ou exame.</p>`}</${Card}>
        ${gPts.length ? M.healthFlags({ glucose: gPts[gPts.length - 1].y }).map(([k2, t], i) => html`<p key=${i} className=${'flag mb-4 ' + k2}>${t}</p>`) : null}
        <div className="stack"><${Card}><h2 className="h2 mb-2">Glicemia em jejum (mg/dL)</h2><${LineChart} series=${[{ name: 'Glicemia', color: 'var(--warn)', points: gPts }]} goal=${99} /><p className="muted text-sm mt-1">Linha tracejada: 99 mg/dL (limite do normal)</p></${Card}><${Card}><h2 className="h2 mb-2">Pressão arterial (mmHg)</h2><${LineChart} series=${[{ name: 'Sistólica', color: 'var(--bad)', points: sysPts }, { name: 'Diastólica', color: 'var(--water)', points: diaPts }]} /></${Card}></div>
        <p className="muted text-sm mt-4">O app só organiza o que você anota. Ele não faz diagnóstico: leve os números ao seu médico.</p>
      </div>` : html`<div>
      <div className="grid grid-cols-2 gap-3 mb-4">
        ${[['Peso atual', wPts.length ? wPts[wPts.length - 1].y + ' kg' : p.weight + ' kg'], ['Perdido', lost > 0 ? '−' + lost + ' kg' : '0 kg'], ['IMC', m.imc + ''], ['Constância 14 dias', consist + '%']].map(([l, v]) => html`<div key=${l} className="stat"><span>${l}</span><b>${v}</b></div>`)}
      </div>
      <div className="stack">
        <${Card}><h2 className="h2 mb-2">Peso (kg)</h2><${LineChart} series=${[{ name: 'Peso', color: 'var(--pri)', points: wPts }]} unit="" goal=${p.goalWeight ? +p.goalWeight : null} />${p.goalWeight ? html`<p className="muted text-sm mt-1">Linha tracejada: meta de ${p.goalWeight} kg</p>` : null}</${Card}>
        <${Fold} icon="Scale" title="Medidas e IMC" sub="Cintura, abdômen e índice"><div className="stack"><${Card}><h2 className="h2 mb-2">IMC</h2><${LineChart} series=${[{ name: 'IMC', color: 'var(--sup)', points: imcPts }]} goal=${24.9} /><p className="muted text-sm mt-1">Linha tracejada: 24,9 (limite do peso normal)</p></${Card}><${Card}><h2 className="h2 mb-2">Medidas (cm)</h2><${LineChart} series=${[{ name: 'Cintura', color: 'var(--pri)', points: waistPts }, { name: 'Abdômen', color: 'var(--warn)', points: abdPts }]} /></${Card}></div></${Fold}>
        <${Fold} icon="Utensils" title="Alimentação" sub="Calorias e proteína em 14 dias"><div className="stack"><${Card}><h2 className="h2 mb-1">Calorias por dia</h2><p className="muted text-sm mb-2">Últimos 14 dias · linha = meta ${m.kcal} kcal · laranja = acima de 10%</p><${DayBars} rows=${kcalRows} target=${m.kcal} color="var(--pri)" unit="kcal" /></${Card}><${Card}><h2 className="h2 mb-1">Proteína por dia</h2><p className="muted text-sm mb-2">Últimos 14 dias · linha = meta ${m.protein} g</p><${DayBars} rows=${protRows} target=${m.protein} color="var(--sup)" unit="g" /></${Card}></div></${Fold}>
        <${Fold} icon="Dumbbell" title="Cargas no treino" sub="Progresso por exercício"><${Card}><div className="flex items-center justify-between gap-2 flex-wrap mb-2"><h2 className="h2">Carga por exercício</h2>${usedEx.length ? html`<select className="inp w-auto" value=${exId} onChange=${e => setExSel(e.target.value)}>${usedEx.map(id => html`<option key=${id} value=${id}>${D.EXERCISES[id]?.name || id}</option>`)}</select>` : null}</div>
          ${exId ? html`<${LineChart} series=${[{ name: 'Maior carga (kg)', color: 'var(--pri)', points: M.loadHistory(exId).map(q => ({ x: q.x, y: q.y })) }, { name: '1RM estimado', color: 'var(--sup)', points: M.loadHistory(exId).map(q => ({ x: q.x, y: q.e })) }]} />` : html`<p className="empty">Anote as cargas no treino guiado para ver a progressão.</p>`}</${Card}></${Fold}>
        <${Fold} icon="CalendarDays" title="Histórico por dia" sub="O que você fez em cada data"><${Calendar} month=${month} setMonth=${setMonth} all=${all} evo=${evo} onPick=${setSel} /></${Fold}>
        <${Fold} icon="Copy" title="Todos os registros" sub=${evo.length + (evo.length === 1 ? ' registro' : ' registros')}><${Card}><h2 className="h2 mb-2">Registros</h2>${evo.length ? html`<div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Data</th><th>Peso</th><th>Cintura</th><th>Abdômen</th><th>Braço</th><th>Coxa</th><th>Glicemia</th><th>Pressão</th><th></th></tr></thead><tbody>${evo.slice().reverse().map(e => html`<tr key=${e.id}><td>${fmtD(e.date)}</td><td>${e.weight}</td><td>${e.waist}</td><td>${e.abd}</td><td>${e.arm}</td><td>${e.thigh}</td><td>${e.glucose}</td><td>${e.sys ? e.sys + '/' + e.dia : ''}</td><td><button className="icon-btn" aria-label="Apagar registro" onClick=${async () => { if (await ask('Apagar o registro de ' + fmtD(e.date) + '?', 'Apagar')) { Store.set('evo', S.evo.map(x => x.id === e.id ? { id: x.id, deleted: true } : x)); (e.photoIds || []).forEach(id => Photos.del(id)); } }}><${I} n="Trash2" s=${16} /></button></td></tr>`)}</tbody></table></div>` : html`<p className="empty">Nenhum registro ainda.</p>`}</${Card}></${Fold}>
      </div></div>`}
      <${Modal} open=${add} onClose=${() => setAdd(false)} title="Registrar evolução" wide><${EvoForm} onDone=${() => setAdd(false)} /></${Modal}>
      <${Modal} open=${!!sel} onClose=${() => setSel(null)} title=${sel ? WDL[M.parseD(sel).getDay()] + ', ' + fmtD(sel) : ''} wide>${sel ? html`<${DayDetail} k=${sel} all=${all} evo=${evo} />` : null}</${Modal}>
    </div>`;
  }
  function Calendar({ month, setMonth, all, evo, onPick }) {
    const [y, mo] = month.split('-').map(Number);
    const first = new Date(y, mo - 1, 1);
    const days = new Date(y, mo, 0).getDate();
    const lead = (first.getDay() + 6) % 7;
    const evoDates = new Set(evo.map(e => e.date));
    const shift = n => { const d = new Date(y, mo - 1 + n, 1); setMonth(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')); };
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push(null);
    for (let d = 1; d <= days; d++) cells.push(month + '-' + String(d).padStart(2, '0'));
    return html`<${Card} className="mt-4">
      <div className="flex items-center justify-between mb-3"><h2 className="h2">Histórico por dia</h2><div className="flex items-center gap-1"><button className="icon-btn" aria-label="Mês anterior" onClick=${() => shift(-1)}><${I} n="ChevronLeft" /></button><b className="w-44 text-center first-letter:uppercase inline-block">${first.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</b><button className="icon-btn" aria-label="Próximo mês" onClick=${() => shift(1)}><${I} n="ChevronRight" /></button></div></div>
      <div className="cal">${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(d => html`<span key=${d} className="cal-h">${d}</span>`)}
        ${cells.map((k, i) => { if (!k) return html`<span key=${'e' + i}></span>`; const d = all[k] || {}; const has = (d.meals || []).length || d.workout || d.water || evoDates.has(k); return html`<button key=${k} className=${'cal-d ' + (k === dkey() ? 'today ' : '') + (has ? 'has' : '')} disabled=${!has} onClick=${() => onPick(k)}><span>${+k.slice(8)}</span><span className="dots">${(d.meals || []).length ? html`<i className="dot-f"></i>` : null}${d.workout?.done ? html`<i className="dot-t"></i>` : null}${evoDates.has(k) ? html`<i className="dot-e"></i>` : null}</span></button>`; })}
      </div>
      <div className="flex gap-4 mt-3 text-sm flex-wrap"><span className="leg"><i className="dot-f"></i>Comida</span><span className="leg"><i className="dot-t"></i>Treino</span><span className="leg"><i className="dot-e"></i>Medidas</span></div>
    </${Card}>`;
  }
  function DayDetail({ k, all, evo }) {
    const d = all[k] || { meals: [], water: 0 };
    const tot = M.sum(d.meals || []);
    const ev = evo.filter(e => e.date === k);
    return html`<div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">${[['Calorias', r0(tot.kcal) + ' kcal'], ['Proteína', r0(tot.p) + ' g'], ['Água', r1((d.water || 0) / 1000) + ' L']].map(([l, v]) => html`<div key=${l} className="stat"><span>${l}</span><b>${v}</b></div>`)}</div>
      <div><h3 className="h3 mb-2">O que comeu</h3>${(d.meals || []).length ? html`<ul className="space-y-2">${d.meals.map(ml => html`<li key=${ml.id} className="meal">${ml.photoId ? html`<${PhotoThumb} id=${ml.photoId} className="w-14 h-14 rounded-lg" />` : null}<div className="flex-1"><b>${ml.name}</b> <${GiBadge} gi=${ml.gi} /><p className="text-sm muted">${ml.kcal} kcal · P ${r0(ml.p)} · C ${r0(ml.c)} · G ${r0(ml.f)}</p><p className="text-sm">${(ml.items || []).map(i => i.name + ' ' + i.g + ' g').join(', ')}</p></div></li>`)}</ul>` : html`<p className="muted">Nada registrado.</p>`}</div>
      <div><h3 className="h3 mb-2">Treino</h3>${d.workout ? html`<p className="font-semibold">${d.workout.name}${d.workout.durationMin ? ' · ' + d.workout.durationMin + ' min' : ''}${d.workout.cardioMin ? ' · cardio ' + d.workout.cardioMin + ' min' : ''}</p><ul className="text-sm mt-1 space-y-1">${d.workout.exercises.map((e, i) => html`<li key=${i}><b>${D.EXERCISES[e.exId]?.name || e.exId}:</b> ${e.sets.filter(s => s.done).map(s => s.kg + 'kg×' + s.reps).join(', ') || 'não feito'}</li>`)}</ul>` : html`<p className="muted">Sem treino.</p>`}</div>
      ${ev.length ? html`<div><h3 className="h3 mb-2">Medidas e saúde</h3>${ev.map(e => html`<div key=${e.id} className="text-sm space-y-1"><p>${[e.weight && 'Peso ' + e.weight + ' kg', e.waist && 'Cintura ' + e.waist, e.abd && 'Abdômen ' + e.abd, e.arm && 'Braço ' + e.arm, e.thigh && 'Coxa ' + e.thigh, e.glucose && 'Glicemia ' + e.glucose, e.sys && 'Pressão ' + e.sys + '/' + e.dia].filter(Boolean).join(' · ')}</p>${e.notes ? html`<p className="muted">${e.notes}</p>` : null}<div className="flex gap-2 flex-wrap">${(e.photoIds || []).map(id => html`<${PhotoThumb} key=${id} id=${id} className="w-28 h-28 rounded-lg" />`)}</div></div>`)}</div>` : null}
    </div>`;
  }

  // =====================================================================
  // PERFIL + AJUSTES
  // =====================================================================
  function TagEditor({ label, values, suggestions, onChange, hint }) {
    const [v, setV] = useState('');
    const has = x => values.some(y => M.norm(y) === M.norm(x));
    const add = x => { const t = x.trim(); if (t && !has(t)) onChange(values.concat(t)); setV(''); };
    return html`<div><span className="lbl">${label}</span>${hint ? html`<span className="hint">${hint}</span>` : null}
      <div className="flex flex-wrap gap-2 mt-2">${values.map(x => html`<span key=${x} className="chip on">${x}<button type="button" aria-label=${'Remover ' + x} onClick=${() => onChange(values.filter(y => y !== x))}><${I} n="X" s=${14} /></button></span>`)}</div>
      <div className="flex flex-wrap gap-2 mt-2">${suggestions.filter(s => !has(s)).map(s => html`<${Chip} key=${s} onClick=${() => add(s)}>+ ${s}</${Chip}>`)}</div>
      <form className="flex gap-2 mt-2" onSubmit=${e => { e.preventDefault(); add(v); }}><input className="inp" placeholder="Digitar outro…" value=${v} onChange=${e => setV(e.target.value)} /><${Btn} kind="soft" type="submit"><${I} n="Plus" s=${16} /></${Btn}></form></div>`;
  }
  function Profile({ params, go }) {
    const S = useStore();
    const p = S.profile, m = metrics(p);
    const [tab, setTab] = useState('bio');
    const [wiz, setWiz] = useState(!!(params && params.wizard));
    const set = (k, v) => Store.set('profile', Object.assign({}, Store.S.profile, { [k]: v }));
    const rebuild = async () => { if (Store.S.plan && Store.S.plan.by === 'claude' && !(await ask('Seu treino foi adaptado pelo Claude. Remontar a divisão com a nova configuração? (O histórico de cargas continua salvo.)', 'Remontar'))) return; Store.set('plan', Object.assign(M.makePlan(Store.S.profile), Store.S.plan && Store.S.plan.createdAt ? { createdAt: Store.S.plan.createdAt } : {})); };
    const setGym = days => { Store.set('profile', Object.assign({}, Store.S.profile, { gymDays: days })); rebuild(); };
    useEffect(() => { if (!S.settings.onboarded) Store.update('settings', s => Object.assign({}, s, { onboarded: true })); }, []);
    return html`<div>
      <${Title} sub="Suas metas saem destes dados">Perfil</${Title}>
      <button className="pro-banner" onClick=${() => go('planos')}><img src="brand/icon-192.png" alt="" /><span className="flex-1"><b className="block">MetaFit Pro</b><span className="text-sm muted">Conheça os planos e o teste grátis</span></span><${I} n="ChevronRight" /></button>
      <${Btn} kind="soft" className="w-full mb-4" onClick=${() => setWiz(true)}><${I} n="Sparkles" s=${16} />Refazer questionário</${Btn}>
      ${wiz ? html`<${Wizard} onDone=${() => setWiz(false)} />` : null}
      <div className="tabs mb-4">${[['bio', 'Metas'], ['food', 'Comida'], ['gym', 'Treino'], ['cfg', 'Ajustes']].map(([k, l]) => html`<button key=${k} className=${tab === k ? 'on' : ''} onClick=${() => setTab(k)}>${l}</button>`)}</div>
      ${tab === 'bio' ? html`<div className="grid gap-4 lg:grid-cols-2">
        <${Card}><div className="grid grid-cols-2 gap-3">
          <${Field} label="Nome (opcional)"><input className="inp" value=${p.name} onChange=${e => set('name', e.target.value)} /></${Field}>
          <${Field} as="div" label="Sexo"><${Seg} options=${[['m', 'Masc.'], ['f', 'Fem.']]} value=${p.sex} onChange=${v => set('sex', v)} /></${Field}>
          <${Field} label="Peso atual (kg)"><${Num} value=${p.weight} onChange=${v => set('weight', v)} step="0.1" /></${Field}>
          <${Field} label="Altura (cm)"><${Num} value=${p.height} onChange=${v => set('height', v)} /></${Field}>
          <${Field} label="Idade"><${Num} value=${p.age} onChange=${v => set('age', v)} /></${Field}>
          <${Field} label="Peso inicial (kg)"><${Num} value=${p.startWeight} onChange=${v => set('startWeight', v)} step="0.1" /></${Field}>
          <${Field} label="Peso meta (kg)"><${Num} value=${p.goalWeight} onChange=${v => set('goalWeight', v)} step="0.1" /></${Field}>
          <${Field} label="Água por dia (L, 0 = automática)"><${Num} value=${p.waterL} onChange=${v => set('waterL', v)} step="0.1" /></${Field}>
        </div>
        <div className="mt-3 space-y-3">
          <${Field} label="Nível de atividade fora da academia"><select className="inp" value=${p.activity} onChange=${e => set('activity', +e.target.value)}>${[[1.2, 'Sedentário (trabalho sentado)'], [1.375, 'Leve (treina 1–3x ou anda bastante)'], [1.55, 'Moderado (treina 3–5x ou trabalho em pé)'], [1.725, 'Alto (treina 6–7x ou trabalho pesado)']].map(([v, l]) => html`<option key=${v} value=${v}>${l}</option>`)}</select></${Field}>
          <${Field} as="div" label="Ritmo de perda de peso" hint="O app limita o déficit a 25% do gasto diário para preservar massa muscular."><${Seg} options=${[[0.5, '0,5 kg/sem'], [0.75, '0,75 kg/sem'], [1, '1 kg/sem']]} value=${p.goalRate} onChange=${v => set('goalRate', v)} /></${Field}>
          <${Field} as="div" label="Objetivo"><${Seg} options=${Object.entries(D.GOALS).map(([k2, g]) => [k2, g.label])} value=${p.goal} onChange=${v => { Store.set('profile', Object.assign({}, Store.S.profile, { goal: v, goalRate: D.GOALS[v].rate })); rebuild(); }} /></${Field}>
          <${Field} as="div" label="Experiência"><${Seg} options=${[['nunca', 'Nunca treinei'], ['iniciante', 'Iniciante'], ['intermediario', 'Já treino']]} value=${p.level} onChange=${v => { Store.set('profile', Object.assign({}, Store.S.profile, { level: v })); rebuild(); }} /></${Field}>
          <${Field} as="div" label="Proteína (g por kg)"><${Seg} options=${[[1.4, '1,4'], [1.6, '1,6'], [1.8, '1,8'], [2.0, '2,0']]} value=${p.proteinPerKg} onChange=${v => set('proteinPerKg', v)} /></${Field}>
        </div></${Card}>
        <${Card} className="hero">
          <h2 className="h2">Suas metas calculadas</h2>
          <div className="grid grid-cols-2 gap-3 mt-3">${[['IMC', m.imc, m.imcLabel], ['TMB (repouso)', m.tmb + ' kcal', 'Mifflin-St Jeor'], ['Gasto diário', m.tdee + ' kcal', 'com atividade'], ['Meta calórica', m.kcal + ' kcal', 'déficit de ' + m.deficit + ' kcal'], ['Proteína', m.protein + ' g', p.proteinPerKg + ' g/kg'], ['Carbo / Gordura', m.carb + ' g / ' + m.fat + ' g', 'restante das calorias'], ['Água', m.waterL + ' L', 'por dia'], ['Perda estimada', '≈' + m.weeklyLoss + ' kg/sem', 'se seguir a meta']].map(([l, v, s]) => html`<div key=${l} className="stat"><span>${l}</span><b>${v}</b><small>${s}</small></div>`)}</div>
          <p className="text-sm mt-3">Estimativas para orientação. Com glicemia ou pressão alteradas, ajuste o plano com seu médico.</p>
        </${Card}></div>` : null}
      ${tab === 'food' ? html`<div className="grid gap-4 lg:grid-cols-2">
        <${Card}><${TagEditor} label="Alimentos favoritos" hint="O cardápio prioriza estes." values=${p.favorites} suggestions=${D.FAV_SUGGEST} onChange=${v => set('favorites', v)} /></${Card}>
        <${Card}><${TagEditor} label="Restrições e alimentos que NÃO como" hint="Nunca entram no cardápio. O scanner avisa se aparecerem." values=${p.restrictions} suggestions=${D.RESTR_SUGGEST} onChange=${v => set('restrictions', v)} /></${Card}>
        <${Card}><${Field} as="div" label="Dieta"><select className="inp" value=${p.diet || 'equilibrada'} onChange=${e => { set('diet', e.target.value); if (Store.S.menu) setTimeout(() => Store.set('menu', M.generateMenu(Store.S.profile)), 0); }}>${Object.entries(D.DIETS).map(([k, d]) => html`<option key=${k} value=${k}>${d.label}</option>`)}</select></${Field}>
          <label className="check mt-3"><input type="checkbox" checked=${!!p.vegetarian} onChange=${e => { set('vegetarian', e.target.checked); if (Store.S.menu) setTimeout(() => Store.set('menu', M.generateMenu(Store.S.profile)), 0); }} /> Vegetariano</label>
          ${m.warn.map((w, i) => html`<p key=${i} className="warn-box text-sm mt-2">${w}</p>`)}
          <p className="muted text-sm mt-2">Remédios, gestação e rins: em "Refazer questionário".</p></${Card}>
        <${Card}><${Field} as="div" label="Refeições por dia"><${Seg} options=${[[3, '3'], [4, '4'], [5, '5']]} value=${p.mealsPerDay} onChange=${v => set('mealsPerDay', v)} /></${Field}>
          <div className="mt-3"><${Field} as="div" label="Tempo para cozinhar"><${Seg} options=${[['rapido', 'Rápido e prático'], ['elaborado', 'Elaborado']]} value=${p.cookTime} onChange=${v => set('cookTime', v)} /></${Field}></div>
          <p className="muted text-sm mt-3">Mudou alguma coisa? Gere um novo cardápio na aba Cardápio.</p></${Card}></div>` : null}
      ${tab === 'gym' ? html`<${Card}>
        <span className="lbl">Dias exatos em que posso ir à academia</span>
        <div className="flex flex-wrap gap-2 mt-2">${[1, 2, 3, 4, 5, 6, 0].map(d => html`<${Chip} key=${d} on=${p.gymDays.includes(d)} onClick=${() => setGym(p.gymDays.includes(d) ? p.gymDays.filter(x => x !== d) : p.gymDays.concat(d))}>${WD[d]}</${Chip}>`)}</div>
        <p className="mt-3 font-semibold">${p.gymDays.length} dias → ${D.SPLITS[Math.min(Math.max(p.gymDays.length, 1), 6)].name}</p>
        <p className="muted text-sm">2–3 dias: Full Body · 4 dias: Upper/Lower · 5–6 dias: Push/Pull/Legs. A divisão é remontada quando você muda os dias.</p>
        <div className="grid sm:grid-cols-2 gap-3 mt-4"><${Field} as="div" label="Duração média do treino"><${Seg} options=${[[45, '45 min'], [60, '60 min'], [90, '90 min']]} value=${p.workoutMin} onChange=${v => { Store.set('profile', Object.assign({}, Store.S.profile, { workoutMin: v })); rebuild(); }} /></${Field}>
        <${Field} as="div" label="Cardio pós-treino"><${Seg} options=${[[20, '20 min'], [25, '25 min'], [30, '30 min']]} value=${p.cardioMin} onChange=${v => set('cardioMin', v)} /></${Field}></div>
      </${Card}>` : null}
      ${tab === 'cfg' ? html`<${Settings} go=${go} />` : null}
    </div>`;
  }

  function Settings({ go }) {
    const S = useStore();
    const fileRef = useRef(null);
    const [dl, setDl] = useState(undefined);
    const [txt, setTxt] = useState('');
    useEffect(() => { let on = true; (async () => { const d = await window.claude?.use?.('downloads').catch(() => null); if (on) setDl(d || null); })(); return () => { on = false; }; }, []);
    const build = async () => {
      const photos = await Photos.all();
      return JSON.stringify({ app: 'MetaFit Pro', version: 1, exportedAt: new Date().toISOString(), data: { profile: S.profile, menu: S.menu, plan: S.plan, favs: S.favs, shop: S.shop, evo: S.evo, settings: S.settings, months: S.months }, photos });
    };
    const exportData = async () => {
      const json = await build();
      const name = 'metafit-backup-' + dkey() + '.json';
      if (dl) {
        try { await dl.save({ filename: name, data: json }); toast('Backup salvo: ' + name); return; } catch (e) { if (e && e.code === 'cancelled') return; }
      }
      try { await navigator.clipboard.writeText(json); toast('Download indisponível aqui: backup copiado. Cole num arquivo .json.', 'warn'); } catch (e) { setTxt(json); }
    };
    const importData = async file => {
      if (!file) return;
      try {
        const obj = JSON.parse(await file.text());
        const data = obj.data || obj;
        if (!data.profile) throw new Error('arquivo sem perfil');
        const nDays = Object.values(data.months || {}).reduce((a, m) => a + Object.keys(m).length, 0);
        if (!(await ask('Importar backup de ' + (obj.exportedAt ? new Date(obj.exportedAt).toLocaleDateString('pt-BR') : 'data desconhecida') + ' com ' + nDays + ' dias e ' + (data.evo || []).length + ' registros de evolução? Os dados atuais deste aparelho serão substituídos.', 'Importar'))) return;
        Store.replaceAll(data);
        for (const [id, d] of Object.entries(obj.photos || {})) await Photos.put(id, d).catch(() => { });
        toast('Backup importado.');
      } catch (e) { toast('Arquivo inválido: ' + e.message, 'bad'); }
    };
    const st = Store.syncState;
    return html`<div className="grid gap-4 lg:grid-cols-2">
      <${Card}><h2 className="h2 flex items-center gap-2"><${I} n="Sparkles" />Inteligência artificial</h2>
        <p className="mt-2">${window.MF_WEB ? (AI.ready ? 'A análise de fotos e as sugestões usam o Claude pelo servidor do MetaFit, com limite de ' + (window.MF_WEB.aiLimit || 40) + ' análises por dia.' : 'A IA está indisponível agora. Tudo funciona no modo offline.') : AI.ready ? 'O Claude está disponível nesta página, pela sua própria conta Claude. Sem chave de API: a página não pode chamar a API direto por segurança, então usa o Claude da sua assinatura.' : 'O Claude não está disponível nesta visualização (por exemplo, fora do app Claude). Tudo funciona no modo offline.'}</p>
        <p className="muted text-sm mt-2">${AI.ready ? (AI.images ? 'Análise de fotos ativa.' : 'Análise de fotos indisponível nesta visualização.') : ''} Na primeira chamada o Claude pede sua autorização.</p>
        <label className="check mt-3"><input type="checkbox" checked=${S.settings.ai} onChange=${e => Store.update('settings', s => Object.assign({}, s, { ai: e.target.checked }))} /><span>Usar o Claude (desligado = só motor offline)</span></label>
      </${Card}>
      <${Card}><h2 className="h2 flex items-center gap-2"><${I} n=${st === 'nuvem' ? 'Cloud' : 'CloudOff'} />Sincronização</h2>
        <p className="mt-2">${st === 'nuvem' ? 'Seus dados estão salvos na nuvem da sua conta MetaFit e aparecem no celular e no computador.' : st === 'sincronizando' ? 'Sincronizando…' : st === 'erro' ? 'A última sincronização falhou. Os dados continuam salvos neste aparelho.' : 'Salvando só neste aparelho. Sem conexão com a nuvem agora; os dados seguem salvos neste aparelho.'}</p>
        <p className="muted text-sm mt-2">Fotos ficam só no aparelho onde foram tiradas e vão junto no backup.</p>
        <label className="check mt-3"><input type="checkbox" checked=${S.settings.sync} onChange=${e => { Store.update('settings', s => Object.assign({}, s, { sync: e.target.checked })); if (e.target.checked) Store.connect(); }} /><span>Sincronizar entre aparelhos</span></label>
      </${Card}>
      <${Card}><h2 className="h2 flex items-center gap-2"><${I} n="Download" />Backup</h2>
        <p className="mt-2">Exporte tudo (perfil, refeições, fotos, treinos, cargas, medidas, glicemia e pressão) num arquivo .json e importe em qualquer aparelho.</p>
        <div className="flex gap-2 mt-3 flex-wrap"><${Btn} onClick=${exportData}><${I} n="Download" s=${18} />Exportar dados</${Btn}><${Btn} kind="soft" onClick=${() => fileRef.current.click()}><${I} n="Upload" s=${18} />Importar dados</${Btn}><input ref=${fileRef} type="file" accept="application/json,.json" className="hidden" onChange=${e => { importData(e.target.files[0]); e.target.value = ''; }} /></div>
        ${txt ? html`<textarea className="inp mt-3 text-xs" rows="5" readOnly value=${txt} onFocus=${e => e.target.select()}></textarea><p className="muted text-sm">Selecione, copie e salve como .json.</p>` : null}
      </${Card}>
      ${window.MF_WEB ? html`<${Card}><h2 className="h2 flex items-center gap-2"><${I} n="User" />Sua conta</h2><p className="mt-2">Conectado como <b>${window.MF_WEB.email}</b>.</p><p className="muted text-sm mt-1">Seus dados ficam na sua conta e só você vê.</p><${Btn} kind="ghost" className="mt-3" onClick=${() => window.MF_WEB.logout()}>Sair da conta</${Btn}></${Card}>` : null}
      <div className="rows">
        ${[['planos', 'Planos e assinatura'], ['termos', 'Termos de uso'], ['privacidade', 'Política de privacidade']].map(([r, l]) => html`<button key=${r} className="row" onClick=${() => go(r)}><span>${l}</span><${I} n="ChevronRight" /></button>`)}
        <button className="row danger" onClick=${async () => { if (await ask('Apagar os dados de ' + Store.profileName() + ' e todas as fotos deste aparelho? Isso não pode ser desfeito. Exporte um backup antes se quiser guardar o histórico.' + (window.MF_WEB ? ' O login da conta continua existindo.' : ''), 'Apagar tudo')) { Store.replaceAll({}); const all = await Photos.all(); Object.keys(all).forEach(id => Photos.del(id)); toast('Dados apagados.'); } }}><span>${window.MF_WEB ? 'Apagar meus dados' : 'Apagar minha conta e dados'}</span><${I} n="Trash2" s=${18} /></button>
      </div>
    </div>`;
  }

  // =====================================================================
  // APRESENTAÇÃO, PLANOS E PÁGINAS LEGAIS (somente interface)
  // =====================================================================
  const INTRO = [
    ['img/hero.jpg', 'Coma melhor sem dieta maluca', 'Registre o prato em segundos e saiba quanto ainda cabe no seu dia, com comida de verdade.'],
    ['img/onboarding.jpg', 'Treinos simples, para quem nunca treinou', 'Passo a passo de cada aparelho, no seu ritmo e nos dias em que você pode.'],
    ['img/hero.jpg', 'Suplementos explicados sem enrolação', 'Para que serve, se vale a pena e quais cuidados tomar, em português claro.'],
  ];
  function Intro({ onDone }) {
    const [i, setI] = useState(0);
    const [img, title, text] = INTRO[i];
    return html`<div className="intro" role="dialog" aria-modal="true" aria-label="Conheça o MetaFit">
      <div className="intro-photo" style=${{ backgroundImage: 'url(' + img + ')', backgroundPosition: i === 2 ? 'left center' : 'center' }}>
        <div className="intro-top"><span><img src="brand/logo.svg" alt="MetaFit" /></span><button onClick=${onDone}>Pular</button></div></div>
      <div className="intro-body"><h2>${title}</h2><p>${text}</p>
        <div className="wiz-dots" aria-label=${'Tela ' + (i + 1) + ' de 3'}>${INTRO.map((_, j) => html`<i key=${j} className=${j === i ? 'on' : ''}></i>`)}</div>
        <${Btn} kind="hot" className="w-full" onClick=${() => i < INTRO.length - 1 ? setI(i + 1) : onDone()}>${i < INTRO.length - 1 ? 'Continuar' : 'Montar meu plano'}</${Btn}>
      </div></div>`;
  }
  const FEATS = [['Camera', 'Refeições por foto ou texto'], ['CalendarDays', 'Cardápio da semana e lista de compras'], ['Activity', 'Treinos para quem está começando'], ['Pill', 'Suplementos sem enrolação'], ['TrendingUp', 'Peso, glicose e pressão em gráficos']];
  function Plans({ go }) {
    const [plan, setPlan] = useState('anual');
    const demo = () => toast('Versão de demonstração: nenhuma cobrança é feita.', 'warn');
    return html`<div className="paywall">
      <div className="flex justify-end"><button className="icon-btn" aria-label="Fechar" onClick=${() => go('perfil')}><${I} n="X" /></button></div>
      <div className="pw-head"><img src="brand/icon-192.png" alt="" className="mx-auto" /><h1 className="h1 mt-3">MetaFit Pro</h1><p className="muted mt-1">Cuide de você um dia de cada vez. Comece com 7 dias grátis.</p></div>
      <ul className="feats">${FEATS.map(([ic, t]) => html`<li key=${t}><${I} n=${ic} /><span>${t}</span></li>`)}</ul>
      <div role="radiogroup" aria-label="Plano">${[['anual', 'Anual', 'Cobrado uma vez por ano', 'R$ XX,XX /ano', 'Melhor valor'], ['mensal', 'Mensal', 'Cobrado todo mês', 'R$ XX,XX /mês', null]].map(([id, l, d, price, tag]) => html`<button key=${id} role="radio" aria-checked=${plan === id} className=${'plan ' + (plan === id ? 'on' : '')} onClick=${() => setPlan(id)}>${tag ? html`<span className="tag">${tag}</span>` : null}<span><b>${l}</b><small>${d}</small></span><b>${price}</b></button>`)}</div>
      <${Btn} kind="hot" className="w-full mt-4" onClick=${demo}>Começar 7 dias grátis</${Btn}>
      <p className="legal mt-3">Depois do teste, R$ XX,XX por ${plan === 'anual' ? 'ano' : 'mês'}. A assinatura renova sozinha até você cancelar na loja do seu celular.</p>
      <div className="legal mt-1 flex justify-center flex-wrap"><button onClick=${() => toast('Compras ainda não estão ativas nesta versão.', 'warn')}>Restaurar compras</button><button onClick=${() => go('termos')}>Termos</button><button onClick=${() => go('privacidade')}>Privacidade</button></div>
      <button className="legal underline min-h-[44px]" onClick=${() => go('hoje')}>Agora não</button>
    </div>`;
  }
  function Legal({ kind, go }) {
    const t = kind === 'termos' ? 'Termos de uso' : 'Política de privacidade';
    return html`<div>
      <${Btn} kind="ghost" className="mb-4" onClick=${() => go('perfil')}><${I} n="ChevronLeft" s=${16} />Voltar</${Btn}>
      <${Title}>${t}</${Title}>
      <${Card}><p>Texto em preparação. Este documento precisa ser escrito e revisado antes da publicação nas lojas.</p></${Card}>
    </div>`;
  }

  // =====================================================================
  // CASCA DO APP
  // =====================================================================
  const TABS = [['hoje', 'Hoje', 'Home', ['hoje']], ['comida', 'Comer', 'Utensils', ['comida', 'cardapio']], ['treino', 'Treinar', 'Activity', ['treino']], ['suplementos', 'Saúde', 'Heart', ['suplementos', 'evolucao', 'glicose']], ['perfil', 'Perfil', 'User', ['perfil', 'planos', 'termos', 'privacidade']]];
  const ROUTES = TABS.flatMap(t => t[3]);
  const ALIAS = { comer: 'comida', treinar: 'treino', saude: 'suplementos' };
  const SUBS = [[['comida', 'Diário'], ['cardapio', 'Cardápio']], [['suplementos', 'Suplementos'], ['evolucao', 'Peso e medidas'], ['glicose', 'Glicose']]];
  function App() {
    const S = useStore();
    const getRoute = () => { let h = location.hash.slice(1); h = ALIAS[h] || h; return ROUTES.includes(h) ? h : 'hoje'; };
    const [route, setRoute] = useState(getRoute);
    const [params, setParams] = useState(null);
    const [toasts, setToasts] = useState([]);
    const [dlg, setDlg] = useState(null);
    const [people, setPeople] = useState(false);
    useCelebrations(S);
    const [wiz, setWiz] = useState(false);
    const [introDone, setIntroDone] = useState(() => { try { return !!localStorage.getItem('mf-intro-visto'); } catch (e) { return false; } });
    const closeIntro = () => { try { localStorage.setItem('mf-intro-visto', '1'); } catch (e) { } setIntroDone(true); };
    const skipIntro = introDone || S.settings.introSeen || S.settings.onboarded || Store.profiles.length > 1 || S.evo.length > 0 || Object.keys(S.months).length > 0;
    useEffect(() => {
      let shown = null;
      const check = () => { if (Store.S.settings.wizardDone) { setWiz(false); return; } if (shown !== Store.pid && Store.ready) { shown = Store.pid; setWiz(true); } };
      Store.listeners.add(check); check();
      const t = setTimeout(() => { Store.ready = true; check(); }, 5000);
      return () => { Store.listeners.delete(check); clearTimeout(t); };
    }, []);
    useEffect(() => { const f = () => { setRoute(getRoute()); setParams(null); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
    useEffect(() => { toastFn = (msg, kind) => { const id = Math.random(); setToasts(t => t.concat({ id, msg, kind })); setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4200); }; confirmFn = setDlg; }, []);
    useEffect(() => { window.scrollTo(0, 0); }, [route]);
    const go = (r, prm) => { setParams(prm || null); if (location.hash.slice(1) !== r) { try { history.replaceState(null, '', '#' + r); } catch (e) { location.hash = r; } } setRoute(r); };
    const st = Store.syncState;
    const Page = { hoje: Today, comida: Diary, cardapio: Menu, treino: Workout, evolucao: Evolution, glicose: Evolution, suplementos: Supplements, perfil: Profile, planos: Plans, termos: Legal, privacidade: Legal }[route] || Today;
    const tab = TABS.find(t => t[3].includes(route)) || TABS[0];
    const sub = SUBS.find(g => g.some(x => x[0] === route));
    return html`<div className=${'shell' + (route === 'hoje' ? ' on-hoje' : route === 'planos' ? ' on-planos' : '')}>
      <aside className="side"><div className="brandmark"><img src="brand/logo.svg" alt="MetaFit" /></div>
        <button className="who" onClick=${() => setPeople(true)}><span className="av">${Store.profileName().slice(0, 1).toUpperCase()}</span><span className="flex-1 text-left"><small>Usando como</small><b>${Store.profileName()}</b></span><${I} n="Repeat" s=${16} /></button>
        <nav>${TABS.map(([r, l, ic]) => html`<button key=${r} className=${tab[0] === r ? 'on' : ''} onClick=${() => go(r)}><${I} n=${ic} />${l}</button>`)}</nav>
        <div className="side-foot"><${I} n=${st === 'nuvem' ? 'Cloud' : 'CloudOff'} s=${16} />${st === 'nuvem' ? 'Sincronizado' : st === 'sincronizando' ? 'Sincronizando…' : 'Só neste aparelho'}</div>
      </aside>
      <header className="top"><div className="brandmark"><img src="brand/logo.svg" alt="MetaFit" /></div><button className="who-sm" aria-label=${'Trocar pessoa, usando ' + Store.profileName()} onClick=${() => setPeople(true)}><span className="av">${Store.profileName().slice(0, 1).toUpperCase()}</span></button></header>
      <${PeopleModal} open=${people} onClose=${() => setPeople(false)} go=${go} />
      <main className="main">${Store.storageError ? html`<p className="flag bad mb-4">O armazenamento deste navegador está cheio e os últimos dados podem não ter sido salvos aqui. Exporte um backup no Perfil e apague fotos antigas.</p>` : null}${sub ? html`<${SubNav} items=${sub} value=${route} go=${go} />` : null}<${Page} key=${route + Store.pid} go=${go} params=${params} only=${route === 'glicose' ? 'glicose' : null} kind=${route} /></main>
      <nav className="bottom" aria-label="Principal">${TABS.map(([r, l, ic]) => html`<button key=${r} className=${tab[0] === r ? 'on' : ''} aria-current=${tab[0] === r ? 'page' : undefined} onClick=${() => go(r)}><span className="ic"><${I} n=${ic} s=${22} /></span><span>${l}</span></button>`)}</nav>
      ${wiz ? (skipIntro ? html`<${Wizard} onDone=${() => { setWiz(false); Store.update('settings', s => Object.assign({}, s, { wizardDone: true, onboarded: true })); }} />` : html`<${Intro} onDone=${closeIntro} />`) : null}
      <div className="toasts" aria-live="polite">${toasts.map(t => html`<div key=${t.id} className=${'toast ' + t.kind}>${t.msg}</div>`)}</div>
      ${dlg ? html`<div className="modal-bg"><div className="modal" role="alertdialog" aria-modal="true"><p className="text-lg">${dlg.text}</p><div className="flex gap-2 mt-4 justify-end"><${Btn} kind="ghost" onClick=${() => { dlg.res(false); setDlg(null); }}>Cancelar</${Btn}><${Btn} kind=${/apagar|descartar/i.test(dlg.okLabel) ? 'danger' : 'pri'} onClick=${() => { dlg.res(true); setDlg(null); }}>${dlg.okLabel}</${Btn}></div></div></div>` : null}
    </div>`;
  }

  // ---------- inicialização ----------
  Store.loadProfiles();
  Store.load();
  if (!Store.S.plan) Store.S.plan = M.makePlan(Store.S.profile);
  const root = ReactDOM.createRoot(document.getElementById('root'));
  root.render(html`<${App} />`);
  const boot = document.getElementById('boot'); if (boot) boot.remove();
  setTimeout(() => { Store.connect(); AI.init(); }, 0);
})();
