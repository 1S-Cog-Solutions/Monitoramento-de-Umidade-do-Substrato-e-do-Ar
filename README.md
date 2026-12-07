<div align="center">

<img width="1836" height="470" alt="logo-cog-solutions" src="https://github.com/user-attachments/assets/e8247644-74bb-43cc-b863-c06f8d084d40" />

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:F06543,100:1C1C1C&height=150&section=header&text=Monitoramento%20Champignon%20Paris%20%F0%9F%8D%84&fontSize=32&fontColor=ffffff&animation=fadeIn&fontAlignY=40" alt="Monitoramento Champignon Paris" width="100%" />

<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&size=20&pause=1000&color=F06543&center=true&vCenter=true&width=600&lines=Projeto+de+Pesquisa+e+Inova%C3%A7%C3%A3o+%E2%80%94+SPTech;Arduino+%2B+sensores+de+umidade+e+temperatura+%F0%9F%8C%A1%EF%B8%8F;Menos+perda%2C+mais+controle+no+cultivo+%F0%9F%8D%84" alt="Typing SVG" />

**Monitoramento de Umidade do Substrato, do Ar e de Temperatura em Ambientes de Cultivo de Champignon Paris**

[![Status](https://img.shields.io/badge/status-em%20desenvolvimento-F06543)](#-status-do-projeto)
[![Curso](https://img.shields.io/badge/SPTech-ADS%20%7C%201ADSA-1C1C1C)](#)
[![Licença](https://img.shields.io/badge/licen%C3%A7a-acad%C3%AAmico-F06543)](#)

[Sobre](#-sobre-o-projeto) •
[Como funciona](#-como-funciona) •
[Funcionalidades](#-o-que-o-sistema-faz) •
[Faixas ideais](#-faixas-ideais-por-fase) •
[Banco de dados](#%EF%B8%8F-banco-de-dados) •
[Como rodar](#-como-rodar) •
[Equipe](#-contribuidores-do-projeto-grupo-5--sprint-3)

</div>

<br>

<p align="center">
  <img src="docs/assets/leituras-ao-vivo.svg" alt="Exemplo de leituras da dashboard: temperatura 19,4 °C e umidade do ar 86% dentro da faixa, umidade do substrato 59,7% abaixo do mínimo" width="100%" />
</p>

## 🍄 Sobre o projeto

O **Agaricus bisporus** (champignon de Paris) é o cogumelo mais cultivado no Brasil, mas é também um dos mais sensíveis: passa por fases distintas de cultivo — compostagem, pasteurização, incubação e frutificação — cada uma com sua própria faixa ideal de temperatura e umidade.

Hoje, o controle manual, baseado na experiência do produtor, torna difícil identificar **qual variável causou uma perda** e **por quanto tempo** a condição ficou fora do ideal. Isso gera perdas recorrentes de **15% a 30% do lote** por doenças, ressecamento ou falha ambiental — um problema especialmente relevante para produtores de **médio e grande porte**, que operam várias câmaras de cultivo ao mesmo tempo.

Este projeto propõe um **sistema de monitoramento** (não de automação) com sensores de umidade do substrato, umidade do ar e temperatura conectados a um Arduino, com coleta periódica dos dados, registro em banco de dados e visualização em um dashboard com alertas — para que o produtor identifique desvios a tempo e tome a decisão.

<table>
  <tr>
    <td align="center" width="33%"><h3>15–30%</h3>do lote perdido hoje por falhas de ambiente</td>
    <td align="center" width="33%"><h3>3 variáveis</h3>temperatura, umidade do ar e do substrato</td>
    <td align="center" width="33%"><h3>2 s</h3>entre cada leitura enviada pelo Arduino</td>
  </tr>
</table>

<br>

## 🔄 Como funciona

<p align="center">
  <img src="docs/assets/arquitetura.svg" alt="Fluxo: sensores → Arduino Uno → dat-acqu-ino (Node.js) → MySQL → web-data-viz (Express) → dashboard (Chart.js)" width="100%" />
</p>

1. O **DHT11** mede temperatura e umidade do ar; o **sensor capacitivo** mede a umidade do substrato.
2. O **Arduino Uno** envia `umidadeAr;umidadeSolo;temperatura` pela serial a cada 2 segundos.
3. A API **dat-acqu-ino** lê a serial e grava cada leitura na tabela `leitura` do **MySQL**, rodando numa VM Linux.
4. O **web-data-viz** consulta as views do banco e entrega os dados às telas, que se atualizam sozinhas.

<details>
<summary><b>🖼️ Ver o diagrama de solução técnica completo</b></summary>
<br>

![Diagrama de Solução Técnica](/cogSolutions/public/assets/img/diagrama-solucao-tecnica-2-maquinas.png)

</details>

<br>

## ✨ O que o sistema faz

| | Tela | O que mostra |
|---|---|---|
| 📊 | **Visão geral** | Câmaras com status, leituras atuais com a faixa ideal, gráficos das últimas 24 leituras, KPIs e alertas recentes — atualiza a cada 5 s |
| 📈 | **Histórico** | Gráficos por câmara (últimas leituras ou média diária de 7/30 dias), tabela com filtros e **exportação para CSV** |
| 🔔 | **Alertas** | Variáveis fora da faixa nas últimas 24 h, que ficam **ativas** enquanto a leitura está fora e são **resolvidas** sozinhas quando ela volta, e sensores sem leitura há mais de 5 min |
| 🧮 | **Simulador** | Calculadora de perdas para estimar quanto o produtor deixa de perder |
| 🔐 | **Login e cadastro** | Acesso por empresa, com chave de acesso no cadastro; cada usuário só vê as câmaras da sua empresa |

> [!NOTE]
> O sistema **monitora e alerta**, não soluciona a perda sozinho — a decisão final é sempre do produtor. Automação de ajustes (irrigação/ventilação), app mobile e integração com ERP estão fora do escopo deste protótipo.

<br>

## 🌡️ Faixas ideais por fase

<p align="center">
  <img src="docs/assets/faixas-ideais.svg" alt="Faixas ideais. Incubação: 20–22 °C, ar 90–95%, substrato 65–70%. Indução: 23–25 °C, ar 90–95%, substrato 70–75%. Frutificação: 16–22 °C, ar 80–90%, substrato 60–65%." width="100%" />
</p>

<br>

## 🗄️ Banco de dados

```mermaid
DerDiagram
    Empresa ||--o{ Empresa : "responsavéis pelo cultivo"
    Empresa ||--o{ Usuario : emprega
    Usuario ||--|| login : acessa
    Empresa ||--o{ ambienteCultivo : "tem câmaras"
    ambienteCultivo ||--o{ Câmara : "ciclos"
    ambienteCultivo ||--o{ sensor : instala
    ambienteCUltivo ||--o{ Endereco : possui
    faseCultivo ||--o{ Camara : "define fase atual"
    faseCultivo ||--o{ Parametro : "possui parametros"
    sensor ||--o{ leitura : registra

    leitura {
        int id_leitura PK
        int fkSensor FK
        decimal umidadeAr
        decimal umidadeSubstrato
        decimal Temperatura
        timestamp dtHora
    }
```

As telas não leem as tabelas direto: consultam **views** (`vw_camaras_dashboard`, `vw_historico_leituras`, `vw_alertas_resumo`, `vw_sensores_status`…), todas filtradas por empresa e câmara.

<details>
<summary><b>🧩 Ver a modelagem completa (MySQL Workbench)</b></summary>
<br>

![Modelagem do banco de dados](cogSolutions/src/database/modelagem.png)

</details>

<br>

## 🚀 Como rodar

<details>
<summary><b>1. Banco de dados</b></summary>
<br>

No MySQL, como root, rode os scripts nesta ordem:

```bash
mysql -u root -p < cogSolutions/src/database/MonitoramentoCogumelo.sql
mysql -u root -p < cogSolutions/src/database/views-dashboard.sql
```

</details>

<details>
<summary><b>2. Site (web-data-viz)</b></summary>
<br>

```bash
cd cogSolutions
npm i
npm start        # ou: npm run dev (reinicia sozinho com nodemon)
```

Antes, escolha o ambiente no topo do `app.js` e preencha o `.env.dev` com os dados do seu banco. Depois acesse `http://localhost:3333`.

</details>

<details>
<summary><b>3. Aquisição (Arduino)</b></summary>
<br>

Grave `cogSolutions/sensores/SensorDHT11eSolo.ino` no Arduino Uno (DHT11 no pino 7, sensor de solo no A0), conecte-o na USB e rode:

```bash
cd cogSolutions/site/dat-acqu-ino
npm i
npm start        # porta 3300
```

</details>

<br>

## 🗂️ Estrutura

```
cogSolutions/
├── app.js                  # servidor Express (web-data-viz)
├── public/                 # site institucional, login, cadastro e dashboard
│   ├── dashboard/          # visão geral, histórico, alertas, simulador
│   └── js/  css/  assets/
├── src/
│   ├── routes/ → controllers/ → models/
│   └── database/           # scripts SQL e config.js
├── sensores/               # código do Arduino (.ino)
└── site/dat-acqu-ino/      # API que lê a serial e grava no MySQL
```

<br>

## 🔗 Links do projeto

| | |
|---|---|
| 📄 Documentação do projeto | [Documento em Docs](https://bandteccom-my.sharepoint.com/:w:/g/personal/christian_correia_sptech_school/cQrp_D-JbJSdQ5RwsEM25qYREgUBN6-UYbKmegrnsRINcBklUQ) |
| 🎨 Slide de apresentação | [Canva](https://canva.link/lzc4q4bkl9rcixh) |
| 🗂️ Organização do projeto | [Trello](https://trello.com/b/cUBY6c0U/cog-solutions) |
| 🔧 Montagem do Arduino | [Tinkercad](https://www.tinkercad.com/things/l5auWBOuWrV/editel?returnTo=%2Fdashboard&sharecode=yHCSTdkNJi3PoDbMhmVLzr81HFQQGqiRWNctGYehJwU) |
| 🖼️ Prototipagem do site institucional | [Figma](https://www.figma.com/design/lOQJ3ouqiGeTjRjebh4Cyk/Untitled?node-id=0-1&t=8Z2B4NwLQM1jTaju-1) |

<br>

## 🧪 Tecnologias

<p>
  <img src="https://img.shields.io/badge/Arduino-Uno%20R3-F06543?style=for-the-badge&logo=arduino&logoColor=white" alt="Arduino" />
  <img src="https://img.shields.io/badge/Sensor-DHT11-1C1C1C?style=for-the-badge" alt="DHT11" />
  <img src="https://img.shields.io/badge/Sensor-Solo%20Capacitivo-F06543?style=for-the-badge" alt="Sensor de solo capacitivo" />
  <img src="https://img.shields.io/badge/Node.js-1C1C1C?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express-F06543?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/MySQL-1C1C1C?style=for-the-badge&logo=mysql&logoColor=white" alt="MySQL" />
  <img src="https://img.shields.io/badge/Chart.js-F06543?style=for-the-badge&logo=chartdotjs&logoColor=white" alt="Chart.js" />
  <img src="https://img.shields.io/badge/HTML-1C1C1C?style=for-the-badge&logo=html5&logoColor=white" alt="HTML" />
  <img src="https://img.shields.io/badge/CSS-F06543?style=for-the-badge&logo=css&logoColor=white" alt="CSS" />
  <img src="https://img.shields.io/badge/JavaScript-1C1C1C?style=for-the-badge&logo=javascript&logoColor=white" alt="JavaScript" />
  <img src="https://img.shields.io/badge/VM-Linux-F06543?style=for-the-badge&logo=linux&logoColor=white" alt="Linux" />
</p>

<br>

## 🏆 Contribuidores do projeto (Grupo 5 — Sprint 3)

- Christian Miranda Correia
- Enzo Fuchs Bento
- Mariana de Oliveira Soares
- Paulo Henrique de Souza
- Vitor Alexandre Osuna Arevalo

<br>

<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=0:1C1C1C,100:F06543&height=110&section=footer" alt="" width="100%" />
</div>
