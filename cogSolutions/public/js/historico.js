/*HISTORICO DE LEITURAS*/
// Dados do banco pelas views da dashboard (src/database/views-dashboard.sql),
// filtrados pela empresa de quem fez login. Atualiza a cada 10 segundos.
//  - "Últimas leituras": as 24 leituras mais recentes de cada variável (vw_historico_leituras)
//  - "7 dias" / "30 dias": média de cada dia (vw_resumo_diario)
//  - Tabela: as 100 leituras mais recentes do período, com fase e faixa ideal da época


/*CONFIGURACAO*/

let idEmpresa = sessionStorage.ID_EMPRESA;

// sessão antiga (de antes do login guardar a empresa): pede login de novo
if (idEmpresa == null || idEmpresa == 'undefined') {
    limparSessao();
}

let variaveis = [
    { coluna: 'temperatura', nome: 'Temperatura',          unidade: '°C', canvas: 'chartTemp',      legenda: 'legendaTemp', min: 'temperaturaMin', max: 'temperaturaMax', media: 'temperaturaMedia' },
    { coluna: 'umidadeAr',   nome: 'Umidade do ar',        unidade: '%',  canvas: 'chartAr',        legenda: 'legendaAr',   min: 'umidadeArMin',   max: 'umidadeArMax',   media: 'umidadeArMedia' },
    { coluna: 'umidadeSolo', nome: 'Umidade do substrato', unidade: '%',  canvas: 'chartSubstrato', legenda: 'legendaSub',  min: 'umidadeSoloMin', max: 'umidadeSoloMax', media: 'umidadeSoloMedia' }
];

let textoPeriodo = { ultimas: 'Últimas leituras', '7d': 'Últimos 7 dias', '30d': 'Últimos 30 dias' };
let diasPeriodo = { ultimas: 0, '7d': 7, '30d': 30 };

let corVerde = '#2e8b5c';
let corVermelha = '#d83939';
let corCinza = '#9a9a9a';

let camaras = [];    // câmaras da empresa (vw_camaras_dashboard)
let leituras = [];   // leituras do período, da mais nova para a mais antiga
let resumo = [];     // médias por dia (só em 7 e 30 dias)
let registrosTabela = [];  // linhas que estão na tabela (usadas no CSV)
let graficos = {};
let versao = 0;   // cada busca ganha um número; respostas de buscas antigas são ignoradas


/*FUNCOES DE APOIO*/

function numero(valor) {
    if (valor == null) {
        return null;
    }
    return Number(valor);
}

function formatar(valor) {
    return valor.toFixed(1).replace('.', ',');
}

function escapar(texto) {
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

// no banco a fase de indução se chama 'Casing'
function nomeFase(fase) {
    if (fase == null) { return 'Sem lote'; }
    if (fase == 'Casing') { return 'Indução'; }
    return fase;
}

function faixaDaLinha(linha, variavel) {
    let minimo = numero(linha[variavel.min]);
    let maximo = numero(linha[variavel.max]);
    if (minimo == null || maximo == null) {
        return null;
    }
    return [minimo, maximo];
}

function estaFora(valor, faixa) {
    if (faixa == null || valor == null) {
        return false;
    }
    return valor < faixa[0] || valor > faixa[1];
}

function textoFaixa(faixa, unidade) {
    if (faixa == null) {
        return '—';
    }
    return faixa[0] + '–' + faixa[1] + unidade;
}

function camaraAtual() {
    let id = document.getElementById('sel_camara').value;
    for (let i = 0; i < camaras.length; i++) {
        if (String(camaras[i].idAmbiente) == id) {
            return camaras[i];
        }
    }
    return null;
}

function periodoAtual() {
    return document.getElementById('periodo').value;
}

// 200 = lista; 204 = lista vazia; erro = null
function buscarJson(url) {
    return fetch(url)
        .then(function (resposta) {
            if (resposta.status == 204) {
                return [];
            }
            if (resposta.status != 200) {
                return null;
            }
            return resposta.json();
        })
        .catch(function (erro) {
            console.log('Erro ao buscar ' + url + ':', erro);
            return null;
        });
}


/*GRAFICOS*/

function criarGrafico(variavel) {
    graficos[variavel.coluna] = new Chart(
        document.getElementById(variavel.canvas),
        {
            type: 'line',
            data: {
                labels: [],
                datasets: [
                    { data: [], borderWidth: 0, pointRadius: 0 },
                    { data: [], borderWidth: 0, pointRadius: 0, fill: '-1', backgroundColor: 'rgba(46, 139, 92, 0.10)' },
                    { data: [], borderColor: corVerde, pointBackgroundColor: [], pointRadius: 2, borderWidth: 2, tension: 0.3 }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { ticks: { autoSkip: true, maxTicksLimit: 8, maxRotation: 0, minRotation: 0 } }
                }
            }
        }
    );
}

// monta os pontos do gráfico de uma variável conforme o período
// cada ponto tem a sua faixa (o lote pode ter mudado de fase no meio do período)
function pontosDoGrafico(variavel) {
    let rotulos = [];
    let valores = [];
    let faixas = [];

    if (periodoAtual() == 'ultimas') {
        // leituras vêm da mais nova para a mais antiga: pega 24 e inverte
        for (let i = 0; i < leituras.length && valores.length < 24; i++) {
            let valor = numero(leituras[i][variavel.coluna]);
            if (valor != null) {
                rotulos.unshift(leituras[i].hora);
                valores.unshift(valor);
                faixas.unshift(faixaDaLinha(leituras[i], variavel));
            }
        }
    } else {
        // médias por dia; a faixa é a da fase atual da câmara
        let camara = camaraAtual();
        let faixa = camara != null ? faixaDaLinha(camara, variavel) : null;

        for (let i = 0; i < resumo.length; i++) {
            let valor = numero(resumo[i][variavel.media]);
            if (valor != null) {
                rotulos.push(resumo[i].diaFormatado);
                valores.push(valor);
                faixas.push(faixa);
            }
        }
    }

    return { rotulos: rotulos, valores: valores, faixas: faixas };
}

function desenharGraficos() {
    for (let i = 0; i < variaveis.length; i++) {
        let v = variaveis[i];
        let pontos = pontosDoGrafico(v);
        let grafico = graficos[v.coluna];

        let minimos = [];
        let maximos = [];
        let cores = [];
        let foraTotal = 0;

        for (let k = 0; k < pontos.valores.length; k++) {
            let faixa = pontos.faixas[k];
            minimos.push(faixa != null ? faixa[0] : null);
            maximos.push(faixa != null ? faixa[1] : null);

            if (faixa == null) {
                cores.push(corCinza);
            } else if (estaFora(pontos.valores[k], faixa)) {
                cores.push(corVermelha);
                foraTotal++;
            } else {
                cores.push(corVerde);
            }
        }

        grafico.data.labels = pontos.rotulos;
        grafico.data.datasets[0].data = minimos;
        grafico.data.datasets[1].data = maximos;
        grafico.data.datasets[2].data = pontos.valores;
        grafico.data.datasets[2].pointBackgroundColor = cores;
        grafico.update();

        // legenda ao lado do título do gráfico
        let legenda = document.getElementById(v.legenda);
        if (pontos.valores.length == 0) {
            legenda.textContent = 'Sem leituras';
            legenda.className = 'legenda';
        } else if (foraTotal > 0) {
            legenda.textContent = foraTotal + ' de ' + pontos.valores.length + ' fora da faixa';
            legenda.className = 'legenda fora';
        } else {
            legenda.textContent = 'Dentro da faixa';
            legenda.className = 'legenda';
        }
    }
}


/*TABELA DE REGISTROS*/

function desenharTabela() {
    let tipo = document.getElementById('sel_tipo').value;
    let html = '';
    registrosTabela = [];

    for (let i = 0; i < leituras.length; i++) {
        let linha = leituras[i];

        for (let k = 0; k < variaveis.length; k++) {
            let v = variaveis[k];
            let valor = numero(linha[v.coluna]);

            if (valor == null || (tipo != 'todas' && tipo != v.coluna)) {
                continue;
            }

            let faixa = faixaDaLinha(linha, v);
            let status = 'Sem faixa';
            let classeStatus = 'badge';
            if (faixa != null) {
                if (estaFora(valor, faixa)) {
                    status = 'Fora da faixa';
                    classeStatus = 'badge fora';
                } else {
                    status = 'Dentro da faixa';
                }
            }

            registrosTabela.push([linha.data, linha.hora, linha.camara, nomeFase(linha.fase), v.nome,
                formatar(valor) + v.unidade, textoFaixa(faixa, v.unidade), status]);

            html += '<tr>';
            html += '<td class="mono data">' + linha.data + '<span class="hora">' + linha.hora + '</span></td>';
            html += '<td class="suave">' + escapar(linha.camara) + '</td>';
            html += '<td class="suave">' + escapar(nomeFase(linha.fase)) + '</td>';
            html += '<td>' + v.nome + '</td>';
            html += '<td class="mono">' + formatar(valor) + v.unidade + '</td>';
            html += '<td class="mono suave">' + textoFaixa(faixa, v.unidade) + '</td>';
            html += '<td><span class="' + classeStatus + '">' + status + '</span></td>';
            html += '</tr>';
        }
    }

    if (html == '') {
        html = '<tr><td colspan="7" class="suave">Nenhuma leitura encontrada para esses filtros.</td></tr>';
    }

    document.getElementById('corpo').innerHTML = html;
    document.getElementById('contagem').textContent =
        'Exibindo ' + registrosTabela.length + ' registros de ' + leituras.length + ' leituras (máximo de 100 leituras mais recentes)';
}


/*TEXTOS DO TOPO E DOS FILTROS*/

function desenharResumo() {
    let camara = camaraAtual();
    let nomeCamara = camara != null ? camara.camara : 'Nenhuma câmara';
    let periodo = periodoAtual();

    document.getElementById('titulo_grafico').textContent =
        'Histórico de leituras (' + nomeCamara + ' · ' + textoPeriodo[periodo].toLowerCase() + ')';

    // última leitura e intervalo de datas do que está na tela
    if (leituras.length > 0) {
        let maisNova = leituras[0];
        let maisAntiga = leituras[leituras.length - 1];
        document.getElementById('ultima_leitura').textContent = 'Última leitura: ' + maisNova.data + ' às ' + maisNova.hora;
        document.getElementById('intervalo_datas').textContent = maisAntiga.data + ' — ' + maisNova.data;
    } else {
        document.getElementById('ultima_leitura').textContent = 'Última leitura: sem leituras';
        document.getElementById('intervalo_datas').textContent = '—';
    }

    // total de leituras no período (no resumo diário dá para somar todas, não só as 100 da tabela)
    let total = leituras.length;
    if (periodo != 'ultimas') {
        total = 0;
        for (let i = 0; i < resumo.length; i++) {
            total += Number(resumo[i].qtdLeituras);
        }
    }
    document.getElementById('total_registros').textContent = total + (total == 1 ? ' leitura' : ' leituras');

    // intervalo de coleta: diferença entre as duas leituras mais recentes do mesmo sensor
    let intervalo = '';
    if (leituras.length >= 2 && leituras[0].idSensor == leituras[1].idSensor) {
        let segundos = Math.round((new Date(leituras[0].dtHora) - new Date(leituras[1].dtHora)) / 1000);
        if (segundos > 0 && segundos < 60) {
            intervalo = 'Coleta a cada ~' + segundos + ' s';
        } else if (segundos >= 60) {
            intervalo = 'Coleta a cada ~' + Math.round(segundos / 60) + ' min';
        }
    }
    document.getElementById('intervalo_coleta').textContent = intervalo;

    document.getElementById('subtitulo').textContent =
        nomeCamara + ' · ' + textoPeriodo[periodo] + ' · ' + leituras.length + ' leituras mais recentes';
}


/*BUSCAR OS DADOS*/

function carregarCamaras() {
    return buscarJson('/medidas/camaras/' + idEmpresa).then(function (linhas) {
        camaras = linhas || [];

        let html = '';
        for (let i = 0; i < camaras.length; i++) {
            html += '<option value="' + camaras[i].idAmbiente + '">' +
                escapar(camaras[i].camara) + ' · ' + escapar(nomeFase(camaras[i].fase)) + '</option>';
        }
        if (html == '') {
            html = '<option value="">Nenhuma câmara</option>';
        }
        document.getElementById('sel_camara').innerHTML = html;
    });
}

function carregarDados() {
    let camara = camaraAtual();

    if (camara == null) {
        leituras = [];
        resumo = [];
        desenharTudo();
        return;
    }
    versao++;
    let minhaVersao = versao;

    let dias = diasPeriodo[periodoAtual()];
    let base = idEmpresa + '/' + camara.idAmbiente;

    let promessas = [buscarJson('/medidas/historico/' + base + '/' + dias)];
    if (dias > 0) {
        promessas.push(buscarJson('/medidas/resumo-diario/' + base + '/' + dias));
    }

    Promise.all(promessas)
        .then(function (respostas) {
            // trocaram câmara/período no meio da busca: esta resposta já não vale
            if (minhaVersao != versao) {
                return;
            }
            // erro no servidor: mantém a tela como está
            if (respostas[0] != null) {
                leituras = respostas[0];
                resumo = dias > 0 && respostas[1] != null ? respostas[1] : [];
                desenharTudo();
            }
        })
        .catch(function (erro) {
            console.log('Erro ao atualizar o histórico:', erro);
        });
}

function desenharTudo() {
    desenharResumo();
    desenharGraficos();
    desenharTabela();
}


/*EXPORTAR CSV*/
// Baixa a tabela que está na tela. Separador ";" para abrir certo no Excel em português.

function exportarCsv() {
    let cabecalho = ['Data', 'Hora', 'Câmara', 'Fase', 'Tipo de leitura', 'Valor', 'Faixa ideal', 'Status'];
    let linhas = [cabecalho].concat(registrosTabela);
    let texto = '';

    for (let i = 0; i < linhas.length; i++) {
        let celulas = [];
        for (let k = 0; k < linhas[i].length; k++) {
            celulas.push('"' + String(linhas[i][k]).replace(/"/g, '""') + '"');
        }
        texto += celulas.join(';') + '\r\n';
    }

    // ﻿ faz o Excel reconhecer os acentos (UTF-8)
    let arquivo = new Blob(['﻿' + texto], { type: 'text/csv;charset=utf-8' });
    let link = document.createElement('a');
    let camara = camaraAtual();
    let nome = camara != null ? camara.camara : 'camara';

    link.href = URL.createObjectURL(arquivo);
    // "Câmara 01" vira "camara-01" (tira acentos e espaços do nome do arquivo)
    let nomeArquivo = nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.download = 'historico-' + nomeArquivo + '.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
}


/*INICIAR A TELA*/

for (let i = 0; i < variaveis.length; i++) {
    criarGrafico(variaveis[i]);
}

document.getElementById('periodo').addEventListener('change', carregarDados);
document.getElementById('sel_camara').addEventListener('change', carregarDados);
document.getElementById('sel_tipo').addEventListener('change', desenharTabela);
document.getElementById('exportar').addEventListener('click', exportarCsv);

carregarCamaras().then(carregarDados);
setInterval(carregarDados, 10000);
