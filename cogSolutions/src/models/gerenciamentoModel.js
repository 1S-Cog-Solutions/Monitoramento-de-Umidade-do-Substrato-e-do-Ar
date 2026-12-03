var database = require("../database/config");

// Busca um usuário pelo id (admin = 1 é administrador, 0 é usuário comum)
function buscarUsuario(idUsuario) {
    var instrucaoSql = `
        SELECT idUsuario, nome, fk_Empresa AS idEmpresa, admin
        FROM Usuario
        WHERE idUsuario = ?;
    `;
    return database.executar(instrucaoSql, [idUsuario]);
}

// Lista os usuários da empresa com o e-mail e o nome do supervisor (auto-relacionamento)
function listarUsuarios(idEmpresa) {
    var instrucaoSql = `
        SELECT u.idUsuario, u.nome, l.email, u.admin,
               s.idUsuario AS idSupervisor, s.nome AS supervisor
        FROM Usuario u
        LEFT JOIN Login l ON l.fk_Usuario = u.idUsuario
        LEFT JOIN Usuario s ON s.idUsuario = u.fk_supervisor
        WHERE u.fk_Empresa = ?
        ORDER BY u.admin DESC, u.nome;
    `;
    return database.executar(instrucaoSql, [idEmpresa]);
}

// Promove o usuário a administrador; quem promoveu vira o supervisor dele
function promoverAdmin(idUsuario, idAdmin) {
    var instrucaoSql = `
        UPDATE Usuario SET admin = 1, fk_supervisor = ? WHERE idUsuario = ?;
    `;
    return database.executar(instrucaoSql, [idAdmin, idUsuario]);
}

// Quem era supervisionado pelo usuário deletado passa para o admin que deletou
function transferirSubordinados(idUsuario, idAdmin) {
    var instrucaoSql = `
        UPDATE Usuario SET fk_supervisor = ? WHERE fk_supervisor = ?;
    `;
    return database.executar(instrucaoSql, [idAdmin, idUsuario]);
}

// O login aponta para o usuário (FK), então sai primeiro
function deletarLogin(idUsuario) {
    var instrucaoSql = `
        DELETE FROM Login WHERE fk_Usuario = ?;
    `;
    return database.executar(instrucaoSql, [idUsuario]);
}

function deletarUsuario(idUsuario) {
    var instrucaoSql = `
        DELETE FROM Usuario WHERE idUsuario = ?;
    `;
    return database.executar(instrucaoSql, [idUsuario]);
}

module.exports = {
    buscarUsuario,
    listarUsuarios,
    promoverAdmin,
    transferirSubordinados,
    deletarLogin,
    deletarUsuario
};
