// ============================================================
// 📤 ENVIAR — entrega a lista de mensagens { texto, mentions, para? }
// ------------------------------------------------------------
// Os jogos devolvem dados simples (sem saber de WhatsApp). Aqui:
//  • `mentions` guarda ids (dígitos) → viram JIDs para marcar de verdade;
//  • `para` ausente = responde no chat de origem (citando);
//    `para` com "@" = esse chat (ex.: grupo); só dígitos = privado do jogador.
// Cada mensagem tem try/catch: falha ao mandar um privado não derruba o resto.
// ============================================================
const { jidDe } = require('../lib/identidade')

function destinoDe(para, from) {
    if (!para) return from
    return String(para).includes('@') ? para : jidDe(para)
}

async function enviarMsgs(sock, from, citada, lista) {
    for (const m of lista || []) {
        const destino = destinoDe(m.para, from)
        if (!destino) continue
        const mentions = (m.mentions || []).map(jidDe).filter(Boolean)
        try {
            await sock.sendMessage(destino, { text: m.texto, mentions }, destino === from && citada ? { quoted: citada } : {})
        } catch (e) {
            console.log(`⚠️ Falha ao enviar mensagem de jogo: ${e.message}`)
        }
    }
}

module.exports = { enviarMsgs, destinoDe }
