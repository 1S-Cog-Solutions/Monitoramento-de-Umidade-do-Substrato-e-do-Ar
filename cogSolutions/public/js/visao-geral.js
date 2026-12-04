/*DASHBOARD - VISAO GERAL*/
// Todos os dados vêm do banco pelas views da dashboard (src/database/views-dashboard.sql),
// sempre filtrados pela empresa de quem fez login. Atualiza a cada 5 segundos.


/*CONFIGURACAO*/

let idEmpresa = sessionStorage.ID_EMPRESA;

// sessão antiga (de antes do login guardar a empresa): pede login de novo
if (idEmpresa == null || idEmpresa == 'undefined') {
    limparSessao();
}

// coluna = nome do campo no banco; min/max = colunas da faixa na vw_camaras_dashboard
let variaveis = [
    { chave: 'temp', coluna: 'temperatura', nome: 'Temperatura',          unidade: '°C', delta: '°C', canvas: 'chartTemp', resumo: 'resumoTemp', icone: 'temperature.png',  rotaGrafico: 'grafico-temperatura',  min: 'temperaturaMin', max: 'temperaturaMax' },
    { chave: 'ar',   coluna: 'umidadeAr',   nome: 'Umidade do ar',        unidade: '%',  delta: '%',  canvas: 'chartAr',   resumo: 'resumoAr',   icone: 'umidade-ar.png',   rotaGrafico: 'grafico-umidade-ar',   min: 'umidadeArMin',   max: 'umidadeArMax' },
    { chave: 'sub',  coluna: 'umidadeSolo', nome: 'Umidade do substrato', unidade: '%',  delta: '%',  canvas: 'chartSub',  resumo: 'resumoSub',  icone: 'umidade-solo.png', rotaGrafico: 'grafico-umidade-solo', min: 'umidadeSoloMin', max: 'umidadeSoloMax' }
];

let corVerde = '#2e8b5c';
let corVermelha = '#d83939';

let camaras = [];          // câmaras da empresa (vw_camaras_dashboard + séries dos gráficos)
let alertasRecentes = [];  // leituras fora da faixa (vw_leituras_fora_faixa)
let camaraSelecionada = 0;
let graficos = {};
let carregou = false;      // false até a primeira resposta do servidor
let carregando = false;    // evita duas atualizações ao mesmo tempo

let unidades = [];         // unidades da empresa (tabela AmbienteCultivo, rota /unidades)
let unidadeSelecionada = sessionStorage.UNIDADE_SELECIONADA || null;  // idUnidade escolhida no select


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

// textos que vêm do banco entram no HTML sem virar tag
function escapar(texto) {
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

// no banco a fase de indução se chama 'Casing'
function nomeFase(fase) {
    if (fase == null) { return 'Sem lote ativo'; }
    if (fase == 'Casing') { return 'Indução'; }
    return fase;
}

function variavelPorColuna(coluna) {
    for (let i = 0; i < variaveis.length; i++) {
        if (variaveis[i].coluna == coluna) {
            return variaveis[i];
        }
    }
    return null;
}

function faixaDe(camara, chave) {
    return camara.faixas[chave];
}

// sem faixa cadastrada (ou sem valor) nunca conta como fora
function estaFora(valor, faixa) {
    if (faixa == null || valor == null) {
        return false;
    }
    return valor < faixa[0] || valor > faixa[1];
}

function desvio(valor, faixa) {
    if (valor < faixa[0]) {
        return faixa[0] - valor;
    }
    if (valor > faixa[1]) {
        return valor - faixa[1];
    }
    return 0;
}

// leitura atual: a da vw_ultima_leitura; se não houver, o último ponto do gráfico
function valorAtual(camara, chave) {
    if (camara.atual[chave] != null) {
        return camara.atual[chave];
    }
    let serie = camara[chave];
    if (serie.length > 0) {
        return serie[serie.length - 1];
    }
    return null;
}

function temLeitura(camara) {
    for (let i = 0; i < variaveis.length; i++) {
        if (valorAtual(camara, variaveis[i].chave) != null) {
            return true;
        }
    }
    return false;
}

// quantas das leituras mais recentes estão fora da faixa, em sequência
function leiturasForaSeguidas(serie, faixa) {
    let quantidade = 0;
    for (let i = serie.length - 1; i >= 0; i--) {
        if (estaFora(serie[i], faixa)) {
            quantidade++;
        } else {
            break;
        }
    }
    return quantidade;
}

function textoLeituras(quantidade) {
    return quantidade == 1 ? '1 leitura' : quantidade + ' leituras';
}

function piorVariavel(camara) {
    let pior = null;
    let maior = 0;

    for (let i = 0; i < variaveis.length; i++) {
        let v = variaveis[i];
        let quantidade = leiturasForaSeguidas(camara[v.chave], faixaDe(camara, v.chave));

        if (quantidade > maior) {
            maior = quantidade;
            pior = v;
        }
    }

    return { variavel: pior, leituras: maior };
}

function statusDaCamara(camara) {
    if (!temLeitura(camara)) {
        return 'sem-dados';
    }

    let status = 'ideal';

    for (let i = 0; i < variaveis.length; i++) {
        let chave = variaveis[i].chave;
        let faixa = faixaDe(camara, chave);
        let atual = valorAtual(camara, chave);

        if (estaFora(atual, faixa)) {
            let largura = faixa[1] - faixa[0];

            if (desvio(atual, faixa) > largura / 2) {
                return 'critico';
            }
            status = 'atencao';
        }
    }

    return status;
}

function textoStatus(status) {
    if (status == 'ideal') { return 'Ideal'; }
    if (status == 'atencao') { return 'Atenção'; }
    if (status == 'critico') { return 'Crítico'; }
    return 'Sem leituras';
}

// ex.: "há 3 min", a partir da data que vem do banco
function tempoDesde(data) {
    let minutos = Math.floor((Date.now() - new Date(data).getTime()) / 60000);
    if (minutos < 1) { return 'agora'; }
    if (minutos < 60) { return 'há ' + minutos + ' min'; }
    let horas = Math.floor(minutos / 60);
    if (horas < 24) { return 'há ' + horas + ' h'; }
    let dias = Math.floor(horas / 24);
    return dias == 1 ? 'há 1 dia' : 'há ' + dias + ' dias';
}


/*INDICADORES DO TOPO*/

function desenharIndicadores() {
    let emAlerta = 0;
    let nomeAlerta = '';
    let maiorSequencia = 0;
    let textoMaior = 'Nenhuma leitura fora da faixa';
    let sensoresAtivos = 0;
    let sensoresTotal = 0;
    let ultimaLeitura = null;

    for (let i = 0; i < camaras.length; i++) {
        let camara = camaras[i];
        let status = statusDaCamara(camara);

        if (status == 'atencao' || status == 'critico') {
            emAlerta++;
            nomeAlerta = camara.nome;
        }

        let p = piorVariavel(camara);
        if (p.leituras > maiorSequencia) {
            maiorSequencia = p.leituras;
            textoMaior = camara.nome + ' · ' + p.variavel.nome.toLowerCase();
        }

        sensoresAtivos += camara.sensoresAtivos;
        sensoresTotal += camara.sensoresTotal;

        if (camara.ultimaLeitura != null && (ultimaLeitura == null || new Date(camara.ultimaLeitura) > new Date(ultimaLeitura))) {
            ultimaLeitura = camara.ultimaLeitura;
        }
    }

    let classeAlerta = emAlerta > 0 ? 'kpi-card destaque' : 'kpi-card';
    let subAlerta = emAlerta > 0 ? nomeAlerta + ' precisa de atenção' : 'Todas as câmaras na faixa ideal';

    let subAlertas = 'Nenhuma leitura fora da faixa';
    if (alertasRecentes.length > 0) {
        subAlertas = 'último: ' + alertasRecentes[0].camara + ' às ' + alertasRecentes[0].dataHora;
    }

    let subSensores = ultimaLeitura != null ? 'última leitura recebida ' + tempoDesde(ultimaLeitura) : 'nenhuma leitura recebida';

    let html = '';

    html += '<div class="' + classeAlerta + '">';
    html += '<span class="kpi-label">Câmaras em alerta</span>';
    html += '<strong>' + emAlerta + '<small> de ' + camaras.length + '</small></strong>';
    html += '<p>' + escapar(subAlerta) + '</p></div>';

    html += '<div class="kpi-card">';
    html += '<span class="kpi-label">Leituras seguidas fora da faixa</span>';
    html += '<strong>' + (maiorSequencia > 0 ? maiorSequencia : '—') + '</strong>';
    html += '<p>' + escapar(textoMaior) + '</p></div>';

    html += '<div class="kpi-card">';
    html += '<span class="kpi-label">Alertas recentes</span>';
    // a rota traz no máximo 50 alertas (os mais recentes)
    html += '<strong>' + (alertasRecentes.length >= 50 ? '50+' : alertasRecentes.length) + '</strong>';
    html += '<p>' + escapar(subAlertas) + '</p></div>';

    html += '<div class="kpi-card">';
    html += '<span class="kpi-label">Sensores ativos</span>';
    html += '<strong>' + sensoresAtivos + '<small> de ' + sensoresTotal + '</small></strong>';
    html += '<p>' + subSensores + '</p></div>';

    document.getElementById('kpis').innerHTML = html;
}


/*TABELA DE CAMARAS*/

function desenharTabela() {
    let html = '';

    if (camaras.length == 0) {
        let aviso = carregou ? 'Nenhuma câmara em produção nesta unidade.' : 'Carregando câmaras...';
        document.getElementById('tabelaCamaras').innerHTML = '<tr><td colspan="4">' + aviso + '</td></tr>';
        return;
    }

    for (let i = 0; i < camaras.length; i++) {
        let camara = camaras[i];
        let status = statusDaCamara(camara);
        let pior = piorVariavel(camara);

        let detalhe = '—';
        if (pior.variavel != null) {
            detalhe = textoLeituras(pior.leituras) + ' <span class="detalhe">' + pior.variavel.nome.toLowerCase() + '</span>';
        }

        let classe = i == camaraSelecionada ? 'selecionada' : '';

        html += '<tr class="' + classe + '" onclick="selecionarCamara(' + i + ')">';
        html += '<td>' + escapar(camara.nome) + '</td>';
        html += '<td>' + escapar(camara.fase) + '</td>';
        html += '<td><span class="pill ' + status + '">' + textoStatus(status) + '</span></td>';
        html += '<td>' + detalhe + '</td>';
        html += '</tr>';
    }

    document.getElementById('tabelaCamaras').innerHTML = html;
}


/*LEITURAS ATUAIS*/

function desenharLeituras() {
    let camara = camaras[camaraSelecionada];

    if (camara == null) {
        document.getElementById('tituloCamara').innerHTML = carregou ? 'Nenhuma câmara' : 'Carregando...';
        document.getElementById('faseCamara').innerHTML = '';
        document.getElementById('leituras').innerHTML = '';
        return;
    }

    document.getElementById('tituloCamara').innerHTML = escapar(camara.nome);
    document.getElementById('faseCamara').innerHTML = 'Fase atual: ' + escapar(camara.fase.toLowerCase());

    let html = '';

    for (let i = 0; i < variaveis.length; i++) {
        let v = variaveis[i];
        let serie = camara[v.chave];
        let faixa = faixaDe(camara, v.chave);
        let atual = valorAtual(camara, v.chave);
        let fora = estaFora(atual, faixa);

        html += '<div class="leitura-card' + (fora ? ' alerta' : '') + '">';
        html += '<div class="leitura-topo"><span class="kpi-label">' + v.nome + '</span>';
        html += '<img src="../assets/icon/' + v.icone + '" alt="" class="card-icon"></div>';

        if (atual == null) {
            html += '<strong>—</strong>';
            html += '<span class="faixa">Sem leituras desta variável</span>';
            html += '</div>';
            continue;
        }

        let tendencia = '';
        if (serie.length >= 2) {
            let antes = serie[Math.max(0, serie.length - 4)];
            let variacao = atual - antes;
            let seta = variacao >= 0 ? '▲' : '▼';
            tendencia = seta + ' ' + formatar(Math.abs(variacao)) + ' ' + v.delta + ' em 3 leituras';
        }

        html += '<strong>' + formatar(atual) + v.unidade + '</strong>';

        if (faixa == null) {
            html += '<div class="escala-rotulos"><span>sem faixa ideal para a fase</span><span>' + tendencia + '</span></div>';
            html += '<span class="faixa">Sem faixa cadastrada</span>';
            html += '</div>';
            continue;
        }

        let largura = faixa[1] - faixa[0];
        let escalaMin = faixa[0] - largura;
        let escalaMax = faixa[1] + largura;
        let posicao = (atual - escalaMin) / (escalaMax - escalaMin) * 100;
        if (posicao < 2) { posicao = 2; }
        if (posicao > 98) { posicao = 98; }
        let inicioFaixa = (faixa[0] - escalaMin) / (escalaMax - escalaMin) * 100;
        let larguraFaixa = largura / (escalaMax - escalaMin) * 100;

        let frase = 'Dentro da faixa';
        if (atual < faixa[0]) {
            frase = formatar(faixa[0] - atual) + ' ' + v.delta + ' abaixo do mínimo';
        } else if (atual > faixa[1]) {
            frase = formatar(atual - faixa[1]) + ' ' + v.delta + ' acima do máximo';
        }

        html += '<div class="escala"><div class="zona-ideal" style="left:' + inicioFaixa + '%; width:' + larguraFaixa + '%"></div>';
        html += '<div class="marcador' + (fora ? ' fora' : '') + '" style="left:' + posicao + '%"></div></div>';
        html += '<div class="escala-rotulos"><span>ideal: ' + faixa[0] + '–' + faixa[1] + v.unidade + '</span><span>' + tendencia + '</span></div>';
        html += '<span class="faixa ' + (fora ? 'fora' : 'ok') + '">' + frase + '</span>';
        html += '</div>';
    }

    document.getElementById('leituras').innerHTML = html;
}


/*GRAFICOS*/

function coresDosPontos(dados, faixa) {
    let cores = [];
    for (let i = 0; i < dados.length; i++) {
        if (faixa == null) {
            cores.push('#9a9a9a');
        } else {
            cores.push(estaFora(dados[i], faixa) ? corVermelha : corVerde);
        }
    }
    return cores;
}

// cria o gráfico vazio; os dados entram no atualizarGrafico
function criarGrafico(variavel) {
    graficos[variavel.chave] = new Chart(
        document.getElementById(variavel.canvas),
        {
            type: 'line',
            data: {
                labels: [],
                datasets: [
                    {
                        data: [],
                        borderWidth: 0,
                        pointRadius: 0
                    },
                    {
                        data: [],
                        borderWidth: 0,
                        pointRadius: 0,
                        fill: '-1',
                        backgroundColor: 'rgba(46, 139, 92, 0.14)'
                    },
                    {
                        data: [],
                        borderColor: '#9a9a9a',
                        borderWidth: 1.5,
                        tension: 0.3,
                        pointRadius: 3,
                        pointBackgroundColor: [],
                        pointBorderColor: []
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { autoSkip: true, maxTicksLimit: 4, maxRotation: 0, color: '#6b6b6b', font: { size: 11 } }
                    },
                    y: {
                        grid: { color: '#ececec' },
                        ticks: { color: '#6b6b6b' }
                    }
                }
            }
        }
    );
}

function atualizarGrafico(variavel) {
    let camara = camaras[camaraSelecionada];
    let grafico = graficos[variavel.chave];

    let dados = [];
    let rotulos = [];
    let faixa = null;

    if (camara != null) {
        dados = camara[variavel.chave];
        rotulos = camara.rotulos[variavel.chave];
        faixa = faixaDe(camara, variavel.chave);
    }

    grafico.data.labels = rotulos;
    grafico.data.datasets[0].data = faixa != null ? Array(dados.length).fill(faixa[0]) : [];
    grafico.data.datasets[1].data = faixa != null ? Array(dados.length).fill(faixa[1]) : [];
    grafico.data.datasets[2].data = dados;
    grafico.data.datasets[2].pointBackgroundColor = coresDosPontos(dados, faixa);
    grafico.data.datasets[2].pointBorderColor = coresDosPontos(dados, faixa);

    if (faixa != null) {
        let largura = faixa[1] - faixa[0];
        grafico.options.scales.y.suggestedMin = faixa[0] - largura * 0.6;
        grafico.options.scales.y.suggestedMax = faixa[1] + largura * 0.6;
    } else {
        grafico.options.scales.y.suggestedMin = undefined;
        grafico.options.scales.y.suggestedMax = undefined;
    }

    grafico.update();
}

function desenharResumos() {
    let camara = camaras[camaraSelecionada];

    for (let i = 0; i < variaveis.length; i++) {
        let v = variaveis[i];
        let elemento = document.getElementById(v.resumo);

        if (camara == null) {
            elemento.innerHTML = '';
            elemento.className = 'resumo-grafico';
            continue;
        }

        let serie = camara[v.chave];
        let faixa = faixaDe(camara, v.chave);

        if (serie.length == 0) {
            elemento.innerHTML = 'Sem leituras';
            elemento.className = 'resumo-grafico';
            continue;
        }

        if (faixa == null) {
            elemento.innerHTML = 'Sem faixa cadastrada para a fase';
            elemento.className = 'resumo-grafico';
            continue;
        }

        let foraTotal = 0;
        for (let k = 0; k < serie.length; k++) {
            if (estaFora(serie[k], faixa)) {
                foraTotal++;
            }
        }

        if (foraTotal == 0) {
            elemento.innerHTML = 'Sempre dentro da faixa';
            elemento.className = 'resumo-grafico ok';
        } else {
            elemento.innerHTML = foraTotal + ' de ' + serie.length + ' leituras fora da faixa';
            elemento.className = 'resumo-grafico fora';
        }
    }
}


/*ALERTAS RECENTES*/

function desenharAlertas() {
    let html = '';

    if (alertasRecentes.length == 0) {
        html += '<li class="ok"><time>—</time><div>';
        html += '<b>Nenhuma leitura fora da faixa</b><span>Todas as câmaras estão dentro da faixa ideal.</span></div></li>';
        document.getElementById('listaAlertas').innerHTML = html;
        return;
    }

    let quantidade = Math.min(5, alertasRecentes.length);

    for (let i = 0; i < quantidade; i++) {
        let a = alertasRecentes[i];
        let v = variavelPorColuna(a.variavel);
        let valor = numero(a.valorLido);
        let minimo = numero(a.valorMin);
        let maximo = numero(a.valorMax);

        // crítico quando passa da metade da largura da faixa (mesma regra do status da câmara)
        let distancia = a.situacao == 'abaixo' ? minimo - valor : valor - maximo;
        let nivel = distancia > (maximo - minimo) / 2 ? 'critico' : 'aviso';

        let titulo = escapar(a.camara) + ' · ' + v.nome.toLowerCase() + ' em ' + formatar(valor) + v.unidade;
        let detalhe = a.situacao == 'abaixo'
            ? 'Abaixo do mínimo (' + formatar(minimo) + v.unidade + ')'
            : 'Acima do máximo (' + formatar(maximo) + v.unidade + ')';
        detalhe += ' na fase ' + escapar(nomeFase(a.fase).toLowerCase()) + '.';

        html += '<li class="' + nivel + '"><time>' + a.dataHora + '</time><div>';
        html += '<b>' + titulo + '</b><span>' + detalhe + '</span></div></li>';
    }

    document.getElementById('listaAlertas').innerHTML = html;
}


/*DESENHAR A TELA TODA*/

function desenharTudo() {
    desenharIndicadores();
    desenharTabela();
    desenharLeituras();
    desenharResumos();
    desenharAlertas();

    for (let i = 0; i < variaveis.length; i++) {
        atualizarGrafico(variaveis[i]);
    }
}


/*BUSCAR OS DADOS NO BANCO*/

// 200 = lista; 204 = lista vazia; erro = null (a tela mantém o que já tinha)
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

function faixaDaLinha(minimo, maximo) {
    if (minimo == null || maximo == null) {
        return null;
    }
    return [Number(minimo), Number(maximo)];
}

// uma linha da vw_camaras_dashboard vira o objeto que a tela usa
function montarCamara(linha) {
    return {
        idAmbiente: linha.idAmbiente,
        nome: linha.camara,
        fase: nomeFase(linha.fase),
        faixas: {
            temp: faixaDaLinha(linha.temperaturaMin, linha.temperaturaMax),
            ar:   faixaDaLinha(linha.umidadeArMin, linha.umidadeArMax),
            sub:  faixaDaLinha(linha.umidadeSoloMin, linha.umidadeSoloMax)
        },
        sensoresAtivos: Number(linha.sensoresAtivos),
        sensoresTotal: Number(linha.sensoresTotal),
        ultimaLeitura: linha.ultimaLeitura,
        temp: [], ar: [], sub: [],
        rotulos: { temp: [], ar: [], sub: [] },
        atual: { temp: null, ar: null, sub: null }
    };
}

// gráficos da câmara: as 24 leituras mais recentes de cada variável
function carregarSeries(camara) {
    let promessas = [];

    for (let i = 0; i < variaveis.length; i++) {
        let v = variaveis[i];
        let url = '/medidas/' + v.rotaGrafico + '/' + idEmpresa + '/' + camara.idAmbiente;

        promessas.push(buscarJson(url).then(function (linhas) {
            if (linhas == null) {
                return;
            }
            for (let k = 0; k < linhas.length; k++) {
                camara[v.chave].push(numero(linhas[k].valor));
                camara.rotulos[v.chave].push(linhas[k].hora);
            }
        }));
    }

    return Promise.all(promessas);
}

// vw_ultima_leitura vem da leitura mais antiga para a mais nova:
// a última que tiver a variável preenchida fica como leitura atual da câmara
function aplicarUltimasLeituras(lista, linhas) {
    if (linhas == null) {
        return;
    }
    for (let i = 0; i < linhas.length; i++) {
        let linha = linhas[i];

        for (let c = 0; c < lista.length; c++) {
            if (lista[c].idAmbiente != linha.idAmbiente) {
                continue;
            }
            for (let k = 0; k < variaveis.length; k++) {
                let v = variaveis[k];
                if (linha[v.coluna] != null) {
                    lista[c].atual[v.chave] = numero(linha[v.coluna]);
                }
            }
        }
    }
}

function carregarDados() {
    if (carregando) {
        return;
    }
    carregando = true;

    let selecionada = camaras[camaraSelecionada];
    let idSelecionado = selecionada != null ? selecionada.idAmbiente : null;
    let unidadeDaBusca = unidadeSelecionada; // se a unidade mudar no meio da busca, busca de novo
    let novas = [];

    buscarJson('/medidas/camaras/' + idEmpresa)
        .then(function (linhas) {
            if (linhas == null) {
                return false; // servidor fora do ar: mantém a tela como está
            }

            // só as câmaras da unidade escolhida no select
            for (let i = 0; i < linhas.length; i++) {
                if (camaraDaUnidade(linhas[i].idAmbiente)) {
                    novas.push(montarCamara(linhas[i]));
                }
            }

            let promessas = [];
            for (let i = 0; i < novas.length; i++) {
                promessas.push(carregarSeries(novas[i]));
            }
            promessas.push(buscarJson('/medidas/ultima-leitura/' + idEmpresa).then(function (resultado) {
                aplicarUltimasLeituras(novas, resultado);
            }));
            promessas.push(buscarJson('/medidas/alertas/' + idEmpresa).then(function (resultado) {
                if (resultado != null) {
                    alertasRecentes = resultado.filter(function (alerta) {
                        return camaraDaUnidade(alerta.idAmbiente);
                    });
                }
            }));

            return Promise.all(promessas).then(function () {
                return true;
            });
        })
        .then(function (atualizou) {
            if (atualizou) {
                camaras = novas;
                carregou = true;

                // continua na mesma câmara depois de atualizar
                camaraSelecionada = 0;
                for (let i = 0; i < camaras.length; i++) {
                    if (camaras[i].idAmbiente == idSelecionado) {
                        camaraSelecionada = i;
                    }
                }

                desenharTudo();
            }
            carregando = false;

            // trocaram a unidade enquanto buscava: busca de novo já com a unidade nova
            if (unidadeDaBusca != unidadeSelecionada) {
                carregarDados();
            }
        })
        .catch(function (erro) {
            console.log('Erro ao atualizar a dashboard:', erro);
            carregando = false;
        });
}


/*UNIDADES (AMBIENTE DE CULTIVO)*/

// unidade escolhida no select (null se a empresa não tem unidades ou a rota falhou)
function unidadeAtual() {
    for (let i = 0; i < unidades.length; i++) {
        if (unidades[i].idUnidade == unidadeSelecionada) {
            return unidades[i];
        }
    }
    return null;
}

// true se a câmara pertence à unidade escolhida
// sem unidades carregadas, mostra todas as câmaras (como era antes do select)
function camaraDaUnidade(idCamara) {
    let unidade = unidadeAtual();
    if (unidade == null) {
        return true;
    }
    if (unidade.camaras == null) {
        return false; // unidade sem câmara em produção
    }
    let ids = String(unidade.camaras).split(',');
    return ids.indexOf(String(idCamara)) != -1;
}

function atualizarTituloUnidade() {
    let unidade = unidadeAtual();
    if (unidade == null) {
        document.getElementById('caminhoUnidade').innerHTML = 'Dashboard / Unidades';
        document.getElementById('tituloUnidade').innerHTML = 'Visão Geral';
        return;
    }
    document.getElementById('caminhoUnidade').innerHTML = 'Dashboard / Unidades / ' + escapar(unidade.nome);
    document.getElementById('tituloUnidade').innerHTML = 'Visão Geral · ' + escapar(unidade.nome);
}

function desenharSelectUnidades() {
    let select = document.getElementById('selectUnidade');

    if (unidades.length == 0) {
        select.innerHTML = '<option>Nenhuma unidade</option>';
        select.disabled = true;
        return;
    }

    let html = '';
    for (let i = 0; i < unidades.length; i++) {
        let u = unidades[i];
        let texto = u.nome;
        if (u.cidade != null) {
            texto += ' — ' + u.cidade + '/' + u.UF;
        }
        let marcado = u.idUnidade == unidadeSelecionada ? ' selected' : '';
        html += '<option value="' + u.idUnidade + '"' + marcado + '>' + escapar(texto) + '</option>';
    }
    select.innerHTML = html;
    select.disabled = false;
}

// busca as unidades da empresa; se a escolhida antes não existir mais, fica com a primeira
function carregarUnidades() {
    return buscarJson('/unidades/' + idEmpresa).then(function (lista) {
        unidades = lista != null ? lista : [];

        if (unidades.length > 0 && unidadeAtual() == null) {
            unidadeSelecionada = unidades[0].idUnidade;
        }
        if (unidadeSelecionada != null) {
            sessionStorage.UNIDADE_SELECIONADA = unidadeSelecionada;
        }

        desenharSelectUnidades();
        atualizarTituloUnidade();
    });
}

// chamada pelo onchange do select: limpa a tela e busca as câmaras da unidade nova
function trocarUnidade() {
    unidadeSelecionada = document.getElementById('selectUnidade').value;
    sessionStorage.UNIDADE_SELECIONADA = unidadeSelecionada;
    atualizarTituloUnidade();

    camaras = [];
    alertasRecentes = [];
    camaraSelecionada = 0;
    carregou = false;
    desenharTudo();

    carregarDados();
}


/*TROCAR DE CAMARA*/

function selecionarCamara(indice) {
    camaraSelecionada = indice;

    desenharTabela();
    desenharLeituras();
    desenharResumos();

    for (let i = 0; i < variaveis.length; i++) {
        atualizarGrafico(variaveis[i]);
    }
}


/*INICIAR A TELA*/

for (let i = 0; i < variaveis.length; i++) {
    criarGrafico(variaveis[i]);
}

desenharTudo();
// primeiro as unidades (para saber quais câmaras mostrar), depois os dados
carregarUnidades().then(carregarDados);
setInterval(carregarDados, 5000);
