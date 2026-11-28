/* One animation owner per navigation. No outgoing overlay or second reveal. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const curtain = document.querySelector('.page-curtain');
  if (curtain) curtain.hidden = true;
  let active = null;
  const seen = new WeakSet();
  let transitionRevision = 0,
    navigating = false;
  const closingDialogs = new WeakMap();
  function clearActive() {
    if (!active || !window.gsap) return;
    gsap.killTweensOf(active);
    gsap.set(active, { clearProps: 'opacity,transform' });
    active = null;
  }
  window.animateInovaView = (element) => {
    clearActive();
    if (!element || !window.gsap || reduce.matches) return;
    active = element;
    gsap.fromTo(
      element,
      { opacity: 0, y: 14 },
      {
        opacity: 1,
        y: 0,
        duration: 0.95,
        ease: 'power2.out',
        clearProps: 'opacity,transform',
        overwrite: true,
      },
    );
  };
  window.transitionInovaView = (from, render) => {
    const revision = ++transitionRevision;
    clearActive();
    if (!from || !window.gsap || reduce.matches) return render();
    active = from;
    gsap.to(from, {
      opacity: 0,
      y: -12,
      duration: 0.3,
      ease: 'power2.in',
      overwrite: true,
      onComplete: () => {
        if (revision !== transitionRevision) return;
        gsap.set(from, { clearProps: 'opacity,transform' });
        active = null;
        render();
      },
    });
  };
  window.openInovaDialog = (dialog) => {
    if (dialog.open) return;
    dialog.showModal();
    if (window.gsap && !reduce.matches)
      gsap.fromTo(
        dialog,
        { opacity: 0, y: 22, scale: 0.98 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.4,
          ease: 'power2.out',
          clearProps: 'opacity,transform',
        },
      );
  };
  window.closeInovaDialog = (dialog) => {
    if (!dialog?.open) return Promise.resolve();
    if (closingDialogs.has(dialog)) return closingDialogs.get(dialog);
    const task = new Promise((resolve) => {
      const finish = () => {
        dialog.close();
        window.gsap?.set(dialog, { clearProps: 'opacity,transform' });
        closingDialogs.delete(dialog);
        resolve();
      };
      if (window.gsap && !reduce.matches) {
        gsap.killTweensOf(dialog);
        gsap.to(dialog, {
          opacity: 0,
          y: 18,
          scale: 0.98,
          duration: 0.26,
          ease: 'power2.in',
          onComplete: finish,
        });
      } else finish();
    });
    closingDialogs.set(dialog, task);
    task.finally(() => closingDialogs.delete(dialog));
    return task;
  };
  document.addEventListener(
    'cancel',
    (event) => {
      if (event.target.tagName === 'DIALOG') {
        event.preventDefault();
        window.closeInovaDialog(event.target);
      }
    },
    true,
  );
  window.navigateInova = (destination) => {
    if (navigating) return;
    navigating = true;
    let sent = false;
    const navigate = () => {
      if (sent) return;
      sent = true;
      location.assign(destination);
    };
    const root =
      document.querySelector('#app:not([hidden]) > .main') ||
      document.querySelector('main') ||
      document.querySelector('#login-shell');
    if (!window.gsap || reduce.matches || !root) return navigate();
    clearActive();
    active = root;
    gsap.to(root, { opacity: 0, y: -14, duration: 0.35, ease: 'power2.in', onComplete: navigate });
    setTimeout(navigate, 1000);
  };
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (
      !link ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      link.target ||
      link.hasAttribute('download')
    )
      return;
    const destination = new URL(link.href, location.href);
    if (
      destination.origin !== location.origin ||
      !/\/(index|empresa|admin|termos)\.html$/.test(destination.pathname) ||
      (destination.pathname === location.pathname && destination.search === location.search)
    )
      return;
    event.preventDefault();
    window.navigateInova(destination.href);
  });
  window.animateInovaContent = () => {
    if (document.body.dataset.page !== 'public' || !window.gsap || reduce.matches) return;
    if (window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
    document.querySelectorAll('main h2').forEach((el) => {
      if (seen.has(el) || el.closest('[data-carousel]')) return;
      seen.add(el);
      if (el.getBoundingClientRect().top < innerHeight || !window.ScrollTrigger) return;
      gsap.from(el, {
        opacity: 0,
        y: 16,
        duration: 0.85,
        clearProps: 'opacity,transform',
        scrollTrigger: { trigger: el, start: 'top 94%', once: true },
      });
    });
  };
  if (['public', 'terms'].includes(document.body.dataset.page)) {
    window.animateInovaView(document.querySelector('main'));
    window.animateInovaContent();
  }
  addEventListener('pageshow', (e) => {
    if (e.persisted) {
      navigating = false;
      transitionRevision++;
      clearActive();
    }
  });
  reduce.addEventListener('change', () => {
    if (reduce.matches) clearActive();
  });
})();
