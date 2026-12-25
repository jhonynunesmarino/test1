// ============================================================
// 🪝 INTERCEPTADORES — mensagens SEM prefixo que continuam um jogo
// ------------------------------------------------------------
// Os minijogos se jogam digitando direto no chat ("a", "3", "B5", "pedir"),
// sem "#". O handler chama aoMensagem() só para mensagens que NÃO são
// comandos. É barato: sem partida aberta no chat, é só uma consulta a Map.
//
//  1) jogada em sala do chat (grupo ou privado);
//  2) senão, no privado: jogada escondida do duelo de pedra-papel-tesoura.
// ============================================================
const jogosSala = require('./minijogos/jogos-sala')
const motor = require('./minijogos/motor')
const { lembrar } = require('./identidade')
const { enviarMsgs } = require('../utils/enviar')

async function aoMensagem(sock, msg, { from, sender, senderId, body, isGroup }) {
    if (!body || body.length > 40) return false     // jogadas são curtas: ignora textão sem custo

    const sala = motor.obter(from)
    if (sala && sala.estado === 'em_andamento' && sala.jogadores.includes(senderId)) {
        const saida = jogosSala.mensagem({ grupo: from, sender: senderId, texto: body })
        if (saida.length) {
            lembrar(senderId, sender)
            await enviarMsgs(sock, from, msg, saida)
            return true
        }
    }

    if (!isGroup) {
        const saida = jogosSala.privado({ sender: senderId, texto: body })
        if (saida && saida.length) {
            lembrar(senderId, sender)
            await enviarMsgs(sock, from, msg, saida)
            return true
        }
    }
    return false
}

// O jogador está numa sala de minijogo em andamento (nesse caso números são jogadas, não menus)?
function emJogo(from, senderId) {
    const sala = motor.obter(from)
    return !!(sala && sala.estado === 'em_andamento' && sala.jogadores.includes(senderId))
}

module.exports = { aoMensagem, emJogo }
