// ============================================================
// 🤗 GRUPO — regras, boas-vindas, aniversários e lembretes
// Arquivo: dados/social.json
// ============================================================
const { criarStore } = require('./store')
const { jidDe } = require('./identidade')
const { partesLocais } = require('./tempo')
const aluguel = require('./aluguel')
const grupos = require('./grupos')

const db = criarStore('social', { grupos: {}, lembretes: [] })
const FUSO = 'America/Sao_Paulo'
const MAX_POR_PESSOA = 5
const BOAS_VINDAS = '👋 Bem-vindo(a) {nome} ao *{grupo}*!\nDigite *#menu* para ver o que eu faço.'

const grupo = (id) => (db.data.grupos[id] ||= { regras: '', boasVindas: false, mensagem: '', aniversarios: {}, avisado: '' })

function lembrar(chat, dono, texto, ms, agora = Date.now()) {
    if (db.data.lembretes.filter((l) => l.dono === dono).length >= MAX_POR_PESSOA || db.data.lembretes.length >= 500) return false
    db.data.lembretes.push({ chat, dono, texto, em: agora + ms })
    db.salvar()
    return true
}

// "25/12" → { d: 25, m: 12 } (29/02 vale)
function lerDia(texto) {
    const m = /^(\d{1,2})\/(\d{1,2})$/.exec(String(texto || '').trim())
    if (!m) return null
    const d = Number(m[1]), mes = Number(m[2])
    const conferida = new Date(Date.UTC(2024, mes - 1, d))
    return conferida.getUTCDate() === d && conferida.getUTCMonth() === mes - 1 ? { d, m: mes } : null
}

const pode = (id, comando) => aluguel.liberado(id) && grupos.permitido(id, comando)

// chamado a cada minuto pelo boot: devolve [chat, texto, mentions]
function varrer(agora = Date.now()) {
    const avisos = []
    const prontos = db.data.lembretes.filter((l) => l.em <= agora)
    if (prontos.length) {
        db.data.lembretes = db.data.lembretes.filter((l) => l.em > agora)
        for (const l of prontos) {
            if (l.chat.endsWith('@g.us') && !pode(l.chat, 'lembrete')) continue
            avisos.push([l.chat, `⏰ *LEMBRETE* @${l.dono}\n\n${l.texto}`, [jidDe(l.dono)]])
        }
    }
    // parabéns: uma vez por dia, depois das 9h
    const hoje = partesLocais(new Date(agora), FUSO)
    const chave = `${hoje.year}-${hoje.month}-${hoje.day}`
    let mudou = prontos.length > 0
    if (hoje.hour >= 9) {
        for (const [id, g] of Object.entries(db.data.grupos)) {
            if (g.avisado === chave || !pode(id, 'aniversario')) continue
            const festa = Object.entries(g.aniversarios || {}).filter(([, a]) => a.d === hoje.day && a.m === hoje.month)
            if (!festa.length) continue
            g.avisado = chave
            mudou = true
            avisos.push([id, `🎂 *HOJE TEM ANIVERSÁRIO!*\n\n${festa.map(([u]) => `🎉 Parabéns, @${u}!`).join('\n')}`, festa.map(([u]) => jidDe(u))])
        }
    }
    if (mudou) db.salvar()
    return avisos
}

// evento de entrada no grupo (ligado no boot.js)
async function aoEntrar(sock, ev) {
    if (ev?.action !== 'add' || !ev.id) return
    const g = db.data.grupos[ev.id]
    if (!g?.boasVindas || !pode(ev.id, 'boasvindas')) return
    const jids = (ev.participants || []).map((p) => (typeof p === 'string' ? p : p.id)).filter(Boolean).slice(0, 10)
    if (!jids.length) return
    let nomeGrupo = 'grupo'
    try { nomeGrupo = (await sock.groupMetadata(ev.id)).subject || nomeGrupo } catch { /* sem dados do grupo */ }
    const nomes = jids.map((j) => `@${j.split('@')[0].split(':')[0]}`).join(' ')
    let text = (g.mensagem || BOAS_VINDAS).split('{nome}').join(nomes).split('{grupo}').join(nomeGrupo)
    if (g.regras) text += `\n\n📜 *Regras*\n${g.regras}`
    await sock.sendMessage(ev.id, { text, mentions: jids })
}

module.exports = { db, grupo, lembrar, lerDia, varrer, aoEntrar, MAX_POR_PESSOA }
