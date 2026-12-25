// ============================================================
// 🔌 BOOT — serviços que rodam "por baixo" do bot
// ------------------------------------------------------------
// O connect.js chama:
//   aoConectar(sock)   quando a conexão abre (também após reconectar!)
//   aoDesconectar()    quando a conexão cai
//
// Aqui roda a VARREDURA de inatividade (a cada 60 s):
//   • salas de minijogos paradas → encerradas e o grupo é avisado;
//   • duelos de pedra-papel-tesoura vencidos → idem;
//   • duelos do RPG vencidos → apostas devolvidas e grupo avisado.
//
// ⚠️ aoConectar roda DE NOVO a cada reconexão: o timer fica num `let` e é
// limpo antes de criar outro (nunca acumula).
// ============================================================
const motor = require('../lib/minijogos/motor')
const duelo = require('../lib/minijogos/duelo-ppt')
const social = require('../lib/rpg/social')
const aluguel = require('../lib/aluguel')
const socialGrupo = require('../lib/social-grupo')
const { limparTemporarios } = require('../lib/midia')

const INTERVALO_MS = 60 * 1000
let timer = null

const nomeJogo = (chave) => motor.CATALOGO[chave]?.nome || chave

// Uma passada de varredura. Exportada para os testes.
async function varrer(sock, agora = Date.now()) {
    const avisos = []
    for (const { chat, sala } of motor.varrer(agora)) {
        avisos.push([chat, `⌛ A partida de *${nomeJogo(sala.jogo)}* foi encerrada por inatividade.`])
    }
    for (const { grupo } of duelo.varrer(agora)) {
        avisos.push([grupo, '⌛ O duelo de pedra, papel e tesoura expirou por inatividade.'])
    }
    for (const d of social.expirarDuelos(agora)) {
        avisos.push([d.grupo, `⌛ O duelo de RPG expirou${d.estado === 'ativo' && d.aposta ? ' (apostas devolvidas)' : ''}.`])
    }
    avisos.push(...aluguel.varrer(agora))
    avisos.push(...socialGrupo.varrer(agora))          // lembretes e aniversários
    for (const [chat, texto, mentions] of avisos) {
        try { await sock.sendMessage(chat, mentions ? { text: texto, mentions } : { text: texto }) } catch (e) { console.log(`⚠️ Aviso de inatividade falhou: ${e.message}`) }
    }
    return avisos.length
}

const jaRegistrados = new WeakSet()

function aoConectar(sock) {
    if (!jaRegistrados.has(sock)) {
        jaRegistrados.add(sock)
        sock.ev?.on('group-participants.update', (ev) => {
            socialGrupo.aoEntrar(sock, ev).catch((e) => console.log(`⚠️ Boas-vindas falhou: ${e.message}`))
        })
    }
    try { limparTemporarios() } catch { /* sem permissão na pasta temporária */ }
    clearInterval(timer)
    timer = setInterval(() => { varrer(sock).catch((e) => console.log('⚠️ Varredura falhou:', e.message)) }, INTERVALO_MS)
    timer.unref?.()
    varrer(sock).catch(() => {})       // limpa o que ficou parado enquanto o bot estava off
}

function aoDesconectar() {
    clearInterval(timer)
    timer = null
}

module.exports = { aoConectar, aoDesconectar, varrer }
