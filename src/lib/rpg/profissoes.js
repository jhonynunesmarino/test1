// ============================================================
// ⚒️ PROFISSÕES — fabricação (ferreiro/alquimista) e aprimoramento
// ------------------------------------------------------------
// Receitas em src/data/receitas.json. Fabricar valida TUDO antes de consumir:
// nível do personagem e da profissão, moedas e ingredientes. O aprimoramento
// (+1 a +10) dá +8% de atk/def por nível ao item e nunca destrói o equipamento.
// ============================================================
const { RECEITAS, ITENS } = require('./conteudo-rpg')
const P = require('./personagem')
const E = require('./economia')
const { normalizar } = require('../util')

const NIVEL_MAX_PROF = 5
const xpParaProx = (n) => 40 * n

const PROFISSOES = { ferreiro: '⚒️ Ferreiro', alquimista: '⚗️ Alquimista' }

function ganharXpProf(j, prof, xp) {
    const p = j.profissoes[prof]
    p.xp += xp
    let subiu = false
    while (p.nivel < NIVEL_MAX_PROF && p.xp >= xpParaProx(p.nivel)) { p.xp -= xpParaProx(p.nivel); p.nivel++; subiu = true }
    if (p.nivel >= NIVEL_MAX_PROF) p.xp = 0
    return subiu
}

function resolverReceita(texto) {
    const t = normalizar(texto)
    if (!t) return null
    return RECEITAS.find((r) => r.id === t) || RECEITAS.find((r) => normalizar(r.nome) === t) ||
        RECEITAS.find((r) => normalizar(r.nome).includes(t) || r.id.includes(t.replace(/\s+/g, '-'))) || null
}

const receitasDe = (prof) => RECEITAS.filter((r) => !prof || r.profissao === prof)

function fabricar(j, receita, qtd = 1) {
    if (!receita) return { ok: false, erro: 'Receita não encontrada. Veja *receitas*.' }
    if (!Number.isInteger(qtd) || qtd < 1 || qtd > 20) return { ok: false, erro: 'Quantidade inválida (1 a 20).' }
    if (j.combate) return { ok: false, erro: 'Você está em combate!' }
    const it = ITENS[receita.resultado.item]
    if (it.slot && qtd > 1) return { ok: false, erro: 'Equipamentos são fabricados um por vez.' }
    if (j.nivel < receita.nivelMin) return { ok: false, erro: `Requer nível ${receita.nivelMin}.` }
    if (j.profissoes[receita.profissao].nivel < receita.nivelProf) return { ok: false, erro: `Requer ${PROFISSOES[receita.profissao]} nível ${receita.nivelProf} (você é ${j.profissoes[receita.profissao].nivel}).` }
    if (it.classes && !it.classes.includes(j.classe)) return { ok: false, erro: 'Esse item não é para a sua classe.' }
    if (it.slot && (E.qtdDe(j, receita.resultado.item) >= 1 || Object.values(j.equip).includes(receita.resultado.item))) return { ok: false, erro: 'Você já possui esse equipamento.' }
    const custo = receita.moedas * qtd
    if (j.moedas < custo) return { ok: false, erro: `Moedas insuficientes (precisa de ${custo}).` }
    const falta = []
    for (const [id, q] of Object.entries(receita.ingredientes)) if (E.qtdDe(j, id) < q * qtd) falta.push(`${ITENS[id].emoji} ${ITENS[id].nome} (${E.qtdDe(j, id)}/${q * qtd})`)
    if (falta.length) return { ok: false, erro: `Faltam ingredientes: ${falta.join(', ')}.` }
    const total = receita.resultado.qtd * qtd
    if (E.qtdDe(j, receita.resultado.item) + total > E.MAX_STACK) return { ok: false, erro: 'Limite de unidades no inventário.' }
    // tudo validado: consome e entrega de forma síncrona
    E.gastarMoedas(j, custo)
    for (const [id, q] of Object.entries(receita.ingredientes)) E.removerItem(j, id, q * qtd)
    E.addItem(j, receita.resultado.item, total)
    const subiu = ganharXpProf(j, receita.profissao, (10 + receita.nivelProf * 5) * qtd)
    return { ok: true, item: it, qtd: total, custo, subiu, profissao: receita.profissao }
}

// ---------------------------------------------------------------- aprimoramento
const pedraPara = (nivelAtual) => (nivelAtual < 3 ? 'pedra-aprimoramento-p' : nivelAtual < 6 ? 'pedra-aprimoramento-m' : 'pedra-aprimoramento-g')
const custoAprimorar = (it, nivelAtual) => 100 * (nivelAtual + 1) * Math.max(1, Math.ceil((it.nivelMin || 1) / 5))

// alvo: id do item ou nome do slot equipado (arma, armadura...)
function aprimorar(j, texto) {
    if (j.combate) return { ok: false, erro: 'Você está em combate!' }
    const t = normalizar(texto)
    if (!t) return { ok: false, erro: 'Informe o equipamento (ou o slot: arma, armadura, capacete...).' }
    let id = j.equip[t] || null
    if (!id) {
        const donos = [...Object.values(j.equip).filter(Boolean), ...Object.keys(j.inventario)].filter((x) => ITENS[x]?.slot)
        id = E.resolverItem(texto, donos)
    }
    const it = id && ITENS[id]
    if (!it || !it.slot) return { ok: false, erro: 'Equipamento não encontrado (precisa estar equipado ou na mochila).' }
    if (!it.atk && !it.def) return { ok: false, erro: 'Esse item não pode ser aprimorado (sem ataque/defesa).' }
    const nv = j.melhorias[id] || 0
    if (nv >= P.MAX_MELHORIA) return { ok: false, erro: `${it.nome} já está no máximo (+${P.MAX_MELHORIA}).` }
    const pedra = pedraPara(nv), custo = custoAprimorar(it, nv)
    if (E.qtdDe(j, pedra) < 1) return { ok: false, erro: `Precisa de 1x ${ITENS[pedra].emoji} ${ITENS[pedra].nome} (compre na loja → materiais).` }
    if (j.moedas < custo) return { ok: false, erro: `Moedas insuficientes (precisa de ${custo}).` }
    E.gastarMoedas(j, custo)
    E.removerItem(j, pedra, 1)
    j.melhorias[id] = nv + 1
    const s = P.statsDe(j)
    j.vida = Math.min(j.vida, s.maxVida); j.mana = Math.min(j.mana, s.maxMana)
    return { ok: true, item: it, id, nivel: nv + 1, custo, pedra }
}

module.exports = { PROFISSOES, NIVEL_MAX_PROF, xpParaProx, resolverReceita, receitasDe, fabricar, aprimorar, pedraPara, custoAprimorar, ganharXpProf }
