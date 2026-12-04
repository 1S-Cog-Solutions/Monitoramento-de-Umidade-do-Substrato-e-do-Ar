# Cog Solutions

Projeto de PI da Sprint 3 (SPTech, Grupo 5): monitoramento de temperatura, umidade do ar e umidade do substrato em câmaras de cultivo do champignon de Paris. O Arduino lê os sensores, a API dat-acqu-ino grava no MySQL e o web-data-viz (Node.js) mostra dashboard, histórico, alertas e gerenciamento com Chart.js. Não use tecnologias fora disso.

## Hardware
- Arduino Uno. A API acha a placa sozinha pela USB (vendorId 2341, productId 43); a porta COM muda de PC para PC (COM3, COM4...).
- DHT11 (pino 7): temperatura (0–50 °C) e umidade do ar (20–90%)
- Sensor capacitivo de solo (A0): umidade do substrato, calibrado com seco = 550 e molhado = 230 (limitado a 0–100%)
- Código: `sensores/SensorDHT11eSolo/SensorDHT11eSolo.ino` (biblioteca "DHT sensor library" da Adafruit)
- Envia `umidadeAr;umidadeSolo;temperatura` pela serial (9600) a cada 2 s. Se o DHT11 falhar, envia só `Erro ao ler os dados do sensor DHT!` (a API ignora a linha e não grava nada).

## Fases e faixas ideais (tabela Parametro)
- Incubação: 20–22 °C, ar 90–95%, substrato 65–70%
- Indução: 23–25 °C, ar 90–95%, substrato 70–75%
- Frutificação: 16–22 °C, ar 80–90%, substrato 60–65%
- Compostagem e pasteurização ficam fora do escopo porque passam de 50 °C, além do limite do DHT11.
- As faixas são por fase e valem para todas as empresas.

## Banco (cog_solutions)
- 11 tabelas, com maiúsculas no nome (no Linux isso importa: `Leitura`, não `leitura`):
  - `Empresa` (chaveAcesso usada no cadastro) 1:N `Usuario` (admin 0/1, `fk_supervisor` = auto-relacionamento)
  - `Usuario` 1:1 `Login` (email, senha)
  - `Empresa` 1:N `AmbienteCultivo` (galpão/estufa) 1:1 `Endereco`
  - `AmbienteCultivo` 1:N `camaras` (cada câmara está numa fase; `dt_final` NULL = em produção)
  - `Fase_cultivo` 1:N `camaras` e 1:N `Parametro` (`faixa_ideal` = 'temperatura' | 'umidadeAr' | 'umidadeSolo', `valor_min`, `valor_max`)
  - `camaras` 1:N `Sensor` (`tipo`, `statuss` 'Ativo'/'Inativo', `fk_camaras`) 1:N `Leitura` (`umidadeAr`, `umidadeSolo`, `Temperatura`, `dtHora`)
  - `Aviso`: registro de leitura fora da faixa (Leitura + Sensor + Parametro, nível 'Atenção'/'Crítico'). As telas não usam essa tabela: calculam os alertas pelas views.
- Scripts em `src/database/`, nesta ordem e como root:
  1. `MonitoramentoCogumelo.sql`: recria tudo com DROP + dados de teste + índice `idxLeituraSensorData (fkSensor, dtHora)`
  2. `views-dashboard.sql`
  3. `usuarios.sql`: usuários MySQL com permissão mínima (`cogSolutions`, `api_arduino`, `cog_admin`), pensados para as VMs. Troque as senhas antes de rodar e não suba as reais.
- `Joins apresentação.sql`: consultas da apresentação de banco. `Modelo.mwb` e `modelagem.png`: modelagem lógica.
- Dados de teste: 3 empresas, 7 usuários (Ana, Diego e Fábio são admin), 3 ambientes, 4 câmaras, 6 sensores, 17 leituras e 9 avisos. O sensor 1 (câmara 1, Incubação) é o do Arduino. Eles são usados nos JOINs da apresentação: não altere sem combinar com o grupo.

## Views da dashboard (views-dashboard.sql)
- Nas views, `idAmbiente` é o `idCamara` (o nome ficou para o front e as rotas não mudarem) e `ambiente` é o nome do galpão. Todas têm `idEmpresa`; as rotas filtram com `WHERE idEmpresa = ?` (e `AND idAmbiente = ?`). Nenhuma filtra por sensor fixo.
- `vw_camara_faixas`: base das outras; uma linha por câmara com fase atual e faixas da `Parametro`.
- `vw_ultima_leitura`: última leitura de cada sensor (com GROUP BY, sem subconsulta por linha: a tabela cresce uma linha a cada 2 s).
- `vw_historico_leituras`: todas as leituras com hora/data formatadas e a fase/faixa atual da câmara.
- `vw_resumo_diario`: média, mínimo e máximo por câmara e dia.
- `vw_leituras_fora_faixa`: uma linha por leitura/variável fora da faixa (filtra pela coluna preenchida, não pelo tipo do sensor).
- `vw_camaras_dashboard`: câmaras em produção com fase, faixas, sensores ativos/total e última leitura.
- `vw_alertas_resumo`: leituras fora da faixa nas últimas 24 h agrupadas por câmara e variável (depende da `vw_leituras_fora_faixa`).
- `vw_sensores_status`: última leitura de cada sensor e minutos sem leitura.

## Como trabalhar
- Você pode implementar direto no código, mas SEMPRE diga antes o que pretende fazer e espere o OK.
- Depois de implementar, liste cada alteração em uma linha: o que foi feito e por quê.
- Nunca dê commits por conta própria.
- Nunca escreva senhas ou credenciais neste arquivo nem em outros arquivos versionados.

## Estilo
- Siga o padrão do web-data-viz: rota → controller → model, com `var`, `function` e `.then/.catch` (o `gerenciamentoController.js` usa `async/await`).
- Nas queries, use placeholders `?` (todos os models já usam).
- Nomes de variáveis, funções e textos da interface em português.

## web-data-viz (site)
- Fluxo: `public/*.html` (fetch) → `src/routes` → `src/controllers` → `src/models` → `src/database/config.js` (credenciais do `.env`). O `app.js` registra as rotas `/`, `/usuarios`, `/medidas`, `/gerenciamento` e `/unidades`.
- Rodar: o topo do `app.js` escolhe o ambiente (`desenvolvimento` lê `.env.dev`, `producao` lê `.env`). Preencher o arquivo, `npm i`, `npm start` (ou `npm run dev` com nodemon). Porta 3333.
- O `.env` e o `.env.dev` só são lidos quando o site liga: mudou o arquivo, reinicie o `npm start`.

## Rotas
- `POST /usuarios/cadastrar`, `POST /usuarios/autenticar`
- `GET /medidas/camaras/:idEmpresa`, `ultima-leitura/:idEmpresa`, `alertas/:idEmpresa` (50 mais recentes), `alertas-resumo/:idEmpresa`, `sensores/:idEmpresa`
- `GET /medidas/grafico-temperatura|grafico-umidade-ar|grafico-umidade-solo/:idEmpresa/:idAmbiente` (últimas 24 leituras, da mais antiga para a mais nova, com `hora` e `valor`)
- `GET /medidas/historico/:idEmpresa/:idAmbiente/:dias` (100 leituras mais recentes; `dias = 0` sem filtro de data) e `resumo-diario/:idEmpresa/:idAmbiente/:dias`
- `GET /gerenciamento/usuarios/:idAdmin`, `PUT /gerenciamento/promover/:idAdmin/:idUsuario`, `DELETE /gerenciamento/deletar/:idAdmin/:idUsuario`: o controller confere no banco se `idAdmin` tem `admin = 1` (senão 403) e se o alvo é da mesma empresa (senão 404). Promover põe `admin = 1` e `fk_supervisor = idAdmin`. Deletar passa os subordinados do alvo para o admin, apaga o `Login` e depois o `Usuario`; ninguém deleta a própria conta.
- `GET /unidades/:idEmpresa`: unidades da empresa (tabela `AmbienteCultivo`, consultada direto, sem view) com `idUnidade`, `nome`, `cidade` e `UF` (do `Endereco`, se houver) e `camaras` (ids das câmaras em produção como texto, ex.: `"1,2"`, ou NULL).
- Respostas: 200 com lista, 204 sem dados, 500 com a mensagem do MySQL. Valores DECIMAL chegam como texto (use `Number()`).

## Login e sessão
- Cadastro (`POST /usuarios/cadastrar`, em `validacaoSenha.js`): `nomeServer`, `emailServer`, `senhaServer` (máx. 50) e `chaveServer` (a `chaveAcesso` da empresa). Cria `Usuario` (admin = 0) e depois `Login`. Erros: 404 chave inválida, 409 e-mail já cadastrado.
- Login (`POST /usuarios/autenticar`): só `emailServer` e `senhaServer` (a chave não é conferida). 403 se e-mail/senha errados.
- Sessão no `sessionStorage`: `ID_USUARIO`, `EMAIL_USUARIO`, `NOME_USUARIO`, `EMPRESA_USUARIO`, `ID_EMPRESA`, `ADMIN_USUARIO` e `UNIDADE_SELECIONADA` (unidade escolhida na dashboard). As telas usam `ID_EMPRESA` nas rotas; sem ele, mandam para o login.
- Usuário de teste: `ana@cogumaster.com.br` / `Teste@123` (admin da Cogumaster, chave `COG-7K2M9X`). Os outros usuários de teste usam a mesma senha.

## Páginas (public/)
- `index.html` (site institucional, `site.css`), `login.html` e `cadastro.html` (`cadastro.css`), `dashboard/calculadora.html` (calculadora pública).
- Dashboard, Histórico e Alertas usam só dados do banco (nada simulado) e se atualizam sozinhas. O HTML tem a estrutura com `id`s; o JS monta o conteúdo.
- `dashboard/dashboard.html`: `visao-geral.css` + `visao-geral.js`. Select "Unidade" (rota `/unidades`): a tela busca as câmaras e os alertas da empresa como antes e filtra no JS só os da unidade escolhida (`camaraDaUnidade`); se a rota falhar, mostra todas. Câmaras, faixas, cards, gráficos, KPIs e alertas recentes; atualiza a cada 5 s. Câmara crítica quando o desvio passa de metade da largura da faixa.
- `dashboard/historico.html`: `historico.css` + `dashboard.css` + `historico.js`. Gráficos (últimas 24 leituras, ou média por dia em 7/30 dias), tabela, filtros de câmara e tipo, Exportar CSV; atualiza a cada 10 s.
- `dashboard/alertas.html`: `dashboard.css` + `alertas.css` + `alertas.js`. Cada alerta é câmara + variável fora da faixa nas últimas 24 h, "Ativo" enquanto a leitura atual está fora e "Resolvido" sozinho quando volta; mais alerta de sensor ativo sem leitura há mais de 5 min. Atualiza a cada 10 s.
- `dashboard/simulador.html`: calculadora de perdas dentro da área logada (`dashboard.css`; mostra a `calculadora.html?embutido=1` num iframe).
- `dashboard/gerenciamento.html`: `dashboard.css` + `gerenciamento.css` + `gerenciamento.js`. Só para admin (`ADMIN_USUARIO == 1`; quem não é volta para a dashboard). Lista os usuários da empresa com perfil e supervisor e tem os botões "Promover a admin" e "Deletar". O link "Gerenciamento" da sidebar começa com `display: none` e o `validarSessao()` mostra o link para admins (`usuarioEhAdmin()` no `sessao.js`).
- Todas as páginas logadas: `sessao.js` (`validarSessao`/`usuarioEhAdmin`/`limparSessao`) e `projecao.js` + `projecao.css` (zoom para TV/telão, base 1366×768; usa `--vh` no lugar de `100vh`).
- A sidebar (menu, link "Suporte", "Logado como", "Sistema online") é copiada em cada HTML: mudou numa página, mude nas cinco. O CSS dela existe em dois lugares: `visao-geral.css` (dashboard) e `dashboard.css` (demais).
- Suporte: link para o portal do Jira Service Management (`cog-solutions.atlassian.net/servicedesk/customer/portal/1`) na sidebar, no login e na home.
- Visual: fontes Barlow Condensed (títulos) e Manrope (texto); laranja `#e8622c`, sidebar `#1c1c1c`, verde `#2e8b5c`, vermelho `#d83939`. Variáveis em `:root` de cada CSS.

## Aquisição (site/dat-acqu-ino)
- Rodar: `cd site/dat-acqu-ino`, criar o `.env` a partir do `.env.example` (`DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USER`, `DB_PASSWORD`), `npm i`, `npm start`. O `.env` dessa pasta não vai para o GitHub.
- As credenciais ficam só no `.env`: não escreva host, usuário ou senha no `main.js`.
- Lê `ar;solo;temp`, ignora linhas que não são números e grava tudo numa linha de `Leitura` com `fkSensor = 1`. Se o INSERT falhar, mostra `Erro ao inserir no banco (...)` e continua lendo.
- Também expõe `GET /sensores/UmidadeAr|UmidadeSolo|Temperatura` na porta 3300 (últimas 100 leituras em memória); `index.html` + `script.js` da pasta desenham esses dados.
- Erros comuns: `Unknown error code 31` (porta ocupada: feche o Monitor Serial/IDE do Arduino e reconecte o USB); `O arduino não foi encontrado` (placa desconectada ou clone com outro vendorId).

## Ambiente (máquinas)
- Hoje cada PC aponta o `.env.dev` (site) e o `.env` da API para o MySQL que estiver usando: o local (`localhost:3306`) ou o de outra máquina da rede. Como o `.env.dev` é versionado, a mudança de host de cada PC não deve ser commitada.
- VMs Linux (VirtualBox, usuário `sptech`): `cog-banco` (MySQL 8, acesso do Windows por `127.0.0.1:3307`) e `cog-app` (site + API). Rede e configuração em `../docs/ambiente-2-maquinas.md`.

## Pontos de atenção (dívida conhecida)
- `.env` e `.env.dev` (com a senha do banco) estão versionados; o `.gitignore` da raiz só impede novos. `src/database/sensor bd.txt` também tem uma senha.
- Senhas dos usuários em texto puro na tabela `Login`.
- O `main.js` da aquisição grava sempre `fkSensor = 1` e lê o substrato com `parseInt` (perde a casa decimal).
- Sensores 2, 3, 4 e 6 dos dados de teste estão "Ativo" sem Arduino: aparecem como alerta de sensor sem leitura.
- `nomeFase()` em `visao-geral.js`, `historico.js` e `alertas.js` converte `'Casing'` em "Indução"; o banco já usa `'Indução'`, então é código sobrando.
- `config.js` abre uma conexão por query e faz `console.log` de todo resultado.
- `.playwright-mcp/` e o `package-lock.json` da raiz do repositório são lixo de testes.
