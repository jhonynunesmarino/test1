// ============================================================
// ⚔️ COMBATE POR TURNOS (PvE) — regras puras
// ------------------------------------------------------------
// O estado do combate fica em `j.combate` (vai para o disco com o jogador):
// se o bot reiniciar no meio da luta, ela continua de onde parou.
//
// Um turno: (1) jogador age → (2) se o monstro morreu, vitória →
// (3) o monstro ataca → (4) se o jogador morreu, derrota.
//
// Integridade:
//  • a vitória/derrota LIMPA j.combate ANTES de pagar prêmios → impossível
//    receber a mesma recompensa duas vezes;
//  • todas as funções são síncronas (nenhum await entre ler e gravar).
// ============================================================
const { CLASSES, MONSTROS, MASMORRAS, ITENS } = require('./conteudo-rpg')
const { statsDe, ganharXp, barra, buffsAtivos, aplicarTemp } = require('./personagem')
const { custoMana } = require('./formulas')
const economia = require('./economia')
const missoes = require('./missoes')
const uso = require('./uso')
const { rng: rngPadrao } = require('../aleatorio')

// ---------------------------------------------------------------- dano
// Fórmula única de dano (usada também no duelo PvP).
function calcularDano(atk, def, rng, { mult = 1, ignoraDef = 0, critChance = 0, critMult = 1.6 } = {}) {
    const base = atk * mult * (0.9 + rng.float() * 0.2)            // variação de ±10%
    const defEfetiva = def * (1 - ignoraDef)
    let dano = Math.max(1, Math.round(base - defEfetiva * 0.6))
    const crit = rng.float() < critChance
    if (crit) dano = Math.round(dano * critMult)
    return { dano, crit }
}

const P_buffsTexto = (j) => {
    const b = buffsAtivos(j)
    return b.length ? `\n✨ ${b.map((x) => x.nome).join(', ')}` : ''
}

const habilidadesDe = (j) => CLASSES[j.classe].habilidades.filter((h) => j.nivel >= h.nivelMin)

// Acha habilidade por número (1, 2...) ou id/nome
function acharHabilidade(j, texto) {
    const lista = habilidadesDe(j)
    const t = String(texto || '').trim().toLowerCase()
    if (!t) return lista[0] || null
    if (/^\d+$/.test(t)) return lista[Number(t) - 1] || null
    return lista.find((h) => h.id === t || h.nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(t.normalize('NFD').replace(/[̀-ͯ]/g, ''))) || null
}

// ---------------------------------------------------------------- habilidades
const pct = (v) => `${Math.round(v * 100)}%`
// Efeitos de uma habilidade já com os SEUS números (ataque, vida e mana atuais): usado em #habilidades.
function resumoHabilidade(h, s) {
    const atk = h.escala === 'secundario' ? s.atkSec : s.atk
    const x = []
    if (h.tipo === 'dano') x.push(`⚔️ ~${Math.round(atk * h.mult)}${h.golpes > 1 ? ` x${h.golpes}` : ''} de dano bruto`)
    if (h.ignoraDef) x.push(`ignora ${pct(h.ignoraDef)} da defesa`)
    if (h.execucao) x.push(`execução: ${h.execucao.mult}x abaixo de ${pct(h.execucao.limiar)}`)
    if (h.critGarantido) x.push('crítico garantido')
    else if (h.critBonus) x.push(`+${pct(h.critBonus)} crítico`)
    if (h.tipo === 'cura') x.push(`❤️ +${Math.round(s.maxVida * h.pct)}`)
    if (h.curaPct) x.push(`❤️ +${Math.round(s.maxVida * h.curaPct)}`)
    if (h.manaPct) x.push(`💧 +${Math.round(s.maxMana * h.manaPct)}`)
    if (h.rouboVida) x.push(`🩸 drena ${pct(h.rouboVida)}`)
    if (h.custoVida) x.push(`custa ❤️ ${Math.ceil(s.maxVida * h.custoVida)}`)
    if (h.vidaMax) x.push(`só com ≤${pct(h.vidaMax)} de vida`)
    if (h.veneno) x.push(`🧪 ${Math.max(1, Math.round(atk * h.veneno.pct))}/turno por ${h.veneno.turnos}t`)
    if (h.invoca) x.push(`${h.invoca.emoji} ~${Math.round(s.atk * h.invoca.pct)}/turno por ${h.invoca.turnos}t`)
    if (h.tipo === 'escudo' || h.escudoPct) x.push(`🛡️ -${pct(h.reducao || h.escudoPct)} no próximo golpe`)
    if (h.tipo === 'esquiva' || h.tipo === 'furtivo' || h.esquivaApos) x.push('💨 esquiva o próximo golpe')
    if (h.atordoa) x.push(`💫 ${pct(h.atordoa)} de atordoar`)
    if (h.iniciativa) x.push(`⚡ ${pct(h.iniciativa)} do inimigo perder o turno`)
    if (h.enfraquece) x.push(`☣️ inimigo -${pct(h.enfraquece.pct)} dano por ${h.enfraquece.turnos}t`)
    if (h.buff) x.push(`✨ ${textoBuffTemp(h.buff)} por ${h.buff.turnos}t`)
    return x.join(' · ')
}

// Valida o uso de uma habilidade (mana, vida, condições) SEM gastar nada. Usada no combate e no duelo.
// `e`: { vida, maxVida, mana, maxMana, s, recarga (turnos restantes) }
function verificarUso(h, e) {
    if (e.recarga > 0) return `${h.nome} em recarga por mais ${e.recarga} turno(s).`
    const cm = custoMana(h, e.s)
    if (e.mana < cm) return `Mana insuficiente (${e.mana}/${cm}).`
    if (h.custoVida && e.vida <= Math.ceil(e.maxVida * h.custoVida)) return `Vida insuficiente: ${h.nome} custa ${Math.round(h.custoVida * 100)}% da vida máxima.`
    if (h.vidaMax && e.vida > Math.ceil(e.maxVida * h.vidaMax)) return `${h.nome} só pode ser usada com ${Math.round(h.vidaMax * 100)}% de vida ou menos.`
    if (h.tipo === 'cura') {
        const util = e.vida < e.maxVida || (h.manaPct && e.mana < e.maxMana)
        if (!util) return 'Sua vida já está cheia.'
    }
    if (h.tipo === 'mana' && e.mana >= e.maxMana) return 'Sua mana já está cheia.'
    return null
}

// Executa uma habilidade de forma genérica (usada no combate PvE e no duelo PvP).
// `o` descreve o cenário sem acoplar a nenhum dos dois:
//   s (stats do usuário) · rng · turno · furtivo (bool) · eu {nome} · alvo {nome, def, hpMax}
//   alvoHp() → vida atual do alvo · aplicar(dano) → dano realmente causado (0 = esquivou)
//   curar(qtd) → cura realmente feita · curarMana(qtd) → mana recuperada · sofrer(qtd) → vida gasta como custo
// Retorna { linhas, ef } onde `ef` são os efeitos de estado que quem chamou deve gravar:
//   esquiva, escudo, furtivo, consumiuFurtivo, veneno {turnos,dano}, pulaInimigo,
//   enfraquece {turnos,pct}, buffTemp {turnos,...}, invoca {nome,emoji,turnos,pct}
function executarHabilidade(h, o) {
    const { s, rng } = o
    const ef = { esquiva: false, escudo: 0, furtivo: false, consumiuFurtivo: false, veneno: null, pulaInimigo: false, enfraquece: null, buffTemp: null, invoca: null }
    const linhas = []
    const atkBase = h.escala === 'secundario' ? s.atkSec : s.atk
    if (h.custoVida && o.sofrer) {
        const gasto = o.sofrer(Math.ceil(s.maxVida * h.custoVida))
        if (gasto) linhas.push(`🩸 Você sacrifica *${gasto}* de vida.`)
    }
    if (h.tipo === 'dano') {
        const furtivoAtivo = !!o.furtivo
        const golpes = h.golpes || 1
        const partes = []
        let total = 0, execucao = false
        for (let i = 0; i < golpes; i++) {
            let mult = h.mult, ign = Math.min(0.95, (h.ignoraDef || 0) + (s.precisao || 0))
            if (furtivoAtivo && h.furtivoMult) mult *= h.furtivoMult
            if (h.execucao && o.alvoHp() / o.alvo.hpMax <= h.execucao.limiar) { mult = h.execucao.mult; ign = 1; execucao = true }
            const garantido = !!h.critGarantido || furtivoAtivo
            const r = calcularDano(atkBase, o.alvo.def, rng, { mult, ignoraDef: ign, critChance: garantido ? 1 : s.crit + (h.critBonus || 0), critMult: s.critDano })
            const real = o.aplicar(r.dano)
            total += real
            partes.push(`${real}${r.crit && real ? '💥' : ''}`)
            if (o.alvoHp() <= 0) break
        }
        ef.consumiuFurtivo = furtivoAtivo
        if (total === 0) linhas.push(`💨 *${o.alvo.nome}* esquivou de *${h.nome}*!`)
        else if (partes.length > 1) linhas.push(`${h.emoji} *${h.nome}*! ${partes.join(' + ')} = *${total}* de dano.${furtivoAtivo ? ' 🌑 Furtivo!' : ''}`)
        else linhas.push(`${h.emoji} *${h.nome}*! Dano: *${partes[0].replace('💥', '')}*${partes[0].includes('💥') ? ' 💥 *CRÍTICO!*' : ''}${furtivoAtivo ? ' 🌑 *Furtivo!*' : ''}${execucao ? ' ☠️ *EXECUÇÃO!*' : ''}`)
        if (h.rouboVida && total > 0) {
            const c = o.curar(Math.round(total * h.rouboVida))
            if (c) linhas.push(`🩸 Você drenou *${c}* de vida.`)
        }
        if (h.veneno && o.alvoHp() > 0 && total > 0) {
            ef.veneno = { turnos: h.veneno.turnos, dano: Math.max(1, Math.round(atkBase * h.veneno.pct)) }
            linhas.push(`🧪 *${o.alvo.nome}* foi envenenado (${ef.veneno.dano} de dano por ${ef.veneno.turnos} turnos).`)
        }
        if (h.esquivaApos) { ef.esquiva = true; linhas.push('💨 Você se dissolve nas sombras: vai esquivar do próximo ataque.') }
        if (h.iniciativa && rng.float() < h.iniciativa) { ef.pulaInimigo = true; linhas.push(`⚡ Rápido demais! *${o.alvo.nome}* perde o turno.`) }
    } else if (h.tipo === 'cura') {
        const cura = o.curar(Math.round(s.maxVida * h.pct))
        linhas.push(`${h.emoji} *${h.nome}*! Você recuperou *${cura}* de vida.`)
    } else if (h.tipo === 'escudo') {
        ef.escudo = h.reducao
        linhas.push(`${h.emoji} *${h.nome}*! O próximo ataque será reduzido em ${Math.round(h.reducao * 100)}%.`)
    } else if (h.tipo === 'esquiva') {
        ef.esquiva = true
        linhas.push(`${h.emoji} *${h.nome}*! Você vai esquivar do próximo ataque.`)
    } else if (h.tipo === 'furtivo') {
        ef.esquiva = true
        ef.furtivo = true
        linhas.push(`${h.emoji} *${h.nome}*! Você some nas sombras: esquiva do próximo ataque e seu próximo golpe será crítico garantido.`)
    } else if (h.tipo === 'mana' || h.tipo === 'buff' || h.tipo === 'debuff' || h.tipo === 'invocacao') {
        linhas.push(`${h.emoji} *${h.nome}*!`)
    }

    // ---- efeitos extras: qualquer habilidade pode combinar (ver classes.json)
    if (h.curaPct && h.tipo !== 'cura') {
        const c = o.curar(Math.round(s.maxVida * h.curaPct))
        if (c) linhas.push(`💚 Você recuperou *${c}* de vida.`)
    }
    if (h.manaPct && o.curarMana) {
        const m = o.curarMana(Math.round(s.maxMana * h.manaPct))
        if (m) linhas.push(`💧 Você recuperou *${m}* de mana.`)
    }
    if (h.escudoPct && h.tipo !== 'escudo') { ef.escudo = Math.max(ef.escudo, h.escudoPct); linhas.push(`🛡️ O próximo ataque será reduzido em ${Math.round(h.escudoPct * 100)}%.`) }
    if (h.atordoa && o.alvoHp() > 0 && rng.float() < h.atordoa) { ef.pulaInimigo = true; linhas.push(`💫 *${o.alvo.nome}* ficou atordoado e perde o turno!`) }
    if (h.enfraquece) { ef.enfraquece = { ...h.enfraquece }; linhas.push(`☣️ *${o.alvo.nome}* causa ${Math.round(h.enfraquece.pct * 100)}% menos dano por ${h.enfraquece.turnos} turnos.`) }
    if (h.veneno && h.tipo !== 'dano' && o.alvoHp() > 0) {
        ef.veneno = { turnos: h.veneno.turnos, dano: Math.max(1, Math.round(atkBase * h.veneno.pct)) }
        linhas.push(`🧪 *${o.alvo.nome}* foi envenenado (${ef.veneno.dano} de dano por ${ef.veneno.turnos} turnos).`)
    }
    if (h.buff) { ef.buffTemp = { ...h.buff }; linhas.push(`✨ Por ${h.buff.turnos} turnos: ${textoBuffTemp(h.buff)}.`) }
    if (h.invoca) { ef.invoca = { ...h.invoca }; linhas.push(`${h.invoca.emoji} *${h.invoca.nome}* foi invocado por ${h.invoca.turnos} turnos!`) }
    return { linhas, ef }
}

const textoBuffTemp = (b) => [b.atkPct && `+${Math.round(b.atkPct * 100)}% ataque`, b.defPct && `+${Math.round(b.defPct * 100)}% defesa`, b.crit && `+${Math.round(b.crit * 100)}% crítico`,
    b.esquiva && `+${Math.round(b.esquiva * 100)}% esquiva`, b.reducao && `-${Math.round(b.reducao * 100)}% de dano recebido`].filter(Boolean).join(', ')

// Ataque do invocado (todo turno enquanto durar). Devolve { dano, linha } ou null.
function ataqueInvocado(inv, s, alvoDef, rng) {
    if (!inv || inv.turnos <= 0) return null
    const r = calcularDano(s.atk, alvoDef, rng, { mult: inv.pct, critChance: 0 })
    return { dano: r.dano, linha: `${inv.emoji} *${inv.nome}* ataca: *${r.dano}* de dano.` }
}

// ---------------------------------------------------------------- início
function instanciar(id) {
    const d = MONSTROS[id]
    if (!d) throw new Error(`monstro desconhecido: ${id}`)
    return { id, nome: d.nome, emoji: d.emoji, nivel: d.nivel, hp: d.hp, hpMax: d.hp, atk: d.atk, def: d.def, xp: d.xp, moedas: d.moedas, chefe: d.chefe, drops: d.drops, elemento: d.elemento || null }
}

// Estado inicial de uma luta. Classes com a passiva "aberturaFurtiva" (Ladino) começam furtivas.
function estadoNovo(j, base) {
    return { ...base, turno: 1, escudo: 0, esquiva: false, furtivo: !!(CLASSES[j.classe].passivas || {}).aberturaFurtiva, recargas: {}, pula: false }
}

function iniciar(j, monstroId, { tipo = 'cacada', masmorra = null, area = null } = {}) {
    if (j.combate) return { ok: false, erro: 'Você já está em combate!' }
    if (j.vida <= 0) return { ok: false, erro: 'Você está sem vida.' }
    j.combate = estadoNovo(j, { tipo, area, masmorra, monstro: instanciar(monstroId) })
    return { ok: true, monstro: j.combate.monstro }
}

// ---------------------------------------------------------------- texto
function textoEstado(j) {
    const c = j.combate
    const m = c.monstro
    const s = statsDe(j)
    const topo = c.masmorra ? `🏰 ${MASMORRAS[c.masmorra.id].nome} — andar ${c.masmorra.andar + 1}/${MASMORRAS[c.masmorra.id].andares.length}\n` : ''
    return `${topo}${m.emoji} *${m.nome}* ${m.chefe ? '👑 ' : ''}(nv ${m.nivel})\n` +
        `👹 ${barra(m.hp, m.hpMax)} ${Math.max(0, m.hp)}/${m.hpMax}\n` +
        `❤️ ${barra(j.vida, s.maxVida)} ${j.vida}/${s.maxVida}  💧 ${j.mana}/${s.maxMana}` +
        `${c.escudo ? '  🛡️' : ''}${c.esquiva ? '  💨' : ''}${c.furtivo ? '  🌑' : ''}${m.veneno ? '  ☠️' : ''}` +
        `${P_buffsTexto(j)}`
}

// ---------------------------------------------------------------- resultado
function pagarVitoria(j, rng, agora) {
    const c = j.combate
    const m = c.monstro
    const ev = missoes.eventoDoDia(agora)
    j.combate = null                    // 🔒 limpa antes de pagar (anti-duplicação)

    const sj = statsDe(j, agora)
    const xp = Math.max(1, Math.round(m.xp * ev.xp * (1 + (sj.xpPct || 0))))
    const moedas = Math.max(1, Math.round(rng.int(Math.ceil(m.moedas * 0.8), Math.max(1, Math.ceil(m.moedas * 1.2))) * ev.moedas * (1 + (sj.sorte || 0) / 2)))
    const drops = []
    for (const d of m.drops || []) {
        if (rng.float() < Math.min(1, d.chance * (1 + (sj.sorte || 0))) && ITENS[d.item]) {
            const add = economia.addItem(j, d.item, 1)
            if (add) drops.push(d.item)
        }
    }
    economia.ganharMoedas(j, moedas)
    j.stats.monstros++
    if (m.chefe) j.stats.chefes++
    missoes.registrarProgresso(j, 'matar', 1)
    if (m.chefe) missoes.registrarProgresso(j, 'chefe', 1)
    const subiu = ganharXp(j, xp)
    return { xp, moedas, drops, subiu }
}

function pagarDerrota(j) {
    const s = statsDe(j)
    j.combate = null
    const perda = Math.floor(j.moedas * 0.1)
    j.moedas -= perda
    j.vida = Math.max(1, Math.ceil(s.maxVida * 0.25))
    j.mana = Math.min(j.mana, s.maxMana)
    j.stats.mortes++
    return { perda }
}

// Depois de uma vitória: segue para o próximo andar da masmorra ou conclui
function avancarMasmorra(j, rng, agora) {
    const c = j.combate
    const info = c.masmorra
    const def = MASMORRAS[info.id]
    return { def, info, andarSeguinte: info.andar + 1 < def.andares.length }
}

// ---------------------------------------------------------------- turno
// acao: { tipo: 'atacar' } | { tipo: 'habilidade', habilidade } | { tipo: 'fugir' } | { tipo: 'item', item }
// Qualquer ação INVÁLIDA (sem mana, sem item, em recarga...) devolve { ok:false, erro } SEM gastar o turno.
function turno(j, acao, { rng = rngPadrao, agora = Date.now() } = {}) {
    if (!j.combate) return { ok: false, erro: 'Você não está em combate.' }
    const c = j.combate
    c.recargas ||= {}
    const m = c.monstro
    c.temp ||= null
    const statsCombate = () => aplicarTemp(statsDe(j, agora), c.temp)
    let s = statsCombate()
    const linhas = []

    // vitória: limpa o combate ANTES de pagar (anti-duplicação) e segue para o próximo andar, se houver
    const vencer = () => {
        const emMasmorra = c.masmorra
        const info = emMasmorra ? avancarMasmorra(j, rng, agora) : null
        const premio = pagarVitoria(j, rng, agora)       // limpa j.combate
        linhas.push(`🏆 Você derrotou *${m.nome}*!`)
        let fim = 'vitoria'
        let bonus = null
        if (info) {
            if (info.andarSeguinte) {
                // próximo andar: o combate continua sem recuperar vida (estratégia!)
                const prox = info.def.andares[info.info.andar + 1]
                j.combate = estadoNovo(j, { tipo: 'masmorra', area: null, masmorra: { id: info.info.id, andar: info.info.andar + 1 }, monstro: instanciar(prox) })
                if (c.invoc && c.invoc.turnos > 0) j.combate.invoc = c.invoc     // a invocação acompanha você para o próximo andar
                fim = 'andar'
            } else {
                bonus = pagarBonusMasmorra(j, info.def, agora)
                fim = 'masmorra'
            }
        }
        return { ok: true, linhas, fim, premio, bonus }
    }

    // ---------------- 1) ação do jogador ----------------
    if (acao.tipo === 'atacar') {
        const furtivo = c.furtivo
        const r = calcularDano(s.atk, m.def, rng, { critChance: furtivo ? 1 : s.crit, critMult: s.critDano })
        m.hp -= r.dano
        c.furtivo = false
        linhas.push(`⚔️ Você atacou e causou *${r.dano}* de dano${r.crit ? ' 💥 *CRÍTICO!*' : ''}${furtivo ? ' 🌑 *Furtivo!*' : ''}.`)
        if (s.rouboVidaBasico) {
            const rv = Math.min(s.maxVida - j.vida, Math.round(r.dano * s.rouboVidaBasico))
            if (rv > 0) { j.vida += rv; linhas.push(`🩸 Você drenou *${rv}* de vida.`) }
        }
    } else if (acao.tipo === 'habilidade') {
        const h = acao.habilidade
        if (!h || !habilidadesDe(j).some((x) => x.id === h.id)) return { ok: false, erro: 'Habilidade indisponível.' }
        const rec = Math.max(0, (c.recargas[h.id] || 0) - c.turno)
        const erro = verificarUso(h, { vida: j.vida, maxVida: s.maxVida, mana: j.mana, maxMana: s.maxMana, s, recarga: rec })
        if (erro) return { ok: false, erro }
        j.mana -= custoMana(h, s)
        missoes.registrarProgresso(j, 'habilidade', 1)
        if (h.recarga) c.recargas[h.id] = c.turno + h.recarga + 1
        const { linhas: l, ef } = executarHabilidade(h, {
            s, rng, turno: c.turno, furtivo: c.furtivo,
            alvo: { nome: m.nome, def: m.def, hpMax: m.hpMax }, alvoHp: () => m.hp,
            aplicar: (d) => { m.hp -= d; return d },
            curar: (q) => { const real = Math.max(0, Math.min(s.maxVida - j.vida, q)); j.vida += real; return real },
            curarMana: (q) => { const real = Math.max(0, Math.min(s.maxMana - j.mana, q)); j.mana += real; return real },
            sofrer: (q) => { const real = Math.min(q, j.vida - 1); j.vida -= real; return real }   // custo nunca mata
        })
        linhas.push(...l)
        if (ef.consumiuFurtivo) c.furtivo = false
        if (ef.furtivo) c.furtivo = true
        if (ef.escudo) c.escudo = ef.escudo
        if (ef.esquiva) c.esquiva = true
        if (ef.veneno) m.veneno = ef.veneno
        if (ef.pulaInimigo) c.pula = true
        if (ef.enfraquece) m.enfraq = { ...ef.enfraquece }
        if (ef.buffTemp) { c.temp = { ...ef.buffTemp }; s = statsCombate() }
        if (ef.invoca) c.invoc = { ...ef.invoca }
    } else if (acao.tipo === 'item') {
        const r = uso.usar(j, acao.item, { emCombate: true, chefe: m.chefe, agora, rng })
        if (!r.ok) return { ok: false, erro: r.erro }
        if (r.fuga) {
            j.combate = null
            j.stats.fugas++
            return { ok: true, linhas: [uso.textoUso(r)], fim: 'fuga' }
        }
        linhas.push(uso.textoUso(r))
        s = statsCombate()                    // buffs/vida novos valem já para o ataque do monstro
    } else if (acao.tipo === 'fugir') {
        // chance base 45% + 1%/ponto de destreza, -30% contra chefes; entre 10% e 90%
        const chance = Math.min(0.9, Math.max(0.1, 0.45 + j.atributos.destreza * 0.01 - (m.chefe ? 0.3 : 0)))
        if (rng.float() < chance) {
            j.combate = null
            j.stats.fugas++
            return { ok: true, linhas: ['🏃 Você escapou do combate!'], fim: 'fuga' }
        }
        linhas.push('🏃 Você tentou fugir, mas não conseguiu!')
    } else {
        return { ok: false, erro: 'Ação inválida.' }
    }

    // ---------------- 2) vitória? ----------------
    if (m.hp <= 0) return vencer()

    // veneno: dano no fim do turno do jogador
    if (m.veneno) {
        const dv = Math.min(m.veneno.dano, Math.max(0, m.hp))
        m.hp -= m.veneno.dano
        m.veneno.turnos--
        linhas.push(`🧪 O veneno causa *${dv}* de dano em *${m.nome}*.`)
        if (m.veneno.turnos <= 0) m.veneno = null
        if (m.hp <= 0) return vencer()
    }

    // invocado: ataca todo turno enquanto durar
    if (c.invoc && c.invoc.turnos > 0) {
        const ai = ataqueInvocado(c.invoc, s, m.def, rng)
        m.hp -= ai.dano
        linhas.push(ai.linha)
        c.invoc.turnos--
        if (c.invoc.turnos <= 0) { linhas.push(`${c.invoc.emoji} *${c.invoc.nome}* se desfaz.`); c.invoc = null }
        if (m.hp <= 0) return vencer()
    }

    // ---------------- 3) ataque do monstro ----------------
    let pulou = c.pula
    c.pula = false
    if (!pulou && s.iniciativa && rng.float() < s.iniciativa) {
        pulou = true
        linhas.push(`⚡ Sua velocidade surpreende *${m.nome}*: ele perde o turno!`)
    }
    if (!pulou) {
        const esq = c.esquiva || rng.float() < s.esquiva
        if (esq) {
            c.esquiva = false
            linhas.push(`💨 Você esquivou do ataque de *${m.nome}*!`)
        } else {
            let { dano, crit } = calcularDano(m.enfraq ? Math.round(m.atk * (1 - m.enfraq.pct)) : m.atk, s.def, rng, { critChance: m.chefe ? 0.1 : 0.05 })
            // redução geral (relíquias/poções) e resistência elemental contra monstros elementais
            const red = Math.min(0.6, (s.reducao || 0) + (m.elemento ? (s.resElem || 0) : 0))
            if (red > 0) dano = Math.max(1, Math.round(dano * (1 - red)))
            if (c.escudo) { dano = Math.max(1, Math.round(dano * (1 - c.escudo))); c.escudo = 0 }
            j.vida -= dano
            linhas.push(`${m.emoji} *${m.nome}* atacou e causou *${dano}* de dano${crit ? ' 💥 *CRÍTICO!*' : ''}.`)
        }
    }

    // ---------------- 4) derrota? ----------------
    if (j.vida <= 0) {
        const d = pagarDerrota(j)
        linhas.push(`💀 Você foi derrotado por *${m.nome}*...`)
        if (d.perda) linhas.push(`💸 Perdeu ${d.perda} moedas e acordou na vila com pouca vida.`)
        return { ok: true, linhas, fim: 'derrota', perda: d.perda }
    }

    // regeneração por buff + pequena recuperação de mana por turno
    if (s.regenPct) {
        const cura = Math.min(s.maxVida - j.vida, Math.max(1, Math.round(s.maxVida * s.regenPct)))
        if (cura > 0) { j.vida += cura; linhas.push(`🌱 Regeneração: +${cura} ❤️`) }
    }
    j.mana = Math.min(s.maxMana, j.mana + Math.max(1, Math.round(s.maxMana * (0.05 + (s.manaPorTurno || 0)))))
    if (m.enfraq && --m.enfraq.turnos <= 0) m.enfraq = null
    if (c.temp && --c.temp.turnos <= 0) { c.temp = null; linhas.push('✨ O efeito da habilidade terminou.') }
    c.turno++
    return { ok: true, linhas, fim: null }
}

function pagarBonusMasmorra(j, def, agora) {
    const ev = missoes.eventoDoDia(agora)
    const xp = Math.round(def.bonus.xp * ev.xp)
    const moedas = Math.round(def.bonus.moedas * ev.moedas)
    const itens = []
    for (const it of def.bonus.itens || []) {
        if (economia.addItem(j, it.item, it.qtd)) itens.push(it)
    }
    economia.ganharMoedas(j, moedas)
    j.stats.masmorras++
    missoes.registrarProgresso(j, 'masmorra', 1)
    const subiu = ganharXp(j, xp)
    return { xp, moedas, itens, subiu }
}

module.exports = { resumoHabilidade, calcularDano, verificarUso, ataqueInvocado, textoBuffTemp, executarHabilidade, estadoNovo, habilidadesDe, acharHabilidade, instanciar, iniciar, turno, textoEstado, pagarDerrota }
