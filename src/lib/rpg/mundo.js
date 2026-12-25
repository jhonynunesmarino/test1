// ============================================================
// 🗺️ MUNDO — áreas, caça, chefes, masmorras e exploração
// ------------------------------------------------------------
// Regras puras: escolhem o monstro/evento e iniciam o combate (combate.js).
// Cooldowns são gravados no ato de iniciar (não dá para "furar" repetindo).
// ============================================================
const { AREAS, MONSTROS, MASMORRAS, EVENTOS, ITENS } = require('./conteudo-rpg')
const { statsDe, ganharXp, faltaPara, iniciarCooldown } = require('./personagem')
const combate = require('./combate')
const economia = require('./economia')
const missoes = require('./missoes')
const { rng: rngPadrao } = require('../aleatorio')
const { normalizar } = require('../util')

const MIN = 60 * 1000
const COOLDOWN_CHEFE = 60 * MIN
const COOLDOWN_EXPLORAR = 5 * MIN

const areasLiberadas = (j) => Object.keys(AREAS).filter((id) => j.nivel >= AREAS[id].nivelMin)
const areaPadrao = (j) => areasLiberadas(j).sort((a, b) => AREAS[b].nivelMin - AREAS[a].nivelMin)[0]

// Área por id/nome. Sem texto: a mais avançada liberada. Retorna {ok, id} ou {ok:false, erro}
function resolverArea(j, texto) {
    const t = normalizar(texto)
    if (!t) return { ok: true, id: areaPadrao(j) }
    const id = Object.keys(AREAS).find((a) => a === t || normalizar(AREAS[a].nome).includes(t))
    if (!id) return { ok: false, erro: 'Área desconhecida. Veja a lista com *areas*.' }
    if (j.nivel < AREAS[id].nivelMin) return { ok: false, erro: `Você precisa do nível ${AREAS[id].nivelMin} para entrar em ${AREAS[id].nome}.` }
    return { ok: true, id }
}

// Monstro comum da área: dá preferência aos que não estão muito acima do nível do jogador
function sortearMonstro(areaId, j, rng = rngPadrao) {
    const todos = Object.keys(MONSTROS).filter((id) => MONSTROS[id].area === areaId && !MONSTROS[id].chefe)
    const adequados = todos.filter((id) => MONSTROS[id].nivel <= j.nivel + 3)
    const lista = adequados.length ? adequados : todos.sort((a, b) => MONSTROS[a].nivel - MONSTROS[b].nivel).slice(0, 1)
    return rng.pick(lista)
}

const emAtividade = (j) => (j.combate ? 'Você está em combate! Use *atacar*, *habilidade*, *usar* ou *fugir*.' : null)

function cacar(j, areaTexto, { rng = rngPadrao } = {}) {
    const bloqueio = emAtividade(j)
    if (bloqueio) return { ok: false, erro: bloqueio }
    const a = resolverArea(j, areaTexto)
    if (!a.ok) return a
    const r = combate.iniciar(j, sortearMonstro(a.id, j, rng), { tipo: 'cacada', area: a.id })
    return r.ok ? { ...r, area: a.id } : r
}

function chefe(j, areaTexto, { agora = Date.now() } = {}) {
    const bloqueio = emAtividade(j)
    if (bloqueio) return { ok: false, erro: bloqueio }
    const a = resolverArea(j, areaTexto)
    if (!a.ok) return a
    const falta = faltaPara(j, 'chefe', agora)
    if (falta) return { ok: false, falta }
    const r = combate.iniciar(j, AREAS[a.id].chefe, { tipo: 'chefe', area: a.id })
    if (r.ok) iniciarCooldown(j, 'chefe', COOLDOWN_CHEFE, agora)
    return r.ok ? { ...r, area: a.id } : r
}

// ---------------------------------------------------------------- masmorras
function resolverMasmorra(j, texto) {
    const t = normalizar(texto)
    const id = Object.keys(MASMORRAS).find((m) => m === t || normalizar(MASMORRAS[m].nome).includes(t))
    return t && id ? id : null
}

function entrarMasmorra(j, id, { agora = Date.now() } = {}) {
    const bloqueio = emAtividade(j)
    if (bloqueio) return { ok: false, erro: bloqueio }
    const m = MASMORRAS[id]
    if (!m) return { ok: false, erro: 'Masmorra desconhecida.' }
    if (j.nivel < m.nivelMin) return { ok: false, erro: `Requer nível ${m.nivelMin}.` }
    const falta = faltaPara(j, `masmorra:${id}`, agora)
    if (falta) return { ok: false, falta }
    const r = combate.iniciar(j, m.andares[0], { tipo: 'masmorra', masmorra: { id, andar: 0 } })
    if (r.ok) iniciarCooldown(j, `masmorra:${id}`, m.cooldownMin * MIN, agora)
    return r
}

// ---------------------------------------------------------------- exploração
function sortearEvento(rng) {
    const lista = EVENTOS.exploracao
    const total = lista.reduce((s, e) => s + e.peso, 0)
    let n = rng.int(1, total)
    for (const e of lista) { n -= e.peso; if (n <= 0) return e }
    return lista[0]
}

function explorar(j, areaTexto, { rng = rngPadrao, agora = Date.now() } = {}) {
    const bloqueio = emAtividade(j)
    if (bloqueio) return { ok: false, erro: bloqueio }
    const a = resolverArea(j, areaTexto)
    if (!a.ok) return a
    const falta = faltaPara(j, 'explorar', agora)
    if (falta) return { ok: false, falta }
    iniciarCooldown(j, 'explorar', COOLDOWN_EXPLORAR, agora)     // grava antes de resolver
    missoes.registrarProgresso(j, 'explorar', 1)

    const ev = sortearEvento(rng)
    const dia = missoes.eventoDoDia(agora)
    const s = statsDe(j)
    const base = { ok: true, evento: ev, area: a.id }

    switch (ev.tipo) {
        case 'moedas': {
            const q = Math.round((rng.int(ev.min, ev.max) + j.nivel * 3) * dia.moedas)
            economia.ganharMoedas(j, q)
            return { ...base, moedas: q }
        }
        case 'item': {
            const id = rng.pick(ev.itens)
            economia.addItem(j, id, 1)
            return { ...base, item: id }
        }
        case 'cura': {
            const cura = Math.min(s.maxVida - j.vida, Math.round(s.maxVida * ev.pct))
            j.vida += cura
            return { ...base, cura }
        }
        case 'xp': {
            const xp = Math.round((rng.int(ev.min, ev.max) + j.nivel * 2) * dia.xp)
            return { ...base, xp, subiu: ganharXp(j, xp) }
        }
        case 'dano': {
            const dano = Math.min(j.vida - 1, Math.max(1, Math.round(s.maxVida * ev.pct)))   // armadilha nunca mata
            j.vida -= dano
            return { ...base, dano }
        }
        case 'combate': {
            const r = combate.iniciar(j, sortearMonstro(a.id, j, rng), { tipo: 'cacada', area: a.id })
            return { ...base, combate: r.ok ? r.monstro : null }
        }
        default:
            return base
    }
}

module.exports = {
    COOLDOWN_CHEFE, COOLDOWN_EXPLORAR,
    areasLiberadas, areaPadrao, resolverArea, sortearMonstro, cacar, chefe,
    resolverMasmorra, entrarMasmorra, explorar
}
