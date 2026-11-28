/* Automatic banners: no navigation controls. */
(() => {
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 document.querySelectorAll('[data-carousel]').forEach(root=>{
  const slides=[...root.querySelectorAll('.carousel-slide')];
  if(slides.length<2)return;
  root.setAttribute('role','region');root.setAttribute('aria-roledescription','carrossel');
  root.setAttribute('aria-live','off');
  let index=0,timer,hovered=false,focused=false;
  function show(next,animate=false){
   window.gsap?.killTweensOf(slides);
   index=(next+slides.length)%slides.length;
   slides.forEach((slide,i)=>{slide.hidden=i!==index;slide.style.opacity='';slide.setAttribute('aria-label',`${i+1} de ${slides.length}`);slide.setAttribute('role','group');});
   if(animate&&window.gsap&&!reduce.matches)gsap.fromTo(slides[index],{opacity:0},{opacity:1,duration:.65,clearProps:'opacity'});
  }
  function schedule(){
   clearInterval(timer);
   if(!document.hidden&&!reduce.matches&&!hovered&&!focused)timer=setInterval(()=>{if(root.getClientRects().length)show(index+1,true);},7000);
  }
  root.addEventListener('mouseenter',()=>{hovered=true;schedule();});
  root.addEventListener('mouseleave',()=>{hovered=false;schedule();});
  root.addEventListener('focusin',()=>{focused=true;schedule();});
  root.addEventListener('focusout',event=>{focused=root.contains(event.relatedTarget);schedule();});
  document.addEventListener('visibilitychange',schedule);
  addEventListener('hashchange',schedule);
  reduce.addEventListener('change',()=>{if(reduce.matches){window.gsap?.killTweensOf(slides);slides.forEach(s=>s.style.opacity='');}schedule();});
  show(0);schedule();
 });
})();
