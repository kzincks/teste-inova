window.INOVA_TERMS_VERSION = '2026-11-27';
(() => {
  const version = window.INOVA_TERMS_VERSION;
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  function currentUser() { return read('inova_users', []).find(u => u.id === read('inova_session', null)); }
  function saveAcceptance() {
    const receipt = {version, acceptedAt:new Date().toISOString()};
    const users = read('inova_users', []), user = currentUser();
    if (user) { users.find(u=>u.id===user.id).terms=receipt; write('inova_users',users); }
    else write('inova_guest_terms', receipt);
    return receipt;
  }
  document.addEventListener('DOMContentLoaded', () => {
    const dialog = document.createElement('dialog');
    dialog.className = 'inova-notice';
    dialog.setAttribute('aria-labelledby','notice-title');
    document.body.append(dialog);
    let trigger;
    function open(mode) {
      if (document.querySelector('dialog[open]')) return;
      trigger=document.activeElement;
      if (mode==='welcome') {
        dialog.innerHTML='<button class="notice-close" type="button" aria-label="Fechar boas-vindas">Fechar</button><img class="notice-art" src="assets/icons/network.png" alt=""><p class="eyebrow">BEM-VINDO À REDE</p><h2 id="notice-title">Boas conexões começam aqui.</h2><p>Explore as organizações, conheça competências e encontre parceiros para inovar. Este ambiente de teste utiliza dados fictícios.</p><a class="button" href="index.html#mapa" data-dismiss>Explorar o mapa</a><a class="notice-link" href="termos.html">Termos e privacidade</a>';
        dialog.querySelector('[data-dismiss]').addEventListener('click',()=>window.closeInovaDialog(dialog));
      } else {
        dialog.innerHTML='<button class="notice-close" type="button" aria-label="Fechar aviso de termos">Agora não</button><img class="notice-art" src="assets/icons/shield.png" alt=""><p class="eyebrow">TERMOS E PRIVACIDADE</p><h2 id="notice-title">Uma rede com regras claras.</h2><p>Conheça as regras de participação e como seus dados são usados. O aceite não autoriza a publicação do perfil da organização: essa escolha continua separada no cadastro.</p><a class="notice-link" href="termos.html" target="_blank" rel="noopener">Ler os termos e a política de privacidade</a><form class="notice-form"><label><input type="checkbox" required name="accept"> Li e aceito os termos de uso e estou ciente da política de privacidade.</label><button class="button" type="submit">Aceitar e continuar</button><p role="status" class="notice-status"></p></form>';
        dialog.querySelector('form').addEventListener('submit',event=>{event.preventDefault();if(!event.target.reportValidity())return;try{saveAcceptance();window.closeInovaDialog(dialog);}catch{dialog.querySelector('.notice-status').textContent='Não foi possível salvar o aceite neste navegador. Tente novamente.';}});
      }
      dialog.querySelector('.notice-close').addEventListener('click',()=>window.closeInovaDialog(dialog));
      dialog.onclose=()=>{if(mode==='welcome')write('inova_welcome_seen',true);trigger?.focus?.();};
      window.openInovaDialog(dialog);
    }
    document.querySelectorAll('[data-open-terms]').forEach(b=>b.addEventListener('click',()=>open('terms')));
    document.addEventListener('inova:session',checkTerms);
    function checkTerms() {
      const u=currentUser();
      if (!u || u.terms?.version===version) return;
      const key='inova_terms_notice_'+u.id+'_'+version;
      if (sessionStorage.getItem(key)) return;
      if (document.querySelector('dialog[open]')) return;
      sessionStorage.setItem(key,'shown');open('terms');
    }
    if (document.body.dataset.page==='public' && !read('inova_welcome_seen',false)) setTimeout(()=>open('welcome'),1800);
    else if (document.body.dataset.page!=='terms') setTimeout(checkTerms,1300);
    const acceptance=document.querySelector('#terms-acceptance');
    if(acceptance) {
      const receipt=currentUser()?.terms || read('inova_guest_terms',null);
      if(receipt?.version===version)document.querySelector('#terms-status').textContent='Aceite desta versão registrado em '+new Date(receipt.acceptedAt).toLocaleDateString('pt-BR')+'.';
      acceptance.addEventListener('submit',event=>{event.preventDefault();if(!acceptance.reportValidity())return;try{saveAcceptance();document.querySelector('#terms-status').textContent='Aceite registrado. Você pode continuar navegando.';}catch{document.querySelector('#terms-status').textContent='Não foi possível registrar o aceite. Verifique o armazenamento do navegador.';}});
    }
  });
})();
