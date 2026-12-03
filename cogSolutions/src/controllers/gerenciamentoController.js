var gerenciamentoModel = require("../models/gerenciamentoModel");

// Confere no banco se quem pediu é administrador (admin = 1).
// Devolve o admin encontrado ou responde com o erro e devolve null.
async function conferirAdmin(idAdmin, res) {
    var resultado = await gerenciamentoModel.buscarUsuario(idAdmin);

    if (resultado.length == 0 || resultado[0].admin != 1) {
        res.status(403).send("Apenas administradores podem acessar o gerenciamento");
        return null;
    }
    return resultado[0];
}

// Confere se o usuário alvo existe e é da mesma empresa do admin
async function conferirAlvo(idUsuario, admin, res) {
    var resultado = await gerenciamentoModel.buscarUsuario(idUsuario);

    if (resultado.length == 0 || resultado[0].idEmpresa != admin.idEmpresa) {
        res.status(404).send("Usuário não encontrado nesta empresa");
        return null;
    }
    return resultado[0];
}

async function listarUsuarios(req, res) {
    var idAdmin = req.params.idAdmin;

    try {
        var admin = await conferirAdmin(idAdmin, res);
        if (admin == null) {
            return;
        }

        var usuarios = await gerenciamentoModel.listarUsuarios(admin.idEmpresa);
        if (usuarios.length > 0) {
            res.status(200).json(usuarios);
        } else {
            res.status(204).send("Nenhum usuário encontrado!");
        }
    } catch (erro) {
        console.log("\nHouve um erro ao listar os usuários! Erro: ", erro.sqlMessage || erro);
        res.status(500).json(erro.sqlMessage || "Erro ao listar os usuários");
    }
}

async function promoverAdmin(req, res) {
    var idAdmin = req.params.idAdmin;
    var idUsuario = req.params.idUsuario;

    try {
        var admin = await conferirAdmin(idAdmin, res);
        if (admin == null) {
            return;
        }

        var alvo = await conferirAlvo(idUsuario, admin, res);
        if (alvo == null) {
            return;
        }

        if (alvo.admin == 1) {
            res.status(409).send("Este usuário já é administrador");
            return;
        }

        // quem promoveu vira o supervisor do novo admin
        await gerenciamentoModel.promoverAdmin(idUsuario, idAdmin);
        res.status(200).json({ mensagem: alvo.nome + " agora é administrador(a)!" });
    } catch (erro) {
        console.log("\nHouve um erro ao promover o usuário! Erro: ", erro.sqlMessage || erro);
        res.status(500).json(erro.sqlMessage || "Erro ao promover o usuário");
    }
}

async function deletarUsuario(req, res) {
    var idAdmin = req.params.idAdmin;
    var idUsuario = req.params.idUsuario;

    if (idAdmin == idUsuario) {
        res.status(400).send("Você não pode deletar a sua própria conta");
        return;
    }

    try {
        var admin = await conferirAdmin(idAdmin, res);
        if (admin == null) {
            return;
        }

        var alvo = await conferirAlvo(idUsuario, admin, res);
        if (alvo == null) {
            return;
        }

        // 1) subordinados passam para o admin  2) login  3) usuário (ordem das FKs)
        await gerenciamentoModel.transferirSubordinados(idUsuario, idAdmin);
        await gerenciamentoModel.deletarLogin(idUsuario);
        await gerenciamentoModel.deletarUsuario(idUsuario);

        res.status(200).json({ mensagem: "Conta de " + alvo.nome + " deletada!" });
    } catch (erro) {
        console.log("\nHouve um erro ao deletar o usuário! Erro: ", erro.sqlMessage || erro);
        res.status(500).json(erro.sqlMessage || "Erro ao deletar o usuário");
    }
}

module.exports = {
    listarUsuarios,
    promoverAdmin,
    deletarUsuario
};
