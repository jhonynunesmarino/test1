// ============================================================
// ✏️ CONSULTA — entende melhor o que foi perguntado
//   termosChave : "quem foi Santos Dumont?" → "Santos Dumont"
//   calcular    : "quanto é 25% de 80" → 20 (sem eval)
//   relevancia  : põe no topo os resultados que têm as palavras pedidas
// ============================================================
const semAcento = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

const PERGUNTA = /^\s*(?:(?:me\s+)?(?:diga|fala|fale|explica|explique)\s+)?(?:o\s+que\s+(?:é|e|são|sao|significa)|quem\s+(?:é|e|foi|são|sao|eram|era)|onde\s+(?:fica|é|e|está)|qual\s+(?:é|e)?\s*(?:o\s+)?significado\s+de|significado\s+(?:de|da|do)|defini[cç][aã]o\s+(?:de|da|do)|hist[oó]ria\s+(?:de|da|do)|como\s+(?:é|e)|qual\s+(?:é|e))(?=\s)\s*/i

function termosChave(consulta) {
    const t = String(consulta || '').replace(/[?!.]+\s*$/, '').replace(PERGUNTA, '').replace(/^(?:o|a|os|as|um|uma)\s+/i, '').trim()
    return t.length >= 2 ? t : String(consulta || '').trim()
}

const VAZIAS = new Set(['de', 'da', 'do', 'das', 'dos', 'em', 'no', 'na', 'um', 'uma', 'para', 'por', 'com', 'que', 'sobre'])
const palavras = (t) => semAcento(t).split(/[^a-z0-9]+/).filter((p) => p.length > 1 && !VAZIAS.has(p))

// Ordena por pontos sem embaralhar quem empata (mantém a mistura das fontes)
function relevancia(itens, consulta) {
    const termos = palavras(termosChave(consulta))
    if (!termos.length) return itens
    const nota = (r) => {
        const titulo = new Set(palavras(r.titulo)), resumo = new Set(palavras(r.resumo))
        let n = termos.reduce((s, p) => s + (titulo.has(p) ? 3 : 0) + (resumo.has(p) ? 1 : 0), 0)
        if (r.fonte === 'Wikipédia' && termos.every((p) => titulo.has(p))) n += 4
        return n
    }
    return itens.map((r, i) => [r, nota(r), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map((x) => x[0])
}

// tira rastreadores do endereço (deixa o link menor e mais limpo)
function limparUrl(url) {
    try {
        const u = new URL(url)
        let mudou = false
        for (const k of [...u.searchParams.keys()]) if (/^(utm_\w+|fbclid|gclid|msclkid|igshid)$/i.test(k)) { u.searchParams.delete(k); mudou = true }
        return mudou ? u.toString() : url
    } catch { return url }
}

// ------------------------------------------------------------ calculadora
// Analisador próprio (+ - * / ^ % parênteses). Nada é executado como código.
function calcular(expressao) {
    let t = semAcento(expressao)
        .replace(/^\s*(quanto (e|da|vale)|calcule?|calcular)\s+/, '')
        .replace(/[?=]+\s*$/, '')
        .replace(/(\d+(?:[.,]\d+)?)\s*%\s*de\s+/g, '($1/100)*')
        .replace(/\bvezes\b/g, '*').replace(/\bmais\b/g, '+').replace(/\bmenos\b/g, '-').replace(/\bdividido por\b/g, '/')
        .replace(/(\d)\s*x\s*(?=[\d(])/g, '$1*').replace(/×/g, '*').replace(/÷/g, '/')
        .replace(/(\d)\.(?=\d{3}(\D|$))/g, '$1')    // 1.000 = mil
        .replace(/,/g, '.').replace(/\s+/g, '')
    // precisa ter pelo menos uma conta de verdade
    if (!t || t.length > 100 || !/^[\d.+\-*/^%()]+$/.test(t) || !/\d\)?[+\-*/^%]/.test(t)) return null
    let i = 0, fundo = 0
    const soma = () => {
        let v = produto()
        while (t[i] === '+' || t[i] === '-') v = t[i++] === '+' ? v + produto() : v - produto()
        return v
    }
    const produto = () => {
        let v = sinal()
        while (t[i] === '*' || t[i] === '/' || t[i] === '%') {
            const op = t[i++], o = sinal()
            v = op === '*' ? v * o : op === '/' ? v / o : v % o
        }
        return v
    }
    const sinal = () => {
        if (++fundo > 60) throw new Error('profundo demais')
        try {
            if (t[i] === '-') { i++; return -sinal() }
            if (t[i] === '+') { i++; return sinal() }
            const base = atomo()
            if (t[i] === '^') { i++; return base ** sinal() }
            return base
        } finally { fundo-- }
    }
    const atomo = () => {
        if (t[i] === '(') {
            i++
            const v = soma()
            if (t[i++] !== ')') throw new Error('parêntese')
            return v
        }
        const m = /^\d+(\.\d+)?/.exec(t.slice(i))
        if (!m) throw new Error('número')
        i += m[0].length
        return Number(m[0])
    }
    try {
        const v = soma()
        if (i !== t.length || !Number.isFinite(v)) return null
        return Number(v.toPrecision(12))
    } catch { return null }
}
const numeroBR = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 8 })

module.exports = { termosChave, relevancia, limparUrl, calcular, numeroBR }
