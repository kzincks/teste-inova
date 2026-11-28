from pathlib import Path
import re

for name in ['index.html', 'empresa.html', 'admin.html']:
    p = Path(name); s = p.read_text(encoding='utf-8')
    s = re.sub(r'<small\s*>Imagem conceitual gerada com IA</small\s*>', '', s)
    s = s.replace('<script src="lucide.min.js"></script>', '')
    s = s.replace('</head>', '<link rel="stylesheet" href="visual-update.css" />\n<script src="icons.js"></script>\n</head>')
    p.write_text(s, encoding='utf-8')

for name in ['style.css','company.css']:
    p=Path(name); s=p.read_text(encoding='utf-8')
    s=re.sub(r'border-radius: (?:100px|40px|30px|9999px);', 'border-radius: 10px;', s)
    s=s.replace('--radius-pill: 9999px;', '--radius-pill: 8px;')
    p.write_text(s,encoding='utf-8')

p=Path('company.js');s=p.read_text(encoding='utf-8')
s=s.replace('const ic = (n) => `<svg class="ic"><use href="#i-${n}"/></svg>`;', 'const ic = (n) => window.inovaIcon(n);')
s=s.replace("  if (window.lucide && typeof lucide.createIcons === 'function') {\n    lucide.createIcons();\n  }", "  window.refreshInovaIcons?.();")
s=s.replace("      location.hash = '#/app/' + view;\n      route();", "      const destination = '#/app/' + view;\n      if (location.hash === destination) route();\n      else location.hash = destination;")
s=s.replace("      location.hash = '#/app/nova';\n      route();", "      goApp('nova');")
s=s.replace("{ opacity: 1, y: 0, duration: 0.3, clearProps: 'opacity,transform' }", "{ opacity: 1, y: 0, duration: 0.75, ease: 'power2.out', overwrite: true, clearProps: 'opacity,transform' }")
s=s.replace('<svg><use href="#i-check"/></svg>', '${ic("check")}')
p.write_text(s,encoding='utf-8')

p=Path('motion.js');s=p.read_text(encoding='utf-8')
s=s.replace('duration: 0.65','duration: 0.95').replace('heading ? 0.045','heading ? 0.065')
s=s.replace('duration: 0.55','duration: 1.05').replace('duration: 0.42','duration: 0.85')
s=s.replace("    if (window.gsap) gsap.set(curtain, { yPercent: 100, autoAlpha: 0 });", "    if (window.gsap) {\n      gsap.killTweensOf(curtain);\n      gsap.set(curtain, { yPercent: 100, autoAlpha: 0 });\n    }")
s=s.replace("      leaving = true;", "      leaving = true;\n      gsap.killTweensOf(curtain);\n      let navigated = false;\n      const navigate = () => {\n        if (navigated) return;\n        navigated = true;\n        location.assign(dest.href);\n      };\n      setTimeout(navigate, 1500);")
s=s.replace('onComplete: () => location.assign(dest.href)', 'onComplete: navigate')
s=s.replace('window.gsap?.globalTimeline.progress(1);', "window.gsap?.getTweensOf(curtain).forEach(tween => tween.progress(1));")
p.write_text(s,encoding='utf-8')

p=Path('README.md');s=p.read_text(encoding='utf-8')
s=s.replace('Fonte Alpino local restaurada para corrigir a leitura de letras e acentos da Optien. O arquivo Optien fornecido foi preservado, mas não é usado.', 'Fonte Optien local em todo o site. A derivação `fonts/Optien-Inova.ttf` corrige o desenho ambíguo do a e seus acentos compostos; o arquivo fornecido permanece intacto em `fonts/Optien.ttf`. Reprodução da correção em `.tools/repair-font.py`.')
s=s.replace('Ícones SVG em `assets/icons.svg`; ícones originais mantidos nas ferramentas restauradas.', 'Doze ícones PNG com transparência gerados via image_gen em `assets/icons/`, usados no menu, indicadores, ações e conteúdo. `icons.js` faz o mapeamento compartilhado; prompts em `assets/icon-prompts.json`.')
s=s.replace('Rotas internas do painel também têm entrada suave.', 'Saída de 0,85 s, entrada de 1,05 s; rotas internas de 0,75 s sem a antiga chamada duplicada ao roteador. Botões e blocos usam cantos discretos, sem cápsulas.')
p.write_text(s,encoding='utf-8')
