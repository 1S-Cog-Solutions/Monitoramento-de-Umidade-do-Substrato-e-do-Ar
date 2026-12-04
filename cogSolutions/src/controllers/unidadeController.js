var unidadeModel = require("../models/unidadeModel");

function listarUnidades(req, res) {
    var idEmpresa = req.params.idEmpresa;

    unidadeModel.listarUnidades(idEmpresa).then(function (resultado) {
        if (resultado.length > 0) {
            res.status(200).json(resultado);
        } else {
            res.status(204).send("Nenhuma unidade encontrada!");
        }
    }).catch(function (erro) {
        console.log(erro);
        console.log("Houve um erro ao buscar as unidades.", erro.sqlMessage);
        res.status(500).json(erro.sqlMessage);
    });
}

module.exports = {
    listarUnidades
}
