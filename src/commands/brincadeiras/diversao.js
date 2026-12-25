// ============================================================
// 🎉 MAIS DIVERSÃO — #bola #ship #chance #nota #piada #curiosidade
//                    #elogio #frase #sorte   (textos em src/data/diversao.json)
// ============================================================
const crypto = require('crypto')
const { carregar } = require('../../lib/conteudo')
const B = require('../../lib/brincadeiras')
const { rng } = require('../../lib/aleatorio')
const { limitar } = require('../../lib/limite')
const { alvosDaMensagem, jidDe } = require('../../lib/identidade')

const calma = (ctx) => limitar(`${ctx.senderId}:brinc`, 1500)
const sorteia = (ctx, nome) => B.sortearSemRepetir(ctx.from, `diversao-${nome}`, carregar('diversao')[nome], rng)
// número "fixo do dia": a mesma pergunta dá a mesma resposta até amanhã
const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const doDia = (chave, max) => crypto.createHash('sha256').update(`${hoje()}|${chave}`).digest().readUInt32BE(0) % max
const barra = (p) => '█'.repeat(Math.round(p / 10)) + '░'.repeat(10 - Math.round(p / 10))

const cmd = (name, aliases, description, run) => ({ name, aliases, description, run: async (sock, msg, ctx) => { if (calma(ctx)) await run(sock, msg, ctx) } })
const marcar = (sock, ctx, text, ids) => sock.sendMessage(ctx.from, { text, mentions: ids.map(jidDe).filter(Boolean) })

module.exports = [
    cmd('bola', ['bola8', '8ball'], 'Bola 8 mágica: #bola vou passar?', (sock, msg, ctx) =>
        ctx.reply(ctx.text ? `🎱 _${ctx.text.slice(0, 200)}_\n\n*${sorteia(ctx, 'bola')}*` : `🎱 Faça uma pergunta: *${ctx.prefix}bola vou ganhar hoje?*`)),
    cmd('ship', ['shippar'], 'Combina duas pessoas: #ship @a @b', (sock, msg, ctx) => {
        let ids = alvosDaMensagem(msg)
        if (ids.length === 1) ids = [ctx.senderId, ids[0]]
        const nomes = ids.length >= 2 ? ids.slice(0, 2).map((i) => `@${i}`) : ctx.text.split(/\s+(?:e|\+|x)\s+/i).map((s) => s.trim().slice(0, 40)).filter(Boolean)
        if (nomes.length < 2) return ctx.reply(`💘 Use: *${ctx.prefix}ship @pessoa @pessoa* ou *${ctx.prefix}ship Ana e Beto*`)
        const p = doDia(nomes.slice(0, 2).map((n) => n.toLowerCase()).sort().join('|'), 101)
        const frase = p > 80 ? 'Casalzão! 😍' : p > 55 ? 'Tem futuro, hein 👀' : p > 30 ? 'Amizade colorida? 🤔' : 'Melhor ficar na amizade 😅'
        return marcar(sock, ctx, `💘 *SHIP*\n${nomes[0]} + ${nomes[1]}\n\n${barra(p)} ${p}%\n${frase}`, ids.slice(0, 2))
    }),
    cmd('chance', [], 'Qual a chance? #chance de chover', (sock, msg, ctx) => {
        if (!ctx.text) return ctx.reply(`📊 Use: *${ctx.prefix}chance de eu ficar rico*`)
        const p = doDia(`chance|${ctx.senderId}|${ctx.text.toLowerCase()}`, 101)
        return ctx.reply(`📊 Chance ${ctx.text.slice(0, 150)}:\n${barra(p)} *${p}%*`)
    }),
    cmd('nota', ['avaliar'], 'Dá uma nota: #nota meu time', (sock, msg, ctx) =>
        ctx.reply(ctx.text ? `📝 ${ctx.text.slice(0, 100)}: *${doDia(`nota|${ctx.text.toLowerCase()}`, 11)}/10*` : `📝 Use: *${ctx.prefix}nota <coisa>*`)),
    cmd('piada', ['piadas'], 'Conta uma piada', (sock, msg, ctx) => ctx.reply(`😄 ${sorteia(ctx, 'piadas')}`)),
    cmd('curiosidade', ['fato'], 'Uma curiosidade', (sock, msg, ctx) => ctx.reply(`🤓 *VOCÊ SABIA?*\n\n${sorteia(ctx, 'curiosidades')}`)),
    cmd('elogio', ['elogiar'], 'Elogia alguém: #elogio @pessoa', (sock, msg, ctx) => {
        const id = alvosDaMensagem(msg)[0] || ctx.senderId
        return marcar(sock, ctx, `💐 @${id}, ${sorteia(ctx, 'elogios')}`, [id])
    }),
    cmd('frase', ['motivacao'], 'Frase para animar o dia', (sock, msg, ctx) => ctx.reply(`🌟 _${sorteia(ctx, 'frases')}_`)),
    cmd('sorte', ['sortedodia'], 'Sua sorte de hoje', (sock, msg, ctx) => {
        const lista = carregar('diversao').sortes
        return ctx.reply(`🔮 *SORTE DE HOJE* — ${ctx.pushname}\n\n${lista[doDia(`sorte|${ctx.senderId}`, lista.length)]}\n\n🔢 Número da sorte: *${1 + doDia(`num|${ctx.senderId}`, 60)}*`)
    })
]
