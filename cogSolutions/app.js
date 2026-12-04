// var ambiente_processo = 'producao';
var ambiente_processo = 'desenvolvimento';

var caminho_env = ambiente_processo === 'producao' ? '.env' : '.env.dev';


require("dotenv").config({ path: caminho_env });

var express = require("express");
var cors = require("cors");
var path = require("path");
var PORTA_APP = process.env.APP_PORT;
var HOST_APP = process.env.APP_HOST;

var app = express();
// rotas dos javascripts
var indexRouter = require("./src/routes/index");
var usuarioRouter = require("./src/routes/usuarios");
var medidasRouter = require("./src/routes/medidas");
var gerenciamentoRouter = require("./src/routes/gerenciamento");
var unidadesRouter = require("./src/routes/unidades");

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, "public")));

app.use(cors());

app.use("/", indexRouter);
app.use("/usuarios", usuarioRouter);
app.use("/medidas", medidasRouter);
app.use("/gerenciamento", gerenciamentoRouter);
app.use("/unidades", unidadesRouter);

app.listen(PORTA_APP, function () {
    console.log("\nBem-vindo à CogSolutions! 🍄");
    console.log(`Acesse agora mesmo: http://${HOST_APP}:${PORTA_APP}\n`);
});