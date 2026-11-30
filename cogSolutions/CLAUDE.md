# CLAUDE.md — Cog Solutions

Projeto de PI (Projeto e Inovação) do **Grupo 5 — ADS, SPTech, 2026**.
Professores orientadores: Claudio Frizzarini e Julia.
Integrantes: Enzo Fuchs Bento, Christian Miranda Correia, Mariana de Oliveira Soares, Paulo Henrique de Souza, Victor dos Passos Soares de Souza, Vitor Alexandre Osuna Arevalo.

Toda a comunicação, comentários de código, nomes de variáveis e textos da interface são em **português (pt-BR)**.

## O que é o projeto

**Cog Solutions** (empresa simulada) monitora **temperatura, umidade do ar e umidade do substrato** em câmaras de cultivo do **champignon de Paris (*Agaricus bisporus*)**. O produtor vê os dados num dashboard com histórico e recebe alertas quando um valor sai da faixa ideal da fase de cultivo.

Problema de negócio: o controle manual (baseado na experiência do produtor) não registra continuamente as condições, o que causa doenças (bacterial blotch / *Pseudomonas*), perda de qualidade e paralisação do crescimento. Perda estimada por falha de umidade: 15–30% de um lote de 500 kg a R$ 9,90/kg → R$ 742,50 a R$ 1.485,00 por lote, ~R$ 3.490 a R$ 6.980 por ano por sala.

Cliente-alvo: produtores de **médio e grande porte** (várias câmaras, unidades matriz/filial).

### Escopo
- **Incluído:** coleta por sensores, armazenamento em MySQL, dashboard em tempo real + histórico, alertas por faixa configurada por fase, login/cadastro de usuários vinculados a uma empresa.
- **Excluído:** automação de atuadores (ventilação/irrigação), app mobile, integração com ERP/vendas.
- **Restrições:** arquitetura fixa (API de aquisição, API web, aplicação web, banco); uso obrigatório dos 2 sensores; entrega dentro do semestre.

### Fases de cultivo e faixas ideais
O DHT11 mede 0–50 °C (±2 °C) e 20–90% UR (±5%), então **compostagem e pasteurização (50–80 °C) ficam fora do escopo do protótipo**. Fases monitoradas:

| Fase | Temperatura | UR do ar | Umidade do substrato |
|---|---|---|---|
| Incubação | 20–22 °C (ar) | 90–95% | 65–70% |
| Indução / Casing | 23–25 °C | 90–95% | 70–75% |
| Frutificação | 16–22 °C | 80–90% | 60–65% |

Obs.: o banco usa o nome **`Casing`** para a fase que o front-end (`visao-geral.js`) chama de **`Indução`**. Manter isso em mente ao cruzar dados.

## Arquitetura

```
DHT11 (digital, pino 7) ─┐
                          ├─> Arduino Uno ──serial 9600──> API Data Acquino (site/dat-acqu-ino, Node, porta 3300)
Sensor capacitivo (A0) ──┘                                         │ INSERT INTO leitura
                                                                   v
                                     MySQL `cog_solutions` (VM Linux Lubuntu)
                                                                   ^ SELECT (views)
Produtor ──> Web Data Viz (app.js, Express) ──> public/ (HTML + JS + Chart.js)
```

Diagrama completo: `public/assets/docs/diagrama_solucao_tecnica.png`. Hospedagem planejada: PaaS (Railway/Render).

## Estrutura do repositório

```
app.js                  Servidor Express (Web Data Viz). Escolhe .env ou .env.dev pela variável ambiente_processo
src/
  routes/               usuarios, medidas, empresas, avisos, aquarios, index
  controllers/          Recebem req/res e chamam os models
  models/               SQL cru via database.executar(sql, valores)
  database/
    config.js           Conexão mysql2 (lê DB_HOST, DB_DATABASE, DB_USER, DB_PASSWORD, DB_PORT)
    MonitoramentoCogumelo.sql   Script principal: DDL + inserts + views (fonte da verdade do banco)
    Joins apresentação.sql      Consultas de apresentação
    Modelo.mwb          Modelo do MySQL Workbench
public/
  index.html, login.html, cadastro.html
  dashboard/            dashboard, alertas, historico, calculadora, simulador
  js/                   visao-geral.js (dashboard principal), alertas.js, sessao.js, validacaoSenha.js...
  css/
sensores/SensorDHT11eSolo.ino   Sketch do Arduino (DHT11 + solo)
site/dat-acqu-ino/      API de aquisição (serialport → MySQL), projeto Node separado
ChartJs/                Exemplo isolado de Chart.js
```

## Como rodar

```bash
# Web Data Viz (raiz)
npm install
npm start        # ou: npm run dev (nodemon)

# API de aquisição (Arduino conectado via USB)
cd site/dat-acqu-ino
npm install
npm start        # porta 3300; endpoints /sensores/UmidadeAr, /UmidadeSolo, /Temperatura
```

- Banco: rodar `src/database/MonitoramentoCogumelo.sql` no MySQL (ele faz DROP e recria as tabelas).
- `.env.dev` precisa de `AMBIENTE_PROCESSO=desenvolvimento`, `APP_PORT`, `APP_HOST`, `DB_*`. Sem `AMBIENTE_PROCESSO` válido, `config.js` rejeita toda query.
- O Arduino é encontrado pelo `vendorId 2341` / `productId 43` (Uno original). Clones podem ter outro ID.

## Banco de dados (`cog_solutions`)

- `Empresa` (matriz/filial via `FkMatriz`, `chaveAcesso` única usada no cadastro)
- `Usuario` (`fkEmpresa`, `fkResponsavel`, `admin` 0/1) ↔ `login` (1:1, guarda email e senha)
- `ambienteCultivo` (câmara, por empresa) → `sensor` (tipo `DHT11` / `Capacitivo - Substrato`, status) → `leitura` (`umidadeAr`, `umidadeSolo`, `Temperatura`, `dtHora`)
- `Parametro` (faixa min/max por empresa + fase + variável; `faixa_ideal` ∈ `umidadeAr`, `umidadeSolo`, `temperatura`)
- `lote` (ciclo por câmara, `fase_atual`, `dt_final` NULL = em andamento)
- `Endereco` (por empresa)
- Views do dashboard: `vw_leitura_faixa_temperatura`, `vw_leitura_umidade_ar`, `vw_leitura_umidade_solo` (última leitura) e `vw_grafico_*` (últimas 24 leituras). **Todas fixam `fkSensor = 1`.**

## Convenções

- Padrão do template SPTech web-data-viz: **rota → controller → model**, `var`/`function`, promises com `.then/.catch`. Siga o mesmo estilo nos arquivos novos.
- Controllers respondem `200` com dados, `204` sem resultado, `400` validação, `500` erro de SQL.
- Nas queries novas, use **placeholders `?`** com o array de valores (como em `usuarioModel.js`), não interpolação de string.
- Sessão do front fica em `sessionStorage` (`EMAIL_USUARIO`, `NOME_USUARIO`, `EMPRESA_USUARIO`); `sessao.js` redireciona para o login se vazio.
- Formato serial do Arduino: `umidadeAr;umidadeSolo;temperatura` por linha. Se mudar a ordem no `.ino`, mude o `split(';')` em `site/dat-acqu-ino/main.js`.
- Calibração do sensor de solo: `ValorAr = 550` (seco), `ValorAgua = 230` (molhado) → mapeado para 0–100%.

## Pontos de atenção conhecidos

- `aquarioModel`, `avisoModel`, `empresaModel` e as rotas `/medidas/ultimas` e `/medidas/tempo-real` vêm do template e consultam tabelas que **não existem** neste banco (`aquario`, `aviso`, `medida`, `empresa` minúsculo). Precisam ser adaptadas ou removidas.
- `public/js/visao-geral.js` ainda usa **dados simulados** para 3 câmaras, além de buscar `/medidas/*` reais.
- `public/js/historico.js` está vazio.
- `site/dat-acqu-ino/main.js` tem **credenciais do banco hardcoded** e insere sempre com `fkSensor = 1`. O ideal é mover isso para variáveis de ambiente.
- `.gitignore` não ignora `.env`/`.env.dev`. Não commitar credenciais.
- Senhas ficam em texto puro na tabela `login` (VARCHAR 50).
- O `.ino` lê a cada 2 s; a documentação prevê intervalo de 5–10 min em produção.
- O DHT11 mede só até 90% UR, abaixo dos 90–95% exigidos em incubação/indução. Isso é uma limitação reconhecida do protótipo.
- `main.js` usa `parseInt` na umidade do solo (perde a casa decimal).

## Evolução futura (fora do escopo atual)

Controle ativo com atuadores; sensores de faixa maior para compostagem/pasteurização; recomendações automáticas no dashboard; irrigação sob demanda; alertas via WhatsApp/app; adaptação para shiitake e shimeji.
