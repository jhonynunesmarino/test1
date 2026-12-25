// ============================================================
// 🧰 UTIL — funções pequenas usadas por vários comandos
// ============================================================

// "5544999999999:12@s.whatsapp.net" → "5544999999999"
const numeroDe = (jid) => String(jid || '').split('@')[0].split(':')[0]

// Só dígitos (para números digitados pelo usuário)
const soDigitos = (t) => String(t || '').replace(/\D/g, '')

// Sorteia um item de uma lista
const sortear = (lista) => lista[Math.floor(Math.random() * lista.length)]

// Embaralha uma cópia da lista (Fisher-Yates)
function embaralhar(lista) {
    const a = [...lista]
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
}

// Remove acentos, símbolos e artigos iniciais → compara respostas de jogos
function normalizar(texto) {
    return String(texto || '')
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/^(o|a|os|as|um|uma)\s+/, '')
}

// Quem foi marcado (@) ou quem teve a mensagem respondida
function alvoDaMensagem(msg) {
    const ci = msg.message?.extendedTextMessage?.contextInfo
    if (ci?.mentionedJid?.length) return ci.mentionedJid[0]
    if (ci?.participant) return ci.participant
    return null
}

// Texto da mensagem respondida (quando o usuário responde a uma mensagem)
function textoCitado(msg) {
    const q = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage
    if (!q) return ''
    return q.conversation || q.extendedTextMessage?.text ||
        q.imageMessage?.caption || q.videoMessage?.caption || ''
}

// "90s", "15m", "2h", "1d" ou "1h30m" → milissegundos (null se inválido)
function parseDuracao(txt) {
    const t = String(txt || '').toLowerCase().trim()
    if (!/^(\d+\s*[smhd])+$/.test(t)) return null
    const mult = { s: 1000, m: 60000, h: 3600000, d: 86400000 }
    let total = 0
    for (const [, n, u] of t.matchAll(/(\d+)\s*([smhd])/g)) total += Number(n) * mult[u]
    return total > 0 ? total : null
}

// 3725000 → "1h 2min 5s"
function formatarDuracao(ms) {
    const s = Math.max(0, Math.round(ms / 1000))
    const d = Math.floor(s / 86400)
    const h = Math.floor((s % 86400) / 3600)
    const m = Math.floor((s % 3600) / 60)
    const seg = s % 60
    return [d && `${d}d`, h && `${h}h`, m && `${m}min`, (seg || !(d || h || m)) && `${seg}s`]
        .filter(Boolean).join(' ')
}

module.exports = {
    numeroDe, soDigitos, sortear, embaralhar, normalizar,
    alvoDaMensagem, textoCitado, parseDuracao, formatarDuracao
}
