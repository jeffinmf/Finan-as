/* Armazenamento: Supabase (tabela "docs", um documento JSON por chave e por usuário),
   com cópia local para abrir rápido e funcionar sem internet por um tempo.
   Chaves usadas: "settings", "rules", "month:AAAA-MM", "fatura:BANCO:AAAA-MM". */
(function (root) {
  'use strict';

  const LS_CFG = 'fin.cfg';
  const LS_CACHE = 'fin.cache.';
  const LS_PENDING = 'fin.pending.';

  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem espaço ou bloqueado */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } }
  };

  const Store = {
    client: null,
    user: null,
    docs: {},
    pending: {},
    status: 'offline', // 'ok' | 'saving' | 'offline' | 'error'
    listeners: new Set(),
    timer: null,

    config() {
      const c = root.FIN_CONFIG || {};
      const saved = ls.get(LS_CFG) || {};
      return { url: c.url || saved.url || '', anonKey: c.anonKey || saved.anonKey || '' };
    },
    saveConfig(url, anonKey) { ls.set(LS_CFG, { url: url.trim(), anonKey: anonKey.trim() }); },

    init() {
      const { url, anonKey } = this.config();
      if (!url || !anonKey) return false;
      this.client = root.supabase.createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
      return true;
    },

    on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
    emit(what) { this.listeners.forEach(fn => { try { fn(what); } catch (e) { console.error(e); } }); },
    setStatus(s) { if (this.status !== s) { this.status = s; this.emit('status'); } },

    async session() {
      const { data } = await this.client.auth.getSession();
      this.user = data.session ? data.session.user : null;
      return this.user;
    },
    async signIn(email, password) {
      const { data, error } = await this.client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      this.user = data.user;
      return data.user;
    },
    async signUp(email, password) {
      const { data, error } = await this.client.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
      if (error) throw error;
      return data;
    },
    async resetPassword(email) {
      const { error } = await this.client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      if (error) throw error;
    },
    async updatePassword(password) {
      const { error } = await this.client.auth.updateUser({ password });
      if (error) throw error;
    },
    async signOut() {
      await this.client.auth.signOut();
      if (this.user) { ls.del(LS_CACHE + this.user.id); ls.del(LS_PENDING + this.user.id); }
      this.user = null; this.docs = {};
    },

    // Carrega tudo do usuário (são poucas dezenas de documentos)
    async load() {
      const uid = this.user.id;
      this.docs = ls.get(LS_CACHE + uid) || {};
      this.pending = ls.get(LS_PENDING + uid) || {};
      for (const [k, v] of Object.entries(this.pending)) { if (v === null) delete this.docs[k]; else this.docs[k] = v; }
      try {
        const { data, error } = await this.client.from('docs').select('key,data,updated_at');
        if (error) throw error;
        const remote = {};
        data.forEach(r => { remote[r.key] = r.data; });
        for (const [k, v] of Object.entries(this.pending)) { if (v === null) delete remote[k]; else remote[k] = v; }
        this.docs = remote;
        ls.set(LS_CACHE + uid, this.docs);
        this.setStatus('ok');
        this.flush();
      } catch (e) {
        console.error(e);
        this.setStatus('offline');
      }
      this.subscribe();
      root.addEventListener('online', () => this.flush());
      return this.docs;
    },

    subscribe() {
      if (this.channel) return;
      this.channel = this.client.channel('docs-' + this.user.id)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'user_id=eq.' + this.user.id }, payload => {
          const row = payload.new && payload.new.key ? payload.new : payload.old;
          if (!row || !row.key || this.pending[row.key] !== undefined) return;
          if (payload.eventType === 'DELETE') delete this.docs[row.key];
          else this.docs[row.key] = payload.new.data;
          ls.set(LS_CACHE + this.user.id, this.docs);
          this.emit('remote');
        })
        .subscribe();
    },

    get(key) { return this.docs[key]; },
    keys(prefix) { return Object.keys(this.docs).filter(k => k.startsWith(prefix)).sort(); },

    put(key, data) {
      this.docs[key] = data;
      this.pending[key] = data;
      this.persistLocal();
      this.schedule();
      this.emit('local');
    },
    remove(key) {
      delete this.docs[key];
      this.pending[key] = null;
      this.persistLocal();
      this.schedule();
      this.emit('local');
    },
    persistLocal() {
      if (!this.user) return;
      ls.set(LS_CACHE + this.user.id, this.docs);
      ls.set(LS_PENDING + this.user.id, this.pending);
    },
    schedule() {
      clearTimeout(this.timer);
      this.setStatus('saving');
      this.timer = setTimeout(() => this.flush(), 600);
    },
    async flush() {
      if (!this.user) return;
      const entries = Object.entries(this.pending);
      if (!entries.length) { this.setStatus('ok'); return; }
      this.setStatus('saving');
      try {
        const ups = entries.filter(([, v]) => v !== null).map(([key, data]) => ({ user_id: this.user.id, key, data, updated_at: new Date().toISOString() }));
        const dels = entries.filter(([, v]) => v === null).map(([k]) => k);
        if (ups.length) {
          const { error } = await this.client.from('docs').upsert(ups, { onConflict: 'user_id,key' });
          if (error) throw error;
        }
        if (dels.length) {
          const { error } = await this.client.from('docs').delete().in('key', dels);
          if (error) throw error;
        }
        for (const [k, v] of entries) if (this.pending[k] === v) delete this.pending[k];
        this.persistLocal();
        this.setStatus(Object.keys(this.pending).length ? 'saving' : 'ok');
        if (Object.keys(this.pending).length) this.schedule();
      } catch (e) {
        console.error(e);
        this.setStatus(navigator.onLine === false ? 'offline' : 'error');
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.flush(), 15000);
      }
    },

    exportAll() {
      return { app: 'financas', version: 1, exportedAt: new Date().toISOString(), docs: this.docs };
    },
    importAll(backup, { replace } = {}) {
      if (!backup || backup.app !== 'financas' || !backup.docs) throw new Error('Arquivo não é um backup do app Finanças.');
      if (replace) for (const k of Object.keys(this.docs)) if (!(k in backup.docs)) this.remove(k);
      for (const [k, v] of Object.entries(backup.docs)) this.put(k, v);
    }
  };

  root.Store = Store;
})(window);
