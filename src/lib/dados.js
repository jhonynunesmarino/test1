// ============================================================
// 🎲 DADOS — regras puras de lançamento (sem WhatsApp)
// ------------------------------------------------------------
// Aceita "2d6", "d20", "1d20+5", "3d8-2", "1 d 10000" e "100 de 10000000000".
// Praticamente sem limite: os tetos abaixo existem só para o celular não travar.
// Números grandes demais para o JavaScript usam BigInt. O usuário só escolhe a
// NOTAÇÃO; o resultado vem sempre do sorteio seguro (crypto).
// ============================================================
const crypto = require('crypto')
const { rng: rngPadrao } = require('./aleatorio')

const LIMITES = { maxDados: 100_000, maxDigitos: 100, minLados: 2 }
const MAX_LISTADOS = 100          // acima disso a resposta mostra só o resumo
const MAX_RNG = 2 ** 47           // limite do sorteio com números comuns

// devolve Number quando cabe com exatidão, senão BigInt
const compacto = (b) => (b <= BigInt(Number.MAX_SAFE_INTEGER) && b >= -BigInt(Number.MAX_SAFE_INTEGER) ? Number(b) : b)

// Lados aceitos pelos atalhos #d4, #d6...
const ATALHOS = [4, 6, 8, 10, 12, 20, 100]

// Retorna { ok, qtd, lados, mod } ou { ok:false, erro }
function interpretar(texto) {
    const bruto = String(texto || '').toLowerCase().slice(0, 500)
    const t = bruto.replace(/(\d)\s+de\s+(\d)/, '$1d$2').replace(/\s+/g, '')
    if (!t) return { ok: false, erro: 'Informe a rolagem. Exemplo: 2d6 ou 1d20+5.' }
    const m = /^(\d*)d(\d+)((?:[+-]\d+)*)$/.exec(t)
    if (!m) return { ok: false, erro: 'Formato inválido. Use algo como 2d6, d20, 100 de 1000 ou 1d20+5.' }

    const modificadores = m[3].match(/[+-]\d+/g) || []
    if ([m[2], ...modificadores].some((n) => n.length > LIMITES.maxDigitos + 1) || modificadores.length > 10) return { ok: false, erro: `Número grande demais (máximo ${LIMITES.maxDigitos} dígitos).` }
    const qtd = m[1] === '' ? 1 : Number(m[1])
    const lados = BigInt(m[2])
    const mod = modificadores.reduce((a, p) => a + (p[0] === '-' ? -BigInt(p.slice(1)) : BigInt(p.slice(1))), 0n)

    if (qtd < 1 || qtd > LIMITES.maxDados) return { ok: false, erro: `Use de 1 a ${LIMITES.maxDados.toLocaleString('pt-BR')} dados por vez (mais que isso travaria o bot).` }
    if (lados < BigInt(LIMITES.minLados)) return { ok: false, erro: `Os dados precisam de pelo menos ${LIMITES.minLados} lados.` }
    return { ok: true, qtd, lados: compacto(lados), mod: compacto(mod) }
}

// sorteio uniforme de 1 até um número enorme (descarta o que passar do limite, sem viés)
function sortearGrande(lados) {
    const n = BigInt(lados)
    const bits = (n - 1n).toString(2).length
    const bytes = Math.ceil(bits / 8)
    for (;;) {
        const x = BigInt('0x' + crypto.randomBytes(bytes).toString('hex')) >> BigInt(bytes * 8 - bits)
        if (x < n) return compacto(x + 1n)
    }
}

// Executa a rolagem já validada
function rolar({ qtd, lados, mod = 0 }, rng = rngPadrao) {
    const sortear = typeof lados === 'bigint' || lados > MAX_RNG ? () => sortearGrande(lados) : () => rng.int(1, lados)
    const resultados = []
    for (let i = 0; i < qtd; i++) resultados.push(sortear())
    // soma exata mesmo quando passa do limite dos números comuns
    const exata = typeof lados === 'bigint' || qtd * Number(lados) > Number.MAX_SAFE_INTEGER
    const soma = exata ? compacto(resultados.reduce((a, b) => a + BigInt(b), 0n)) : resultados.reduce((a, b) => a + b, 0)
    const total = typeof soma === 'number' && typeof mod === 'number' && Number.isSafeInteger(soma + mod) ? soma + mod : compacto(BigInt(soma) + BigInt(mod))
    return { qtd, lados, mod, resultados, soma, total }
}

const notacao = (r) => `${r.qtd}d${r.lados}${r.mod > 0 ? '+' + r.mod : r.mod < 0 ? String(r.mod) : ''}`

// Texto da resposta: quem lançou, dados, resultado individual, modificador, final
function formatar(quem, r) {
    const lista = r.resultados.length <= MAX_LISTADOS ? r.resultados.map((x) => `[${x}]`).join(' ') : ''
    let dados = `🔢 Dados: ${lista}`
    if (!lista || lista.length > 1500) {
        const maior = r.resultados.reduce((a, b) => (b > a ? b : a)), menor = r.resultados.reduce((a, b) => (b < a ? b : a))
        dados = `🔢 ${r.qtd.toLocaleString('pt-BR')} dados (resumo)\n⬆️ Maior: ${maior}\n⬇️ Menor: ${menor}`
    }
    const linhas = [`🎲 *${quem}* lançou *${notacao(r)}*`, dados]
    if (r.qtd > 1) linhas.push(`➕ Soma: ${r.soma}`)
    if (r.mod) linhas.push(`🔧 Modificador: ${r.mod > 0 ? '+' : ''}${r.mod}`)
    linhas.push(`✨ Resultado final: *${r.total}*`)
    if (r.qtd === 1 && r.lados === 20) {
        if (r.resultados[0] === 20) linhas.push('🔥 *CRÍTICO!* (20 natural)')
        if (r.resultados[0] === 1) linhas.push('💀 *Falha crítica!* (1 natural)')
    }
    return linhas.join('\n')
}

function moeda(rng = rngPadrao) {
    return rng.int(0, 1) === 0 ? 'cara' : 'coroa'
}

// "pizza, sushi | lanche" → ['pizza','sushi','lanche']. Sem separador, quebra por espaço.
function interpretarOpcoes(texto, { max = 50, tamanho = 60 } = {}) {
    const t = String(texto || '').trim()
    if (!t) return { ok: true, opcoes: [] }
    const partes = /[,;|\n]/.test(t) ? t.split(/[,;|\n]/) : t.split(/\s+/)
    const opcoes = partes.map((p) => p.trim()).filter(Boolean)
    if (opcoes.length > max) return { ok: false, erro: `Use no máximo ${max} opções.` }
    if (opcoes.some((o) => o.length > tamanho)) return { ok: false, erro: `Cada opção pode ter até ${tamanho} caracteres.` }
    return { ok: true, opcoes }
}

module.exports = { LIMITES, ATALHOS, interpretar, rolar, formatar, notacao, moeda, interpretarOpcoes }
