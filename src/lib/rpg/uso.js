// ============================================================
// 🧪 USO DE ITENS — poções, pergaminhos e itens especiais
// ------------------------------------------------------------
// Regras puras (sem WhatsApp). Usado por #usar (fora de combate), pelo turno de
// combate (item gasta o turno) e pelo duelo.
// Garantias: valida ANTES de consumir; consome exatamente 1 unidade; nunca passa
// do máximo de vida/mana; item inútil (ex.: poção com tudo cheio) NÃO é gasto.
// ============================================================
const { ITENS, CLASSES, NIVEL_MAX } = require('./conteudo-rpg')
const P = require('./personagem')
const { rng: rngPadrao } = require('../aleatorio')

const economia = () => require('./economia')       // require tardio: economia também chama este módulo
const pets = () => require('./pets')

const F = require('./formulas')
const MAX_BUFFS = 5

// Efeito temporário. Regras anti-abuso:
//  · a mesma poção renova o tempo (não soma);
//  · poções do MESMO grupo (ex.: sorte, crítico, destreza) se substituem — vale a última;
//  · no máximo MAX_BUFFS efeitos ao mesmo tempo (o mais antigo sai);
//  · a soma de todas as fontes é limitada por formulas.CAPS (ver personagem.statsDe).
function aplicarBuff(j, itemId, def, agora = Date.now()) {
    const grupo = def.grupo || null
    j.buffs = P.buffsAtivos(j, agora).filter((b) => b.id !== itemId && !(grupo && b.grupo === grupo))
    const b = { id: itemId, nome: def.nome, grupo, ate: agora + def.min * 60000 }
    for (const k of F.CHAVES) if (def[k]) b[k] = def[k]
    if (def.attrPct) b.attrPct = { ...def.attrPct }
    j.buffs.push(b)
    if (j.buffs.length > MAX_BUFFS) j.buffs.shift()
}

// Quanto de vida/mana o efeito recuperaria agora (sem aplicar)
function ganhoRecuperacao(it, j, s) {
    const e = it.efeito || {}
    const v = (e.vida || 0) + Math.ceil((e.vidaPct || 0) * s.maxVida)
    const m = (e.mana || 0) + Math.ceil((e.manaPct || 0) * s.maxMana)
    return { dv: v ? Math.min(s.maxVida - j.vida, v) : 0, dm: m ? Math.min(s.maxMana - j.mana, m) : 0, quer: { vida: v > 0, mana: m > 0 } }
}

const CAIXAS = {
    comum: [
        { w: 28, item: 'pocao-vida-m', qtd: 2 }, { w: 20, item: 'pocao-mana-m', qtd: 2 }, { w: 24, moedas: [120, 360] },
        { w: 12, item: 'erva-curativa', qtd: 5 }, { w: 6, item: 'flor-mana', qtd: 5 }, { w: 6, item: 'pocao-forca', qtd: 1 }, { w: 4, item: 'pergaminho-fuga', qtd: 1 },
        { w: 4, item: 'pocao-sorte', qtd: 1 }, { w: 4, item: 'pocao-destreza', qtd: 1 }, { w: 4, item: 'pocao-protecao', qtd: 1 }
    ],
    rara: [
        { w: 24, item: 'pocao-vida-g', qtd: 2 }, { w: 16, item: 'pocao-mana-g', qtd: 2 }, { w: 22, moedas: [600, 1700] },
        { w: 14, item: 'pedra-aprimoramento-p', qtd: 2 }, { w: 8, item: 'cristal-bruto', qtd: 2 }, { w: 8, item: 'pocao-regeneracao', qtd: 2 },
        { w: 6, item: 'pergaminho-xp-m', qtd: 1 }, { w: 2, item: 'pedra-aprimoramento-m', qtd: 1 },
        { w: 5, item: 'pocao-fortuna', qtd: 1 }, { w: 4, item: 'elixir-agilidade', qtd: 1 }, { w: 4, item: 'pocao-experiencia', qtd: 1 }, { w: 3, item: 'elixir-precisao-mortal', qtd: 1 }
    ]
}

function abrirCaixa(j, tipo, rng) {
    const tabela = CAIXAS[tipo] || CAIXAS.comum
    const total = tabela.reduce((a, x) => a + x.w, 0)
    let n = rng.int(1, total)
    let sorteado = tabela[0]
    for (const x of tabela) { n -= x.w; if (n <= 0) { sorteado = x; break } }
    if (sorteado.moedas) {
        const q = rng.int(sorteado.moedas[0], sorteado.moedas[1])
        economia().ganharMoedas(j, q)
        return { moedas: q }
    }
    const got = economia().addItem(j, sorteado.item, sorteado.qtd)
    return { item: sorteado.item, qtd: got }
}

// Usa 1 unidade do item `id`. opts: { emCombate, chefe, agora, rng }
function usar(j, id, { emCombate = false, chefe = false, agora = Date.now(), rng = rngPadrao } = {}) {
    const it = ITENS[id]
    if (!it) return { ok: false, erro: 'Esse item não existe.' }
    if (economia().qtdDe(j, id) < 1) return { ok: false, erro: 'Você não tem esse item.' }
    if (it.classes && !it.classes.includes(j.classe)) return { ok: false, erro: 'Esse item não é para a sua classe.' }
    const s = P.statsDe(j, agora)
    const e = it.efeito || {}
    const consumir = () => economia().removerItem(j, id, 1)

    if (it.tipo === 'pocao') {
        const g = ganhoRecuperacao(it, j, s)
        const soBuff = !!e.buff && !g.quer.vida && !g.quer.mana
        if (!soBuff && g.dv === 0 && g.dm === 0) {
            return { ok: false, erro: g.quer.vida && g.quer.mana ? 'Sua vida e mana já estão cheias.' : g.quer.vida ? 'Sua vida já está cheia.' : 'Sua mana já está cheia.' }
        }
        consumir()
        require('./missoes').registrarProgresso(j, 'pocao', 1)
        j.vida += g.dv
        j.mana += g.dm
        if (e.buff) aplicarBuff(j, id, e.buff, agora)
        return { ok: true, item: it, id, vida: g.dv, mana: g.dm, buff: e.buff || null }
    }

    if (it.tipo === 'pergaminho') {
        if (e.fuga) {
            if (!emCombate) return { ok: false, erro: 'Esse pergaminho só funciona em combate.' }
            if (chefe) return { ok: false, erro: 'Não dá para fugir de um chefe com pergaminho!' }
            consumir()
            return { ok: true, item: it, id, fuga: true }
        }
        if (e.buff) { consumir(); aplicarBuff(j, id, e.buff, agora); return { ok: true, item: it, id, buff: e.buff } }
        if (emCombate) return { ok: false, erro: 'Esse item não pode ser usado em combate.' }
        if (e.xp) {
            if (j.nivel >= NIVEL_MAX) return { ok: false, erro: 'Você já está no nível máximo.' }
            consumir()
            return { ok: true, item: it, id, xp: e.xp, subiu: P.ganharXp(j, e.xp) }
        }
        if (e.pontos) { consumir(); j.pontos += e.pontos; return { ok: true, item: it, id, pontos: e.pontos } }
        if (e.resetar) {
            const c = CLASSES[j.classe]
            let gasto = 0
            const base = {}
            for (const k of Object.keys(j.atributos)) {
                base[k] = c.atributos[k] + (c.crescimento[k] || 0) * (j.nivel - 1)
                gasto += Math.max(0, j.atributos[k] - base[k])
            }
            if (gasto <= 0) return { ok: false, erro: 'Você não gastou nenhum ponto de atributo.' }
            consumir()
            for (const k of Object.keys(base)) j.atributos[k] = Math.min(j.atributos[k], base[k])
            j.pontos += gasto
            const s2 = P.statsDe(j, agora)
            j.vida = Math.min(j.vida, s2.maxVida); j.mana = Math.min(j.mana, s2.maxMana)
            return { ok: true, item: it, id, devolvidos: gasto }
        }
    }

    if (it.tipo === 'especial') {
        if (emCombate) return { ok: false, erro: 'Esse item não pode ser usado em combate.' }
        if (e.ovo) {
            const r = pets().chocar(j, e.ovo, { rng, agora, consumirOvo: consumir })
            return r.ok ? { ...r, item: it, id } : r
        }
        if (e.caixa) { consumir(); return { ok: true, item: it, id, caixa: abrirCaixa(j, e.caixa, rng) } }
    }
    return { ok: false, erro: 'Esse item não pode ser usado.' }
}

// Linha de texto com o resultado de usar(): usada por comandos e pelo combate
function textoUso(r, ITEM_NOME = (i) => i.nome) {
    const it = r.item
    const nome = `${it.emoji} *${ITEM_NOME(it)}*`
    if (r.fuga) return `${nome}: você some numa nuvem de fumaça e escapa!`
    if (r.xp) return `${nome}: +${r.xp} XP${r.subiu ? ' 🎉 *Subiu de nível!*' : ''}`
    if (r.pontos) return `${nome}: +${r.pontos} ponto(s) de atributo livre!`
    if (r.devolvidos) return `${nome}: ${r.devolvidos} ponto(s) de atributo devolvidos. Use *distribuir*.`
    if (r.pet) return `${nome}: o ovo chocou! ${r.pet.emoji} *${r.pet.nome}* ${r.repetido ? `(já tinha — virou ${r.racoes} rações)` : 'é seu novo pet!'}`
    if (r.caixa) return `${nome}: ${r.caixa.moedas ? `💰 ${r.caixa.moedas} moedas` : `${ITENS[r.caixa.item].emoji} ${ITENS[r.caixa.item].nome} x${r.caixa.qtd}`}`
    const partes = []
    if (r.vida) partes.push(`+${r.vida} ❤️`)
    if (r.mana) partes.push(`+${r.mana} 💧`)
    if (r.buff) partes.push(`✨ ${r.buff.nome} (${r.buff.min} min)`)
    return `${nome} (${partes.join(' ') || 'usado'})`
}

module.exports = { usar, aplicarBuff, abrirCaixa, ganhoRecuperacao, textoUso, MAX_BUFFS }
