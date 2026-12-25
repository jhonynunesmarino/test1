// ============================================================
// 🐾 PETS — chocar ovos, ativar e evoluir (regras puras)
// ------------------------------------------------------------
// Pet ativo dá bônus passivos que crescem com o nível (máx. 10), calculados em
// personagem.statsDe(). Evoluir custa rações (nível atual = nº de rações).
// ============================================================
const { PETS } = require('./conteudo-rpg')
const P = require('./personagem')
const { normalizar } = require('../util')
const { rng: rngPadrao } = require('../aleatorio')
const economia = () => require('./economia')

function resolverPet(j, texto, soDoJogador = true) {
    const t = normalizar(texto).replace(/\s+/g, '-')
    if (!t) return null        // ''.includes('') é true: sem isto o primeiro pet era escolhido
    const ids = Object.keys(soDoJogador ? j.pets : PETS)
    return ids.find((id) => id === t || normalizar(PETS[id].nome).replace(/\s+/g, '-').includes(t)) || null
}

function chocar(j, raridade, { rng = rngPadrao, consumirOvo } = {}) {
    const candidatos = Object.keys(PETS).filter((id) => PETS[id].raridade === raridade)
    if (!candidatos.length) return { ok: false, erro: 'Ovo inválido.' }
    consumirOvo && consumirOvo()
    const id = rng.pick(candidatos)
    if (j.pets[id]) {
        const racoes = 3
        economia().addItem(j, 'racao-pet', racoes)
        return { ok: true, pet: PETS[id], petId: id, repetido: true, racoes }
    }
    j.pets[id] = { nivel: 1 }
    if (!j.petAtivo) j.petAtivo = id
    return { ok: true, pet: PETS[id], petId: id, repetido: false }
}

function ativar(j, id) {
    if (!j.pets[id]) return { ok: false, erro: 'Você não tem esse pet.' }
    j.petAtivo = id
    const s = P.statsDe(j)
    j.vida = Math.min(j.vida, s.maxVida); j.mana = Math.min(j.mana, s.maxMana)
    return { ok: true, pet: PETS[id] }
}

function guardar(j) {
    if (!j.petAtivo) return { ok: false, erro: 'Nenhum pet ativo.' }
    const antigo = PETS[j.petAtivo]
    j.petAtivo = null
    const s = P.statsDe(j)
    j.vida = Math.min(j.vida, s.maxVida); j.mana = Math.min(j.mana, s.maxMana)
    return { ok: true, pet: antigo }
}

function alimentar(j, id) {
    const pet = j.pets[id]
    if (!pet) return { ok: false, erro: 'Você não tem esse pet.' }
    if (pet.nivel >= P.NIVEL_MAX_PET) return { ok: false, erro: 'Esse pet já está no nível máximo.' }
    const custo = pet.nivel
    if (economia().qtdDe(j, 'racao-pet') < custo) return { ok: false, erro: `Evoluir para o nível ${pet.nivel + 1} custa ${custo} ração(ões) de pet.` }
    economia().removerItem(j, 'racao-pet', custo)
    pet.nivel++
    return { ok: true, pet: PETS[id], nivel: pet.nivel, custo }
}

const bonusTexto = (id, nivel) => Object.entries(PETS[id].bonus).map(([k, v]) => {
    const rot = { atk: '⚔️', def: '🛡️', vida: '❤️', mana: '💧', crit: '🎯', esquiva: '💨' }[k]
    return k === 'crit' || k === 'esquiva' ? `${rot}+${(v * nivel * 100).toFixed(1)}%` : `${rot}+${Math.round(v * nivel)}`
}).join(' ')

module.exports = { resolverPet, chocar, ativar, guardar, alimentar, bonusTexto }
