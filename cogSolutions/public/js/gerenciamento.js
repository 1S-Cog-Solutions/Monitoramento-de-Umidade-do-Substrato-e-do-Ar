// Página de Gerenciamento: só para administradores (Usuario.admin = 1).
// Lista os usuários da empresa e permite promover a administrador ou deletar a conta.
// O servidor confere de novo, no banco, se quem pede é administrador.


/*CONFIGURACAO*/

let idUsuarioLogado = sessionStorage.ID_USUARIO;

// quem não é administrador não entra nesta página
if (!usuarioEhAdmin()) {
    window.location = "dashboard.html";
}


/*FUNCOES DE APOIO*/

function escapar(texto) {
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function mostrarMensagem(texto, tipo) {
    mensagem.textContent = texto;
    mensagem.className = 'mensagem-gerenciamento ' + tipo;
    mensagem.hidden = false;
}

// as rotas respondem texto nos erros (400/403/404/409) e JSON nos 500
function lerErro(resposta) {
    return resposta.text().then(function (texto) {
        try {
            return JSON.parse(texto);
        } catch (e) {
            return texto;
        }
    });
}


/*LISTAGEM*/

function buscarUsuarios() {
    fetch(`/gerenciamento/usuarios/${idUsuarioLogado}`)
        .then(function (resposta) {
            if (resposta.status == 200) {
                resposta.json().then(montarTabela);
            } else if (resposta.status == 204) {
                montarTabela([]);
            } else if (resposta.status == 403) {
                // perdeu o acesso de administrador: volta para a dashboard
                sessionStorage.ADMIN_USUARIO = 0;
                window.location = "dashboard.html";
            } else {
                lerErro(resposta).then(function (erro) {
                    mostrarMensagem(erro, 'erro');
                });
            }
        })
        .catch(function () {
            mostrarMensagem('Não foi possível conectar ao servidor.', 'erro');
        });
}

function montarTabela(usuarios) {
    let admins = 0;
    let linhas = '';

    for (let i = 0; i < usuarios.length; i++) {
        let usuario = usuarios[i];
        let ehAdmin = usuario.admin == 1;
        let ehVoce = usuario.idUsuario == idUsuarioLogado;

        if (ehAdmin) {
            admins++;
        }

        let acoes = '';
        if (!ehAdmin) {
            acoes += `<button type="button" class="btn-promover" onclick="promover(this, ${usuario.idUsuario})">Promover a admin</button>`;
        }
        if (!ehVoce) {
            acoes += `<button type="button" class="btn-deletar" onclick="deletar(this, ${usuario.idUsuario})">Deletar</button>`;
        }

        linhas += `
            <tr>
                <td>
                    <strong>${escapar(usuario.nome)}</strong>
                    ${ehVoce ? '<span class="voce">(você)</span>' : ''}
                </td>
                <td class="email">${escapar(usuario.email || '—')}</td>
                <td><span class="perfil ${ehAdmin ? 'admin' : 'comum'}">${ehAdmin ? 'Administrador' : 'Usuário'}</span></td>
                <td>${escapar(usuario.supervisor || '—')}</td>
                <td><div class="acoes">${acoes}</div></td>
            </tr>
        `;
    }

    tabela_usuarios.innerHTML = linhas;
    sem_usuarios.hidden = usuarios.length > 0;

    kpi_total.textContent = usuarios.length;
    kpi_admins.textContent = admins;
    kpi_comuns.textContent = usuarios.length - admins;
}


/*ACOES*/

function promover(botao, idUsuario) {
    let nome = botao.closest('tr').querySelector('strong').textContent;

    if (!confirm(`Promover ${nome} a administrador? Você passará a ser o supervisor dessa pessoa.`)) {
        return;
    }

    botao.disabled = true;

    fetch(`/gerenciamento/promover/${idUsuarioLogado}/${idUsuario}`, { method: "PUT" })
        .then(function (resposta) {
            if (resposta.ok) {
                resposta.json().then(function (json) {
                    mostrarMensagem(json.mensagem, 'sucesso');
                });
            } else {
                lerErro(resposta).then(function (erro) {
                    mostrarMensagem(erro, 'erro');
                });
            }
            buscarUsuarios();
        })
        .catch(function () {
            botao.disabled = false;
            mostrarMensagem('Não foi possível conectar ao servidor.', 'erro');
        });
}

function deletar(botao, idUsuario) {
    let nome = botao.closest('tr').querySelector('strong').textContent;

    if (!confirm(`Deletar a conta de ${nome}? Essa ação não pode ser desfeita.`)) {
        return;
    }

    botao.disabled = true;

    fetch(`/gerenciamento/deletar/${idUsuarioLogado}/${idUsuario}`, { method: "DELETE" })
        .then(function (resposta) {
            if (resposta.ok) {
                resposta.json().then(function (json) {
                    mostrarMensagem(json.mensagem, 'sucesso');
                });
            } else {
                lerErro(resposta).then(function (erro) {
                    mostrarMensagem(erro, 'erro');
                });
            }
            buscarUsuarios();
        })
        .catch(function () {
            botao.disabled = false;
            mostrarMensagem('Não foi possível conectar ao servidor.', 'erro');
        });
}


buscarUsuarios();
