var express = require("express");
var router = express.Router();

var gerenciamentoController = require("../controllers/gerenciamentoController");

// Todas as rotas recebem o id de quem está logado; o controller confere se é admin
router.get("/usuarios/:idAdmin", function (req, res) {
    gerenciamentoController.listarUsuarios(req, res);
});

router.put("/promover/:idAdmin/:idUsuario", function (req, res) {
    gerenciamentoController.promoverAdmin(req, res);
});

router.delete("/deletar/:idAdmin/:idUsuario", function (req, res) {
    gerenciamentoController.deletarUsuario(req, res);
});

module.exports = router;
