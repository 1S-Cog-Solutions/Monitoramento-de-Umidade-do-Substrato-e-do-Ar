var database = require("../database/config");

function buscarUltimasMedidas(idAquario, limite_linhas) {

    var instrucaoSql = `SELECT 
                        temperatura,
                        momento,
                        DATE_FORMAT(momento,'%H:%i:%s') as momento_grafico
                    FROM medida
                    WHERE fk_aquario = ${idAquario}
                    ORDER BY id DESC LIMIT ${limite_linhas}`;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql);
}

function buscarMedidasEmTempoReal(idAquario) {

    var instrucaoSql = `SELECT 
                        temperatura,
                        DATE_FORMAT(momento,'%H:%i:%s') as momento_grafico, 
                        fk_aquario 
                        FROM medida WHERE fk_aquario = ${idAquario} 
                    ORDER BY id DESC LIMIT 1`;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql);
}

// ===== Views da dashboard (src/database/views-dashboard.sql) =====
// Todas filtram por empresa e câmara, para cada cliente ver só os próprios dados.

// Última leitura de cada sensor da empresa (cards de leitura atual).
// Vem da mais antiga para a mais nova: o front fica com a última de cada variável por câmara.
function buscarUltimaLeitura(idEmpresa) {
    var instrucaoSql = `
        SELECT * FROM vw_ultima_leitura
        WHERE idEmpresa = ?
        ORDER BY dtHora, idLeitura;
    `;
    return database.executar(instrucaoSql, [idEmpresa]);
}

// Gráficos: as 24 leituras mais recentes (o controller põe na ordem da mais antiga para a mais nova)
function buscarGraficoTemperatura(idEmpresa, idAmbiente) {
    var instrucaoSql = `
        SELECT hora, temperatura AS valor FROM vw_historico_leituras
        WHERE idEmpresa = ? AND idAmbiente = ? AND temperatura IS NOT NULL
        ORDER BY dtHora DESC, idLeitura DESC LIMIT 24;
    `;
    return database.executar(instrucaoSql, [idEmpresa, idAmbiente]);
}

function buscarGraficoUmidadeAr(idEmpresa, idAmbiente) {
    var instrucaoSql = `
        SELECT hora, umidadeAr AS valor FROM vw_historico_leituras
        WHERE idEmpresa = ? AND idAmbiente = ? AND umidadeAr IS NOT NULL
        ORDER BY dtHora DESC, idLeitura DESC LIMIT 24;
    `;
    return database.executar(instrucaoSql, [idEmpresa, idAmbiente]);
}

function buscarGraficoUmidadeSolo(idEmpresa, idAmbiente) {
    var instrucaoSql = `
        SELECT hora, umidadeSolo AS valor FROM vw_historico_leituras
        WHERE idEmpresa = ? AND idAmbiente = ? AND umidadeSolo IS NOT NULL
        ORDER BY dtHora DESC, idLeitura DESC LIMIT 24;
    `;
    return database.executar(instrucaoSql, [idEmpresa, idAmbiente]);
}

// Média, mínimo e máximo por dia da câmara, nos últimos "dias" dias (do mais antigo para o mais novo)
function buscarResumoDiario(idEmpresa, idAmbiente, dias) {
    var instrucaoSql = `
        SELECT * FROM vw_resumo_diario
        WHERE idEmpresa = ? AND idAmbiente = ? AND dia >= CURDATE() - INTERVAL ? DAY
        ORDER BY dia;
    `;
    return database.executar(instrucaoSql, [idEmpresa, idAmbiente, dias]);
}

// Tela de Histórico: as 100 leituras mais recentes da câmara, com fase e faixa ideal.
// dias = 0 traz as mais recentes sem filtro de data
function buscarHistorico(idEmpresa, idAmbiente, dias) {
    var instrucaoSql = `
        SELECT * FROM vw_historico_leituras
        WHERE idEmpresa = ? AND idAmbiente = ?
          AND (? = 0 OR dtHora >= NOW() - INTERVAL ? DAY)
        ORDER BY dtHora DESC, idLeitura DESC LIMIT 100;
    `;
    return database.executar(instrucaoSql, [idEmpresa, idAmbiente, dias, dias]);
}

// Tela de Alertas: leituras fora da faixa nas últimas 24 h, agrupadas por câmara e variável
function buscarAlertasResumo(idEmpresa) {
    var instrucaoSql = `
        SELECT * FROM vw_alertas_resumo
        WHERE idEmpresa = ?
        ORDER BY ultimaFora DESC;
    `;
    return database.executar(instrucaoSql, [idEmpresa]);
}

// Tela de Alertas: última leitura de cada sensor (alerta de sensor sem leitura)
function buscarSensores(idEmpresa) {
    var instrucaoSql = `
        SELECT * FROM vw_sensores_status
        WHERE idEmpresa = ?
        ORDER BY camara, idSensor;
    `;
    return database.executar(instrucaoSql, [idEmpresa]);
}

// Câmaras da empresa com fase atual, faixas ideais e sensores (tabela da dashboard)
function buscarCamaras(idEmpresa) {
    var instrucaoSql = `
        SELECT * FROM vw_camaras_dashboard
        WHERE idEmpresa = ?
        ORDER BY camara;
    `;
    return database.executar(instrucaoSql, [idEmpresa]);
}

// Leituras fora da faixa ideal de todas as câmaras da empresa (as 50 mais recentes)
function buscarAlertas(idEmpresa) {
    var instrucaoSql = `
        SELECT * FROM vw_leituras_fora_faixa
        WHERE idEmpresa = ?
        ORDER BY dtHora DESC, idLeitura DESC LIMIT 50;
    `;
    return database.executar(instrucaoSql, [idEmpresa]);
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
