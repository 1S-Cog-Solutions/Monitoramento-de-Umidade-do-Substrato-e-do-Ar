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
- Scripts, nesta ordem: `src/database/MonitoramentoCogumelo.sql` (recria tudo com DROP + dados de teste + índice `idxLeituraSensorData (fkSensor, dtHora)`) e depois `src/database/views-dashboard.sql` (como root; o usuário `site_app` não cria views).
- Os dados de teste (sensores, leituras, lotes) são usados nos JOINs da apresentação de banco: não altere sem combinar com o grupo.

## Views da dashboard (views-dashboard.sql)
- Todas têm `idEmpresa` e `idAmbiente`; as rotas filtram com `WHERE idEmpresa = ? AND idAmbiente = ?`. Nenhuma filtra por sensor fixo.
- `vw_ultima_leitura`: última leitura de cada sensor (com GROUP BY, sem subconsulta por linha: a tabela cresce uma linha a cada 2 s).
- `vw_historico_leituras`: todas as leituras com hora/data formatadas, fase do lote da época e faixas da `Parametro`.
- `vw_resumo_diario`: média, mínimo e máximo por câmara e dia.
- `vw_leituras_fora_faixa`: uma linha por leitura/variável fora da faixa (filtra pela coluna preenchida, não pelo tipo do sensor).
- `vw_camaras_dashboard`: câmaras com fase do lote em andamento, faixas, sensores ativos/total e última leitura.
- `vw_alertas_resumo`: leituras fora da faixa nas últimas 24 h agrupadas por câmara e variável (depende da `vw_leituras_fora_faixa`).
- `vw_sensores_status`: última leitura de cada sensor e minutos sem leitura.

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
- `/medidas/camaras/:idEmpresa`, `ultima-leitura/:idEmpresa`, `alertas/:idEmpresa` (50 mais recentes), `alertas-resumo/:idEmpresa`, `sensores/:idEmpresa`
- `/medidas/grafico-temperatura|grafico-umidade-ar|grafico-umidade-solo/:idEmpresa/:idAmbiente` (últimas 24 leituras, da mais antiga para a mais nova, com `hora` e `valor`)
- `/medidas/historico/:idEmpresa/:idAmbiente/:dias` (100 leituras mais recentes; `dias = 0` sem filtro de data) e `resumo-diario/:idEmpresa/:idAmbiente/:dias`
- `GET /gerenciamento/usuarios/:idAdmin`, `PUT /gerenciamento/promover/:idAdmin/:idUsuario`, `DELETE /gerenciamento/deletar/:idAdmin/:idUsuario`: o controller confere no banco se `idAdmin` tem `admin = 1` (senão 403) e se o alvo é da mesma empresa (senão 404). Promover põe `admin = 1` e `fk_supervisor = idAdmin`. Deletar passa os subordinados do alvo para o admin, apaga o `Login` e depois o `Usuario`; ninguém deleta a própria conta.
- Respostas: 200 com lista, 204 sem dados, 500 com a mensagem do MySQL. Valores DECIMAL chegam como texto (use `Number()`).
- Quebradas (template AquaTech): `/avisos/*`, `/aquarios/*`, `/empresas/*`, `/medidas/ultimas/:id`, `/medidas/tempo-real/:id`.

## Login e sessão
- Cadastro (`POST /usuarios/cadastrar`): nome, e-mail, senha e chave da empresa (`chaveAcesso`). Cria `Usuario` (admin = 0) e depois `login`.
- Login (`POST /usuarios/autenticar`): só e-mail e senha (a chave não é conferida no login). Body usa `emailServer`/`senhaServer`.
- Sessão no `sessionStorage`: `ID_USUARIO`, `EMAIL_USUARIO`, `NOME_USUARIO`, `EMPRESA_USUARIO`, `ID_EMPRESA`, `ADMIN_USUARIO`. As telas usam `ID_EMPRESA` nas rotas; sem ele, mandam para o login.
- Usuário de teste do script SQL: `ana@cogumaster.com.br` / `Teste@123` (empresa Cogumaster, chave `COG-7K2M9X`).

## Páginas (public/)
- `index.html` (site institucional, `site.css`), `login.html` e `cadastro.html` (`cadastro.css`), `dashboard/calculadora.html` (calculadora pública).
- Dashboard, Histórico e Alertas usam só dados do banco (nada simulado) e se atualizam sozinhas. O HTML tem a estrutura com `id`s; o JS monta o conteúdo.
- `dashboard/dashboard.html`: `visao-geral.css` + `visao-geral.js`. Câmaras, faixas, cards, gráficos, KPIs e alertas recentes; atualiza a cada 5 s. Câmara crítica quando o desvio passa de metade da largura da faixa.
- `dashboard/historico.html`: `dashboard.css` + `historico.css` + `historico.js`. Gráficos (últimas 24 leituras, ou média por dia em 7/30 dias), tabela, filtros de câmara e tipo, Exportar CSV; atualiza a cada 10 s.
- `dashboard/alertas.html`: `dashboard.css` + `alertas.css` + `alertas.js`. Não há tabela de alertas: cada alerta é câmara + variável fora da faixa nas últimas 24 h, "Ativo" enquanto a leitura atual está fora e "Resolvido" sozinho quando volta; mais alerta de sensor ativo sem leitura há mais de 5 min. Atualiza a cada 10 s.
- `js/dashboard.js` não é usado por nenhuma página (era o histórico simulado).
- `dashboard/simulador.html`: calculadora de perdas dentro da área logada (`dashboard.css`).
- `dashboard/gerenciamento.html`: `dashboard.css` + `gerenciamento.css` + `gerenciamento.js`. Só para admin (`ADMIN_USUARIO == 1`; quem não é volta para a dashboard). Lista os usuários da empresa com perfil e supervisor e tem os botões "Promover a admin" e "Deletar". O link "Gerenciamento" da sidebar começa com `display: none` e o `validarSessao()` mostra o link para admins (`usuarioEhAdmin()` no `sessao.js`).
- Todas as páginas logadas: `sessao.js` (`validarSessao`/`limparSessao`) e `projecao.js` (zoom para TV/telão, base 1366×768; usa `--vh` no lugar de `100vh`).
- A sidebar (menu, "Logado como", "Sistema online") é copiada em cada HTML: mudou numa página, mude nas cinco. O CSS dela existe em dois lugares: `visao-geral.css` (dashboard) e `dashboard.css` (demais).
- Visual: fontes Barlow Condensed (títulos) e Manrope (texto); laranja `#e8622c`, sidebar `#1c1c1c`, verde `#2e8b5c`, vermelho `#d83939`. Variáveis em `:root` de cada CSS.

## Aquisição (site/dat-acqu-ino)
- Procura o Arduino Uno pela USB (vendorId 2341, productId 43); lê `ar;solo;temp` e grava tudo numa linha de `leitura` com `fkSensor = 1`.
- Credenciais do banco fixas no `main.js` (VM ou local, uma comentada). Troca para o banco local não deve ser commitada.
- Também expõe `GET /sensores/UmidadeAr|UmidadeSolo|Temperatura` na porta 3300 (últimas 100 leituras em memória).

## Pontos de atenção (dívida conhecida)
- O front mostra a fase `'Casing'` do banco como "Indução" (função `nomeFase` nos JS das telas).
- O `main.js` da aquisição grava sempre `fkSensor = 1` e lê o substrato com `parseInt` (perde a casa decimal).
- Sensores 2 a 5 dos dados de teste estão "Ativo" sem Arduino: aparecem como alerta de sensor sem leitura.
- Senhas em texto puro; só `usuarioModel.js` usa `?`; os outros models montam SQL por concatenação.
- `config.js` abre uma conexão por query e faz `console.log` de todo resultado.
- Pastas fora de `cogSolutions/` (`/public`, `Entregável - Grupo`) e `cogSolutions/ChartJs/` são cópias antigas ou testes; o código ativo está em `cogSolutions/`.
