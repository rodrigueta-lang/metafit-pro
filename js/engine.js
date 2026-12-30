/* MetaFit Pro — motor: armazenamento, sincronização, cálculos, cardápio, treino e IA */
(function () {
  const { DIETS, FOODS, byName, TEMPLATES, EXERCISES, DAYS, SPLITS, GOALS, BEGINNER_SWAP, portionsFor } = window.MF_DATA;
  const KEYS = ['profile', 'menu', 'plan', 'favs', 'shop', 'evo', 'settings'];
  const LS = window.MF_LS || 'metafit:';

  // ---------- utilidades ----------
  const pad = n => String(n).padStart(2, '0');
  const dkey = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseD = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = parseD(k); d.setDate(d.getDate() + n); return dkey(d); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const r0 = x => Math.round(x || 0);
  const r1 = x => Math.round((x || 0) * 10) / 10;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const monthOf = k => k.slice(0, 7);
  const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const WDL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const fmtD = k => { const d = parseD(k); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); };
  const mondayOf = k => { const d = parseD(k); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return dkey(d); };

  // ---------- estado padrão ----------
  const defaults = () => ({
    profile: {
      name: '', weight: 101, height: 170, age: 35, sex: 'm', activity: 1.375, goalRate: 0.75,
      proteinPerKg: 1.8, waterL: 0, diet: 'equilibrada', vegetarian: false, meds: [], pregnant: false, kidney: false, favorites: ['frango', 'ovos', 'arroz', 'feijão', 'carne moída', 'salada'],
      restrictions: [], mealsPerDay: 4, cookTime: 'rapido', gymDays: [1, 3, 5], workoutMin: 60, cardioMin: 20,
      startWeight: 101, goalWeight: 85, goal: 'gordura', level: 'iniciante',
    },
    menu: null, plan: null, favs: [], shop: { checked: {}, extra: [] },
    evo: [], settings: { ai: true, sync: true, onboarded: false, wizardDone: false },
    months: {},
  });

  // ---------- armazenamento local + nuvem ----------
  const Store = {
    S: null, stamps: {}, db: null, uid: null, listeners: new Set(), syncState: 'local', timers: {},
    pid: 'p1', profiles: [{ id: 'p1', name: '' }], profT: 0,
    lk() { return LS + (this.pid === 'p1' ? '' : this.pid + ':'); },
    dk(key, pid = this.pid) { return pid === 'p1' ? key : pid + '__' + key; },
    loadProfiles() {
      try { const w = JSON.parse(localStorage.getItem(LS + 'profiles') || 'null'); if (w && Array.isArray(w.list) && w.list.length) { this.profiles = w.list; this.profT = w.t || 0; } } catch (e) { }
      try { const a = localStorage.getItem(LS + 'activeProfile'); if (a && this.profiles.some(x => x.id === a)) this.pid = a; } catch (e) { }
    },
    saveProfiles(push = true) {
      this.profT = Date.now();
      try { localStorage.setItem(LS + 'profiles', JSON.stringify({ t: this.profT, list: this.profiles })); } catch (e) { }
      if (push && this.db && this.S.settings.sync) this.db.doc('data/users/' + this.uid + '/_profiles').set({ t: this.profT, d: JSON.stringify(this.profiles) }).catch(() => { });
      this.emit();
    },
    profileName(id = this.pid) { const p = this.profiles.find(x => x.id === id); return (p && p.name) || (id === 'p1' ? 'Eu' : 'Pessoa'); },
    async flush() { for (const key of Object.keys(this.timers)) { clearTimeout(this.timers[key]); delete this.timers[key]; if (this.db && this.S.settings.sync) await this.push(key); } },
    async switchTo(id) {
      if (id === this.pid) return;
      await this.flush();
      this.pid = id; this.stamps = {}; this.ready = false;
      try { localStorage.setItem(LS + 'activeProfile', id); } catch (e) { }
      this.load(); this.emit();
      this.connect();
    },
    async addProfile(name) {
      const id = 'p' + Date.now().toString(36);
      this.profiles = this.profiles.concat({ id, name });
      this.saveProfiles();
      await this.switchTo(id);
      this.update('profile', p => Object.assign({}, p, { name }));
    },
    renameProfile(id, name) { this.profiles = this.profiles.map(x => x.id === id ? Object.assign({}, x, { name }) : x); this.saveProfiles(); },
    load() {
      const S = defaults();
      const rd = key => { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (e) { console.warn('registro corrompido', key, e); return null; } };
      KEYS.forEach(k => { const w = rd(this.lk() + k); if (w) { S[k] = w.d; this.stamps[k] = w.t || 0; } });
      let idx = rd(this.lk() + 'monthsIndex') || [];
      try { for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); if (key && key.startsWith(this.lk() + 'm:')) idx.push(key.slice((this.lk() + 'm:').length)); } } catch (e) { }
      [...new Set(idx)].forEach(m => { const w = rd(this.lk() + 'm:' + m); if (w && w.d) { S.months[m] = w.d; this.stamps['days-' + m] = w.t || 0; } });
      S.profile = Object.assign(defaults().profile, S.profile || {});
      S.settings = Object.assign(defaults().settings, S.settings || {});
      S.shop = Object.assign({ checked: {}, extra: [] }, S.shop || {});
      this.S = S;
      return S;
    },
    emit() { this.listeners.forEach(f => f(this.S)); },
    writeLocal(key) {
      try {
        if (key.startsWith('days-')) {
          const m = key.slice(5);
          if (this.S.months[m]) localStorage.setItem(this.lk() + 'm:' + m, JSON.stringify({ t: this.stamps[key], d: this.S.months[m] }));
          else localStorage.removeItem(this.lk() + 'm:' + m);
          localStorage.setItem(this.lk() + 'monthsIndex', JSON.stringify(Object.keys(this.S.months)));
        } else localStorage.setItem(this.lk() + key, JSON.stringify({ t: this.stamps[key], d: this.S[key] }));
        this.storageError = false;
      } catch (e) { console.warn('falha ao salvar local', e); if (!this.storageError) { this.storageError = true; setTimeout(() => this.emit(), 0); } }
    },
    touch(key) {
      this.stamps[key] = Date.now();
      this.writeLocal(key);
      if (this.db && this.S.settings.sync) {
        clearTimeout(this.timers[key]);
        this.timers[key] = setTimeout(() => { delete this.timers[key]; this.push(key); }, 1200);
      }
    },
    set(key, val) { this.S = Object.assign({}, this.S, { [key]: val }); this.touch(key); this.emit(); },
    update(key, fn) { this.set(key, fn(this.S[key])); },
    day(k) { const m = this.S.months[monthOf(k)] || {}; return m[k] || { meals: [], water: 0, workout: null }; },
    setDay(k, fn) {
      const mk = monthOf(k);
      const month = Object.assign({}, this.S.months[mk] || {});
      month[k] = Object.assign(fn(Object.assign({ meals: [], water: 0, workout: null }, month[k] || {})), { _t: Date.now() });
      this.S = Object.assign({}, this.S, { months: Object.assign({}, this.S.months, { [mk]: month }) });
      this.touch('days-' + mk); this.emit();
    },
    allDays() {
      const out = {};
      Object.values(this.S.months).forEach(m => Object.assign(out, m));
      return out;
    },
    async push(key) {
      if (!this.db) return;
      try {
        this.syncState = 'sincronizando'; this.emit();
        const data = key.startsWith('days-') ? this.S.months[key.slice(5)] : this.S[key];
        await this.db.doc('data/users/' + this.uid + '/' + this.dk(key)).set({ t: this.stamps[key], d: JSON.stringify(data ?? null) });
        this.syncState = 'nuvem'; this.emit();
      } catch (e) { console.warn('sync falhou', e); this.syncState = 'erro'; this.emit(); }
    },
    async connect() {
      try { return await this._connect(); } finally { this.ready = true; this.emit(); }
    },
    async _connect() {
      try {
        const db = await window.claude?.use?.('db');
        const user = await window.claude?.use?.('user');
        if (!db || !user) { this.syncState = 'local'; this.emit(); return; }
        const id = await user.id();
        if (!id) return;
        this.db = db; this.uid = id;
        if (!this.S.settings.sync) { this.syncState = 'local'; this.emit(); return; }
        this.syncState = 'sincronizando'; this.emit();
        const pidAtStart = this.pid;
        const snap = await db.collection('data/users/' + id).get();
        if (this.pid !== pidAtStart) return;
        if (snap.metadata && snap.metadata.fromCache) { /* sem confirmação do servidor: não sobrescreve */ }
        const remote = {};
        const pref = this.pid === 'p1' ? null : this.pid + '__';
        (snap.docs || []).forEach(d => {
          if (d.id === '_profiles') {
            const w = d.data(); let list = null; try { list = JSON.parse(w.d); } catch (e) { }
            if (Array.isArray(list)) {
              const byId = new Map(this.profiles.map(x => [x.id, x]));
              list.forEach(x => { if (!byId.has(x.id) || (w.t > this.profT && x.name)) byId.set(x.id, x); });
              const merged = [...byId.values()];
              if (JSON.stringify(merged) !== JSON.stringify(this.profiles)) { this.profiles = merged; this.saveProfiles(merged.length > list.length); }
            }
            return;
          }
          if (pref) { if (d.id.startsWith(pref)) remote[d.id.slice(pref.length)] = d.data(); }
          else if (!d.id.includes('__')) remote[d.id] = d.data();
        });
        if (!(snap.docs || []).some(d => d.id === '_profiles') && this.profiles.length) this.saveProfiles(true);
        let changed = false;
        Object.entries(remote).forEach(([key, w]) => {
          if (!w || typeof w.t !== 'number') return;
          let val = null; try { val = JSON.parse(w.d); } catch (e) { return; }
          if (key.startsWith('days-')) {
            // mescla dia a dia: vence a versão mais nova de cada dia
            const m = key.slice(5), loc = this.S.months[m] || {}, rem = val || {};
            const merged = Object.assign({}, loc);
            let localNewer = false, remoteNewer = false;
            new Set(Object.keys(loc).concat(Object.keys(rem))).forEach(d => {
              const a = loc[d], b = rem[d];
              if (b && !a) { merged[d] = b; remoteNewer = true; return; }
              if (a && !b) { localNewer = true; return; }
              if ((a._t || 0) === (b._t || 0)) return;
              const mix = mergeDay(a, b);
              if (JSON.stringify(mix) !== JSON.stringify(a)) { merged[d] = mix; remoteNewer = true; }
              if (JSON.stringify(mix) !== JSON.stringify(b)) localNewer = true;
            });
            if (val === null && (this.stamps[key] || 0) < w.t) { /* mês apagado em outro aparelho */ const nm = Object.assign({}, this.S.months); delete nm[m]; this.S = Object.assign({}, this.S, { months: nm }); this.stamps[key] = w.t; this.writeLocal(key); changed = true; return; }
            if (remoteNewer) { this.S = Object.assign({}, this.S, { months: Object.assign({}, this.S.months, { [m]: merged }) }); changed = true; }
            this.stamps[key] = localNewer ? Math.max(Date.now(), w.t + 1) : Math.max(w.t, this.stamps[key] || 0);
            this.writeLocal(key);
          } else if ((key === 'evo' || key === 'favs') && Array.isArray(val)) {
            // listas: união por id (apagados ficam marcados com deleted)
            const loc = this.S[key] || [];
            const byId = new Map(loc.map(x => [x.id, x]));
            let rem = false, locMore = false;
            val.forEach(x => { const l = byId.get(x.id); if (!l) { byId.set(x.id, x); rem = true; } else if (x.deleted && !l.deleted) { byId.set(x.id, x); rem = true; } });
            loc.forEach(x => { const r = val.find(y => y.id === x.id); if (!r || (x.deleted && !r.deleted)) locMore = true; });
            if (rem) { this.S = Object.assign({}, this.S, { [key]: [...byId.values()] }); changed = true; }
            this.stamps[key] = locMore ? Math.max(Date.now(), w.t + 1) : Math.max(w.t, this.stamps[key] || 0);
            this.writeLocal(key);
          } else if (w.t > (this.stamps[key] || 0) && KEYS.includes(key)) {
            this.stamps[key] = w.t;
            this.S = Object.assign({}, this.S, { [key]: val });
            this.writeLocal(key); changed = true;
          }
        });
        if (!(snap.metadata && snap.metadata.fromCache)) {
          const localKeys = KEYS.concat(Object.keys(this.S.months).map(m => 'days-' + m));
          for (const key of localKeys) {
            if ((this.stamps[key] || 0) > ((remote[key] && remote[key].t) || 0)) await this.push(key);
          }
        }
        for (const key of ['plan', 'profile', 'settings']) if (!remote[key] && this.S[key]) { this.stamps[key] = Date.now(); this.writeLocal(key); await this.push(key); }
        this.S.profile = Object.assign(defaults().profile, this.S.profile || {});
        this.S.settings = Object.assign(defaults().settings, this.S.settings || {});
        this.syncState = 'nuvem';
        if (changed) this.S = Object.assign({}, this.S);
        this.emit();
      } catch (e) { console.warn('conexão com a nuvem falhou', e); this.syncState = 'local'; this.emit(); }
    },
    replaceAll(data) {
      const oldMonths = Object.keys(this.S.months || {});
      const S = defaults();
      KEYS.forEach(k => { if (data[k] !== undefined) S[k] = data[k]; });
      S.months = data.months || {};
      S.profile = Object.assign(defaults().profile, S.profile || {});
      S.settings = Object.assign(defaults().settings, S.settings || {});
      this.S = S;
      KEYS.forEach(k => this.touch(k));
      new Set(oldMonths.concat(Object.keys(S.months))).forEach(m => this.touch('days-' + m));
      this.emit();
    },
  };

  // junta o mesmo dia vindo de dois aparelhos: refeições por id, água pelo maior valor, treino mais recente
  function mergeDay(a, b) {
    const newer = (b._t || 0) > (a._t || 0) ? b : a;
    const del = new Set([...(a.deleted || []), ...(b.deleted || [])]);
    const meals = new Map();
    [...(a.meals || []), ...(b.meals || [])].forEach(m => { if (!del.has(m.id)) meals.set(m.id, m); });
    return Object.assign({}, newer, { meals: [...meals.values()].sort((x, y) => String(x.time || '').localeCompare(String(y.time || ''))), water: Math.max(+a.water || 0, +b.water || 0), deleted: [...del], _t: Math.max(a._t || 0, b._t || 0) });
  }

  // ---------- fotos (IndexedDB, só neste aparelho) ----------
  const Photos = {
    _db: null,
    open() {
      if (this._db) return this._db;
      this._db = new Promise((res, rej) => {
        try {
          const rq = indexedDB.open('metafit-photos', 1);
          rq.onupgradeneeded = () => rq.result.createObjectStore('p');
          rq.onsuccess = () => res(rq.result);
          rq.onerror = () => rej(rq.error);
        } catch (e) { rej(e); }
      });
      return this._db;
    },
    async put(id, dataUrl) { const db = await this.open(); return new Promise((res, rej) => { const tx = db.transaction('p', 'readwrite'); tx.objectStore('p').put(dataUrl, id); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); },
    async get(id) { try { const db = await this.open(); return await new Promise(res => { const rq = db.transaction('p').objectStore('p').get(id); rq.onsuccess = () => res(rq.result || null); rq.onerror = () => res(null); }); } catch (e) { return null; } },
    async del(id) { try { const db = await this.open(); db.transaction('p', 'readwrite').objectStore('p').delete(id); } catch (e) { } },
    async all() { try { const db = await this.open(); return await new Promise(res => { const out = {}; const rq = db.transaction('p').objectStore('p').openCursor(); rq.onsuccess = () => { const c = rq.result; if (c) { out[c.key] = c.value; c.continue(); } else res(out); }; rq.onerror = () => res(out); }); } catch (e) { return {}; } },
  };

  // reduz a imagem: devolve {blob, dataUrl}
  function shrink(file, max = 900, q = 0.72) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        const dataUrl = c.toDataURL('image/jpeg', q);
        c.toBlob(blob => res({ blob, dataUrl }), 'image/jpeg', q);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Imagem inválida')); };
      img.src = url;
    });
  }

  // ---------- cálculos ----------
  const dietSig = p => [safety(p).diet, p.vegetarian ? 'v' : '', (p.restrictions || []).slice().sort().join(','), (p.meds || []).slice().sort().join(',')].join('|');
  // segurança: o que cada condição de saúde muda no plano
  function safety(p) {
    const meds = p.meds || [], warn = [];
    let diet = DIETS[p.diet] ? p.diet : 'equilibrada';
    const hypo = meds.includes('insulina') || meds.includes('sulfonilureia');
    const preg = p.sex === 'f' && !!p.pregnant, minor = (+p.age || 30) < 18;
    const imc0 = (+p.weight || 70) / Math.pow((+p.height || 170) / 100, 2), under = imc0 < 18.5;
    if (under) warn.push('IMC abaixo de 18,5: o app não corta calorias. Procure um médico ou nutricionista.');
    if (preg && diet !== 'equilibrada') { diet = 'equilibrada'; warn.push('Na gestação e na amamentação o app usa a dieta equilibrada e não corta calorias. Siga o seu obstetra.'); }
    else if (preg) warn.push('Na gestação e na amamentação o app não corta calorias. Siga o seu obstetra.');
    if (minor) warn.push('Para menores de 18 anos o app não corta calorias. Procure um nutricionista.');
    if (diet === 'keto' && (meds.includes('sglt2') || hypo || p.kidney)) { diet = 'lc'; warn.push('Cetogênica bloqueada para a sua condição (remédio ou rins): usamos low carb. Só faça cetogênica com acompanhamento médico.'); }
    if (p.kidney && (diet === 'lc' || diet === 'keto')) warn.push('Com doença nos rins, a proteína fica mais baixa. Confirme a dieta com seu nefrologista.');
    if (hypo) warn.push('Você usa insulina ou remédio que baixa o açúcar (glibenclamida, glimepirida, gliclazida). Comer menos pode causar hipoglicemia: fale com seu médico para ajustar a dose ANTES de começar.');
    if (meds.includes('sglt2') && (diet === 'lc' || diet === 'keto')) { diet = 'lc_mod'; warn.push('Com dapagliflozina ou empagliflozina, pouco carboidrato pode causar cetoacidose: o app usa no máximo a low carb moderada. Fale com seu médico.'); }
    if (diet === 'keto') warn.push('Primeiras 2 semanas na cetogênica: capriche na água, no sal (caldo de carne/legumes), em folhas verdes e abacate para evitar dor de cabeça e cansaço.');
    return { diet, warn, hypo, preg, minor, under };
  }
  function metrics(p) {
    const w = +p.weight || 0, h = +p.height || 1, a = +p.age || 30, hm = h / 100;
    const imc = w / (hm * hm);
    const sf = safety(p);
    const tmb = 10 * w + 6.25 * h - 5 * a + (p.sex === 'f' ? -161 : 5);
    const tdee = tmb * (+p.activity || 1.2);
    const goal = GOALS[p.goal] || {};
    const ideal = 22 * hm * hm;
    const adj = imc >= 30 ? ideal + 0.25 * (w - ideal) : w; // peso ajustado para obesidade
    let kcal;
    if (sf.preg || sf.minor || sf.under) kcal = tdee;
    else if (goal.surplus) kcal = tdee * (1 + goal.surplus);
    else {
      const wantedDef = (+p.goalRate || 0) * 7700 / 7;
      const maxDef = tdee * (sf.hypo ? 0.15 : 0.25);
      const floor = (p.sex === 'f' ? 1200 : 1500) + (sf.hypo ? 200 : 0);
      kcal = Math.max(tdee - Math.min(wantedDef, maxDef), Math.min(floor, tdee));
    }
    kcal = Math.round(kcal / 10) * 10;
    const ppk = p.kidney ? 0.8 : (+p.proteinPerKg || 1.8);
    const protein = Math.round(Math.min(adj * ppk, kcal * 0.35 / 4));
    const D = DIETS[sf.diet] || {};
    let fat, carb;
    if (D.cMax) {
      carb = clamp(Math.round((kcal - protein * 4 - kcal * 0.3) / 4), D.cMin || 20, D.cMax);
      fat = Math.round((kcal - protein * 4 - carb * 4) / 9);
    } else {
      fat = Math.round(kcal * 0.28 / 9);
      carb = Math.max(100, Math.round((kcal - protein * 4 - fat * 9) / 4));
    }
    const deficit = Math.round(tdee - kcal);
    let imcLabel = 'Peso normal';
    if (imc < 18.5) imcLabel = 'Abaixo do peso'; else if (imc >= 40) imcLabel = 'Obesidade grau III'; else if (imc >= 35) imcLabel = 'Obesidade grau II'; else if (imc >= 30) imcLabel = 'Obesidade grau I'; else if (imc >= 25) imcLabel = 'Sobrepeso';
    const autoWater = clamp(Math.round(35 * adj / 100) * 100, 2000, 4000) + (sf.diet === 'keto' ? 500 : 0);
    const waterMl = +p.waterL > 0 ? Math.round(+p.waterL * 1000) : autoWater;
    return { imc: r1(imc), imcLabel, tmb: r0(tmb), tdee: r0(tdee), kcal, protein, fat, carb, carbMax: D.cMax || null, diet: sf.diet, dietLabel: (DIETS[sf.diet] || {}).label, warn: sf.warn, deficit, waterMl, waterL: r1(waterMl / 1000), weeklyLoss: r1(Math.max(0, deficit) * 7 / 7700) };
  }

  const GIV = { B: 1, M: 2, A: 3 };
  function foodMacro(food, g) { const k = g / 100; return { name: food.name, g: r0(g), kcal: r0(food.kcal * k), p: r1(food.p * k), c: r1(food.c * k), f: r1(food.f * k), gi: food.gi, group: food.group }; }
  function sum(items) { return items.reduce((a, x) => ({ kcal: a.kcal + (+x.kcal || 0), p: a.p + (+x.p || 0), c: a.c + (+x.c || 0), f: a.f + (+x.f || 0) }), { kcal: 0, p: 0, c: 0, f: 0 }); }
  const STOP = new Set(['zero', 'natural', 'cozido', 'cozida', 'integral', 'grelhado', 'assado', 'assada', 'refogado', 'refogada', 'comum', 'fatiado', 'inteiro', 'desnatado', 'médio', 'açúcar', '(sem', 'açúcar)']);
  function guessFood(name) {
    const n = (name || '').toLowerCase();
    let best = null, score = 0;
    FOODS.forEach(f => {
      const words = f.name.toLowerCase().split(/[\s()]+/).filter(w => w.length > 3 && !STOP.has(w));
      const s = words.filter(w => n.includes(w)).length;
      if (s > score) { score = s; best = f; }
    });
    return best;
  }
  // Impacto glicêmico estimado pela carga de carboidrato, IG e "freios" (fibra, proteína, gordura)
  // carga glicêmica da refeição (IG × carboidrato / 100), ajustada por fibra/proteína
  const GIN = { B: 40, M: 60, A: 80 };
  function glycemic(items) {
    let cg = 0, vegG = 0, prot = 0;
    items.forEach(x => {
      const f = x.gi ? x : guessFood(x.name) || {};
      const gi = x.gi || f.gi || 'M';
      cg += (+x.c || 0) * (GIN[gi] || 60) / 100;
      if ((x.group || f.group) === 'veg') vegG += +x.g || 0;
      prot += +x.p || 0;
    });
    if (vegG >= 100) cg *= 0.85;
    if (prot >= 25) cg *= 0.9;
    return cg < 11 ? 'Baixo' : cg < 20 ? 'Médio' : 'Alto';
  }
  function plate(items) {
    let veg = 0, prot = 0, carb = 0, other = 0;
    items.forEach(x => {
      const f = x.group ? x : guessFood(x.name) || {};
      const g = +x.g || 0, grp = x.group || f.group;
      if (grp === 'veg') veg += g; else if (grp === 'prot' || grp === 'lat') prot += g; else if (grp === 'carb' || grp === 'fruta') carb += g; else other += g;
    });
    const t = veg + prot + carb + other || 1;
    return { veg: r0(veg / t * 100), prot: r0(prot / t * 100), carb: r0(carb / t * 100), outros: r0(other / t * 100) };
  }
  const curDiet = () => { try { return safety(Store.S.profile).diet; } catch (e) { return 'equilibrada'; } };
  const isLC = d => d === 'lc' || d === 'keto';
  function plateVerdict(pl) {
    const lc = isLC(curDiet()), cMax = lc ? 15 : 35;
    const ok = pl.veg >= 40 && pl.prot >= 18 && pl.prot <= 45 && pl.carb <= cMax;
    const tips = [];
    if (pl.veg < 40) tips.push('mais vegetais (meta 50%)');
    if (pl.prot < 18) tips.push('mais proteína (meta 25%)');
    if (pl.carb > cMax) tips.push(lc ? 'menos carboidrato (na low carb, até 10–15% do prato)' : 'menos carboidrato (meta 25%)');
    return { ok, text: ok ? 'Prato equilibrado: bateu o método do prato.' : 'Ajuste: ' + tips.join(', ') + '.' };
  }
  function tipFor(meal) {
    const t = [];
    if (meal.p >= 30) t.push('Bom aporte proteico'); else t.push('Proteína baixa: some um ovo, frango ou iogurte');
    if (meal.gi === 'Alto') t.push(isLC(curDiet()) ? 'troque o carboidrato por legumes, folhas ou arroz de couve-flor' : 'troque parte do carboidrato por legumes ou feijão para segurar a glicemia');
    else if ((meal.plate || {}).veg < 30) t.push('adicione folhas verdes antes do prato para segurar a glicemia');
    else t.push('boa escolha para a glicemia');
    return t.join(', ') + '.';
  }
  function buildMeal(items, extra = {}) {
    const tot = sum(items);
    const meal = Object.assign({ id: uid(), time: new Date().toTimeString().slice(0, 5), items, kcal: r0(tot.kcal), p: r1(tot.p), c: r1(tot.c), f: r1(tot.f) }, extra);
    meal.gi = extra.gi || glycemic(items);
    meal.plate = extra.plate || plate(items);
    meal.tip = extra.tip || tipFor(meal);
    return meal;
  }

  // ---------- cardápio ----------
  const SLOT_SPLIT = {
    3: [['cafe', 'Café da manhã', 0.3], ['almoco', 'Almoço', 0.4], ['jantar', 'Jantar', 0.3]],
    4: [['cafe', 'Café da manhã', 0.25], ['almoco', 'Almoço', 0.35], ['lanche', 'Lanche', 0.15], ['jantar', 'Jantar', 0.25]],
    5: [['cafe', 'Café da manhã', 0.2], ['lanche', 'Lanche da manhã', 0.1], ['almoco', 'Almoço', 0.3], ['lanche', 'Lanche da tarde', 0.15], ['jantar', 'Jantar', 0.25]],
  };
  const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function blocked(food, restrictions) {
    const hay = norm(food.name + ' ' + food.tags);
    return restrictions.some(r => {
      const n = norm(r).trim();
      if (!n) return false;
      if (n === 'lactose') return hay.includes('lactose') && !hay.includes('sem-lactose');
      if (n === 'gluten') return hay.includes('gluten');
      if (n.startsWith('acucar')) return norm(food.tags).includes('acucar');
      if (n === 'ovo' || n === 'ovos') return hay.includes('ovo');
      return hay.includes(n) || n.split(' ').every(w => w.length > 2 && hay.includes(w));
    });
  }
  const MEAT = /frango|carne|porco|peixe|frutos do mar|embutido|bacon|sardinha|atum|tilapia|salmao|camarao|presunto|linguica|calabresa|peru|bife|picanha|hamburguer|lombo|costela/;
  const tplCarb = t => t.items.reduce((a, it) => a + (byName[it.food] ? byName[it.food].c * it.g / 100 : 0), 0);
  function tplAllowed(t, p) {
    if (!t.items.every(it => byName[it.food] && !blocked(byName[it.food], p.restrictions || []))) return false;
    if (p.vegetarian && t.items.some(it => MEAT.test(norm(byName[it.food].tags)))) return false;
    const d = safety(p).diet;
    if (t.lcOnly && d === 'equilibrada') return false;
    if (d === 'lc' && tplCarb(t) > 25) return false;
    if (d === 'keto' && tplCarb(t) > 10) return false;
    return true;
  }
  function tplScore(t, p) {
    const favs = (p.favorites || []).map(norm);
    let s = 0;
    t.items.forEach(it => { const h = norm(it.food + ' ' + (byName[it.food] || {}).tags); favs.forEach(f => { if (f && (h.includes(f) || f.split(' ').some(w => w.length > 3 && h.includes(w)))) s += 2; }); });
    if (p.cookTime === 'rapido' && t.time === 'r') s += 2;
    if (p.cookTime === 'elaborado' && t.time === 'e') s += 1;
    return s;
  }
  function scaleTemplate(t, kcalTarget, protTarget, carbTarget) {
    let fixed = 0, scal = 0, pScal = 0, pFix = 0;
    t.items.forEach(it => { const f = byName[it.food]; const m = foodMacro(f, it.g); if (it.role === 'x') { fixed += m.kcal; pFix += m.p; } else { scal += m.kcal; if (it.role === 'p') pScal += m.p; } });
    let s = scal > 0 ? clamp((kcalTarget - fixed) / scal, 0.5, 2.2) : 1;
    // garante proteína mínima escalando a parte proteica separadamente
    let sp = s;
    if (protTarget && pScal > 0 && pFix + pScal * s < protTarget * 0.85) sp = clamp((protTarget * 0.9 - pFix) / pScal, s, 2);
    else if (protTarget && pScal > 0 && pFix + pScal * s > protTarget * 1.25) sp = clamp((protTarget * 1.1 - pFix) / pScal, 0.5, s);
    // proteína reduzida: a diferença de calorias vai para o carboidrato (sem dieta low carb)
    let sc = Math.min(s, 1.5);
    if (sp < s && !carbTarget) {
      let pK = 0, cK0 = 0;
      t.items.forEach(it => { const m = foodMacro(byName[it.food], it.g); if (it.role === 'p') pK += m.kcal; else if (it.role === 'c') cK0 += m.kcal; });
      if (cK0 > 0) sc = clamp(s + (s - sp) * pK / cK0, s, 1.8);
    }
    const items = t.items.map(it => {
      const f = byName[it.food];
      const k = it.role === 'x' ? 1 : it.role === 'p' ? sp : sc;
      let g = Math.min(it.g * k, it.g * 2, f.group === 'prot' || f.group === 'lat' ? Math.max(it.g, 250) : 400);
      g = g >= 40 ? Math.round(g / 5) * 5 : Math.round(g);
      return foodMacro(f, g);
    });
    // compensa o excesso de proteína tirando carboidrato
    const tot = sum(items);
    if (tot.kcal > kcalTarget * 1.12) {
      const over = tot.kcal - kcalTarget;
      const cItems = items.filter((x, i) => t.items[i].role === 'c');
      const cK = cItems.reduce((a, x) => a + x.kcal, 0);
      if (cK > 0) {
        const f2 = clamp(1 - over / cK, 0.4, 1);
        items.forEach((x, i) => { if (t.items[i].role === 'c') { const food = byName[x.name]; let g = x.g * f2; g = g >= 40 ? Math.round(g / 5) * 5 : Math.round(g); Object.assign(x, foodMacro(food, g)); } });
      }
    }
    // faltou caloria (ex.: ganhar massa): aumenta o carboidrato e depois completa com azeite
    if (!carbTarget) {
      const t4 = sum(items);
      if (t4.kcal < kcalTarget * 0.88) {
        const cIdx = items.map((x, i) => i).filter(i => t.items[i].role === 'c');
        const cK = cIdx.reduce((a, i) => a + items[i].kcal, 0);
        if (cK > 0) { const f4 = Math.min(1 + (kcalTarget * 0.95 - t4.kcal) / cK, 2); cIdx.forEach(i => { const food = byName[items[i].name]; let g = Math.min(items[i].g * f4, t.items[i].g * 3, 600); g = g >= 40 ? Math.round(g / 5) * 5 : Math.round(g); Object.assign(items[i], foodMacro(food, g)); }); }
        const t5 = sum(items);
        if (t5.kcal < kcalTarget * 0.88) { const az = byName['Azeite de oliva']; const add = Math.round(clamp((kcalTarget * 0.95 - t5.kcal) / 8.84, 0, 20)); if (add >= 3) { const ex = items.find(x => x.name === az.name); if (ex) Object.assign(ex, foodMacro(az, ex.g + add)); else items.push(foodMacro(az, add)); } }
      }
    }
    // dieta com teto de carboidrato: corta o carbo e completa com gordura boa
    if (carbTarget) {
      const t2 = sum(items);
      if (t2.c > carbTarget * 1.1) {
        const cIdx = items.map((x, i) => i).filter(i => t.items[i].role === 'c');
        const cC = cIdx.reduce((a, i) => a + items[i].c, 0);
        if (cC > 0) { const f3 = clamp(1 - (t2.c - carbTarget) / cC, 0.2, 1); cIdx.forEach(i => { const food = byName[items[i].name]; let g = items[i].g * f3; g = g >= 40 ? Math.round(g / 5) * 5 : Math.round(g); Object.assign(items[i], foodMacro(food, g)); }); }
      }
      const t3 = sum(items);
      if (t3.kcal < kcalTarget * 0.88) {
        const az = byName['Azeite de oliva'];
        const add = Math.round(clamp((kcalTarget * 0.95 - t3.kcal) / 8.84, 0, 30));
        if (add >= 3) { const ex = items.find(x => x.name === az.name); if (ex) Object.assign(ex, foodMacro(az, Math.min(ex.g + add, 30))); else items.push(foodMacro(az, add)); }
      }
    }
    return items;
  }
  function pickTemplate(slot, p, used, exclude) {
    let pool = (TEMPLATES[slot] || []).filter(t => tplAllowed(t, p) && t.id !== exclude);
    // dieta muito restrita sem opção: relaxa um nível (o carbo é cortado na escala)
    const down = { keto: 'lc', lc: 'lc_mod' };
    let d = safety(p).diet;
    while (!pool.length && down[d]) { d = down[d]; const p2 = Object.assign({}, p, { diet: d }); pool = (TEMPLATES[slot] || []).filter(t => tplAllowed(t, p2) && t.id !== exclude); }
    if (!pool.length) return null;
    const ranked = pool.map(t => ({ t, s: tplScore(t, p) - (used[t.id] || 0) * 3 + Math.random() * 2.5 })).sort((a, b) => b.s - a.s);
    return ranked[0].t;
  }
  function makeMealFromTpl(t, slotLabel, slot, kcal, prot, carb) {
    const items = scaleTemplate(t, kcal, prot, carb);
    return buildMeal(items, { name: t.name, slot, slotLabel, tplId: t.id, time: undefined });
  }
  function slotsFor(p) { return SLOT_SPLIT[p.mealsPerDay] || SLOT_SPLIT[4]; }
  function generateMenu(p) {
    const m = metrics(p);
    const slots = slotsFor(p);
    const used = {};
    const days = [];
    for (let d = 0; d < 7; d++) {
      const meals = [];
      slots.forEach(([slot, label, share]) => {
        const t = pickTemplate(slot, p, used);
        if (!t) { meals.push({ id: uid(), slot, slotLabel: label, name: 'Sem opção compatível com as restrições', items: [], kcal: 0, p: 0, c: 0, f: 0, gi: 'Baixo', plate: { veg: 0, prot: 0, carb: 0, outros: 0 }, tip: 'Revise as restrições no perfil.' }); return; }
        used[t.id] = (used[t.id] || 0) + 1;
        meals.push(makeMealFromTpl(t, label, slot, m.kcal * share, m.protein * share, m.carbMax ? m.carb * share : null));
      });
      days.push(meals);
    }
    return { weekStart: mondayOf(dkey()), createdAt: Date.now(), by: 'offline', sig: dietSig(p), kcal: m.kcal, protein: m.protein, days };
  }
  function swapMeal(menu, di, mi, p) {
    const m = metrics(p);
    const old = menu.days[di][mi];
    const share = (slotsFor(p).find(s => s[1] === old.slotLabel) || [0, 0, 0.25])[2];
    const used = {};
    menu.days.forEach(d => d.forEach(x => { if (x.tplId) used[x.tplId] = (used[x.tplId] || 0) + 1; }));
    const t = pickTemplate(old.slot, p, used, old.tplId);
    if (!t) return menu;
    const nm = makeMealFromTpl(t, old.slotLabel, old.slot, m.kcal * share, m.protein * share, m.carbMax ? m.carb * share : null);
    const days = menu.days.map((d, i) => i === di ? d.map((x, j) => j === mi ? nm : x) : d);
    return Object.assign({}, menu, { days });
  }
  const SHOP_GROUP = { bebida: 'Bebidas', prot: 'Açougue e proteínas', lat: 'Laticínios e ovos', carb: 'Grãos, pães e tubérculos', veg: 'Hortifruti: verduras e legumes', fruta: 'Hortifruti: frutas', gord: 'Gorduras e oleaginosas', outro: 'Outros' };
  function shoppingList(menu) {
    const agg = {};
    (menu?.days || []).forEach(d => d.forEach(meal => (meal.items || []).forEach(it => {
      const f = byName[it.name] || guessFood(it.name);
      const key = it.name;
      if (!agg[key]) agg[key] = { name: key, g: 0, group: (f && f.group) || it.group || 'outro' };
      agg[key].g += +it.g || 0;
    })));
    const groups = {};
    Object.values(agg).forEach(x => {
      if (/ovo/i.test(x.name) && x.group !== 'carb') x.qty = Math.ceil(x.g / 50) + ' ovos (' + r0(x.g) + ' g)';
      else if (/café/i.test(x.name)) x.qty = Math.ceil(x.g / 10) + ' g de pó (aprox.)';
      else x.qty = x.g >= 1000 ? r1(x.g / 1000) + ' kg' : r0(Math.ceil(x.g / 10) * 10) + ' g';
      const gname = SHOP_GROUP[x.group] || SHOP_GROUP.outro;
      (groups[gname] = groups[gname] || []).push(x);
    });
    Object.values(groups).forEach(l => l.sort((a, b) => a.name.localeCompare(b.name)));
    return groups;
  }

  // ---------- treino ----------
  const OBESE_SWAP = { 'afundo': 'leg-press', 'bulgaro': 'cadeira-extensora', 'mesa-flexora': 'cadeira-flexora', 'agachamento': 'agach-smith', 'terra-romeno': 'stiff' };
  const SAFE_FILL = ['cadeira-extensora', 'cadeira-flexora', 'glute-maquina', 'abducao', 'panturrilha-sentado', 'remada-maquina', 'supino-maquina'];
  const KEEP_REPS = new Set(['stiff', 'terra-romeno', 'agachamento', 'agach-smith']);
  function makePlan(p) {
    const imc = (+p.weight || 80) / Math.pow((+p.height || 170) / 100, 2);
    const careful = p.level === 'nunca' || p.level === 'iniciante' || imc >= 30;
    let n = clamp((p.gymDays || []).length || 3, 1, 7);
    const capped = careful && n > 4;
    if (careful) n = Math.min(n, 4);
    const split = SPLITS[Math.min(n, 6)];
    const goal = GOALS[p.goal] || GOALS.gordura;
    const novice = p.level === 'nunca' || p.level === 'iniciante';
    const days = split.days.map(k => JSON.parse(JSON.stringify(DAYS[k])));
    const min = +p.workoutMin || 60;
    days.forEach(d => {
      // quem está começando: máquinas guiadas no lugar de barra livre
      if (novice) {
        d.exercises.forEach(e => {
          if (!BEGINNER_SWAP[e.exId]) return;
          const cand = [BEGINNER_SWAP[e.exId]].concat((EXERCISES[e.exId] || {}).alts || []);
          const sw = cand.find(a => EXERCISES[a] && EXERCISES[a].equip !== 'barra' && !d.exercises.some(x => x.exId === a));
          if (sw) e.exId = sw;
        });
      }
      // obesidade: tira exercícios instáveis e de impacto
      if (imc >= 30) d.exercises.forEach(e => { if (OBESE_SWAP[e.exId]) e.exId = OBESE_SWAP[e.exId]; if (e.exId === 'prancha') e.reps = '15-30'; });
      // sem exercício repetido no mesmo dia
      const seen = new Set();
      d.exercises = d.exercises.filter(e => {
        if (!seen.has(e.exId)) { seen.add(e.exId); return true; }
        const grp = (EXERCISES[e.exId] || {}).group;
        const alt = SAFE_FILL.find(a => !seen.has(a) && EXERCISES[a] && (EXERCISES[a].group === grp || ['pernas', 'posterior', 'glúteo'].includes(grp) === ['pernas', 'posterior', 'glúteo'].includes(EXERCISES[a].group)));
        if (alt) { e.exId = alt; seen.add(alt); return true; }
        return false;
      });
      if (p.level === 'nunca') d.exercises = d.exercises.slice(0, 5);
      if (min <= 45) d.exercises = d.exercises.slice(0, 5);
      d.exercises.forEach(e => {
        const ex = EXERCISES[e.exId];
        if (min <= 45) e.sets = Math.min(e.sets, 3);
        if (min >= 90 && ex.type === 'c') e.sets += 1;
        if (p.level === 'nunca') e.sets = Math.min(e.sets, 3);
        if (goal.reps && ex.group !== 'core') e.reps = KEEP_REPS.has(e.exId) ? '10-12' : goal.reps;
        e.rest = ex.type === 'c' ? goal.restC : goal.restI;
      });
    });
    return { split: split.name, goal: p.goal || 'gordura', level: p.level || 'iniciante', days, createdAt: Date.now(), by: 'offline', notes: capped ? 'Para começar com segurança, montamos 4 treinos por semana. Nos outros dias, faça só caminhada ou bike leve.' : '' };
  }
  // qual treino cai em cada dia da semana
  // cardio começa curto e sobe 5 min por semana até a meta (máx. 30)
  function cardioFor(p, plan) {
    const weeks = Math.floor((Date.now() - (plan?.createdAt || Date.now())) / (7 * 864e5));
    return Math.min(30, +p.cardioMin || 20, 15 + weeks * 5);
  }
  function scheduleMap(p, plan) {
    const map = {};
    const sorted = (p.gymDays || []).slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    sorted.forEach((wd, i) => { map[wd] = plan && plan.days.length ? (i < plan.days.length ? i : -1) : -1; });
    return map;
  }
  // periodização em blocos de 8 semanas
  function phase(plan) {
    const weeks = Math.floor((Date.now() - (plan?.createdAt || Date.now())) / (7 * 864e5));
    const week = weeks % 8 + 1;
    if (weeks < 2) return { week, name: 'Adaptação (aprendendo os movimentos)', setsAdd: -1, reps: null, load: 0.9, light: true };
    if (week <= 4) return { week, name: 'Acumulação (hipertrofia)', setsAdd: 0, reps: null, load: 1 };
    let careful = false;
    try { const p = Store.S.profile; careful = p.level === 'nunca' || p.level === 'iniciante' || (+p.weight || 80) / Math.pow((+p.height || 170) / 100, 2) >= 30; } catch (e) { }
    if (week <= 7) return careful ? { week, name: 'Acumulação (hipertrofia)', setsAdd: 0, reps: null, load: 1 } : { week, name: 'Intensificação (força)', setsAdd: 0, reps: 'low', load: 1 };
    return { week, name: 'Deload (recuperação)', setsAdd: -1, reps: null, load: 0.85, light: true };
  }
  function repsFor(range, ph, exId) {
    if (!ph.reps || !/^\d+-\d+$/.test(range) || (exId && (EXERCISES[exId] || {}).group === 'core')) return range;
    const [a, b] = range.split('-').map(Number);
    return Math.max(4, a - 2) + '-' + Math.max(6, b - 2);
  }
  // último registro de um exercício antes de hoje
  function lastLog(exId, before) {
    const all = Store.allDays();
    const keys = Object.keys(all).filter(k => k < before && all[k].workout && all[k].workout.exercises).sort().reverse();
    for (const k of keys) {
      const ex = all[k].workout.exercises.find(e => e.exId === exId);
      if (ex && ex.sets.some(s => s.done && +s.kg > 0)) { const ld = +all[k].workout.load || 1; return { date: k, sets: ld === 1 ? ex.sets : ex.sets.map(s => Object.assign({}, s, { kg: +s.kg > 0 ? Math.round(s.kg / ld * 2) / 2 : s.kg })), reps: ex.reps, light: ld < 1 }; }
    }
    return null;
  }
  const LOWER = new Set(['pernas', 'posterior', 'glúteo', 'panturrilha']);
  function suggestLoad(exId, reps, before) {
    const last = lastLog(exId, before);
    if (!last) return null;
    const done = last.sets.filter(s => s.done && +s.kg > 0);
    const maxKg = Math.max(...done.map(s => +s.kg));
    const top = +String(reps || last.reps || '').split('-').pop() || 12;
    const hitTop = done.length >= last.sets.length && done.every(s => !s.repsAuto && +s.reps >= top);
    const ex = EXERCISES[exId] || {};
    const step = ex.equip === 'halter' ? 1 : LOWER.has(ex.group) && ex.type === 'c' ? 5 : 2.5;
    return { last, maxKg, next: hitTop ? maxKg + step : maxKg, up: hitTop };
  }
  // carga inicial recomendada quando ainda não há histórico do exercício
  function startLoad(exId, p) {
    const ex = EXERCISES[exId] || {}; const ratio = (window.MF_DATA.START || {})[exId];
    const per = ex.equip === 'halter' && !['agach-goblet'].includes(exId) ? ' por halter' : ex.equip === 'barra' ? ' no total (com a barra)' : ex.equip === 'peso corporal' ? '' : ex.equip === 'polia' ? ' na polia' : ['leg-press', 'hack', 'agach-smith', 'panturrilha-leg'].includes(exId) ? ' de anilhas (sem contar o carrinho/barra)' : ' na máquina';
    if (!ratio) return ex.equip === 'peso corporal' ? { kg: 0, label: 'Peso do corpo', per: '' } : null;
    const w = +p.weight || 80, h = (+p.height || 170) / 100;
    const ideal = 25 * h * h;
    const wEff = w > ideal ? (w + ideal) / 2 : w; // força acompanha a massa magra, não o peso total
    let k = ratio * wEff;
    if (p.sex === 'f') k *= LOWER.has(ex.group) ? 0.75 : 0.55;
    k *= { nunca: 0.7, iniciante: 0.85, intermediario: 1.15 }[p.level] || 0.85;
    k *= { gordura: 0.9, saude: 0.85, definicao: 1, massa: 1.05 }[p.goal] || 1;
    if (+p.age >= 50) k *= 0.85;
    const step = ex.equip === 'halter' ? 1 : ex.equip === 'barra' ? 2.5 : 5;
    let kg = Math.round(k / step) * step;
    if (ex.equip === 'halter') kg = Math.max(2, kg); else if (ex.equip === 'barra') kg = Math.max(exId.includes('rosca') ? 10 : 20, kg); else kg = Math.max(5, kg);
    if (exId === 'barra-fixa-assist') return { kg, label: kg + ' kg de contrapeso (ajuda)', per: '' };
    return { kg, label: kg + ' kg' + per, per };
  }
  function e1rm(kg, reps) { return kg * (1 + (reps || 1) / 30); }
  function loadHistory(exId) {
    const all = Store.allDays();
    return Object.keys(all).sort().map(k => {
      const ex = all[k].workout?.exercises?.find(e => e.exId === exId);
      if (!ex) return null;
      const s = ex.sets.filter(x => x.done && +x.kg > 0);
      if (!s.length) return null;
      return { x: k, y: Math.max(...s.map(x => +x.kg)), e: r1(Math.max(...s.map(x => e1rm(+x.kg, +x.reps)))) };
    }).filter(Boolean);
  }


  // ---------- registro por texto (offline) ----------
  const NUMW = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, 'três': 3, quatro: 4, cinco: 5, meio: 0.5, meia: 0.5 };
  const ALIAS = [['pão de queijo', null], ['pao de queijo', null], ['água de coco', 'Água de coco'], ['agua de coco', 'Água de coco'], ['leite desnatado', 'Leite desnatado'], ['sem lactose', 'Leite sem lactose desnatado'], ['zero', 'Refrigerante zero'], ['diet', 'Refrigerante zero'], ['guaraná', 'Refrigerante comum'], ['guarana', 'Refrigerante comum'], ['café com leite', 'Café com leite (sem açúcar)'], ['cafe com leite', 'Café com leite (sem açúcar)'], ['açúcar', 'Açúcar refinado'], ['acucar', 'Açúcar refinado'], ['ovo', 'Ovo inteiro cozido'], ['omelete', 'Omelete (2 ovos)'], ['pão integral', 'Pão integral'], ['pao integral', 'Pão integral'], ['pão', 'Pão francês'], ['pao', 'Pão francês'], ['arroz integral', 'Arroz integral cozido'], ['arroz', 'Arroz branco cozido'], ['feijão preto', 'Feijão preto cozido'], ['feijão', 'Feijão carioca cozido'], ['feijao', 'Feijão carioca cozido'], ['frango', 'Peito de frango grelhado'], ['carne moída', 'Carne moída patinho'], ['carne moida', 'Carne moída patinho'], ['bife', 'Alcatra grelhada'], ['carne', 'Patinho cozido'], ['salada', 'Alface'], ['batata doce', 'Batata-doce cozida'], ['batata-doce', 'Batata-doce cozida'], ['macarrão', 'Macarrão comum cozido'], ['macarrao', 'Macarrão comum cozido'], ['café', 'Café sem açúcar'], ['cafe', 'Café sem açúcar'], ['refri zero', 'Refrigerante zero'], ['coca zero', 'Refrigerante zero'], ['refrigerante', 'Refrigerante comum'], ['coca', 'Refrigerante comum'], ['cerveja', 'Cerveja comum'], ['suco de laranja', 'Suco de laranja natural'], ['suco', 'Suco de caixinha (néctar)'], ['leite', 'Leite integral'], ['iogurte', 'Iogurte natural desnatado'], ['queijo', 'Queijo muçarela'], ['banana', 'Banana prata'], ['whey', 'Whey protein (pó)'], ['água', 'Água com gás / água'], ['agua', 'Água com gás / água']];
  function aliasFood(part) { for (const [k, name] of ALIAS) if (part.includes(k)) return name ? byName[name] : false; return null; }
  function parseText(txt) {
    let t0 = String(txt || '').toLowerCase().replace(/leite com caf[eé]/g, 'café com leite').replace(/caf[eé] com leite/g, 'cafe§leite');
    const parts = t0.split(/,|;|\n|\s+e\s+|\+|\s+com\s+|\s+(?=\d+[.,]?\d*\s+(?!g\b|gr\b|gramas\b|ml\b)[a-zà-ú])/).map(x => x.trim().replace('cafe§leite', 'café com leite')).filter(Boolean);
    const items = [], unknown = [];
    parts.forEach(part => {
      const al = aliasFood(part);
      const f = al === false ? null : al || guessFood(part);
      if (!f) { unknown.push(part); return; }
      let qty = 1;
      const num = part.match(/(\d+[.,]?\d*)/);
      if (num) qty = parseFloat(num[1].replace(',', '.'));
      else { const w = part.split(/\s+/).find(x => NUMW[x] != null); if (w) qty = NUMW[w]; }
      let g;
      if (/\d\s*(g|gr|gramas|ml)\b/.test(part)) g = qty;
      else {
        const ps = portionsFor(f);
        const words = l => l.replace(/\(ml\)/, '').split(/\s+/).filter(w => w.length > 2);
        const score = x => words(x.label).filter(w => part.includes(w)).length;
        const byLabel = ps.filter(x => score(x) > 0).sort((x, y) => score(y) - score(x))[0];
        g = qty * ((byLabel || ps[0] || { g: 100 }).g);
      }
      items.push(foodMacro(f, g));
    });
    return { items, unknown };
  }

  // ---------- recomendação: o que comer e beber agora ----------
  function recommend(p, tot, hour, waterMl) {
    const m = metrics(p);
    const left = m.kcal - tot.kcal, protLeft = m.protein - tot.p;
    let slot = hour < 10 ? 'cafe' : hour < 15 ? 'almoco' : hour < 18 ? 'lanche' : 'jantar';
    if (left < 250 || hour >= 22 || hour < 5) slot = 'lanche';
    const label = hour >= 22 || hour < 5 ? 'Ceia leve' : { cafe: 'Café da manhã', almoco: 'Almoço', lanche: 'Lanche', jantar: 'Jantar' }[slot];
    const target = clamp(left, 150, hour >= 22 || hour < 5 ? 220 : slot === 'lanche' ? 350 : 700);
    const protTarget = clamp(protLeft, 10, 60);
    const used = {};
    let t = pickTemplate(slot, p, used);
    // se falta muita proteína, prefere modelos mais proteicos
    if (protLeft > 40) {
      const pool = (TEMPLATES[slot] || []).filter(x => tplAllowed(x, p));
      pool.sort((a, b) => sum(scaleTemplate(b, target, protTarget)).p - sum(scaleTemplate(a, target, protTarget)).p);
      if (pool[0]) t = pool[Math.floor(Math.random() * Math.min(2, pool.length))];
    }
    const meal = t ? buildMeal(scaleTemplate(t, target, protTarget, m.carbMax ? Math.max(5, m.carb - tot.c) : null), { name: t.name, slot, slotLabel: label }) : null;
    const waterLeft = Math.max(0, m.waterMl - (waterMl || 0));
    let drink;
    if (waterLeft > 800) drink = { name: 'Água', why: 'Faltam ' + (Math.round(waterLeft / 100) / 10) + ' L para a meta de hoje. Beba 1 copo agora.' };
    else if (slot === 'cafe') drink = { name: 'Café sem açúcar ou café com leite', why: 'Sem açúcar não mexe na glicemia.' };
    else if (protLeft > 30 && !blocked(byName['Whey protein (pó)'], p.restrictions || [])) drink = { name: 'Shake de whey com água', why: 'Fecha cerca de 24 g de proteína com 120 kcal.' };
    else if (hour >= 18) drink = { name: 'Chá sem açúcar', why: 'Ajuda a fechar o dia sem calorias. Evite cafeína à noite.' };
    else drink = { name: 'Água com gás e limão', why: 'Zero caloria, ajuda na saciedade.' };
    const avoid = left < 0 ? 'Você já passou da meta hoje: prefira só água ou chá até amanhã.' : 'Evite refrigerante comum, suco de caixinha, energético e cerveja: são calorias líquidas que sobem a glicemia sem matar a fome.';
    return { slot, label, left: Math.round(left), protLeft: Math.round(protLeft), meal, drink, avoid };
  }

  // itens que ferem as restrições do usuário
  function violations(items, p) {
    return (items || []).filter(x => { const f = byName[x.name] || guessFood(x.name); if (p.vegetarian && MEAT.test(norm(x.name + ' ' + (f ? f.tags : '')))) return true; return blocked({ name: x.name, tags: f ? f.tags : '' }, p.restrictions || []); });
  }

  // ---------- IA (Claude, pela conta do próprio usuário) ----------
  const AI = {
    sample: null, images: false, ready: false,
    async init() {
      try {
        const s = await window.claude?.use?.('sample');
        if (!s) return;
        this.sample = s;
        const lim = await s.limits().catch(() => null);
        this.images = !!(lim && lim.images);
        this.ready = true;
        Store.emit();
      } catch (e) { }
    },
    errText(e) {
      const c = e && e.code;
      if (c === 'not_granted') return 'Você não autorizou o uso do Claude nesta página. Usando o modo offline.';
      if (c === 'rate_limited') return 'Limite de uso do Claude atingido. Tente de novo mais tarde ou use o modo offline.';
      if (c === 'image_rejected') return 'A foto não foi aceita. Tente outra foto (JPG/PNG).';
      if (c === 'invalid_json') return 'A resposta veio fora do formato. Toque em tentar de novo.';
      if (c === 'refused') return 'O Claude recusou essa análise. Tente outra foto.';
      if (c === 'cancelled') return '';
      return 'Não foi possível falar com o Claude agora. Tente de novo.';
    },
    async analyzePhoto(blob, p, onText) {
      const prompt = `Você é nutricionista. Analise a foto deste prato de comida (cozinha brasileira é comum).
Identifique cada alimento visível, estime as gramas pelo tamanho no prato e calcule calorias e macros.
Restrições do usuário: ${(p.restrictions || []).join(', ') || 'nenhuma'}.
Responda SOMENTE com JSON neste formato:
{"items":[{"name":"Arroz branco cozido","g":120,"kcal":154,"p":3,"c":34,"f":0.3,"group":"carb","gi":"A"}],
"gi":"Baixo|Médio|Alto","plate":{"veg":20,"prot":30,"carb":50,"outros":0},
"tip":"frase curta em português com sugestão prática de melhoria, ex.: Bom aporte proteico, mas adicione folhas verdes para segurar a glicemia",
"warnings":["alimento que fere restrição, se houver"],"confidence":"alta|média|baixa"}
group: veg, prot, carb, fruta, gord, lat ou outro. gi do item: B, M ou A. plate = % do prato por área (soma 100).
Se a foto não for de comida, devolva {"items":[],"tip":"Não parece uma foto de comida."}.`;
      const out = await this.sample.json(prompt, { images: [blob], onText, cache: false, task: 'photo' });
      if (!out || !Array.isArray(out.items)) throw { code: 'invalid_json' };
      out.items = out.items.map(x => ({ name: String(x.name || 'Alimento'), g: r0(+x.g || 0), kcal: r0(+x.kcal || 0), p: r1(+x.p || 0), c: r1(+x.c || 0), f: r1(+x.f || 0), group: ['veg', 'prot', 'carb', 'fruta', 'gord', 'lat', 'outro'].includes(x.group) ? x.group : (guessFood(x.name) || {}).group || 'outro', gi: ['B', 'M', 'A'].includes(x.gi) ? x.gi : (guessFood(x.name) || {}).gi || 'M' }));
      const gi = ['Baixo', 'Médio', 'Alto'].includes(out.gi) ? out.gi : null;
      const pl = out.plate && typeof out.plate.veg === 'number' ? { veg: r0(out.plate.veg), prot: r0(out.plate.prot), carb: r0(out.plate.carb), outros: r0(out.plate.outros || 0) } : null;
      const vio = violations(out.items, p).map(x => x.name);
      return { items: out.items, gi, plate: pl, tip: String(out.tip || ''), warnings: [...new Set((Array.isArray(out.warnings) ? out.warnings.map(String) : []).concat(vio))], confidence: String(out.confidence || '') };
    },

    // suplemento/vitamina: foto do rótulo ou nome digitado
    async supplement(input, p, current, onText) {
      const meds = (p.meds || []).join(', ') || 'nenhum informado';
      const ctx = `Pessoa: ${p.sex === 'f' ? 'mulher' : 'homem'}, ${p.age || '?'} anos, ${p.weight || '?'} kg, objetivo ${p.goal || 'emagrecer'}, dieta ${p.diet || 'equilibrada'}${p.pregnant ? ', GRÁVIDA/AMAMENTANDO' : ''}${p.kidney ? ', tem doença nos rins' : ''}. Remédios: ${meds}. Já toma: ${(current || []).join(', ') || 'nada'}.`;
      const prompt = `Você é farmacêutico e nutricionista, honesto e baseado em evidência. ${typeof input === 'string' ? 'O usuário quer saber sobre o suplemento: "' + input.slice(0, 200) + '".' : 'Leia o rótulo do suplemento/vitamina da foto.'}
${ctx}
Explique em português simples, para leigo. Seja honesto: se a evidência é fraca, diga. Considere a dose do rótulo e as interações com o que a pessoa já toma e com os remédios dela.
Responda SOMENTE com JSON: {"name":"nome em português","brand":"marca ou vazio","dose":"dose por porção do rótulo","what":"para que serve em 1 frase","ev":"forte|moderada|fraca","how":"como e quando tomar","care":"efeitos colaterais e cuidados em 1-2 frases","interactions":["interação relevante com o que já toma ou remédios"],"glu":true,"verdict":"manter|opcional|cortar","why":"por que, em 1 frase, para esta pessoa"}
glu = true se pode baixar a glicose. Se não for suplemento ou vitamina, devolva {"name":""}.`;
      const out = await this.sample.json(prompt, typeof input === 'string' ? { onText, cache: false, task: 'text' } : { images: [input], onText, cache: false, task: 'photo' });
      if (!out || typeof out.name !== 'string') throw { code: 'invalid_json' };
      if (!out.name) return null;
      return { id: 'ai-' + Date.now().toString(36), name: out.name.slice(0, 60), brand: String(out.brand || '').slice(0, 40), dose: String(out.dose || ''), what: String(out.what || ''), ev: ['forte', 'moderada', 'fraca'].includes(out.ev) ? out.ev : 'fraca', how: String(out.how || ''), care: String(out.care || ''), interactions: Array.isArray(out.interactions) ? out.interactions.map(String).slice(0, 4) : [], glu: !!out.glu, verdict: ['manter', 'opcional', 'cortar'].includes(out.verdict) ? out.verdict : 'opcional', why: String(out.why || ''), by: 'claude' };
    },

    async parseText(txt, p, onText) {
      const prompt = `Você é nutricionista. O usuário descreveu o que comeu/bebeu (comida brasileira é comum): "${String(txt).slice(0, 1500)}".
Converta em itens com gramas (ou ml para bebidas) estimadas pelas medidas caseiras ditas, com calorias e macros.
Restrições do usuário: ${(p.restrictions || []).join(', ') || 'nenhuma'}.
Responda SOMENTE com JSON: {"name":"nome curto da refeição","items":[{"name":"Arroz branco cozido","g":90,"kcal":115,"p":2.3,"c":25,"f":0.2,"group":"carb","gi":"A"}],"tip":"frase curta com sugestão prática","warnings":[]}
group: veg, prot, carb, fruta, gord, lat, bebida ou outro. gi: B, M ou A.`;
      const out = await this.sample.json(prompt, { onText, cache: false, modelTier: 'default', task: 'text' });
      if (!out || !Array.isArray(out.items)) throw { code: 'invalid_json' };
      const items = out.items.map(x => ({ name: String(x.name || 'Alimento'), g: r0(+x.g || 0), kcal: r0(+x.kcal || 0), p: r1(+x.p || 0), c: r1(+x.c || 0), f: r1(+x.f || 0), group: x.group || (guessFood(x.name) || {}).group || 'outro', gi: ['B', 'M', 'A'].includes(x.gi) ? x.gi : 'M' }));
      const v = violations(items, p).map(x => x.name);
      return { name: String(out.name || 'Refeição'), items, tip: String(out.tip || ''), warnings: [...new Set((Array.isArray(out.warnings) ? out.warnings.map(String) : []).concat(v))] };
    },
    async recommend(p, tot, hour, onText) {
      const m = metrics(p);
      const goal = (GOALS[p.goal] || GOALS.gordura).label;
      const prompt = `Você é nutricionista esportivo. Sugira o que a pessoa deve comer E beber agora.
Objetivo: ${goal}. Hora: ${hour}h. Já consumiu hoje: ${Math.round(tot.kcal)} kcal e ${Math.round(tot.p)} g de proteína. Meta do dia: ${m.kcal} kcal e ${m.protein} g de proteína.
Favoritos: ${(p.favorites || []).join(', ') || 'livre'}. NUNCA sugira: ${(p.restrictions || []).join(', ') || 'nada'}.${m.carbMax ? ' Dieta ' + m.dietLabel + ': pouco carboidrato (máx. ' + m.carbMax + ' g/dia).' : ''}${p.vegetarian ? ' Vegetariano.' : ''} Tempo para cozinhar: ${p.cookTime === 'rapido' ? 'pouco' : 'tem tempo'}.
Priorize comida brasileira simples, que segure a glicemia (proteína + fibra), e bebida sem açúcar.
Responda SOMENTE com JSON: {"name":"nome do prato","items":[{"name":"Peito de frango grelhado","g":150,"kcal":239,"p":48,"c":0,"f":4,"group":"prot","gi":"B"}],"drink":{"name":"Água com limão","why":"motivo curto"},"why":"1 ou 2 frases explicando a escolha","avoid":"o que evitar agora, 1 frase"}`;
      const out = await this.sample.json(prompt, { onText, cache: false, task: 'recommend' });
      if (!out || !Array.isArray(out.items)) throw { code: 'invalid_json' };
      const items = out.items.map(x => ({ name: String(x.name), g: r0(+x.g || 0), kcal: r0(+x.kcal || 0), p: r1(+x.p || 0), c: r1(+x.c || 0), f: r1(+x.f || 0), group: x.group || 'outro', gi: ['B', 'M', 'A'].includes(x.gi) ? x.gi : 'M' }));
      if (violations(items, p).length || (m.carbMax && sum(items).c > Math.max(15, m.carb - tot.c) * 1.2)) throw { code: 'invalid_json' };
      return { meal: buildMeal(items, { name: String(out.name || 'Sugestão') }), drink: { name: String(out.drink?.name || 'Água'), why: String(out.drink?.why || '') }, why: String(out.why || ''), avoid: String(out.avoid || '') };
    },
    async menu(p, onText) {
      const m = metrics(p);
      const slots = slotsFor(p);
      const prompt = `Você é nutricionista esportivo. Monte um cardápio de 7 dias (segunda a domingo) para emagrecimento com ganho de massa magra, comida brasileira de verdade.
Meta diária: ${m.kcal} kcal, ${m.protein} g de proteína, ${m.carbMax ? 'NO MÁXIMO ' + m.carbMax + ' g de carboidrato por dia (dieta ' + m.dietLabel + ': sem arroz, pão, açúcar e farinhas; use legumes, ovos, carnes, queijos, azeite, abacate e castanhas)' : 'carboidrato de baixo/médio índice glicêmico'}, metade do prato com vegetais no almoço e jantar.${p.vegetarian ? ' VEGETARIANO: sem carne, frango, peixe ou frutos do mar.' : ''}
Refeições por dia: ${slots.map(s => s[1] + ' (~' + Math.round(m.kcal * s[2]) + ' kcal)').join(', ')}.
Alimentos favoritos (use bastante): ${(p.favorites || []).join(', ') || 'livre'}.
NUNCA use: ${(p.restrictions || []).join(', ') || 'sem restrições'}.
Tempo para cozinhar: ${p.cookTime === 'rapido' ? 'pouco, receitas rápidas e práticas' : 'tem tempo para receitas elaboradas'}.
Varie as refeições ao longo da semana. Gramas = peso pronto/cozido.
Responda SOMENTE com JSON: {"days":[[{"slotLabel":"${slots[0][1]}","name":"Nome do prato","items":[{"name":"Peito de frango grelhado","g":150,"kcal":239,"p":48,"c":0,"f":4,"group":"prot","gi":"B"}]}]]}
São 7 dias, cada um com ${slots.length} refeições na ordem acima. group: veg, prot, carb, fruta, gord, lat ou outro. gi: B, M ou A.`;
      const out = await this.sample.json(prompt, { onText, cache: false, task: 'menu' });
      if (!out || !Array.isArray(out.days) || out.days.length < 7) throw { code: 'invalid_json' };
      const days = out.days.slice(0, 7).map(d => (Array.isArray(d) ? d : []).slice(0, slots.length).map((meal, i) => {
        const items = (meal.items || []).map(x => ({ name: String(x.name), g: r0(+x.g || 0), kcal: r0(+x.kcal || 0), p: r1(+x.p || 0), c: r1(+x.c || 0), f: r1(+x.f || 0), group: x.group || (guessFood(x.name) || {}).group || 'outro', gi: x.gi || (guessFood(x.name) || {}).gi || 'M' }));
        return buildMeal(items, { name: String(meal.name || 'Refeição'), slot: slots[i][0], slotLabel: slots[i][1] });
      }));
      const okDays = days.every(d => { const t = sum(d).kcal; return t >= m.kcal * 0.8 && t <= m.kcal * 1.2 && (!m.carbMax || sum(d).c <= m.carbMax * 1.15) && !violations(d.flatMap(x => x.items), p).length; });
      if (!okDays) throw { code: 'invalid_json' };
      return { weekStart: mondayOf(dkey()), createdAt: Date.now(), by: 'claude', sig: dietSig(p), kcal: m.kcal, protein: m.protein, days };
    },
    async adaptPlan(p, plan, onText) {
      const all = Store.allDays();
      const keys = Object.keys(all).filter(k => all[k].workout && k >= addDays(dkey(), -42)).sort();
      const hist = keys.map(k => ({ d: k, t: all[k].workout.name, ex: (all[k].workout.exercises || []).map(e => ({ id: e.exId, s: e.sets.filter(s => s.done).map(s => s.kg + 'x' + s.reps).join(' ') })) }));
      const lib = Object.values(EXERCISES).map(e => e.id + ' (' + e.group + ', ' + e.equip + ')').join('; ');
      const prompt = `Você é educador físico especialista em hipertrofia e emagrecimento. Adapte e periodize o treino abaixo.
Aluno: ${p.sex === 'f' ? 'mulher' : 'homem'}, ${p.age} anos, ${p.weight} kg, ${p.height} cm. Objetivo: ${(GOALS[p.goal] || GOALS.gordura).label}. Nível: ${p.level === 'nunca' ? 'nunca treinou (prefira máquinas guiadas)' : p.level === 'iniciante' ? 'iniciante (prefira máquinas)' : 'intermediário'}.
Dias por semana: ${(p.gymDays || []).length}. Duração: ${p.workoutMin} min + ${p.cardioMin} min de cardio.
Treino atual: ${JSON.stringify(plan.days.map(d => ({ name: d.name, ex: d.exercises.map(e => [e.exId, e.sets, e.reps]) })))}
Histórico recente (kg x reps): ${JSON.stringify(hist).slice(0, 12000)}
Use SOMENTE exercícios desta lista (id): ${lib}
Mantenha o mesmo número de dias. Ajuste séries, faixas de repetição e exercícios conforme a evolução (estagnação = trocar variação; progresso = manter).
Responda SOMENTE com JSON: {"split":"nome da divisão","notes":"2 a 4 frases em português explicando o que mudou e por quê","days":[{"name":"Superiores A","exercises":[["supino-reto",4,"6-10"]]}]}`;
      const out = await this.sample.json(prompt, { onText, cache: false, modelTier: 'default', task: 'plan' });
      if (!out || !Array.isArray(out.days) || !out.days.length) throw { code: 'invalid_json' };
      const gl = GOALS[p.goal] || GOALS.gordura;
      const days = out.days.map((d, i) => ({ key: 'ai' + i, name: String(d.name || 'Treino ' + (i + 1)), exercises: (d.exercises || []).filter(e => Array.isArray(e) && EXERCISES[e[0]]).map(e => ({ exId: e[0], sets: clamp(+e[1] || 3, 1, 6), reps: String(e[2] || '8-12'), rest: EXERCISES[e[0]].type === 'c' ? gl.restC : gl.restI })) })).filter(d => d.exercises.length);
      if (!days.length) throw { code: 'invalid_json' };
      return Object.assign({}, plan, { split: String(out.split || plan.split), days, notes: String(out.notes || ''), by: 'claude', adaptedAt: Date.now() });
    },
  };

  // ---------- alertas de saúde ----------
  function healthFlags(e) {
    const out = [];
    if (+e.glucose) {
      const g = +e.glucose;
      if (g < 54 || g > 300) out.push(['bad', 'Glicemia ' + g + ' mg/dL: valor perigoso. Procure atendimento médico hoje, ainda mais se tiver tontura, confusão, sede intensa ou mal-estar.']);
      else if (g < 70) out.push(['warn', 'Glicemia ' + g + ' mg/dL: abaixo de 70 é hipoglicemia. Se tiver tremor ou suor frio, coma algo com açúcar e procure orientação médica.']);
      else if (g >= 126) out.push(['bad', 'Glicemia em jejum ' + g + ' mg/dL: na faixa de diabetes (≥126). Procure um médico para confirmar.']);
      else if (g >= 100) out.push(['warn', 'Glicemia em jejum ' + g + ' mg/dL: faixa de pré-diabetes (100–125). Vale acompanhar com um médico.']);
      else out.push(['ok', 'Glicemia em jejum ' + g + ' mg/dL: normal (70–99).']);
    }
    if (+e.sys && +e.dia) {
      const s = +e.sys, d = +e.dia;
      if (s >= 180 || d >= 120) out.push(['bad', 'Pressão ' + s + '/' + d + ': muito alta. Procure atendimento médico agora.']);
      else if (s >= 140 || d >= 90) out.push(['bad', 'Pressão ' + s + '/' + d + ': hipertensão (≥140/90). Procure um médico.']);
      else if (s >= 130 || d >= 85) out.push(['warn', 'Pressão ' + s + '/' + d + ': limítrofe. Acompanhe e reduza sal.']);
      else out.push(['ok', 'Pressão ' + s + '/' + d + ': normal.']);
    }
    return out;
  }

  window.MF = { dietSig, safety, cardioFor, startLoad, violations, mergeDay, parseText, recommend, Store, Photos, AI, shrink, metrics, foodMacro, sum, guessFood, glycemic, plate, plateVerdict, buildMeal, tipFor, generateMenu, swapMeal, shoppingList, slotsFor, makePlan, scheduleMap, phase, repsFor, suggestLoad, loadHistory, healthFlags, dkey, parseD, addDays, uid, r0, r1, clamp, WD, WDL, fmtD, mondayOf, monthOf, norm, blocked };
})();
