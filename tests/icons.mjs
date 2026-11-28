import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const window = {};
vm.runInNewContext(fs.readFileSync('icons.js','utf8'), {window, console, document:{addEventListener(){}}});
const semantics = ['network','handshake','users','territory','globe','location','company','building','account','user','review','diagnosis','maturity','published','check','edit-3','download','spark','rocket','help','moon','sun','layout-dashboard','menu','messages-square','trash','eye','search','plus','x','arrow','chevron-left','log-out','education','government','hub','startup','association','ngo','funding'];
const paths = semantics.map(name=>window.inovaIcon(name).match(/src="([^"]+)"/)[1]);
assert.equal(new Set(paths).size,semantics.length,'Different meanings must have different image files');
for(const path of paths) assert.ok(fs.existsSync(path),`Missing icon ${path}`);
for(const file of ['empresa.html','admin.html','index.html']) {
  const source=fs.readFileSync(file,'utf8');
  for(const match of source.matchAll(/data-lucide="([^"]+)"|href="(?:assets\/icons.svg#|#i-)([^"]+)"/g)) {
    assert.ok(window.inovaIcon(match[1]||match[2]),`Unknown icon in ${file}: ${match[1]||match[2]}`);
  }
}
console.log('Distinct semantic icons and all static references OK');
