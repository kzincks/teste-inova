# Camaçari INOVA

Site estático com Supabase Auth, Postgres com RLS e Realtime.

## Contas e permissões

- Pessoa física: perfil, diagnóstico, mapa e contato com organizações aprovadas.
- Empresa: cadastra e edita suas organizações. Publicação exige consentimento e aprovação de administrador.
- Funcionário: seleciona uma empresa publicada/aprovada ao criar a conta. O vínculo não concede edição da empresa.
- Administrador: papel concedido exclusivamente no banco em `inova_admins`; nunca por dados enviados pelo cadastro. A escolha do administrador foi adiada pelo responsável.

Cadastro com e-mail/senha sem confirmação de e-mail, conforme configuração do projeto. Senhas são gerenciadas pelo Supabase Auth. `config.js` contém somente URL e chave publicável.

## Dados

`backend.js` mantém uma cópia em memória dos registros autorizados pelo servidor. Perfis privados, dados cadastrais internos, diagnósticos e conversas têm RLS. Mensagens exigem uma conexão aceita. Realtime sincroniza mensagens, solicitações e organizações. Alterações só mostram sucesso após confirmação do servidor. Não há contas de demonstração ou importação automática de registros locais antigos.

Migrações aplicadas: `database/production.sql` e `database/account-types.sql`. `database/schema.sql` é um rascunho antigo e não deve ser aplicado neste projeto.

## Desenvolvimento e publicação

`python -m http.server 8080 --bind 127.0.0.1`

`npm run check` verifica sintaxe. `npm run test:ui` verifica navegação e ícones. `tests/rls.sql` valida as políticas em transação revertida. `tests/live-integration.mjs` valida Auth, aprovação, vínculo, persistência e Realtime com contas temporárias removidas ao final; exige o helper MCP autenticado local.

`npm run build` gera `dist` com uma lista explícita dos arquivos públicos. Dados de teste, scripts SQL, dependências, ferramentas locais e credenciais não fazem parte da publicação. Vercel usa `vercel.json`.

## Interface

Nunito local; logo original restaurada; ícones PNG por função; carrosséis automáticos; transições GSAP com suporte a movimento reduzido; menu desktop fixo e menu móvel; ficha de organização; central de conexões; rodapé e termos.

Mapa Leaflet/OpenStreetMap, CEP ViaCEP e geocodificação Nominatim com fallback aproximado por cidade. Os campos internos de razão social/CNPJ não são expostos no diretório público.

O responsável pela plataforma deve definir seu contato de privacidade e revisar os termos para a operação pública.
