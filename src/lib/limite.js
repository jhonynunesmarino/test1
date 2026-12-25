// ============================================================
// 🚧 LIMITE — anti-flood por usuário/ação (em memória)
// ------------------------------------------------------------
// limitar("5511...:dado", 1500) → true se pode executar agora (e já
// marca o instante), false se o usuário repetiu rápido demais.
// A checagem+marcação é síncrona, então dois comandos simultâneos
// do mesmo usuário nunca passam juntos.
// ============================================================
const ultimo = new Map()
const MAX_CHAVES = 5000

function limitar(chave, ms, agora = Date.now()) {
    const t = ultimo.get(chave) || 0
    if (agora - t < ms) return false
    ultimo.set(chave, agora)
    // limpeza simples para não crescer sem limite no Termux
    if (ultimo.size > MAX_CHAVES) {
        for (const [k, v] of ultimo) if (agora - v > 60000) ultimo.delete(k)
    }
    return true
}

function _limpar() { ultimo.clear() }

module.exports = { limitar, _limpar }
