var database = require("../database/config");

// Unidades (tabela AmbienteCultivo) da empresa, com a cidade do endereço
// e os ids das câmaras em produção de cada uma (ex.: "1,2").
// LEFT JOIN para a unidade aparecer mesmo sem endereço ou sem câmara.
function listarUnidades(idEmpresa) {
    var instrucaoSql = `
        SELECT a.IdAmbienteCultivo AS idUnidade,
               a.nome,
               e.cidade,
               e.UF,
               GROUP_CONCAT(c.idCamara ORDER BY c.idCamara) AS camaras
        FROM AmbienteCultivo a
        LEFT JOIN Endereco e ON e.fk_ambienteCultivo = a.IdAmbienteCultivo
        LEFT JOIN camaras c  ON c.fkAmbienteCultivo = a.IdAmbienteCultivo AND c.dt_final IS NULL
        WHERE a.fk_Empresa = ?
        GROUP BY a.IdAmbienteCultivo, a.nome, e.cidade, e.UF
        ORDER BY a.IdAmbienteCultivo;
    `;
    return database.executar(instrucaoSql, [idEmpresa]);
}

module.exports = {
    listarUnidades
}
