// Base dos comandos extras: cada comando é [nome, descrição, exemplo, função(texto, ctx)].
// Exemplo vazio = o comando não precisa de texto. Também vale responder a uma mensagem.
const { textoCitado } = require('../../lib/util')

class Erro extends Error {}
const falha = (m) => { throw new Erro(m) }

const fmt = (n, casas = 4) => {
    if (!Number.isFinite(n)) falha('O resultado não é um número válido.')
    return n.toLocaleString('pt-BR', { maximumFractionDigits: casas })
}
const dinheiro = (n) => { if (!Number.isFinite(n)) falha('Valor inválido.'); return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }
// "1.234,5" ou "1234.5" → número
const num = (t) => {
    let s = String(t ?? '').trim().replace(/^R\$/i, '').replace(/%$/, '')
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
    const n = s === '' ? NaN : Number(s)
    return Number.isFinite(n) ? n : falha(`Número inválido: "${String(t).slice(0, 30)}"`)
}
// lista de números separados por espaço ou ";" (vírgula é decimal)
const nums = (s, min = 1) => {
    const l = s.split(/[\s;]+/).filter(Boolean).map(num)
    return l.length >= min ? l : falha(`Informe pelo menos ${min} número(s).`)
}
const inteiro = (n, min, max) => Number.isInteger(n) && n >= min && n <= max ? n : falha(`Use um número inteiro de ${min} a ${max}.`)
// opções separadas por | ; , ou quebra de linha
const itens = (s, min = 1) => {
    const sep = s.includes('|') ? '|' : s.includes('\n') ? '\n' : s.includes(';') ? ';' : s.includes(',') ? ',' : /\s+/
    const l = s.split(sep).map((x) => x.trim()).filter(Boolean)
    return l.length >= min ? l : falha(`Informe pelo menos ${min} itens (separe com vírgula).`)
}
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1))
const um = (l) => l[rnd(0, l.length - 1)]
const mistura = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]] } return a }

function criar(categoria, defs) {
    return defs.map(([name, description, exemplo, fn, travas = {}]) => ({
        name, description, exemplo, categoria, ...travas,
        run: async (sock, msg, ctx) => {
            const corpo = ctx.body.slice(ctx.prefix.length).trim().replace(/^\S+\s*/, '')
            const texto = (corpo || (exemplo ? textoCitado(msg) : '')).slice(0, 3000)
            const uso = `ℹ️ *${ctx.prefix}${name}* — ${description}${exemplo ? `\nExemplo: ${ctx.prefix}${name} ${exemplo}` : ''}`
            if (exemplo && !texto && !travas.opcional) return ctx.reply(uso)
            try {
                const r = await fn(texto, ctx, { sock, msg })
                if (r) await ctx.reply(String(r).slice(0, 3800))
            } catch (e) {
                if (!(e instanceof Erro) && !(e instanceof RangeError)) throw e
                await ctx.reply(`❌ ${e instanceof Erro ? e.message : 'Valor fora do limite.'}\n${uso}`)
            }
        }
    }))
}

module.exports = { criar, falha, fmt, dinheiro, num, nums, inteiro, itens, rnd, um, mistura }
