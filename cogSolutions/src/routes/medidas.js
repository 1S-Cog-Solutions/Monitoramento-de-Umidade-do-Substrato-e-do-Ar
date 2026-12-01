var express = require("express");
var router = express.Router();

var medidaController = require("../controllers/medidaController");

router.get("/ultimas/:idAquario", function (req, res) {
    medidaController.buscarUltimasMedidas(req, res);
});

router.get("/tempo-real/:idAquario", function (req, res) {
    medidaController.buscarMedidasEmTempoReal(req, res);
})

// Rotas da dashboard: :idEmpresa filtra o cliente e :idAmbiente a câmara
router.get("/ultima-leitura/:idEmpresa", function (req, res) {
    medidaController.buscarUltimaLeitura(req, res);
})

router.get("/grafico-temperatura/:idEmpresa/:idAmbiente", function (req, res) {
    medidaController.buscarGraficoTemperatura(req, res);
})

router.get("/grafico-umidade-ar/:idEmpresa/:idAmbiente", function (req, res) {
    medidaController.buscarGraficoUmidadeAr(req, res);
})

router.get("/grafico-umidade-solo/:idEmpresa/:idAmbiente", function (req, res) {
    medidaController.buscarGraficoUmidadeSolo(req, res);
})

router.get("/resumo-diario/:idEmpresa/:idAmbiente/:dias", function (req, res) {
    medidaController.buscarResumoDiario(req, res);
})

router.get("/alertas/:idEmpresa", function (req, res) {
    medidaController.buscarAlertas(req, res);
})

router.get("/camaras/:idEmpresa", function (req, res) {
    medidaController.buscarCamaras(req, res);
})

router.get("/historico/:idEmpresa/:idAmbiente/:dias", function (req, res) {
    medidaController.buscarHistorico(req, res);
})

router.get("/alertas-resumo/:idEmpresa", function (req, res) {
    medidaController.buscarAlertasResumo(req, res);
})

router.get("/sensores/:idEmpresa", function (req, res) {
    medidaController.buscarSensores(req, res);
})

module.exports = router;
