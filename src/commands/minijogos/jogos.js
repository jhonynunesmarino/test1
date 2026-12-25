// ============================================================
// 🎮 COMANDOS DOS MINIJOGOS
// ------------------------------------------------------------
// Fino de propósito: monta o contexto simples dos jogos, chama
// src/lib/minijogos/jogos-sala.js e envia as mensagens devolvidas.
// As jogadas "soltas" (letra, número, coluna) NÃO passam aqui: são lidas
// pelo gancho de mensagens (src/lib/interceptadores.js) chamado no handler.
// ============================================================
const jogosSala = require('../../lib/minijogos/jogos-sala')
const perfil = require('../../lib/perfil')
const { lembrar, idsDosAlvos } = require('../../lib/identidade')
const { enviarMsgs } = require('../../utils/enviar')
const motor = require('../../lib/minijogos/motor')
const { rng } = require('../../lib/aleatorio')

const montar = (c) => ({
    grupo: c.from,                 // a sala é do CHAT (grupo, ou privado para jogar sozinho)
    sender: c.senderId,            // jogador = senderId (conforme GUIA-PARA-IA)
    args: c.args,
    prefix: c.prefix,
    isAdmin: c.isDonoOuAdmin,
    mencionados: idsDosAlvos(c.msg)
})

const executar = async (sock, msg, c) => {
    lembrar(c.senderId, c.sender)
    perfil.obter(c.senderId, c.pushname)
    // `c.command` é o que a pessoa digitou (inclusive apelidos como "blackjack")
    const saida = jogosSala.comando(c.command, montar(c))
    await enviarMsgs(sock, c.from, msg, saida)
}

const JOGOS = [
    { name: 'ppt', aliases: ['pedrapapeltesoura'], description: 'Pedra, papel e tesoura (contra o bot ou duelo com @alguém)' },
    { name: 'forca', description: 'Forca (1 a 5 jogadores)' },
    { name: 'adivinha', aliases: ['adivinhanumero'], description: 'Adivinha o número de 1 a 100' },
    { name: 'ligue4', aliases: ['connect4'], description: 'Ligue 4 (contra o bot ou 2 jogadores)' },
    { name: '21', aliases: ['vinteum', 'blackjack'], description: '21 / Blackjack contra a mesa' },
    { name: 'batalha', aliases: ['batalhanaval', 'navios'], description: 'Batalha naval (contra o bot ou 2 jogadores)' },
    { name: 'velha', aliases: ['jogodavelha'], description: 'Jogo da velha (contra o bot ou 2 jogadores)' },
    { name: 'memoria', description: 'Jogo da memória (1 a 4 jogadores)' },
    { name: 'corrida', description: 'Corrida maluca: aposte no corredor (sem moedas)' },
    { name: 'maratona', description: 'Maratona de quiz: 5 perguntas' },
    { name: 'anagrama', description: 'Desafio de palavras embaralhadas' },
    { name: 'impostor', description: 'Jogo do impostor (3 a 10 jogadores)' }
]

const comandos = JOGOS.map((j) => ({ ...j, run: executar }))

// "#pedir" e "#parar" valem para quem está jogando 21 neste chat
comandos.push({ name: 'pedir', description: '21: pede mais uma carta', run: executar })
comandos.push({ name: 'parar', description: '21: para de pedir cartas', run: executar })

comandos.push({
    name: 'jogos',
    aliases: ['minijogos', 'menujogos'],
    description: 'Menu de minijogos',
    run: (sock, msg, ctx) => {
        const sala = motor.obter(ctx.from)
        if (sala && ctx.args[0] === 'status') {
            const cfg = motor.CATALOGO[sala.jogo]
            return ctx.reply(`🎮 Sala atual: *${cfg.nome}* (${sala.estado === 'em_andamento' ? 'em andamento' : 'aberta'}) com ${sala.jogadores.length} jogador(es).`)
        }
        return require('../utilidades/menu').enviarMenu(sock, msg, ctx, 'minijogos')
    }
})

const CHAVE = { '21': 'vinteum', vinteum: 'vinteum', blackjack: 'vinteum', forca: 'forca', adivinha: 'adivinha', ligue4: 'ligue4', batalha: 'batalha', ppt: 'ppt', velha: 'velha', memoria: 'memoria', corrida: 'corrida', maratona: 'maratona', anagrama: 'anagrama', impostor: 'impostor', pptls: 'pptls' }

// PPT avançado: pedra, papel, tesoura, lagarto, Spock (cada um vence dois)
const PPTLS = { pedra: ['✊', ['tesoura', 'lagarto']], papel: ['✋', ['pedra', 'spock']], tesoura: ['✌️', ['papel', 'lagarto']], lagarto: ['🦎', ['spock', 'papel']], spock: ['🖖', ['tesoura', 'pedra']] }
const julgarPptls = (a, b) => (a === b ? 'e' : PPTLS[a][1].includes(b) ? 'v' : 'd')
comandos.push({
    name: 'pptls',
    aliases: ['lagartospock'],
    description: 'Pedra, papel, tesoura, lagarto, Spock',
    run: async (sock, msg, ctx) => {
        const eu = String(ctx.args[0] || '').toLowerCase()
        if (!Object.hasOwn(PPTLS, eu)) return ctx.reply(`✊✋✌️🦎🖖 Use: *${ctx.prefix}pptls pedra* (ou papel, tesoura, lagarto, spock)\n\n${Object.entries(PPTLS).map(([n, [e, v]]) => `${e} ${n} vence ${v.join(' e ')}`).join('\n')}`)
        const nomes = Object.keys(PPTLS)
        const bot = nomes[rng.int(0, nomes.length - 1)]
        const r = julgarPptls(eu, bot)
        perfil.obter(ctx.senderId, ctx.pushname)
        perfil.registrarJogo(ctx.senderId, 'pptls', r)
        await ctx.reply(`Você: ${PPTLS[eu][0]} ${eu}\nBot: ${PPTLS[bot][0]} ${bot}\n\n${{ v: '🏆 Você ganhou!', d: '😈 Eu ganhei!', e: '🤝 Empate!' }[r]}`)
    }
})

comandos.push({
    name: 'rankjogos',
    aliases: ['rankingjogos', 'rankmini'],
    description: 'Ranking dos minijogos (opcional: #rankjogos forca)',
    run: async (sock, msg, { reply, args, prefix }) => {
        const filtro = args[0] ? CHAVE[String(args[0]).toLowerCase()] : null
        if (args[0] && !filtro) return reply(`❌ Jogo desconhecido. Use: ${Object.keys(CHAVE).join(', ')}`)
        const top = perfil.rankingJogos(filtro, 10)
        if (!top.length) return reply(`🏆 Ainda não há partidas registradas. Jogue com *${prefix}jogos*!`)
        const medalhas = ['🥇', '🥈', '🥉']
        const linhas = top.map((t, i) => `${medalhas[i] || `${i + 1}.`} *${t.nome}* — ${t.pontos} pts (${t.v}V ${t.e}E ${t.d}D)`)
        await reply(`🏆 *RANKING DOS MINIJOGOS${filtro ? ' — ' + args[0].toUpperCase() : ''}*\n_vitória = 3 pts · empate = 1 pt_\n\n${linhas.join('\n')}`)
    }
})

module.exports = comandos
