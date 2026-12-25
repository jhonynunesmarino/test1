// ============================================================
// 🪪 IDENTIDADE — liga ids de jogador (senderId) aos JIDs do WhatsApp
// ------------------------------------------------------------
// Os jogos guardam só o senderId (dígitos), mas para MARCAR alguém
// (mentions) o Baileys precisa do JID completo. Guardamos, em memória,
// o último JID visto de cada id. Também resolve quem foi marcado/respondido.
// ============================================================
const { criarStore } = require('./store')
const { db: rpg } = require('./jogador')
const { db: perfis } = require('./perfil')

// número e @lid da mesma pessoa → um único id de jogador (nada é apagado)
const vinculos = criarStore('identidades', { alias: {} })
const canonico = (id) => vinculos.data.alias[id] || id
const peso = (id) => (rpg.data.jogadores[id] ? 1000 + (rpg.data.jogadores[id].nivel || 1) : 0) + (perfis.data.perfis[id] ? 1 : 0)
const decididos = new Set(Object.values(vinculos.data.alias))

function unificar(numero, lid) {
    const a = vinculos.data.alias
    if (!numero || !lid || numero === lid || a[numero] || a[lid] || decididos.has(numero) || decididos.has(lid)) return
    // quem já tem personagem continua sendo o dono dele; empate fica com o número
    const [fica, sai] = peso(lid) > peso(numero) ? [lid, numero] : [numero, lid]
    a[sai] = fica
    decididos.add(fica)
    vinculos.salvar()
}

// recebe os JIDs de uma mesma pessoa ("…@s.whatsapp.net" e "…@lid")
function aprender(...jids) {
    const achar = (fim) => jids.find((j) => String(j || '').endsWith(fim))
    unificar(normalizarId(achar('@s.whatsapp.net')), normalizarId(achar('@lid')))
}

const jids = new Map()
const MAX = 5000

const normalizarId = (jid) => String(jid || '').trim().split(':')[0].split('@')[0].replace(/\D/g, '')

// Chamado a cada comando/mensagem: lembra o JID de quem falou
function lembrar(id, jid) {
    if (!id || !jid) return
    if (jids.size > MAX) jids.clear()
    jids.set(id, jid)
}

// id → JID usável em mentions (se nunca visto, assume número normal)
const jidDe = (id) => (id && id !== 'BOT' ? jids.get(id) || `${id}@s.whatsapp.net` : null)

// Todos os alvos de uma mensagem: marcados (@) + autor da mensagem respondida
function alvosDaMensagem(msg) {
    const ci = msg?.message?.extendedTextMessage?.contextInfo
    const lista = [...(ci?.mentionedJid || [])]
    if (!lista.length && ci?.participant) lista.push(ci.participant)
    return lista
}

// Ids (dígitos) dos alvos, já memorizando o JID de cada um
function idsDosAlvos(msg) {
    const out = []
    for (const jid of alvosDaMensagem(msg)) {
        const id = canonico(normalizarId(jid))
        if (!id || out.includes(id)) continue
        lembrar(id, jid)
        out.push(id)
    }
    return out
}

// Um mesmo usuário pode aparecer como número OU como @lid. Dado o JID de um alvo,
// devolve os ids possíveis dele (consultando a lista de participantes do grupo).
function idsPossiveis(jid, participants = []) {
    const base = normalizarId(jid)
    const ids = new Set([base])
    for (const p of participants) {
        const todos = [p?.id, p?.lid, p?.phoneNumber].map(normalizarId).filter(Boolean)
        if (todos.includes(base)) todos.forEach((x) => ids.add(x))
    }
    return [...new Set([...ids].filter(Boolean).flatMap((x) => [canonico(x), x]))]
}

module.exports = { normalizarId, lembrar, jidDe, alvosDaMensagem, idsDosAlvos, idsPossiveis, canonico, aprender, unificar }
