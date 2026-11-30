# Cog Solutions

Projeto de PI da Sprint 3 (SPTech, Grupo 5): monitoramento de temperatura, umidade do ar e umidade do substrato em câmaras de cultivo do champignon de Paris. O Arduino lê os sensores, a API dat-acqu-ino grava no MySQL (VM Linux) e o web-data-viz (Node.js) mostra dashboard, histórico e alertas com Chart.js. Não use tecnologias fora disso.

## Hardware
- DHT11 (pino 7): temperatura (0–50 °C) e umidade do ar (20–90%)
- Sensor capacitivo de solo (A0): umidade do substrato, calibrado com seco = 550 e molhado = 230
- O Arduino envia `umidadeAr;umidadeSolo;temperatura` pela serial (9600) a cada 2 s

## Fases e faixas ideais
- Incubação: 20–22 °C, ar 90–95%, substrato 65–70%
- Indução (no banco: Casing): 23–25 °C, ar 90–95%, substrato 70–75%
- Frutificação: 16–22 °C, ar 80–90%, substrato 60–65%
- Compostagem e pasteurização ficam fora do escopo porque passam de 50 °C, além do limite do DHT11.

## Banco (cog_solutions)
- Empresa (matriz/filial via FkMatriz, chaveAcesso) 1:N Usuario; Usuario 1:1 login (email e senha); Empresa 1:N Endereco
- Empresa 1:N ambienteCultivo (câmara) 1:N sensor 1:N leitura (umidadeAr, umidadeSolo, Temperatura, dtHora)
- Parametro: faixa mín/máx por empresa, fase e variável; lote: ciclo da câmara com fase_atual
- Script oficial: `src/database/MonitoramentoCogumelo.sql` (recria tudo com DROP + dados de teste). O dashboard lê as views `vw_leitura_*` e `vw_grafico_*`.
- As views filtram `fkSensor = 1` fixo: só a Câmara 01 (empresa 1, Cogumaster) tem dado real no site.

## Como trabalhar
- Você pode implementar direto no código, mas SEMPRE diga antes o que pretende fazer e espere o OK.
- Depois de implementar, liste cada alteração em uma linha: o que foi feito e por quê.
- Nunca dê commits por conta própria.
- Nunca escreva senhas ou credenciais neste arquivo nem em outros arquivos versionados.

## Estilo
- Siga o padrão do web-data-viz: rota → controller → model, com `var`, `function` e `.then/.catch`.
- Nas queries novas, use placeholders `?` (como no `usuarioModel.js`).
- Nomes de variáveis, funções e textos da interface em português.

## web-data-viz (resumo)
- Fluxo: `public/*.html` (fetch) → `src/routes` → `src/controllers` → `src/models` → `src/database/config.js` (credenciais do `.env`). O `app.js` registra as rotas.
- Rodar o site: escolher o ambiente no topo do `app.js`, preencher `.env.dev`, `npm i`, `npm start` (ou `npm run dev` com nodemon).
- Rodar a aquisição: `cd site/dat-acqu-ino`, `npm i`, `npm start` (porta 3300, Arduino no USB).
- O template é do AquaTech: aquario, aviso, medida e empresa (minúsculo) não existem neste banco e precisam ser adaptados ou removidos.

## Rotas que funcionam
- `/usuarios/cadastrar`, `/usuarios/autenticar`
- `/medidas/temperatura-atual`, `umidade-ar-atual`, `umidade-solo-atual` (views `vw_leitura_*`)
- `/medidas/grafico-temperatura`, `grafico-umidade-ar`, `grafico-umidade-solo` (views `vw_grafico_*`, últimas 24 leituras, retornam `hora` e `valor`)
- Quebradas (template AquaTech): `/avisos/*`, `/aquarios/*`, `/empresas/*`, `/medidas/ultimas/:id`, `/medidas/tempo-real/:id`.

## Login e sessão
- Cadastro (`POST /usuarios/cadastrar`): nome, e-mail, senha e chave da empresa (`chaveAcesso`). Cria `Usuario` (admin = 0) e depois `login`.
- Login (`POST /usuarios/autenticar`): só e-mail e senha (a chave não é conferida no login). Body usa `emailServer`/`senhaServer`.
- Sessão no `sessionStorage`: `ID_USUARIO`, `EMAIL_USUARIO`, `NOME_USUARIO`, `EMPRESA_USUARIO`, `ADMIN_USUARIO`.
- Usuário de teste do script SQL: `ana@cogumaster.com.br` / `Teste@123` (empresa Cogumaster, chave `COG-7K2M9X`).

## Páginas (public/)
- `index.html` (site institucional, `site.css`), `login.html` e `cadastro.html` (`cadastro.css`), `dashboard/calculadora.html` (calculadora pública).
- `dashboard/dashboard.html`: visão geral. Usa `visao-geral.css` + `visao-geral.js`. Câmara 01 vem do banco (`/medidas/*`, atualiza a cada 5 s); Câmaras 02 e 03, KPIs de sensores e "alertas de hoje" são simulados no JS.
- `dashboard/historico.html`: `dashboard.css` + `historico.css` + `dashboard.js` (dados 100% simulados; `historico.js` está vazio).
- `dashboard/alertas.html`: `dashboard.css` + `alertas.css` + `alertas.js`. Alertas fixos no HTML (`<article class="alerta" data-status data-camara data-severidade>`); o JS só filtra e conta.
- `dashboard/simulador.html`: calculadora de perdas dentro da área logada (`dashboard.css`).
- Todas as páginas logadas: `sessao.js` (`validarSessao`/`limparSessao`) e `projecao.js` (zoom para TV/telão, base 1366×768; usa `--vh` no lugar de `100vh`).
- A sidebar (menu, "Logado como", "Sistema online") é copiada em cada HTML: mudou numa página, mude nas quatro. O CSS dela existe em dois lugares: `visao-geral.css` (dashboard) e `dashboard.css` (demais).
- Visual: fontes Barlow Condensed (títulos) e Manrope (texto); laranja `#e8622c`, sidebar `#1c1c1c`, verde `#2e8b5c`, vermelho `#d83939`. Variáveis em `:root` de cada CSS.

## Aquisição (site/dat-acqu-ino)
- Procura o Arduino Uno pela USB (vendorId 2341, productId 43); lê `ar;solo;temp` e grava tudo numa linha de `leitura` com `fkSensor = 1`.
- Credenciais do banco fixas no `main.js` (VM ou local, uma comentada). Troca para o banco local não deve ser commitada.
- Também expõe `GET /sensores/UmidadeAr|UmidadeSolo|Temperatura` na porta 3300 (últimas 100 leituras em memória).

## Pontos de atenção (dívida conhecida)
- Faixas ideais no front estão fixas no JS (`faixas` em `visao-geral.js`; `dashboard.js` usa substrato máx. 80, diferente das fases). A tabela `Parametro` ainda não é lida pelo site.
- O front chama a fase de "Indução"; o banco usa `'Casing'`.
- Senhas em texto puro; só `usuarioModel.js` usa `?`; os outros models montam SQL por concatenação.
- `config.js` abre uma conexão por query e faz `console.log` de todo resultado.
- Pastas fora de `cogSolutions/` (`/public`, `Entregável - Grupo`) e `cogSolutions/ChartJs/` são cópias antigas ou testes; o código ativo está em `cogSolutions/`.
