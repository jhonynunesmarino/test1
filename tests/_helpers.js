// Utilitários compartilhados pelos testes: socket falso, mensagens, contadores.
const path = require('path')
const RAIZ = path.resolve(__dirname, '..')
const GRUPO = '120363000000000000@g.us'

const placar = { ok: 0, falhas: 0, lista: [] }
const teste = (nome, cond, det = '') => {
    cond ? placar.ok++ : (placar.falhas++, placar.lista.push(nome))
    console.log(`  ${cond ? '✅' : '❌'} ${nome} ${cond ? '' : det}`)
}
const secao = (t) => console.log(`\n▶ ${t}`)

// opts.falhaBotoes: sendMessage lança erro quando a mensagem tem "buttons" (testa o fallback em texto)
const criarSock = (participants = [], opts = {}) => {
    const enviados = []
    return {
        enviados, user: { id: '5500000000000:1@s.whatsapp.net' },
        sendMessage: async (jid, c) => {
            if (opts.falhaBotoes && (c.buttons || c.interactiveButtons)) throw new Error('botoes nao suportados')
            enviados.push({ jid, ...c })
        },
        groupMetadata: async () => ({ id: GRUPO, subject: 'Teste', participants })
    }
}
const msgDe = (texto, { grupo = false, de = '5511999999999', mencoes = [], nome = 'Teste' } = {}) => ({
    key: { remoteJid: grupo ? GRUPO : de + '@s.whatsapp.net', participant: grupo ? de + '@s.whatsapp.net' : undefined, id: 'T' + Math.random() },
    pushName: nome, messageTimestamp: Math.floor(Date.now() / 1000),
    message: mencoes.length
        ? { extendedTextMessage: { text: texto, contextInfo: { mentionedJid: mencoes.map((m) => m + '@s.whatsapp.net') } } }
        : { conversation: texto }
})
const admins = (...ids) => ids.map((i) => ({ id: i + '@s.whatsapp.net', admin: 'admin' }))

module.exports = { RAIZ, GRUPO, teste, secao, placar, criarSock, msgDe, admins }
