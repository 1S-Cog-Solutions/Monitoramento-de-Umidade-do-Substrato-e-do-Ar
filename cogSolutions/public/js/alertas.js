// Página de Alertas: dados do banco pelas views da dashboard (src/database/views-dashboard.sql),
// filtrados pela empresa de quem fez login. Atualiza a cada 10 segundos.
//
// Não existe tabela de alertas: cada alerta é calculado a partir das leituras.
//  - Alerta de leitura: uma câmara + variável que ficou fora da faixa nas últimas 24 h
//    (vw_alertas_resumo). Fica "Ativo" enquanto a leitura atual estiver fora da faixa
//    e "Resolvido" sozinho quando a leitura volta para a faixa.
//  - Alerta de sensor: sensor ativo sem enviar leitura há mais de 5 min (vw_sensores_status).


/*CONFIGURACAO*/

let idEmpresa = sessionStorage.ID_EMPRESA;

// sessão antiga (de antes do login guardar a empresa): pede login de novo
if (idEmpresa == null || idEmpresa == 'undefined') {
    limparSessao();
}

let MINUTOS_SEM_LEITURA = 5;  // sensor sem leitura há mais que isso vira alerta
let MINUTOS_CRITICO = 60;     // ...e vira crítico depois desse tempo

let variaveis = [
    { coluna: 'temperatura', nome: 'Temperatura',          unidade: '°C', min: 'temperaturaMin', max: 'temperaturaMax', barra: 'temperatura' },
    { coluna: 'umidadeAr',   nome: 'Umidade do ar',        unidade: '%',  min: 'umidadeArMin',   max: 'umidadeArMax',   barra: 'ar' },
    { coluna: 'umidadeSolo', nome: 'Umidade do substrato', unidade: '%',  min: 'umidadeSoloMin', max: 'umidadeSoloMax', barra: 'substrato' }
];

let statusAtual = 'todos';
let camaras = [];   // vw_camaras_dashboard
let alertas = [];   // alertas já calculados
let versao = 0;     // respostas de buscas antigas são ignoradas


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

function camaraPorId(idAmbiente) {
    for (let i = 0; i < camaras.length; i++) {
        if (camaras[i].idAmbiente == idAmbiente) {
            return camaras[i];
        }
    }
    return null;
}

function faixaDe(camara, variavel) {
    let minimo = numero(camara[variavel.min]);
    let maximo = numero(camara[variavel.max]);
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

function desvio(valor, faixa) {
    if (valor < faixa[0]) { return faixa[0] - valor; }
    if (valor > faixa[1]) { return valor - faixa[1]; }
    return 0;
}

// crítico quando passa da metade da largura da faixa (mesma regra da dashboard)
function severidadeDe(valor, faixa) {
    return desvio(valor, faixa) > (faixa[1] - faixa[0]) / 2 ? 'critico' : 'atencao';
}

function textoTempo(minutos) {
    if (minutos < 60) { return minutos + ' min'; }
    let horas = Math.floor(minutos / 60);
    if (horas < 24) { return horas + ' h'; }
    let dias = Math.floor(horas / 24);
    return dias == 1 ? '1 dia' : dias + ' dias';
}

function ehHoje(data) {
    return data != null && new Date(data).toDateString() == new Date().toDateString();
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


/*CALCULAR OS ALERTAS*/

function montarAlertas(resumo, ultimas, sensores) {
    let lista = [];

    // leitura atual de cada câmara e variável (vw_ultima_leitura vem da mais antiga para a mais nova)
    let atuais = {};
    for (let i = 0; i < ultimas.length; i++) {
        for (let k = 0; k < variaveis.length; k++) {
            let valor = numero(ultimas[i][variaveis[k].coluna]);
            if (valor != null) {
                atuais[ultimas[i].idAmbiente + '-' + variaveis[k].coluna] = valor;
            }
        }
    }

    // 1) leituras fora da faixa nas últimas 24 h
    for (let i = 0; i < resumo.length; i++) {
        let r = resumo[i];
        let camara = camaraPorId(r.idAmbiente);
        let v = variavelPorColuna(r.variavel);
        if (camara == null || v == null) {
            continue;
        }

        let faixa = faixaDe(camara, v);
        if (faixa == null) {
            continue;
        }

        let atual = atuais[r.idAmbiente + '-' + r.variavel];
        let ativo = estaFora(atual, faixa);

        // ativo: mostra o valor atual; resolvido: mostra o pior valor das últimas 24 h
        let valor = atual;
        if (!ativo) {
            let abaixo = numero(r.menorValor);
            let acima = numero(r.maiorValor);
            if (abaixo != null && (acima == null || desvio(abaixo, faixa) >= desvio(acima, faixa))) {
                valor = abaixo;
            } else {
                valor = acima;
            }
        }

        lista.push({
            tipo: 'leitura',
            idAmbiente: r.idAmbiente,
            camara: r.camara,
            fase: nomeFase(camara.fase),
            variavel: v,
            ativo: ativo,
            severidade: severidadeDe(valor, faixa),
            situacao: valor < faixa[0] ? 'abaixo' : 'acima',
            valor: valor,
            faixa: faixa,
            qtdFora: Number(r.qtdFora),
            desde: r.primeiraForaFormatada,
            ultimaFora: r.ultimaForaFormatada,
            hoje: ehHoje(r.ultimaFora),
            ordem: r.ultimaFora
        });
    }

    // 2) sensores ativos sem leitura há mais de MINUTOS_SEM_LEITURA
    for (let i = 0; i < sensores.length; i++) {
        let s = sensores[i];
        let minutos = s.minutosSemLeitura == null ? null : Number(s.minutosSemLeitura);

        if (s.statusSensor != 'Ativo' || (minutos != null && minutos <= MINUTOS_SEM_LEITURA)) {
            continue;
        }

        lista.push({
            tipo: 'sensor',
            idAmbiente: s.idAmbiente,
            camara: s.camara,
            idSensor: s.idSensor,
            tipoSensor: s.tipoSensor,
            ativo: true,
            severidade: minutos == null || minutos > MINUTOS_CRITICO ? 'critico' : 'atencao',
            minutos: minutos,
            ultimaLeitura: s.ultimaLeituraFormatada,
            hoje: true,
            ordem: s.ultimaLeitura
        });
    }

    // ativos primeiro, depois críticos, depois os mais recentes
    lista.sort(function (a, b) {
        if (a.ativo != b.ativo) { return a.ativo ? -1 : 1; }
        if (a.severidade != b.severidade) { return a.severidade == 'critico' ? -1 : 1; }
        return new Date(b.ordem || 0) - new Date(a.ordem || 0);
    });

    return lista;
}


/*DESENHAR*/

function htmlAlerta(a) {
    let classes = 'alerta ' + a.severidade + (a.ativo ? '' : ' resolvido');
    let selo = a.severidade == 'critico' ? 'Crítico' : 'Atenção';
    let titulo, detalhe, medida, hora;

    if (a.tipo == 'sensor') {
        titulo = 'Sensor sem leituras';
        detalhe = escapar(a.camara) + ' · Sensor ' + a.idSensor + ' (' + escapar(a.tipoSensor) + ')';
        medida = '<span>Última leitura <strong>' + (a.minutos == null ? 'nunca' : 'há ' + textoTempo(a.minutos)) + '</strong></span>';
        medida += '<span>Intervalo esperado <strong>até ' + MINUTOS_SEM_LEITURA + ' min</strong></span>';
        hora = a.ultimaLeitura != null ? 'Desde ' + a.ultimaLeitura : 'Nunca enviou';
    } else {
        let v = a.variavel;
        titulo = v.nome + (a.situacao == 'abaixo' ? ' abaixo' : ' acima') + ' da faixa';
        detalhe = escapar(a.camara) + ' · Fase ' + escapar(a.fase.toLowerCase()) + ' · ' + a.qtdFora +
            (a.qtdFora == 1 ? ' leitura fora' : ' leituras fora') + ' nas últimas 24 h';
        medida = '<span>' + (a.ativo ? 'Atual' : 'Pico') + ' <strong class="valor-medido">' + formatar(a.valor) + v.unidade + '</strong></span>';
        medida += '<span>Faixa esperada <strong>' + a.faixa[0] + '–' + a.faixa[1] + v.unidade + '</strong></span>';
        hora = a.ativo ? 'Desde ' + a.desde : 'Normalizou após ' + a.ultimaFora;
    }

    let html = '';
    html += '<article class="' + classes + '" data-status="' + (a.ativo ? 'ativo' : 'resolvido') + '"';
    html += ' data-severidade="' + a.severidade + '" data-camara="' + a.idAmbiente + '" data-dia="' + (a.hoje ? 'hoje' : 'antes') + '">';
    html += '<div class="alerta-corpo"><div class="alerta-linha1"><span class="selo">' + selo + '</span><h3>' + titulo + '</h3></div>';
    html += '<p class="alerta-detalhe">' + detalhe + '</p>';
    html += '<div class="alerta-medida">' + medida + '</div></div>';
    html += '<div class="alerta-lado"><span class="alerta-hora">' + hora + '</span>';
    html += '<span class="status ' + (a.ativo ? 'ativo' : 'resolvido') + '">' + (a.ativo ? 'Ativo' : 'Resolvido') + '</span></div>';
    html += '</article>';
    return html;
}

function desenharAlertas() {
    let html = '';
    for (let i = 0; i < alertas.length; i++) {
        html += htmlAlerta(alertas[i]);
    }
    document.getElementById('alertas_itens').innerHTML = html;
}

function desenharOrigens() {
    let origens = [
        { nome: 'Temperatura', barra: 'temperatura', total: 0 },
        { nome: 'Umidade do ar', barra: 'ar', total: 0 },
        { nome: 'Umidade do substrato', barra: 'substrato', total: 0 },
        { nome: 'Conexão do sensor', barra: 'conexao', total: 0 }
    ];

    for (let i = 0; i < alertas.length; i++) {
        let a = alertas[i];
        let barra = a.tipo == 'sensor' ? 'conexao' : a.variavel.barra;
        for (let k = 0; k < origens.length; k++) {
            if (origens[k].barra == barra) {
                origens[k].total++;
            }
        }
    }

    let maior = 0;
    for (let k = 0; k < origens.length; k++) {
        maior = Math.max(maior, origens[k].total);
    }

    let html = '';
    for (let k = 0; k < origens.length; k++) {
        let largura = maior > 0 ? origens[k].total / maior * 100 : 0;
        html += '<div class="origem-item">';
        html += '<div class="origem-linha"><span>' + origens[k].nome + '</span><strong>' + origens[k].total + '</strong></div>';
        html += '<div class="barra"><div class="barra-preenchida ' + origens[k].barra + '" style="width: ' + largura + '%"></div></div>';
        html += '</div>';
    }
    document.getElementById('origem_lista').innerHTML = html;
}

// limites da câmara escolhida no filtro (ou da primeira, quando estiver em "Todas")
function desenharLimites() {
    let escolhida = document.getElementById('sel_camara').value;
    let camara = escolhida == 'todas' ? camaras[0] : camaraPorId(escolhida);

    if (camara == null) {
        document.getElementById('titulo_limites').textContent = 'Limites de alerta';
        document.getElementById('limites_lista').innerHTML = '<li><span>Nenhuma câmara cadastrada</span></li>';
        return;
    }

    document.getElementById('titulo_limites').textContent =
        'Limites de alerta · ' + camara.camara + ' (' + nomeFase(camara.fase).toLowerCase() + ')';

    let html = '';
    for (let i = 0; i < variaveis.length; i++) {
        let v = variaveis[i];
        let faixa = faixaDe(camara, v);
        html += '<li><span>' + v.nome + '</span><strong>' + (faixa != null ? faixa[0] + '–' + faixa[1] + v.unidade : 'sem faixa') + '</strong></li>';
    }
    html += '<li><span>Sensor sem leitura</span><strong>&gt; ' + MINUTOS_SEM_LEITURA + ' min</strong></li>';
    document.getElementById('limites_lista').innerHTML = html;
}

// mantém a câmara escolhida no filtro depois de atualizar a lista
function preencherCamaras() {
    let select = document.getElementById('sel_camara');
    let escolhida = select.value;
    let html = '<option value="todas">Todas as câmaras</option>';

    for (let i = 0; i < camaras.length; i++) {
        html += '<option value="' + camaras[i].idAmbiente + '">' + escapar(camaras[i].camara) + '</option>';
    }
    select.innerHTML = html;
    select.value = camaraPorId(escolhida) != null ? escolhida : 'todas';
}


/*FILTROS E CONTADORES*/

function aplicarFiltros() {
    let camara = sel_camara.value;
    let severidade = sel_severidade.value;
    let lista = document.querySelectorAll('.alerta');
    let visiveis = 0;

    for (let i = 0; i < lista.length; i++) {
        let alerta = lista[i];
        let passaStatus = statusAtual == 'todos' || alerta.dataset.status == statusAtual;
        let passaCamara = camara == 'todas' || alerta.dataset.camara == camara;
        let passaSeveridade = severidade == 'todas' || alerta.dataset.severidade == severidade;
        let mostrar = passaStatus && passaCamara && passaSeveridade;

        alerta.hidden = !mostrar;

        if (mostrar) {
            visiveis++;
        }
    }

    sem_alertas.hidden = visiveis > 0;
    desenharLimites();
}

function trocarAba(botao, status) {
    statusAtual = status;

    let abas = document.querySelectorAll('.aba');
    for (let i = 0; i < abas.length; i++) {
        abas[i].classList.remove('ativa');
    }
    botao.classList.add('ativa');

    aplicarFiltros();
}

// Conta quantos alertas existem com o filtro informado (ex.: '[data-status="ativo"]')
function contar(filtro) {
    return document.querySelectorAll('.alerta' + filtro).length;
}

function atualizarContagens() {
    cont_todos.textContent = contar('');
    cont_ativos.textContent = contar('[data-status="ativo"]');
    cont_resolvidos.textContent = contar('[data-status="resolvido"]');

    kpi_ativos.textContent = contar('[data-status="ativo"]');
    kpi_criticos.textContent = contar('[data-status="ativo"][data-severidade="critico"]');
    kpi_atencao.textContent = contar('[data-status="ativo"][data-severidade="atencao"]');
    kpi_resolvidos.textContent = contar('[data-status="resolvido"][data-dia="hoje"]');
}


/*BUSCAR OS DADOS*/

function carregarDados() {
    versao++;
    let minhaVersao = versao;

    Promise.all([
        buscarJson('/medidas/camaras/' + idEmpresa),
        buscarJson('/medidas/alertas-resumo/' + idEmpresa),
        buscarJson('/medidas/ultima-leitura/' + idEmpresa),
        buscarJson('/medidas/sensores/' + idEmpresa)
    ]).then(function (respostas) {
        // resposta de uma busca antiga, ou servidor fora do ar: mantém a tela como está
        if (minhaVersao != versao || respostas[0] == null) {
            return;
        }

        camaras = respostas[0];
        alertas = montarAlertas(respostas[1] || [], respostas[2] || [], respostas[3] || []);

        preencherCamaras();
        desenharAlertas();
        desenharOrigens();
        atualizarContagens();
        aplicarFiltros();
    });
}


/*INICIAR A TELA*/

carregarDados();
setInterval(carregarDados, 10000);
