// ============================================================
// 🔢 OPÇÕES NUMERADAS — fallback quando o WhatsApp não mostra botões
// ------------------------------------------------------------
// Se uma mensagem com botões falha (ou o aparelho não renderiza), o bot manda
// o texto numerado ("1. Atacar") e registra aqui: responder "1" executa a opção.
// Valem 10 minutos, por chat + jogador, e só se o jogador não estiver numa
// partida de minijogo (onde números são jogadas).
// ============================================================
const TTL_MS = 10 * 60 * 1000
const MAX_ENTRADAS = 500
const mapa = new Map()

const chave = (chat, dono) => `${chat}|${dono || '*'}`

function registrar(chat, dono, opcoes, agora = Date.now(), ttl = TTL_MS) {
    const lista = {}
    opcoes.slice(0, 10).forEach((o, i) => { lista[String(i + 1)] = o })
    mapa.set(chave(chat, dono), { ate: agora + ttl, lista })
    if (mapa.size > MAX_ENTRADAS) for (const [k, v] of mapa) if (v.ate < agora) mapa.delete(k)
}

// Devolve o comando ("#atacar") escolhido pelo número, ou null. Não consome: o jogador pode repetir.
function resolver(chat, dono, numero, agora = Date.now()) {
    for (const k of [chave(chat, dono), chave(chat, null)]) {
        const e = mapa.get(k)
        if (!e) continue
        if (e.ate < agora) { mapa.delete(k); continue }
        if (e.lista[String(numero)]) return e.lista[String(numero)]
    }
    return null
}

const _limpar = () => mapa.clear()
module.exports = { registrar, resolver, _limpar }
