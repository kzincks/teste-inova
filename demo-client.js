/* Sandbox local: nunca conecta ao Supabase, nunca armazena senhas reais. */
(() => {
  const KEY = 'inova_demo_v1';
  const SESSION = 'inova_demo_session';
  const users = {
    'empresa@inova.test': { id: 'demo-company', email: 'empresa@inova.test' },
    'admin@inova.test': { id: 'demo-admin', email: 'admin@inova.test' },
  };
  const read = () => {
    const saved = localStorage.getItem(KEY);
    if (saved) return JSON.parse(saved);
    return {
      companies: [
        {
          id: 'demo-lab',
          owner_id: 'demo-other',
          name: 'Laboratório Horizonte · exemplo',
          category: 'Ensino e pesquisa',
          city: 'Camaçari',
          description:
            'Organização fictícia para explorar o fluxo de aprovação de pesquisas e laboratórios.',
          skills: 'Materiais, pesquisa aplicada',
          website: '',
          consent: true,
          status: 'pending',
          review_note: '',
          created_at: new Date().toISOString(),
        },
        {
          id: 'demo-tech',
          owner_id: 'demo-public',
          name: 'Maré Tecnologia · exemplo',
          category: 'Startup',
          city: 'Salvador',
          description: 'Perfil fictício para testar a busca e os pontos no mapa do ecossistema.',
          skills: 'Energia, automação',
          website: '',
          consent: true,
          status: 'approved',
          review_note: '',
          created_at: new Date().toISOString(),
        },
      ],
      review_history: [],
    };
  };
  const save = (state) => localStorage.setItem(KEY, JSON.stringify(state));
  const user = () =>
    Object.values(users).find((u) => u.id === sessionStorage.getItem(SESSION)) || null;
  const fail = (message) => ({ data: null, error: { message } });
  function query(table) {
    let action = 'select',
      payload,
      filters = [],
      sort,
      one = false;
    const q = {
      select() {
        return q;
      },
      eq(key, value) {
        filters.push([key, value]);
        return q;
      },
      order(key, options) {
        sort = [key, options?.ascending !== false];
        return q;
      },
      maybeSingle() {
        one = true;
        return q;
      },
      insert(value) {
        action = 'insert';
        payload = value;
        return q;
      },
      update(value) {
        action = 'update';
        payload = value;
        return q;
      },
      async then(resolve, reject) {
        try {
          resolve(execute());
        } catch (error) {
          if (reject) reject(error);
          else throw error;
        }
      },
    };
    function execute() {
      const me = user(),
        admin = me?.id === 'demo-admin';
      if (!me) return fail('Entre na demonstração.');
      if (table === 'admins') return { data: admin ? { user_id: me.id } : null, error: null };
      const state = read();
      let rows = state[table] || [];
      if (action === 'insert') {
        if (table !== 'companies' || payload.owner_id !== me.id) return fail('Acesso negado');
        if (rows.some((c) => c.owner_id === me.id)) return { data: null, error: { code: '23505' } };
        rows.push({
          ...payload,
          id: crypto.randomUUID(),
          status: 'pending',
          review_note: '',
          created_at: new Date().toISOString(),
        });
        save(state);
        return { data: null, error: null };
      }
      rows = rows.filter(
        (c) =>
          (admin || (table === 'companies' && c.owner_id === me.id)) &&
          filters.every(([k, v]) => c[k] === v),
      );
      if (action === 'update') {
        if (!admin || table !== 'companies') return fail('Acesso negado');
        for (const c of rows) {
          Object.assign(c, payload, { reviewed_at: new Date().toISOString() });
          state.review_history.push({
            company_id: c.id,
            actor_id: me.id,
            status: c.status,
            note: c.review_note,
            created_at: c.reviewed_at,
          });
        }
        save(state);
      }
      if (sort)
        rows.sort(
          (a, b) => String(a[sort[0]]).localeCompare(String(b[sort[0]])) * (sort[1] ? 1 : -1),
        );
      return { data: structuredClone(one ? rows[0] || null : rows), error: null };
    }
    return q;
  }
  window.createInovaDemoClient = () => ({
    auth: {
      async getUser() {
        return { data: { user: user() }, error: null };
      },
      async signInWithPassword({ email, password }) {
        const u = users[email.toLowerCase()];
        if (!u || password !== 'Inova2026!') return fail('Invalid login');
        sessionStorage.setItem(SESSION, u.id);
        return { data: { user: u }, error: null };
      },
      async signOut() {
        sessionStorage.removeItem(SESSION);
        return { error: null };
      },
      async signUp() {
        return fail('Use uma das contas de demonstração indicadas na tela.');
      },
    },
    from: query,
    async rpc(name) {
      if (name !== 'directory') return fail('Função indisponível');
      return {
        data: read()
          .companies.filter((c) => c.status === 'approved' && c.consent)
          .map(({ owner_id, review_note, ...c }) => c),
        error: null,
      };
    },
  });
})();
