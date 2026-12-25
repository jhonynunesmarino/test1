// ============================================================
// 🤝 SOCIAL — duelos PvP, ranking, conquistas e guildas
// ------------------------------------------------------------
// Persistência em dados/rpg.json (db.data.duelos / db.data.guildas), então
// um duelo ou guilda sobrevive a reinício do bot.
//
// DUELO — integridade das apostas (escrow):
//   • aceitar: tira a aposta dos DOIS e guarda no "pote" do duelo;
//   • fim: apaga o duelo e SÓ ENTÃO paga o pote ao vencedor (1 vez);
//   • cancelamento/expiração: devolve a aposta de cada um.
//   O HP do duelo é uma cópia: não mexe na vida real dos jogadores.
// ============================================================
const { CONQUISTAS, CLASSES, ITENS } = require('./conteudo-rpg')
const uso = require('./uso')
const F = require('./formulas')
const { aplicarTemp, statsDe } = require('./personagem')
const combate = require('./combate')
const economia = require('./economia')
const missoes = require('./missoes')
const jogador = require('../jogador')
const { rng: rngPadrao } = require('../aleatorio')
const { normalizar } = require('../util')

const db = jogador.db
const MAX_APOSTA = 100_000
const TEMPO_PENDENTE = 2 * 60 * 1000
const TEMPO_ATIVO = 5 * 60 * 1000

// ================================================================ DUELOS
const duelos = () => db.data.duelos

const duelosDe = (id) => Object.values(duelos()).filter((d) => d.a === id || d.b === id)
const duelo = (id) => duelosDe(id)[0] || null
const lado = (d, id) => (d.a === id ? 'a' : 'b')

function desafiar(de, para, grupo, aposta = 0, { agora = Date.now() } = {}) {
    const A = jogador.pegar(de), B = jogador.pegar(para)
    if (!A) return { ok: false, erro: 'Você precisa de um personagem.' }
    if (!B) return { ok: false, erro: 'O alvo ainda não tem personagem.' }
    if (de === para) return { ok: false, erro: 'Você não pode duelar contra si mesmo.' }
    if (A.combate || B.combate) return { ok: false, erro: 'Os dois precisam estar fora de combate.' }
    if (duelo(de) || duelo(para)) return { ok: false, erro: 'Você ou o alvo já está em um duelo.' }
    if (!Number.isInteger(aposta) || aposta < 0) return { ok: false, erro: 'Aposta inválida.' }
    if (aposta > MAX_APOSTA) return { ok: false, erro: `Aposta máxima: ${MAX_APOSTA} moedas.` }
    if (aposta > A.moedas || aposta > B.moedas) return { ok: false, erro: 'Os dois precisam ter moedas suficientes para a aposta.' }
    const id = `${agora}-${de}`
    duelos()[id] = { id, a: de, b: para, grupo, aposta, estado: 'pendente', criadoEm: agora, atualizadoEm: agora }
    jogador.salvar()
    return { ok: true, duelo: duelos()[id] }
}

function aceitar(quem, { agora = Date.now(), rng = rngPadrao, grupo = null } = {}) {
    const d = duelosDe(quem).find((x) => x.estado === 'pendente' && x.b === quem)
    if (!d) return { ok: false, erro: 'Não há desafio esperando você.' }
    if (grupo && d.grupo !== grupo) return { ok: false, erro: 'Aceite o desafio no grupo onde ele foi feito.' }
    const A = jogador.pegar(d.a), B = jogador.pegar(d.b)
    if (!A || !B || A.combate || B.combate) { delete duelos()[d.id]; jogador.salvar(); return { ok: false, erro: 'Duelo cancelado (alguém entrou em combate).' } }
    if (A.moedas < d.aposta || B.moedas < d.aposta) { delete duelos()[d.id]; jogador.salvar(); return { ok: false, erro: 'Duelo cancelado: falta saldo para a aposta.' } }
    // escrow: tira da carteira dos dois ANTES de começar
    A.moedas -= d.aposta; B.moedas -= d.aposta
    const sa = statsDe(A), sb = statsDe(B)
    d.estado = 'ativo'
    d.pote = d.aposta * 2
    d.hp = { a: sa.maxVida, b: sb.maxVida }
    d.mana = { a: A.mana, b: B.mana }
    d.escudo = { a: 0, b: 0 }
    d.esquiva = { a: false, b: false }
    d.vez = A.atributos.destreza === B.atributos.destreza ? (rng.int(0, 1) ? 'a' : 'b') : A.atributos.destreza > B.atributos.destreza ? 'a' : 'b'
    d.turno = 1
    d.atualizadoEm = agora
    jogador.salvar()
    return { ok: true, duelo: d }
}

function recusar(quem) {
    const d = duelosDe(quem).find((x) => x.estado === 'pendente')
    if (!d) return { ok: false, erro: 'Não há desafio pendente.' }
    delete duelos()[d.id]
    jogador.salvar()
    return { ok: true, duelo: d }
}

function textoDuelo(d) {
    const A = jogador.pegar(d.a), B = jogador.pegar(d.b)
    const sa = statsDe(A), sb = statsDe(B)
    return `⚔️ *DUELO*${d.aposta ? ` — pote 💰${d.pote}` : ''}\n` +
        `${CLASSES[A.classe].emoji} *${A.nome}* ❤️ ${Math.max(0, d.hp.a)}/${sa.maxVida}\n` +
        `${CLASSES[B.classe].emoji} *${B.nome}* ❤️ ${Math.max(0, d.hp.b)}/${sb.maxVida}`
}

// Encerra o duelo: apaga ANTES de pagar (pagamento único)
function finalizar(d, vencedorLado, motivo, agora = Date.now()) {
    delete duelos()[d.id]
    const idV = d[vencedorLado], idP = d[vencedorLado === 'a' ? 'b' : 'a']
    const V = jogador.pegar(idV), P = jogador.pegar(idP)
    V.moedas = Math.min(economia.MAX_MOEDAS, V.moedas + d.pote)
    V.stats.duelosV++
    P.stats.duelosD++
    missoes.registrarProgresso(V, 'duelo', 1)
    jogador.salvar()
    return { fim: true, vencedor: idV, perdedor: idP, nomeV: V.nome, nomeP: P.nome, pote: d.pote, motivo }
}

// Aplica dano ao lado `alvo` respeitando esquiva/escudo armados antes. Devolve o dano real.
function aplicarDano(d, alvo, dano, reducao = 0) {
    if (reducao) dano = Math.max(1, Math.round(dano * (1 - Math.min(0.6, reducao))))
    if (d.esquiva[alvo]) { d.esquiva[alvo] = false; return 0 }
    if (d.escudo[alvo]) { dano = Math.max(1, Math.round(dano * (1 - d.escudo[alvo]))); d.escudo[alvo] = 0 }
    d.hp[alvo] -= dano
    return dano
}

// acao: { tipo: 'atacar' } | { tipo: 'habilidade', habilidade } | { tipo: 'desistir' }
function acao(quem, a, { rng = rngPadrao, agora = Date.now(), grupo = null } = {}) {
    const d = duelosDe(quem).find((x) => x.estado === 'ativo')
    if (!d) return { ok: false, erro: 'Você não está em um duelo ativo.' }
    if (grupo && d.grupo !== grupo) return { ok: false, erro: 'Seu duelo está acontecendo em outro grupo.' }
    const eu = lado(d, quem), ele = eu === 'a' ? 'b' : 'a'
    if (a.tipo === 'desistir') {
        const r = finalizar(d, ele, 'desistência', agora)
        return { ok: true, linhas: ['🏳️ Você desistiu do duelo.'], ...r }
    }
    if (d.vez !== eu) return { ok: false, erro: 'Não é a sua vez!' }

    const J = jogador.pegar(quem), O = jogador.pegar(d[ele])
    d.temp ||= { a: null, b: null }
    d.enfraq ||= { a: null, b: null }
    d.invoc ||= { a: null, b: null }
    // buffs de habilidade (temporários) valem para o dono, também na defesa
    const s = aplicarTemp(statsDe(J), d.temp[eu]), so = aplicarTemp(statsDe(O), d.temp[ele])
    const fraco = (stats, lado) => d.enfraq[lado] ? { ...stats, atk: Math.round(stats.atk * (1 - d.enfraq[lado].pct)), atkSec: Math.round(stats.atkSec * (1 - d.enfraq[lado].pct)) } : stats
    const sa = fraco(s, eu)
    let turnoExtra = false
    const linhas = []

    // estados novos (duelos antigos salvos em disco ganham os campos aqui)
    d.furtivo ||= { a: false, b: false }
    d.veneno ||= { a: null, b: null }
    d.recargas ||= { a: {}, b: {} }
    d.pocoes ||= { a: 0, b: 0 }

    if (a.tipo === 'atacar') {
        const furtivo = d.furtivo[eu]
        const r = combate.calcularDano(sa.atk, so.def, rng, { critChance: furtivo ? 1 : s.crit, critMult: s.critDano, ignoraDef: s.precisao || 0 })
        const real = aplicarDano(d, ele, r.dano, so.reducao)
        d.furtivo[eu] = false
        linhas.push(real ? `⚔️ *${J.nome}* atacou: *${real}* de dano${r.crit ? ' 💥 *CRÍTICO!*' : ''}.` : `💨 *${O.nome}* esquivou do ataque de *${J.nome}*!`)
    } else if (a.tipo === 'habilidade') {
        const h = a.habilidade
        if (!h || !combate.habilidadesDe(J).some((x) => x.id === h.id)) return { ok: false, erro: 'Habilidade indisponível.' }
        const erro = combate.verificarUso(h, { vida: d.hp[eu], maxVida: s.maxVida, mana: d.mana[eu], maxMana: s.maxMana, s, recarga: Math.max(0, (d.recargas[eu][h.id] || 0) - d.turno) })
        if (erro) return { ok: false, erro }
        d.mana[eu] -= F.custoMana(h, s)
        if (h.recarga) d.recargas[eu][h.id] = d.turno + h.recarga * 2 + 1       // recarga conta turnos do duelo (os dois jogadores)
        const { linhas: l, ef } = combate.executarHabilidade(h, {
            s: sa, rng, turno: d.turno, furtivo: d.furtivo[eu],
            alvo: { nome: O.nome, def: so.def, hpMax: so.maxVida }, alvoHp: () => d.hp[ele],
            aplicar: (dano) => aplicarDano(d, ele, dano, so.reducao),
            curar: (q) => { const real = Math.max(0, Math.min(s.maxVida - d.hp[eu], q)); d.hp[eu] += real; return real },
            curarMana: (q) => { const real = Math.max(0, Math.min(s.maxMana - d.mana[eu], q)); d.mana[eu] += real; return real },
            sofrer: (q) => { const real = Math.min(q, d.hp[eu] - 1); d.hp[eu] -= real; return real }
        })
        linhas.push(...l.map((x) => x.replace('Você', `*${J.nome}*`)))
        if (ef.consumiuFurtivo) d.furtivo[eu] = false
        if (ef.furtivo) d.furtivo[eu] = true
        if (ef.escudo) d.escudo[eu] = ef.escudo
        if (ef.esquiva) d.esquiva[eu] = true
        if (ef.veneno) d.veneno[ele] = ef.veneno
        if (ef.enfraquece) d.enfraq[ele] = { ...ef.enfraquece }
        if (ef.buffTemp) d.temp[eu] = { ...ef.buffTemp }
        if (ef.invoca) d.invoc[eu] = { ...ef.invoca }
        if (ef.pulaInimigo) turnoExtra = true         // atordoado/surpreso: você joga de novo (uma vez por ação)
    } else if (a.tipo === 'item') {
        const it = ITENS[a.item]
        if (!it || it.tipo !== 'pocao' || it.efeito.buff) return { ok: false, erro: 'No duelo só valem poções de vida e mana.' }
        if (economia.qtdDe(J, a.item) < 1) return { ok: false, erro: 'Você não tem esse item.' }
        if (d.pocoes[eu] >= 3) return { ok: false, erro: 'Limite de 3 poções por duelo.' }
        const g = uso.ganhoRecuperacao(it, { vida: d.hp[eu], mana: d.mana[eu] }, s)
        if (!g.dv && !g.dm) return { ok: false, erro: 'Sua vida e mana já estão cheias para esse efeito.' }
        economia.removerItem(J, a.item, 1)
        d.hp[eu] += g.dv; d.mana[eu] += g.dm; d.pocoes[eu]++
        linhas.push(`${it.emoji} *${J.nome}* usou *${it.nome}* (+${g.dv} ❤️ +${g.dm} 💧).`)
    } else return { ok: false, erro: 'Ação inválida.' }

    // veneno no oponente
    if (d.veneno[ele] && d.hp[ele] > 0) {
        const vn = d.veneno[ele]
        d.hp[ele] -= vn.dano
        linhas.push(`🧪 O veneno causa *${vn.dano}* de dano em *${O.nome}*.`)
        if (--vn.turnos <= 0) d.veneno[ele] = null
    }
    // invocado ataca no fim da ação do dono
    if (d.invoc[eu] && d.invoc[eu].turnos > 0 && d.hp[ele] > 0) {
        const ai = combate.ataqueInvocado(d.invoc[eu], sa, so.def, rng)
        const real = aplicarDano(d, ele, ai.dano, so.reducao)
        linhas.push(real ? ai.linha.replace(`: *${ai.dano}* de dano`, `: *${real}* de dano`) : `💨 *${O.nome}* esquivou do ataque de ${d.invoc[eu].emoji} *${d.invoc[eu].nome}*.`)
        if (--d.invoc[eu].turnos <= 0) d.invoc[eu] = null
    }
    // efeitos por turnos do próprio jogador (buff e enfraquecimento aplicado a ele)
    if (d.temp[eu] && --d.temp[eu].turnos <= 0) d.temp[eu] = null
    if (d.enfraq[eu] && --d.enfraq[eu].turnos <= 0) d.enfraq[eu] = null
    d.turno++
    d.atualizadoEm = agora

    if (d.hp[ele] <= 0) {
        const r = finalizar(d, eu, 'nocaute', agora)
        linhas.push(`🏆 *${r.nomeV}* venceu o duelo!`)
        return { ok: true, linhas, ...r }
    }
    if (!turnoExtra) d.vez = ele
    jogador.salvar()
    return { ok: true, linhas, fim: false, duelo: d }
}

// Expira pendentes (sem escrow) e ativos parados (devolve o pote)
function expirarDuelos(agora = Date.now()) {
    const out = []
    for (const d of Object.values(duelos())) {
        const limite = d.estado === 'ativo' ? TEMPO_ATIVO : TEMPO_PENDENTE
        if (agora - d.atualizadoEm <= limite) continue
        delete duelos()[d.id]
        if (d.estado === 'ativo') {
            for (const id of [d.a, d.b]) {
                const j = jogador.pegar(id)
                if (j) j.moedas = Math.min(economia.MAX_MOEDAS, j.moedas + d.aposta)
            }
        }
        out.push(d)
    }
    if (out.length) jogador.salvar()
    return out
}

// Usado antes de apagar um personagem: desfaz os duelos dele e devolve as apostas
function cancelarDuelosDe(id) {
    for (const d of duelosDe(id)) {
        delete duelos()[d.id]
        if (d.estado !== 'ativo') continue
        for (const x of [d.a, d.b]) {
            const j = jogador.pegar(x)
            if (j) j.moedas = Math.min(economia.MAX_MOEDAS, j.moedas + d.aposta)
        }
    }
    jogador.salvar()
}

// ================================================================ RANKING
const CRITERIOS = {
    nivel: { rotulo: '⭐ Nível', valor: (j) => j.nivel * 1e6 + j.xp, texto: (j) => `nível ${j.nivel}` },
    moedas: { rotulo: '💰 Moedas', valor: (j) => j.moedas, texto: (j) => `${j.moedas.toLocaleString('pt-BR')} moedas` },
    vitorias: { rotulo: '⚔️ Duelos vencidos', valor: (j) => j.stats.duelosV, texto: (j) => `${j.stats.duelosV} vitórias` },
    monstros: { rotulo: '👹 Monstros derrotados', valor: (j) => j.stats.monstros, texto: (j) => `${j.stats.monstros} monstros` },
    conquistas: { rotulo: '🏅 Conquistas', valor: (j) => Object.keys(j.conquistas).length, texto: (j) => `${Object.keys(j.conquistas).length} conquistas` }
}

function ranking(criterio = 'nivel', limite = 10) {
    const c = CRITERIOS[criterio]
    if (!c) return null
    const linhas = Object.keys(db.data.jogadores)
        .map((id) => ({ id, j: jogador.pegar(id) }))
        .filter((x) => c.valor(x.j) > 0)
        .sort((a, b) => c.valor(b.j) - c.valor(a.j))
        .slice(0, limite)
        .map(({ id, j }) => ({ id, nome: j.nome, classe: j.classe, texto: c.texto(j) }))
    return { rotulo: c.rotulo, linhas }
}

// ================================================================ CONQUISTAS
const progressoDe = (j, campo) => (campo === 'nivel' ? j.nivel : j.stats[campo] || 0)

// Desbloqueia o que foi alcançado, paga a recompensa UMA vez e devolve as novas
function verificarConquistas(j) {
    const novas = []
    let mudou = true
    let voltas = 0
    while (mudou && voltas++ < 5) {          // bônus de moedas pode liberar outra (ex.: "Bolso Cheio")
        mudou = false
        for (const c of CONQUISTAS) {
            if (j.conquistas[c.id] || progressoDe(j, c.campo) < c.meta) continue
            j.conquistas[c.id] = Date.now()  // marca antes de pagar
            economia.ganharMoedas(j, c.moedas)
            novas.push(c)
            mudou = true
        }
    }
    return novas
}

// ================================================================ GUILDAS
const guildas = () => db.data.guildas
const chaveGuilda = (nome) => normalizar(nome).replace(/\s+/g, '-')
const CUSTO_GUILDA = 500
const NIVEL_GUILDA = 5
const MAX_MEMBROS = 20

const guildaDe = (j) => (j.guilda ? guildas()[j.guilda] || null : null)

function criarGuilda(id, nome) {
    const j = jogador.pegar(id)
    const limpo = String(nome || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 20)
    if (limpo.length < 3) return { ok: false, erro: 'O nome precisa ter de 3 a 20 letras/números.' }
    if (j.guilda) return { ok: false, erro: 'Você já está em uma guilda. Saia antes.' }
    if (j.nivel < NIVEL_GUILDA) return { ok: false, erro: `Requer nível ${NIVEL_GUILDA}.` }
    const chave = chaveGuilda(limpo)
    if (!chave) return { ok: false, erro: 'Nome inválido.' }
    if (guildas()[chave]) return { ok: false, erro: 'Já existe uma guilda com esse nome.' }
    if (!economia.gastarMoedas(j, CUSTO_GUILDA)) return { ok: false, erro: `Fundar uma guilda custa ${CUSTO_GUILDA} moedas.` }
    guildas()[chave] = { chave, nome: limpo, lider: id, membros: [id], criadaEm: Date.now() }
    j.guilda = chave
    jogador.salvar()
    return { ok: true, guilda: guildas()[chave] }
}

function entrarGuilda(id, nome) {
    const j = jogador.pegar(id)
    if (j.guilda) return { ok: false, erro: 'Você já está em uma guilda.' }
    const g = guildas()[chaveGuilda(nome)]
    if (!g) return { ok: false, erro: 'Guilda não encontrada.' }
    if (g.membros.length >= MAX_MEMBROS) return { ok: false, erro: `A guilda está cheia (${MAX_MEMBROS}).` }
    g.membros.push(id)
    j.guilda = g.chave
    jogador.salvar()
    return { ok: true, guilda: g }
}

function sairGuilda(id) {
    const j = jogador.pegar(id)
    const g = guildaDe(j)
    if (!g) { j.guilda = null; return { ok: false, erro: 'Você não está em nenhuma guilda.' } }
    g.membros = g.membros.filter((m) => m !== id)
    j.guilda = null
    let dissolvida = false
    if (!g.membros.length) { delete guildas()[g.chave]; dissolvida = true }
    else if (g.lider === id) g.lider = g.membros[0]          // liderança passa ao membro mais antigo
    jogador.salvar()
    return { ok: true, guilda: g, dissolvida }
}

function infoGuilda(g) {
    const membros = g.membros.map((m) => jogador.pegar(m)).filter(Boolean)
    const nivelTotal = membros.reduce((s, m) => s + m.nivel, 0)
    return { nome: g.nome, lider: jogador.pegar(g.lider)?.nome || '?', membros: membros.map((m) => ({ nome: m.nome, nivel: m.nivel })), nivelTotal }
}

function rankingGuildas(limite = 10) {
    return Object.values(guildas()).map((g) => ({ ...infoGuilda(g) })).sort((a, b) => b.nivelTotal - a.nivelTotal).slice(0, limite)
}

module.exports = {
    MAX_APOSTA, CUSTO_GUILDA, CRITERIOS,
    desafiar, aceitar, recusar, cancelarDuelosDe, acao, duelo, textoDuelo, expirarDuelos,
    ranking, verificarConquistas, progressoDe,
    criarGuilda, entrarGuilda, sairGuilda, guildaDe, infoGuilda, rankingGuildas, chaveGuilda, guildas
}
