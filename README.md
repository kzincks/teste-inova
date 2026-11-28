# Camaçari INOVA

## Estado atual

A interface pública foi renovada e o painel completo original foi restaurado. O ambiente atual é local para teste: contas, organizações, diagnóstico, contatos e mensagens ficam no navegador, como no projeto original. Não há sincronização entre dispositivos nem envio real de mensagens para terceiros. A integração Supabase de produção ainda precisa cobrir todos esses módulos antes de publicação; `database/schema.sql` é o rascunho da etapa anterior, não o backend ativo do painel restaurado.

## Rodar

`python -m http.server 8080 --bind 127.0.0.1`

- Página inicial: http://127.0.0.1:8080/
- Painel completo: http://127.0.0.1:8080/empresa.html
- Gestão local: http://127.0.0.1:8080/admin.html

Na tela de entrada, use **Testar como empresa**, **Testar como parceiro** ou **Testar administração**. Saia da conta para trocar o papel. A empresa é `empresa@inova.test`, o parceiro `parceiro@inova.test` e o gestor `admin@inova.test`; senha inicial `Inova2026!`. Use apenas dados fictícios. O cadastro comum de novas contas também funciona localmente e nunca concede papel de administrador pelo e-mail.

## Funções restauradas

Painel com indicadores, organizações (cadastro em quatro etapas, edição, detalhes e exclusão), mapa com busca e filtros, diagnóstico com oito perguntas e resultado persistido, conexões por ativos/demandas, solicitações de contato, aceite/recusa, chat local, perfil, troca de senha, exportação de dados, exclusão da conta, tema e menu retrátil.

Não há análise prévia: salvar com autorização publica imediatamente; sem autorização, o cadastro fica privado. Registros antigos ainda em análise passam a publicada/privada conforme autorização. A gestão não apresenta botões de aprovação nesta versão.

`company.js` e `company.css` partem dos arquivos originais do Git e incluem correções. `empresa.html` e `admin.html` compartilham os controladores. O DOM da antiga página pública permanece oculto por compatibilidade com os controladores; a página pública ativa é `index.html`. `script.js` atende à página pública e conserva o protótipo Supabase anterior. Não há migração destrutiva dos dados anteriores.

## Design e imagens

- Nunito variável local (normal e itálico), copiada da pasta Nunito_Complete fornecida. Arquivos WOFF2 em `fonts/`; licença em `fonts/Nunito-OFL.txt`. Optien preservada como arquivo, sem uso na interface.
- Paleta verde petróleo e laranja mantida.
- Logo original recuperada do Git. `assets/logo-inova-restaurada.png` é uma edição via image_gen com fundo alfa transparente, preservando árvore/cérebro e cores. O SVG original permanece em `logo.inova.svg` e `assets/logo-original.svg`.
- Banners gerados via image_gen em `assets/banner-territorio.png` e `assets/banner-conexoes-v2.png`, `assets/banner-pesquisa-v2.png` e `assets/banner-encontro-v2.png`; imagens conceituais, não fotografias documentais de instalações reais. Prompts em `assets/banner-prompts.json`.
- Ícones PNG específicos por função com transparência gerados via image_gen em `assets/icons/`, usados no menu, indicadores, ações e conteúdo. `icons.js` faz o mapeamento compartilhado; prompts em `assets/icon-prompts.json`.
- Transições entre páginas e entradas de texto em `motion.js`, com GSAP/ScrollTrigger locais, respeitando redução de movimento. Transições coordenadas: saída de 0,3 s nas seções ou 0,35 s entre documentos, seguida de entrada de 0,95 s. Navegação rápida cancela a animação anterior; a última tela escolhida prevalece. Diálogos têm abertura e fechamento animados, incluindo Escape. Botões e blocos usam cantos discretos, sem cápsulas.

Carrosséis na página inicial e no painel: três cenas de inovação e colaboração entre empresas, troca automática sem botões ou indicadores. Rotação a cada sete segundos, pausada temporariamente ao passar o mouse, focar um link ou ocultar a página. Redução de movimento desativa a rotação inicial. Imagens revisadas sem pessoas para eliminar os defeitos anatômicos; prompts em `assets/banner-revision-prompts.json`.

## Mapas

Leaflet/OpenStreetMap funciona sem chave. `maptilerKey` em `config.js` habilita MapTiler, com fallback OpenStreetMap. Endereços de contas demo usam o centro da cidade, sem enviar endereços fictícios a geocoding. Outros cadastros têm timeout de seis segundos e localização aproximada determinística se o serviço falhar.

## Validações desta revisão

Verificados no navegador: login demo, todas as rotas, edição em quatro etapas e publicação imediata, oito perguntas do diagnóstico com resultado de 67%, solicitação e aceite entre duas contas, envio e persistência de mensagem local, atualização de perfil, busca no mapa e menu móvel sem transbordamento horizontal. Sintaxe JavaScript e referências locais verificadas. As operações destrutivas e troca de senha não foram executadas no navegador.

A exportação inclui perfil sem hash/salt, organizações, diagnóstico e conexões da conta. O ambiente é um protótipo local e não deve receber dados reais até a conclusão do backend.

## Termos e avisos

`termos.html` descreve as regras da demonstração e o tratamento local de dados. O cadastro exige checkbox desmarcado por padrão e registra versão/data do aceite na conta. `experience.js` mostra boas-vindas uma vez por navegador e aviso de termos para contas sem aceite atual, uma vez por sessão e versão. Fechar avisos não registra aceite. A autorização de publicação da organização permanece separada. O texto não inventa responsável ou contato: esses dados precisam ser definidos antes da operação pública.

## Perfis e central de conexões

Ficha da organização centralizada e responsiva, com competências, recursos, demandas, localização, contato e preenchimento do perfil. Dados cadastrais internos aparecem apenas ao proprietário ou gestor. A central tem busca sem distinção de acentos, filtros de compatibilidade/status, motivo da sugestão e acesso ao chat de conexões aceitas; solicitações duplicadas são bloqueadas. Rodapé compartilhado com navegação e termos nas quatro páginas.
