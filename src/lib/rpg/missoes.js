// ============================================================
// 📜 MISSÕES DIÁRIAS E EVENTO DO DIA — regras puras
// ------------------------------------------------------------
// • 3 missões por dia (virada à meia-noite de America/Sao_Paulo), escolhidas do JSON.
// • registrarProgresso() é chamado por combate/trabalho/exploração/duelo.
// • coletar() paga cada missão UMA vez: marca `coletada` antes de pagar.
// • Evento do dia: determinístico pela data (sem timers; sobrevive a reinícios).
// ============================================================
const { MISSOES, EVENTOS } = require('./conteudo-rpg')
const { ganharXp } = require('./personagem')
const { rng: rngPadrao } = require('../aleatorio')

const QTD_MISSOES = 3
const FUSO = 'America/Sao_Paulo'

// "2026-12-18" no fuso de Brasília
const diaKey = (agora = Date.now()) => new Date(agora).toLocaleDateString('en-CA', { timeZone: FUSO })

// Número do dia (para escolher o evento do dia de forma estável)
const numeroDoDia = (agora = Date.now()) => Math.floor(Date.parse(diaKey(agora) + 'T00:00:00Z') / 86400000)

function eventoDoDia(agora = Date.now()) {
    const lista = EVENTOS.dia
    return lista[numeroDoDia(agora) % lista.length]
}

function sortearMissoes(j, rng) {
    const candidatas = MISSOES.filter((m) => (m.nivelMin || 1) <= j.nivel)
    const escolhidas = []
    while (escolhidas.length < QTD_MISSOES && candidatas.length) {
        const i = rng.int(0, candidatas.length - 1)
        const [m] = candidatas.splice(i, 1)
        const metas = m.metas
        // metas maiores para quem tem nível alto (o JSON lista da menor para a maior)
        const idx = Math.min(metas.length - 1, Math.floor(j.nivel / 10) + rng.int(0, 1))
        const meta = metas[Math.min(idx, metas.length - 1)]
        const ganhar = m.tipo === 'ganhar'
        escolhidas.push({
            id: m.id, tipo: m.tipo, meta, progresso: 0, coletada: false,
            texto: m.texto.replace('{meta}', meta),
            xp: Math.max(5, Math.round(meta * m.xpPorMeta * (ganhar ? 1 : 1) + (ganhar ? 0 : j.nivel * 2))),
            moedas: Math.max(5, Math.round(meta * m.moedasPorMeta + (ganhar ? 0 : j.nivel * 3)))
        })
    }
    return escolhidas
}

// Garante que o jogador tenha as missões de HOJE (renova na virada do dia)
function garantirMissoes(j, { agora = Date.now(), rng = rngPadrao } = {}) {
    const hoje = diaKey(agora)
    if (j.missoes.dia !== hoje) {
        j.missoes = { dia: hoje, lista: sortearMissoes(j, rng) }
        return true
    }
    return false
}

// Soma progresso nas missões do tipo (sem renovar: só conta o que já foi sorteado hoje)
function registrarProgresso(j, tipo, qtd = 1) {
    if (!j.missoes || !Number.isFinite(qtd) || qtd <= 0) return
    for (const m of j.missoes.lista) {
        if (m.tipo === tipo && !m.coletada && m.progresso < m.meta) m.progresso = Math.min(m.meta, m.progresso + Math.floor(qtd))
    }
}

// Paga as missões concluídas e ainda não coletadas
function coletar(j, { agora = Date.now() } = {}) {
    const economia = require('./economia')   // require tardio: economia também importa este módulo
    const prontas = j.missoes.lista.filter((m) => m.progresso >= m.meta && !m.coletada)
    if (!prontas.length) return { ok: false }
    let xp = 0, moedas = 0
    for (const m of prontas) {
        m.coletada = true                      // marca ANTES de pagar: sem pagamento duplicado
        xp += m.xp; moedas += m.moedas
    }
    const ev = eventoDoDia(agora)
    moedas = Math.round(moedas * ev.moedas)
    xp = Math.round(xp * ev.xp)
    economia.ganharMoedas(j, moedas)
    const subiu = ganharXp(j, xp)
    return { ok: true, qtd: prontas.length, xp, moedas, subiu }
}

module.exports = { diaKey, eventoDoDia, garantirMissoes, registrarProgresso, coletar, QTD_MISSOES }
