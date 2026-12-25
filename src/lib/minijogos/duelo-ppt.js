// ============================================================
// ✊✋✌️ DUELO DE PEDRA, PAPEL E TESOURA — jogador x jogador (reconstruído)
// ------------------------------------------------------------
// Fluxo (jogadas ESCONDIDAS, para ninguém copiar a do outro):
//   #ppt @fulano     → desafia (no grupo)
//   #ppt aceitar     → o desafiado aceita
//   cada um manda "pedra", "papel" ou "tesoura" NO PRIVADO do bot
//   quando os dois jogaram, o resultado sai no grupo
// Também: #ppt recusar · #ppt cancelar · #ppt duelo (status)
//
// Este módulo não envia nada: devolve mensagens { texto, mentions, para? }.
// `para` = chat de destino (id do jogador para o privado, ou JID do grupo).
// Um duelo por grupo; vence por inatividade (varrer / expiração preguiçosa).
// ============================================================
const ranking = require('./ranking')

const EMOJI = { pedra: '✊', papel: '✋', tesoura: '✌️' }
const ALIAS = { pedra: 'pedra', '✊': 'pedra', papel: 'papel', '✋': 'papel', '🤚': 'papel', tesoura: 'tesoura', '✌': 'tesoura', '✌️': 'tesoura' }
const VENCE = { pedra: 'tesoura', papel: 'pedra', tesoura: 'papel' }

const config = { pendenteMs: 2 * 60 * 1000, jogandoMs: 5 * 60 * 1000 }
const duelos = new Map() // grupo -> duelo

const norm = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\uFE0F/g, '').toLowerCase().trim()
const tag = (id) => '@' + id
const msg = (texto, mentions = [], para = null) => ({ texto, mentions: [...new Set(mentions)].filter(Boolean), ...(para ? { para } : {}) })

const vencido = (d, agora = Date.now()) => agora - d.atualizadoEm > (d.estado === 'jogando' ? config.jogandoMs : config.pendenteMs)

function obter(grupo) {
    const d = duelos.get(grupo)
    if (!d) return null
    if (vencido(d)) { duelos.delete(grupo); return null }
    return d
}

// Duelo em que o jogador está ESPERANDO uma jogada no privado
function doJogador(id) {
    for (const [grupo, d] of duelos) {
        if (vencido(d)) { duelos.delete(grupo); continue }
        if (d.estado === 'jogando' && (d.de === id || d.para === id) && !d.jogadas[id]) return d
    }
    return null
}

function comando(entrada, ctx) {
    const { grupo, sender, prefix = '#', mencionados = [], isAdmin } = ctx
    const d = obter(grupo)

    if (entrada === 'aceitar') {
        if (!d || d.estado !== 'pendente') return [msg('❌ Não há desafio esperando resposta aqui.')]
        if (d.para !== sender) return [msg(`⚠️ Só ${tag(d.para)} pode aceitar este desafio.`, [d.para])]
        d.estado = 'jogando'; d.atualizadoEm = Date.now()
        return [
            msg(`⚔️ *DUELO DE PEDRA, PAPEL E TESOURA*\n${tag(d.de)} x ${tag(d.para)}\n\n` +
                `📩 Cada um deve mandar a jogada *no privado do bot*: *pedra*, *papel* ou *tesoura*.\n` +
                `⏳ Vocês têm ${Math.round(config.jogandoMs / 60000)} minutos.`, [d.de, d.para]),
            msg(`✊✋✌️ Duelo contra ${tag(d.para)}! Mande aqui: *pedra*, *papel* ou *tesoura*.`, [d.para], d.de),
            msg(`✊✋✌️ Duelo contra ${tag(d.de)}! Mande aqui: *pedra*, *papel* ou *tesoura*.`, [d.de], d.para)
        ]
    }

    if (entrada === 'recusar') {
        if (!d || d.estado !== 'pendente') return [msg('❌ Não há desafio esperando resposta aqui.')]
        if (d.para !== sender) return [msg(`⚠️ Só ${tag(d.para)} pode recusar.`, [d.para])]
        duelos.delete(grupo)
        return [msg(`🚫 ${tag(sender)} recusou o desafio de ${tag(d.de)}.`, [sender, d.de])]
    }

    if (entrada === 'cancelar') {
        if (!d) return [msg('❌ Não há duelo aqui.')]
        if (!(isAdmin || d.de === sender || d.para === sender)) return [msg('⚠️ Só quem participa (ou um admin) pode cancelar.')]
        duelos.delete(grupo)
        return [msg(`🚫 Duelo cancelado por ${tag(sender)}.`, [sender])]
    }

    if (entrada === 'duelo' && !mencionados.length) {
        if (!d) return [msg(`ℹ️ Nenhum duelo aqui. Desafie alguém: *${prefix}ppt @pessoa*`)]
        return [msg(`⚔️ ${tag(d.de)} x ${tag(d.para)} — ${d.estado === 'pendente' ? 'aguardando aceitar' : 'aguardando jogadas no privado'}.`, [d.de, d.para])]
    }

    // desafiar
    const alvo = mencionados[0]
    if (!alvo) return [msg(`❌ Marque quem você quer desafiar: *${prefix}ppt @pessoa*`)]
    if (alvo === sender) return [msg('❌ Você não pode duelar contra si mesmo.')]
    if (!/^\d+$/.test(alvo)) return [msg('❌ Alvo inválido.')]
    if (d) return [msg('⏳ Já existe um duelo neste chat. Espere acabar ou use *cancelar*.')]
    const agora = Date.now()
    duelos.set(grupo, { grupo, de: sender, para: alvo, estado: 'pendente', jogadas: {}, criadoEm: agora, atualizadoEm: agora })
    return [msg(`⚔️ ${tag(sender)} desafiou ${tag(alvo)} para *Pedra, Papel e Tesoura*!\n` +
        `${tag(alvo)}, responda com *${prefix}ppt aceitar* ou *${prefix}ppt recusar* (2 min).`, [sender, alvo])]
}

// Mensagem no PRIVADO. Devolve mensagens, ou null se nada a ver com duelo.
function privado({ sender, texto }) {
    const d = doJogador(sender)
    if (!d) return null
    const jogada = ALIAS[norm(texto)]
    if (!jogada) return null
    d.jogadas[sender] = jogada
    d.atualizadoEm = Date.now()
    const confirmar = msg(`✅ Jogada registrada: ${EMOJI[jogada]} *${jogada}*. ${d.jogadas[d.de] && d.jogadas[d.para] ? '' : 'Aguardando o adversário...'}`, [], sender)

    if (!(d.jogadas[d.de] && d.jogadas[d.para])) return [confirmar]

    // Os dois jogaram: apaga o duelo ANTES de apurar (resultado sai uma única vez)
    duelos.delete(d.grupo)
    const a = d.jogadas[d.de], b = d.jogadas[d.para]
    let linha, res
    if (a === b) { linha = '🤝 *Empate!*'; res = { [d.de]: 'e', [d.para]: 'e' } }
    else if (VENCE[a] === b) { linha = `🏆 ${tag(d.de)} venceu!`; res = { [d.de]: 'v', [d.para]: 'd' } }
    else { linha = `🏆 ${tag(d.para)} venceu!`; res = { [d.de]: 'd', [d.para]: 'v' } }
    ranking.registrarSala('duelo-ppt', res)
    return [
        confirmar,
        msg(`⚔️ *RESULTADO DO DUELO*\n${tag(d.de)}: ${EMOJI[a]} ${a}\n${tag(d.para)}: ${EMOJI[b]} ${b}\n\n${linha}`, [d.de, d.para], d.grupo)
    ]
}

// Remove duelos vencidos e devolve os grupos para avisar
function varrer(agora = Date.now()) {
    const out = []
    for (const [grupo, d] of duelos) {
        if (vencido(d, agora)) { duelos.delete(grupo); out.push({ grupo, duelo: d }) }
    }
    return out
}

const _resetar = () => duelos.clear()

module.exports = { comando, privado, varrer, obter, config, _resetar, VENCE, ALIAS, EMOJI }
