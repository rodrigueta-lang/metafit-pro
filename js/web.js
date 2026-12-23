/* MetaFit Pro (versão web): login, nuvem no Supabase e IA pelo servidor.
   Implementa a mesma interface que o app usa dentro do Claude (claude.use), então o resto do código não muda. */
(function () {
  const SB_URL = 'https://qpqaqulnldgxwqacwiqv.supabase.co';
  const SB_KEY = 'sb_publishable_EcIqFlst6zAr1MlGZeHhcQ_9Pgi4YRj';
  const AI_LIMIT = 40;
  const sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  let session = null;

  // ---------- interface claude.use(...) sobre o Supabase ----------
  const userApi = { id: async () => session && session.user.id };
  const keyOf = path => path.split('/').pop();
  const dbApi = {
    collection(path) {
      return {
        async get() {
          const { data, error } = await sb.from('metafit_docs').select('key,t,d');
          if (error) throw error;
          return { metadata: { fromCache: false }, docs: (data || []).map(r => ({ id: r.key, data: () => ({ t: Number(r.t), d: r.d }) })) };
        },
      };
    },
    doc(path) {
      return {
        async set(obj) {
          const { error } = await sb.from('metafit_docs').upsert({ user_id: session.user.id, key: keyOf(path), t: obj.t || Date.now(), d: obj.d ?? null, updated_at: new Date().toISOString() }, { onConflict: 'user_id,key' });
          if (error) throw error;
        },
      };
    },
  };
  const toB64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
  async function sample(input, opts = {}) {
    const prompt = typeof input === 'string' ? input : (input || []).map(m => m.content).join('\n\n');
    const imgs = opts.images ? Array.from(opts.images instanceof Blob ? [opts.images] : opts.images) : [];
    const images = await Promise.all(imgs.map(toB64));
    const { data: s } = await sb.auth.getSession();
    if (!s.session) throw { code: 'session_expired', message: 'entre de novo' };
    let r;
    try {
      r = await fetch(SB_URL + '/functions/v1/metafit-ai', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.session.access_token, apikey: SB_KEY }, body: JSON.stringify({ task: opts.task || 'text', prompt, images }), signal: opts.signal });
    } catch (e) { throw { code: e && e.name === 'AbortError' ? 'cancelled' : 'upstream_error', message: String(e) }; }
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw { code: out.code || 'upstream_error', message: out.message || 'falha' };
    if (opts.onText && out.text) opts.onText({ text: out.text, delta: out.text });
    return { text: out.text || '', truncated: !!out.truncated };
  }
  sample.json = async (input, opts = {}) => {
    const { text, truncated } = await sample(input, opts);
    if (truncated) throw { code: 'invalid_json', message: 'resposta cortada', text };
    const tries = [text];
    const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/); if (fence) tries.push(fence[1]);
    const a = text.search(/[\[{]/), b = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
    if (a >= 0 && b > a) tries.push(text.slice(a, b + 1));
    for (const t of tries) { try { return JSON.parse(t); } catch (e) { } }
    throw { code: 'invalid_json', message: 'json inválido', text };
  };
  sample.limits = async () => ({ maxPromptBytes: 30000, images: { maxCount: 2, maxInputBytes: 20e6, mediaTypes: ['image/jpeg', 'image/png', 'image/webp'] } });
  const downloadsApi = {
    async save({ filename, data }) {
      const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    },
  };
  window.claude = { use: async name => ({ user: userApi, db: dbApi, sample, downloads: downloadsApi })[name] || null };

  // ---------- carregar o app depois do login ----------
  function loadApp() {
    window.MF_LS = 'metafit:' + session.user.id + ':';
    window.MF_WEB = { email: session.user.email, aiLimit: AI_LIMIT, logout: async () => { await sb.auth.signOut(); location.reload(); } };
    document.getElementById('auth')?.remove();
    const files = ['js/icons.js', 'js/data.js', 'js/engine.js', 'js/app.js'];
    (function next(i) { if (i >= files.length) return; const s = document.createElement('script'); s.src = files[i] + '?v=' + Date.now(); s.onload = () => next(i + 1); s.onerror = () => showError('Falha ao carregar o app. Verifique a internet e recarregue.'); document.body.appendChild(s); })(0);
  }
  function showError(t) { const el = document.getElementById('auth-msg'); if (el) { el.textContent = t; el.className = 'flag bad'; } }
  function showOk(t) { const el = document.getElementById('auth-msg'); if (el) { el.textContent = t; el.className = 'flag ok'; } }

  // ---------- tela de entrada ----------
  function renderAuth(mode) {
    document.getElementById('boot')?.remove();
    let box = document.getElementById('auth');
    if (!box) { box = document.createElement('div'); box.id = 'auth'; document.body.appendChild(box); }
    const signup = mode === 'signup';
    box.innerHTML = `
      <div class="auth-wrap">
        <section class="auth-hero">
          <span class="logo">M</span>
          <h1 class="h1">MetaFit Pro</h1>
          <p>Foto do prato vira calorias e impacto na glicemia. Treino montado para o seu objetivo, com guia de cada aparelho. Cardápio da semana e lista de compras.</p>
        </section>
        <form class="card auth-card" id="auth-form" novalidate>
          <div class="seg auth-tabs"><button type="button" class="${signup ? '' : 'on'}" data-m="login">Entrar</button><button type="button" class="${signup ? 'on' : ''}" data-m="signup">Criar conta</button></div>
          ${signup ? '<label class="block mt-4"><span class="lbl">Seu nome</span><input class="inp" name="name" autocomplete="name" required></label>' : ''}
          <label class="block mt-4"><span class="lbl">E-mail</span><input class="inp" name="email" type="email" autocomplete="email" required></label>
          <label class="block mt-3"><span class="lbl">Senha${signup ? ' (mínimo 8 caracteres)' : ''}</span><input class="inp" name="password" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="8" required></label>
          <p id="auth-msg" class="hidden" role="status"></p>
          <button class="btn btn-pri w-full mt-4" type="submit">${signup ? 'Criar conta' : 'Entrar'}</button>
          ${signup ? '' : '<button type="button" class="link mt-3" id="forgot">Esqueci a senha</button>'}
          <p class="text-xs muted mt-4">O MetaFit dá estimativas para orientação e não substitui médico ou nutricionista. Seus dados de saúde ficam na sua conta e só você vê.</p>
        </form>
      </div>`;
    box.querySelectorAll('[data-m]').forEach(b => b.onclick = () => renderAuth(b.dataset.m));
    const forgot = box.querySelector('#forgot');
    if (forgot) forgot.onclick = async () => {
      const email = box.querySelector('[name=email]').value.trim();
      if (!email) return showError('Digite seu e-mail acima e toque de novo em "Esqueci a senha".');
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      error ? showError('Não foi possível enviar agora. Tente mais tarde.') : showOk('Se o e-mail tiver conta, enviamos um link para criar uma senha nova.');
    };
    box.querySelector('#auth-form').onsubmit = async e => {
      e.preventDefault();
      const f = new FormData(e.target);
      const email = String(f.get('email') || '').trim(), password = String(f.get('password') || '');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return showError('E-mail inválido.');
      if (password.length < 8) return showError('A senha precisa ter pelo menos 8 caracteres.');
      const btn = e.target.querySelector('[type=submit]'); btn.disabled = true;
      try {
        if (signup) {
          const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name: String(f.get('name') || '').trim(), app: 'metafit' }, emailRedirectTo: location.origin + location.pathname } });
          if (error) return showError(/registered|exists/i.test(error.message) ? 'Este e-mail já tem conta. Use Entrar.' : /rate|limit/i.test(error.message) ? 'Muitos cadastros agora. Tente de novo em alguns minutos.' : 'Não foi possível criar a conta: ' + error.message);
          if (data.session) { session = data.session; return loadApp(); }
          return showOk('Conta criada. Abra o e-mail de confirmação que enviamos, toque no link e depois volte aqui para entrar.');
        }
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) return showError(/confirm/i.test(error.message) ? 'Confirme seu e-mail pelo link que enviamos antes de entrar.' : 'E-mail ou senha incorretos.');
        session = data.session; loadApp();
      } finally { btn.disabled = false; }
    };
  }

  // senha nova pelo link do e-mail
  sb.auth.onAuthStateChange(async (ev, s) => {
    if (ev === 'PASSWORD_RECOVERY') {
      session = s;
      document.getElementById('boot')?.remove();
      const box = document.createElement('div'); box.id = 'auth'; document.body.appendChild(box);
      box.innerHTML = `<div class="auth-wrap"><form class="card auth-card" id="pw-form"><h2 class="h2">Criar senha nova</h2><label class="block mt-4"><span class="lbl">Senha nova (mínimo 8)</span><input class="inp" name="pw" type="password" autocomplete="new-password" minlength="8" required></label><p id="auth-msg" class="hidden"></p><button class="btn btn-pri w-full mt-4">Salvar senha</button></form></div>`;
      box.querySelector('#pw-form').onsubmit = async e => { e.preventDefault(); const v = e.target.pw.value; if (v.length < 8) return showError('Mínimo 8 caracteres.'); const { error } = await sb.auth.updateUser({ password: v }); if (error) return showError('Não foi possível salvar.'); box.remove(); loadApp(); };
    }
  });

  (async () => {
    const { data } = await sb.auth.getSession();
    if (location.hash.includes('type=recovery')) return;
    if (data.session) { session = data.session; loadApp(); } else renderAuth('login');
  })();

  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
})();
