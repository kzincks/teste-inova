'use strict';
const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const config = window.INOVA_CONFIG || {};
const remoteConfigured = !!(config.supabaseUrl && config.supabaseAnonKey);
const db = supabase.createClient(config.supabaseUrl,config.supabaseAnonKey);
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
    const {data,error}=await db.from('inova_organizations').select('id,data').eq('published',true).eq('approval','approved');
    if(error)throw error;
    const names={empresa:'Empresa',startup:'Startup',ensino:'Ensino e pesquisa',governo:'Governo',hub:'Hub',associacao:'Associação',ong:'ONG / Terceiro setor',fomento:'Fomento / Investidor',outro:'Outro'};
    companies=(data||[]).map(r=>({id:r.id,name:r.data.nome,category:names[r.data.tipo]||'Outro',city:r.data.cidade,description:r.data.desc,skills:r.data.comp,website:r.data.site,latitude:r.data.lat,longitude:r.data.lng}));
    $('#directory-note').textContent='Perfis publicados com autorização das organizações e aprovação da administração.';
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

initDirectory();
