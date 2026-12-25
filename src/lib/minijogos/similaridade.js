// ============================================================
// 🔎 SIMILARIDADE — "você quis dizer...?" (reconstruído)
// ------------------------------------------------------------
// similaridade(opcoes, digitado) → { nome, porcentagem }
// Usa o coeficiente de Dice sobre bigramas: leve e bom para erros de digitação.
// ============================================================
const bigramas = (s) => {
    const t = String(s).toLowerCase()
    if (t.length < 2) return [t]
    const out = []
    for (let i = 0; i < t.length - 1; i++) out.push(t.slice(i, i + 2))
    return out
}

function dice(a, b) {
    if (a === b) return 1
    const A = bigramas(a), B = bigramas(b)
    const cont = new Map()
    for (const x of A) cont.set(x, (cont.get(x) || 0) + 1)
    let inter = 0
    for (const x of B) {
        const n = cont.get(x)
        if (n) { inter++; cont.set(x, n - 1) }
    }
    return (2 * inter) / (A.length + B.length)
}

module.exports = function similaridade(opcoes, digitado) {
    let melhor = { nome: '', porcentagem: 0 }
    for (const o of opcoes) {
        const p = dice(o, String(digitado || '')) * 100
        if (p > melhor.porcentagem) melhor = { nome: o, porcentagem: p }
    }
    return melhor
}
