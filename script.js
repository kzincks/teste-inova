'use strict';
const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const config = window.INOVA_CONFIG || {};
const remoteConfigured = !!(config.supabaseUrl && config.supabaseAnonKey);
const demoMode = !remoteConfigured && config.demoEnabled === true;
const db =
  config.supabaseUrl && config.supabaseAnonKey && window.supabase
    ? supabase.createClient(config.supabaseUrl, config.supabaseAnonKey)
    : demoMode
      ? window.createInovaDemoClient()
      : null;
const page = document.body.dataset.page;
const preview =
  !db && page === 'admin' && new URLSearchParams(location.search).get('preview') === '1';
const statuses = {
  pending: 'Em análise',
  approved: 'Acesso liberado',
  rejected: 'Não aprovada',
  suspended: 'Acesso suspenso',
};
const cities = {
  Camaçari: [-12.6996, -38.3263],
  Salvador: [-12.9777, -38.5016],
  'Lauro de Freitas': [-12.8978, -38.321],
  'Simões Filho': [-12.7866, -38.4029],
  'Dias d’Ávila': [-12.6153, -38.3],
  'Mata de São João': [-12.5256, -38.2999],
  Candeias: [-12.6717, -38.5469],
  Pojuca: [-12.4306, -38.3358],
  Catu: [-12.3539, -38.3792],
  Itaparica: [-12.8903, -38.6803],
  'Madre de Deus': [-12.7433, -38.6128],
  'São Sebastião do Passé': [-12.5161, -38.4903],
  'São Francisco do Conde': [-12.6186, -38.6808],
};
let currentUser = null,
  companies = [],
  selectedId = null,
  map,
  markers,
  toastTimer;
const date = (v) => new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
function toast(message) {
  $('#toast').textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('#toast').textContent = ''), 6500);
}
function safeLink(url) {
  try {
    const u = new URL(url);
    return ['http:', 'https:'].includes(u.protocol) ? u.href : '';
  } catch {
    return '';
  }
}
function errorMessage(error) {
  console.error(error);
  if (error?.message?.includes('Invalid login')) return 'E-mail ou senha incorretos.';
  if (error?.message?.includes('Email not confirmed'))
    return 'Confirme seu e-mail antes de entrar.';
  if (error?.code === '23505')
    return 'Sua organização já possui uma solicitação. Atualize a página para acompanhar.';
  return 'Não foi possível concluir. Verifique sua conexão e tente novamente.';
}
async function busy(button, action) {
  if (button.disabled) return;
  const text = button.textContent;
  button.disabled = true;
  button.textContent = 'Aguarde…';
  try {
    await action();
  } finally {
    button.disabled = false;
    button.textContent = text;
  }
}
$('.menu-toggle').addEventListener('click', (e) => {
  const open = $('#navigation').classList.toggle('open');
  e.currentTarget.setAttribute('aria-expanded', String(open));
});
$('#navigation').addEventListener('click', () => {
  $('#navigation').classList.remove('open');
  $('.menu-toggle').setAttribute('aria-expanded', 'false');
});
async function initDirectory() {
  if (window.L) {
    map = L.map('map', { scrollWheelZoom: false }).setView(cities['Camaçari'], 10);
    markers = L.layerGroup().addTo(map);
    const osm = () =>
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
    if (config.maptilerKey) {
      const layer = L.tileLayer(
        'https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=' +
          encodeURIComponent(config.maptilerKey),
        {
          tileSize: 512,
          zoomOffset: -1,
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.maptiler.com/copyright/">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        },
      ).addTo(map);
      layer.once('tileerror', () => {
        map.removeLayer(layer);
        osm();
        toast('O mapa alternou para a base OpenStreetMap.');
      });
    } else osm();
  } else
    $('#map').innerHTML =
      '<div class="empty">O mapa não carregou. Verifique a conexão. A lista de organizações continua disponível.</div>';
  $('#reset-map').addEventListener('click', () => {
    map?.setView(cities['Camaçari'], 10);
    $('#search').value = '';
    $('#category').value = '';
    renderDirectory();
  });
  $('#search').addEventListener('input', renderDirectory);
  $('#category').addEventListener('change', renderDirectory);
  if (!db) {
    $('#directory-note').textContent =
      'A rede está sendo preparada. As organizações aparecerão aqui após a aprovação dos cadastros.';
    renderDirectory();
    return;
  }
  try {
    const { data, error } = await db.rpc('directory');
    if (error) throw error;
    companies = data || [];
    if (demoMode) {
      const localOrgs = JSON.parse(localStorage.getItem('inova_orgs') || '[]');
      const normalize = (o) => ({
        id: o.id,
        name: o.nome,
        category:
          {
            empresa: 'Empresa',
            startup: 'Startup',
            ensino: 'Ensino e pesquisa',
            governo: 'Governo',
            hub: 'Hub',
            associacao: 'Associação',
          }[o.tipo] || 'Outro',
        city: o.cidade,
        description: o.desc,
        skills: o.comp,
        website: o.site || '',
        latitude: o.lat,
        longitude: o.lng,
      });
      companies = [
        ...(window.INOVA_SAMPLE_ORGS || []),
        ...localOrgs.filter((o) => o.autoriza && o.status === 'aprovada'),
      ].map(normalize);
    }
    $('#directory-note').textContent = demoMode
      ? 'Demonstração local: explore os perfis fictícios e teste as conexões no mapa.'
      : 'Perfis publicados com autorização das organizações.';
    renderDirectory();
  } catch (error) {
    $('#directory-note').textContent =
      'Não foi possível carregar a rede. Recarregue a página para tentar novamente.';
    renderDirectory();
    console.error(error);
  }
}
function renderDirectory() {
  const term = $('#search').value.toLocaleLowerCase('pt-BR'),
    category = $('#category').value;
  const list = companies.filter(
    (c) =>
      (!category || c.category === category) &&
      [c.name, c.city, c.skills].join(' ').toLocaleLowerCase('pt-BR').includes(term),
  );
  $('#result-count').textContent =
    `${list.length} ${list.length === 1 ? 'organização encontrada' : 'organizações encontradas'}`;
  markers?.clearLayers();
  $('#results').innerHTML = list.length
    ? list
        .map(
          (c) =>
            `<article class="org-card">${window.inovaIcon(window.inovaCategoryIcon(c.category), 'directory-icon')}<span class="pill">${esc(c.category)}</span><h3>${esc(c.name)}</h3><p>${esc(c.city)}</p><p>${esc(c.description)}</p><p>${esc(c.skills)}</p><button class="text-link" data-locate="${esc(c.id)}">${window.inovaIcon('location')} Localizar no mapa</button>${safeLink(c.website) ? `<br><a class="text-link" href="${esc(safeLink(c.website))}" target="_blank" rel="noopener noreferrer">Visitar site</a>` : ''}</article>`,
        )
        .join('')
    : '<div class="empty"><span>✳</span><h3>A próxima conexão está por vir.</h3><p>' +
      (companies.length
        ? 'Tente outro nome, cidade ou tipo de organização.'
        : 'Os perfis aprovados serão exibidos nesta lista.') +
      '</p><a class="text-link" href="empresa.html#cadastro">Cadastre sua organização</a></div>';
  const markerById = new Map();
  list.forEach((c) => {
    const coord =
      c.latitude != null && c.longitude != null ? [c.latitude, c.longitude] : cities[c.city];
    if (map && coord) {
      const m = L.circleMarker(coord, {
        radius: 9,
        color: '#142f34',
        weight: 3,
        fillColor: '#ed5d35',
        fillOpacity: 1,
      })
        .addTo(markers)
        .bindPopup(
          `<h3>${esc(c.name)}</h3><p>${esc(c.category)} · ${esc(c.city)}</p><p>${esc(c.skills)}</p>`,
        );
      markerById.set(c.id, m);
    }
  });
  document.querySelectorAll('[data-locate]').forEach((b) =>
    b.addEventListener('click', () => {
      const m = markerById.get(b.dataset.locate);
      if (m) {
        map.setView(m.getLatLng(), 13);
        m.openPopup();
        $('#map').scrollIntoView({
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
          block: 'center',
        });
      } else toast('Localização indisponível para esta organização.');
    }),
  );
}
async function initAuth() {
  if (demoMode) {
    $('#signup')?.remove();
    $('#setup-note').hidden = false;
    $('#setup-note').innerHTML =
      'Teste local: <strong>' +
      (page === 'admin' ? 'admin' : 'empresa') +
      '@inova.test</strong><br>Senha: <strong>Inova2026!</strong><br>Use somente dados fictícios. Nenhuma conta real será criada.';
    const quick = document.createElement('button');
    quick.type = 'button';
    quick.className = 'button demo-login';
    quick.textContent = page === 'admin' ? 'Testar como administrador' : 'Testar como empresa';
    $('#auth-form').before(quick);
    quick.addEventListener('click', () => {
      const form = $('#auth-form');
      form.elements.email.value = (page === 'admin' ? 'admin' : 'empresa') + '@inova.test';
      form.elements.password.value = 'Inova2026!';
      form.requestSubmit(form.querySelector('[type="submit"]'));
    });
  }
  if (!db) {
    $('#setup-note').hidden = false;
    $('#auth-form')
      .querySelectorAll('button')
      .forEach((b) => (b.disabled = true));
    if (page === 'admin') {
      $('#setup-note').insertAdjacentHTML(
        'beforeend',
        ' <a class="text-link" href="admin.html?preview=1">Conhecer o painel demonstrativo</a>',
      );
      if (preview) {
        $('#auth-panel').hidden = true;
        $('#admin-panel').hidden = false;
        $('#refresh-admin').disabled = true;
        $('#admin-panel').insertAdjacentHTML(
          'afterbegin',
          '<p class="setup-note">Demonstração visual · organizações fictícias · decisões desativadas.</p>',
        );
        companies = [
          {
            id: 'example1',
            name: 'Organização exemplo · Indústria',
            category: 'Empresa',
            city: 'Camaçari',
            description:
              'Exemplo fictício de uma organização que apresenta suas competências em automação e desenvolvimento industrial.',
            skills: 'Automação, desenvolvimento de produtos',
            consent: true,
            status: 'pending',
            review_note: '',
            created_at: new Date().toISOString(),
          },
          {
            id: 'example2',
            name: 'Organização exemplo · Pesquisa',
            category: 'Ensino e pesquisa',
            city: 'Salvador',
            description:
              'Cadastro fictício para demonstrar a revisão de uma instituição de pesquisa.',
            skills: 'Pesquisa aplicada, laboratórios',
            consent: true,
            status: 'approved',
            review_note: '',
            created_at: new Date().toISOString(),
          },
        ];
        renderAdmin();
        selectCompany('example1');
      }
    }
    return;
  }
  $('#auth-form').addEventListener('submit', (e) => {
    e.preventDefault();
    busy(e.submitter, async () => {
      const form = e.currentTarget;
      $('#auth-error').textContent = '';
      try {
        const { error } = await db.auth.signInWithPassword({
          email: form.email.value.trim(),
          password: form.password.value,
        });
        if (error) throw error;
        await loadSession();
      } catch (error) {
        $('#auth-error').textContent = errorMessage(error);
      }
    });
  });
  $('#signup')?.addEventListener('click', (e) => {
    const form = $('#auth-form');
    if (!form.reportValidity()) return;
    busy(e.currentTarget, async () => {
      try {
        const { data, error } = await db.auth.signUp({
          email: form.email.value.trim(),
          password: form.password.value,
          options: { emailRedirectTo: new URL('empresa.html', location.href).href },
        });
        if (error) throw error;
        if (data.session) await loadSession();
        else
          $('#auth-error').textContent =
            'Confira seu e-mail para confirmar a conta. Depois, entre para cadastrar a organização.';
      } catch (error) {
        $('#auth-error').textContent = errorMessage(error);
      }
    });
  });
  document.querySelectorAll('.logout').forEach((b) =>
    b.addEventListener('click', () =>
      busy(b, async () => {
        const { error } = await db.auth.signOut();
        if (error) {
          toast(errorMessage(error));
          return;
        }
        location.reload();
      }),
    ),
  );
  await loadSession();
}
async function loadSession() {
  try {
    const { data, error } = await db.auth.getUser();
    if (error && error.name !== 'AuthSessionMissingError') throw error;
    currentUser = data.user;
    if (!currentUser) return;
    if (page === 'admin') {
      const { data: role, error: roleError } = await db
        .from('admins')
        .select('user_id')
        .eq('user_id', currentUser.id)
        .maybeSingle();
      if (roleError) throw roleError;
      if (!role) {
        $('#auth-error').textContent = 'Esta conta não tem permissão de administração.';
        document.querySelectorAll('.logout').forEach((b) => (b.hidden = false));
        return;
      }
    }
    $('#auth-panel').hidden = true;
    document.querySelectorAll('.logout').forEach((b) => (b.hidden = false));
    $('#' + (page === 'admin' ? 'admin' : 'company') + '-panel').hidden = false;
    if (page === 'admin') await loadAdmin();
    else await loadCompany();
    window.animateInovaContent?.();
  } catch (error) {
    $('#auth-error').textContent = errorMessage(error);
  }
}
async function loadCompany() {
  const { data, error } = await db
    .from('companies')
    .select('*')
    .eq('owner_id', currentUser.id)
    .maybeSingle();
  if (error) {
    $('#company-error').textContent = errorMessage(error);
    $('#company-form').querySelector('button').disabled = true;
    return;
  }
  $('#company-form').hidden = !!data;
  if (data) {
    const notes = {
      pending: 'Recebemos sua solicitação. A equipe está analisando os dados da organização.',
      approved:
        'Sua participação foi aprovada. Explore o ecossistema e conheça outras organizações.',
      rejected: 'A equipe não aprovou esta solicitação. Consulte o parecer abaixo.',
      suspended: 'A participação foi suspensa pela administração. Consulte o parecer abaixo.',
    };
    $('#company-status').innerHTML =
      `<div class="status-banner"><span class="pill ${esc(data.status)}">${statuses[data.status]}</span><h2>${esc(data.name)}</h2><p>${notes[data.status]}</p>${data.review_note ? `<p><strong>Parecer da equipe:</strong> ${esc(data.review_note)}</p>` : ''}${data.status === 'approved' ? `<p>${data.consent ? 'Seu perfil está disponível no mapa público.' : 'Seu perfil não é público porque você não autorizou a publicação.'}</p><a class="button" href="index.html#mapa">Explorar organizações</a>` : ''}<p><small>Enviado em ${date(data.created_at)}</small></p></div>`;
    return;
  }
  $('#company-form').onsubmit = (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    busy(e.submitter, async () => {
      try {
        const f = new FormData(form),
          company = {
            owner_id: currentUser.id,
            name: f.get('name').trim(),
            category: f.get('category'),
            city: f.get('city'),
            description: f.get('description').trim(),
            skills: f.get('skills').trim(),
            website: f.get('website').trim(),
            consent: f.get('consent') === 'on',
          };
        if (company.name.length < 2 || company.description.length < 20)
          throw new Error('Preencha os dados');
        const { error } = await db.from('companies').insert(company);
        if (error) throw error;
        toast('Solicitação enviada para análise.');
        await loadCompany();
      } catch (error) {
        $('#company-error').textContent = errorMessage(error);
      }
    });
  };
}
async function loadAdmin() {
  const { data, error } = await db
    .from('companies')
    .select('*')
    .order('created_at', { ascending: true });
  if (error) {
    toast(errorMessage(error));
    return;
  }
  companies = data || [];
  renderAdmin();
  if (selectedId && !companies.some((c) => c.id === selectedId)) selectedId = null;
  if (selectedId) await selectCompany(selectedId);
}
function renderAdmin() {
  const counts = Object.keys(statuses).map((s) => [
    s,
    companies.filter((c) => c.status === s).length,
  ]);
  $('#admin-stats').innerHTML = counts
    .map(([s, n]) => `<div class="metric"><b>${n}</b><span>${statuses[s]}</span></div>`)
    .join('');
  const term = $('#admin-search').value.toLocaleLowerCase('pt-BR'),
    status = $('#admin-filter').value;
  const list = companies.filter(
    (c) =>
      (!status || status === c.status) &&
      [c.name, c.city].join(' ').toLocaleLowerCase('pt-BR').includes(term),
  );
  $('#admin-list').innerHTML = list.length
    ? list
        .map(
          (c) =>
            `<button class="review-item ${c.id === selectedId ? 'selected' : ''}" data-review="${esc(c.id)}"><b>${esc(c.name)}</b><small>${esc(c.city)} · ${esc(c.category)}</small><small>${statuses[c.status]} · ${date(c.created_at)}</small></button>`,
        )
        .join('')
    : '<div class="empty"><h3>Tudo em dia por aqui.</h3><p>Nenhuma organização neste filtro.</p></div>';
  document
    .querySelectorAll('[data-review]')
    .forEach((b) => b.addEventListener('click', () => selectCompany(b.dataset.review)));
}
async function selectCompany(id) {
  selectedId = id;
  renderAdmin();
  const c = companies.find((c) => c.id === id);
  if (!c) return;
  $('#review-detail').innerHTML =
    `<span class="pill ${esc(c.status)}">${statuses[c.status]}</span><h2 style="margin-top:22px">${esc(c.name)}</h2><p>${esc(c.category)} · ${esc(c.city)}</p><h3>Sobre a organização</h3><p>${esc(c.description)}</p><h3>Competências e recursos</h3><p>${esc(c.skills || 'Não informado')}</p>${safeLink(c.website) ? `<a class="text-link" href="${esc(safeLink(c.website))}" target="_blank" rel="noopener noreferrer">Visitar site institucional</a>` : ''}<p><small>Publicação no mapa: ${c.consent ? 'autorizada pela organização' : 'não autorizada pela organização'}</small></p><form class="decision-form"><label for="decision">Decisão de acesso</label><select id="decision" name="status">${Object.entries(
      statuses,
    )
      .map(
        ([v, label]) =>
          `<option value="${v}" ${v === c.status ? 'selected' : ''}>${label}</option>`,
      )
      .join(
        '',
      )}</select><label for="review-note" style="margin-top:20px">Parecer para a organização</label><textarea id="review-note" name="note" rows="3" maxlength="2000" placeholder="Informe o motivo da decisão. Obrigatório para recusar ou suspender.">${esc(c.review_note)}</textarea><p class="form-message" id="decision-error" role="status"></p><div class="actions"><button class="button" type="submit">Salvar decisão</button></div></form><div class="review-history"><h3>Histórico de decisões</h3><ul id="history"><li>Carregando…</li></ul></div>`;
  $('.decision-form').onsubmit = (e) => {
    e.preventDefault();
    const form = e.currentTarget,
      next = form.status.value,
      note = form.note.value.trim();
    if (['rejected', 'suspended'].includes(next) && !note) {
      $('#decision-error').textContent = 'Explique o motivo para a organização.';
      form.note.focus();
      return;
    }
    if (next === c.status) {
      $('#decision-error').textContent =
        'Selecione uma situação diferente para registrar a decisão.';
      return;
    }
    busy(e.submitter, async () => {
      try {
        const { data, error } = await db
          .from('companies')
          .update({ status: next, review_note: note })
          .eq('id', id)
          .eq('status', c.status)
          .select('id');
        if (error) throw error;
        if (!data.length) {
          toast('Este cadastro foi atualizado por outro gestor. Confira a decisão atual.');
          await loadAdmin();
          return;
        }
        toast('Decisão salva. A empresa já pode consultar o resultado.');
        await loadAdmin();
      } catch (error) {
        $('#decision-error').textContent = errorMessage(error);
      }
    });
  };
  if (preview) {
    $('.decision-form').querySelector('button').disabled = true;
    $('#history').innerHTML = '<li>Demonstração visual. Nenhuma decisão real foi registrada.</li>';
    return;
  }
  const { data, error } = await db
    .from('review_history')
    .select('status,note,created_at')
    .eq('company_id', id)
    .order('created_at', { ascending: false });
  if (selectedId !== id) return;
  $('#history').innerHTML = error
    ? '<li>Não foi possível carregar o histórico.</li>'
    : data.length
      ? data
          .map(
            (h) =>
              `<li><strong>${statuses[h.status]}</strong> · ${date(h.created_at)}<br>${esc(h.note)}</li>`,
          )
          .join('')
      : '<li>Nenhuma decisão registrada.</li>';
}
if (demoMode) {
  const notice = document.createElement('div');
  notice.className = 'demo-strip';
  notice.innerHTML =
    '<span>AMBIENTE DE TESTE · dados fictícios neste navegador</span><a href="empresa.html">Testar empresa</a><a href="admin.html">Testar administração</a>';
  document.querySelector('.header').after(notice);
}
if (page === 'public') initDirectory();
else {
  initAuth();
  if (page === 'admin') {
    $('#admin-search').addEventListener('input', renderAdmin);
    $('#admin-filter').addEventListener('change', renderAdmin);
    $('#refresh-admin').addEventListener('click', (e) => busy(e.currentTarget, loadAdmin));
  }
}
