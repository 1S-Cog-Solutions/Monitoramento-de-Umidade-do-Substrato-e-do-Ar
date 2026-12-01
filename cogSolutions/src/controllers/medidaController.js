var medidaModel = require("../models/medidaModel");

function buscarUltimasMedidas(req, res) {

    const limite_linhas = 7;

    var idAquario = req.params.idAquario;

    console.log(`Recuperando as ultimas ${limite_linhas} medidas`);

    medidaModel.buscarUltimasMedidas(idAquario, limite_linhas).then(function (resultado) {
        if (resultado.length > 0) {
            res.status(200).json(resultado);
        } else {
            res.status(204).send("Nenhum resultado encontrado!")
        }
    }).catch(function (erro) {
        console.log(erro);
        console.log("Houve um erro ao buscar as ultimas medidas.", erro.sqlMessage);
        res.status(500).json(erro.sqlMessage);
    });
}


function buscarMedidasEmTempoReal(req, res) {

    var idAquario = req.params.idAquario;

    console.log(`Recuperando medidas em tempo real`);

    medidaModel.buscarMedidasEmTempoReal(idAquario).then(function (resultado) {
        if (resultado.length > 0) {
            res.status(200).json(resultado);
        } else {
            res.status(204).send("Nenhum resultado encontrado!")
        }
    }).catch(function (erro) {
        console.log(erro);
        console.log("Houve um erro ao buscar as ultimas medidas.", erro.sqlMessage);
        res.status(500).json(erro.sqlMessage);
    });
}

// ===== Rotas da dashboard (usam as views de views-dashboard.sql) =====

// Listas (gráficos, resumo, alertas): devolve todas as linhas
// inverter = true põe na ordem da mais antiga para a mais nova (eixo X do gráfico)
function responderLista(promessa, res, descricao, inverter) {
    promessa.then(function (resultado) {
        if (resultado.length > 0) {
            if (inverter) {
                resultado.reverse();
            }
            res.status(200).json(resultado);
        } else {
            res.status(204).send("Nenhum resultado encontrado!");
        }
    }).catch(function (erro) {
        console.log(erro);
        console.log("Houve um erro ao buscar " + descricao + ".", erro.sqlMessage);
        res.status(500).json(erro.sqlMessage);
    });
}

function buscarUltimaLeitura(req, res) {
    var idEmpresa = req.params.idEmpresa;
    responderLista(medidaModel.buscarUltimaLeitura(idEmpresa), res, "a última leitura dos sensores", false);
}

function buscarGraficoTemperatura(req, res) {
    var idEmpresa = req.params.idEmpresa;
    var idAmbiente = req.params.idAmbiente;
    responderLista(medidaModel.buscarGraficoTemperatura(idEmpresa, idAmbiente), res, "o gráfico de temperatura", true);
}

function buscarGraficoUmidadeAr(req, res) {
    var idEmpresa = req.params.idEmpresa;
    var idAmbiente = req.params.idAmbiente;
    responderLista(medidaModel.buscarGraficoUmidadeAr(idEmpresa, idAmbiente), res, "o gráfico de umidade do ar", true);
}

function buscarGraficoUmidadeSolo(req, res) {
    var idEmpresa = req.params.idEmpresa;
    var idAmbiente = req.params.idAmbiente;
    responderLista(medidaModel.buscarGraficoUmidadeSolo(idEmpresa, idAmbiente), res, "o gráfico de umidade do substrato", true);
}

function buscarResumoDiario(req, res) {
    var idEmpresa = req.params.idEmpresa;
    var idAmbiente = req.params.idAmbiente;
    var dias = Number(req.params.dias) || 7;
    responderLista(medidaModel.buscarResumoDiario(idEmpresa, idAmbiente, dias), res, "o resumo diário", false);
}

function buscarHistorico(req, res) {
    var idEmpresa = req.params.idEmpresa;
    var idAmbiente = req.params.idAmbiente;
    var dias = Number(req.params.dias) || 0;
    responderLista(medidaModel.buscarHistorico(idEmpresa, idAmbiente, dias), res, "o histórico de leituras", false);
}

function buscarAlertasResumo(req, res) {
    var idEmpresa = req.params.idEmpresa;
    responderLista(medidaModel.buscarAlertasResumo(idEmpresa), res, "o resumo dos alertas", false);
}

function buscarSensores(req, res) {
    var idEmpresa = req.params.idEmpresa;
    responderLista(medidaModel.buscarSensores(idEmpresa), res, "o status dos sensores", false);
}

function buscarAlertas(req, res) {
    var idEmpresa = req.params.idEmpresa;
    responderLista(medidaModel.buscarAlertas(idEmpresa), res, "os alertas", false);
}

function buscarCamaras(req, res) {
    var idEmpresa = req.params.idEmpresa;
    responderLista(medidaModel.buscarCamaras(idEmpresa), res, "as câmaras da empresa", false);
}

module.exports = {
    buscarUltimasMedidas,
    buscarMedidasEmTempoReal,
    buscarUltimaLeitura,
    buscarGraficoTemperatura,
    buscarGraficoUmidadeAr,
    buscarGraficoUmidadeSolo,
    buscarResumoDiario,
    buscarAlertas,
    buscarCamaras,
    buscarHistorico,
    buscarAlertasResumo,
    buscarSensores
}
