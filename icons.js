/* Each semantic function has dedicated PNG artwork. Aliases are synonyms only. */
(() => {
  const names = {
    network:'network', handshake:'connection', link:'connection', users:'users',
    territory:'map', globe:'globe', 'map-pin':'map', map:'map', location:'location',
    company:'company', building:'organization', 'building-2':'organization', organization:'organization',
    account:'login', user:'profile', access:'login',
    review:'shield', chart:'diagnosis', 'bar-chart-3':'diagnosis', 'shield-check':'shield', diagnosis:'diagnosis',
    maturity:'chart', published:'published',
    check:'check', 'edit-3':'edit', download:'download',
    spark:'idea', bulb:'idea', rocket:'rocket', help:'help', moon:'moon', sun:'sun',
    'layout-dashboard':'dashboard', menu:'menu',
    'messages-square':'messages', message:'messages',
    'trash-2':'delete', trash:'delete', eye:'eye', search:'search',
    'plus-circle':'plus', plus:'plus', x:'close',
    arrow:'arrow', 'arrow-right':'arrow', 'chevron-left':'back', 'log-out':'logout',
    education:'education', government:'government', hub:'hub', startup:'startup',
    association:'association', ngo:'ngo', funding:'funding',
  };
  window.inovaCategoryIcon = category => ({
    Empresa:'company', Startup:'startup', 'Ensino e pesquisa':'education',
    Governo:'government', 'Governo / Poder público':'government', Hub:'hub',
    'Hub / Incubadora / Aceleradora':'hub', Associação:'association',
    'Associação / Sindicato':'association', 'ONG / Terceiro setor':'ngo',
    'Fomento / Investidor':'funding',
  })[category] || 'organization';
  window.inovaIcon = (name, classes = 'ic') => {
    const file = names[name];
    if (!file) { console.warn('Ícone sem mapeamento:', name); return ''; }
    return `<img src="assets/icons/${file}.png" class="${classes} png-icon" data-icon="${name}" alt="" aria-hidden="true" width="32" height="32" decoding="async" loading="lazy">`;
  };
  window.refreshInovaIcons = () => {
    document.querySelectorAll('i[data-lucide], svg:has(use)').forEach(el => {
      const ref = el.querySelector('use')?.getAttribute('href') || '';
      const name = el.dataset.lucide || ref.split('#').pop().replace(/^i-/, '');
      const holder = document.createElement('span');
      holder.innerHTML = window.inovaIcon(name, el.getAttribute('class') || 'ic');
      if (holder.firstElementChild) el.replaceWith(holder.firstElementChild);
      else el.remove();
    });
  };
  document.addEventListener('DOMContentLoaded', window.refreshInovaIcons);
})();
