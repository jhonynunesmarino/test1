// ============================================================
// 🔘 BOTÕES INTERATIVOS — envio resiliente
// ------------------------------------------------------------
// Tipos de botão aceitos em `buttons` (máx. 3 por mensagem):
//   { text, id }                                   → resposta rápida (o id vira um comando: "ficha" = #ficha)
//   { text, secoes: [{ titulo, linhas: [{ titulo, descricao, id }] }] }
//                                                  → lista de seleção (até 10 linhas no total)
// Os ids NÃO guardam estado no servidor: são comandos completos ("#usar pocao-vida-p").
// Por isso nunca "expiram" nem ficam presos: qualquer clique, a qualquer momento,
// executa o comando correto contra o estado ATUAL do jogador.
//
// Cadeia de tentativas (cada etapa só roda se a anterior falhar):
//   1) mensagem com botões (citando a mensagem original, se for citável)
//   2) a mesma SEM citação  ← causa clássica de "botão funciona uma vez e depois some":
//      citar uma resposta de botão (interactiveResponseMessage) faz o envio falhar
//   3) só com os botões de resposta rápida (sem listas)
//   4) texto numerado; responder o número executa a opção (src/lib/opcoes.js)
// ============================================================
const config = require('../../configurações/configurações.json')
const opcoes = require('../lib/opcoes')

const TIPOS_RESPOSTA = ['interactiveResponseMessage', 'buttonsResponseMessage', 'templateButtonReplyMessage', 'listResponseMessage']

// Só é seguro citar mensagens "normais": citar a resposta de um botão quebra o envio
function citavel(msg) {
    if (!msg || !msg.message) return false
    return !TIPOS_RESPOSTA.some((t) => msg.message[t])
}

const cortar = (t, n) => { t = String(t || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t }

function normalizarId(id) {
    const texto = String(id || '').trim()
    if (!texto) return ''
    return texto.startsWith(config.prefix) ? texto : `${config.prefix}${texto}`
}

function criarBotoes(items = []) {
    return items.filter(Boolean).slice(0, 3).map((item) => {
        if (item.secoes) {
            let restante = 10
            const sections = item.secoes.map((s) => {
                const rows = (s.linhas || []).slice(0, restante).map((l) => ({
                    header: '', title: cortar(l.titulo, 24), description: cortar(l.descricao, 72), id: normalizarId(l.id)
                }))
                restante -= rows.length
                return { title: cortar(s.titulo, 24), rows }
            }).filter((s) => s.rows.length)
            return { text: cortar(item.text, 20), sections }
        }
        return { text: cortar(item.text, 20), id: normalizarId(item.id) }
    })
}

// Achata os botões em [{rotulo, comando}] para o texto numerado
function listaDeOpcoes(botoes) {
    const out = []
    for (const b of botoes) {
        if (b.sections) for (const s of b.sections) for (const r of s.rows) out.push({ rotulo: r.title, comando: r.id })
        else out.push({ rotulo: b.text, comando: b.id })
    }
    return out.slice(0, 10)
}

async function enviarBotoes(sock, jid, { text, footer, buttons, quoted, dono, ...rest }) {
    const botoes = criarBotoes(buttons)
    const base = { footer: String(footer || config.NomeDoBot || 'Bot'), ...rest }
    const montar = (bts) => {
        const payload = { ...base, buttons: bts }
        if (payload.image || payload.video || payload.document) payload.caption = payload.caption || String(text || '')
        else payload.text = String(text || '')
        return payload
    }
    const q = citavel(quoted) ? quoted : undefined
    const tentativas = [
        () => sock.sendMessage(jid, montar(botoes), q ? { quoted: q } : {}),
        ...(q ? [() => sock.sendMessage(jid, montar(botoes), {})] : []),
        ...(botoes.some((b) => b.sections) ? [() => sock.sendMessage(jid, montar(botoes.filter((b) => !b.sections && b.id)), {})] : [])
    ]
    let ultimoErro
    for (const t of tentativas) {
        try { return await t() } catch (erro) { ultimoErro = erro }
    }
    console.log(`⚠️ Falha no botão, usando texto numerado: ${ultimoErro && ultimoErro.message}`)
    const ops = listaDeOpcoes(botoes)
    opcoes.registrar(jid, dono, ops.map((o) => o.comando))
    const fallback = [text || '', '', ...ops.map((o, i) => `${i + 1}. ${o.rotulo} → ${o.comando}`), '', '_Responda com o número da opção._'].join('\n')
    return sock.sendMessage(jid, { text: fallback }, q ? { quoted: q } : {})
}

module.exports = { enviarBotoes, criarBotoes, citavel, normalizarId, TIPOS_RESPOSTA }
