var express = require("express");
var router = express.Router();

var unidadeController = require("../controllers/unidadeController");

// Unidades (AmbienteCultivo) da empresa, para o select "Unidade" da dashboard
router.get("/:idEmpresa", function (req, res) {
    unidadeController.listarUnidades(req, res);
})

module.exports = router;
