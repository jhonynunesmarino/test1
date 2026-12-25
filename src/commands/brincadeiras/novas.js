// ============================================================
// 🕵️ DETETIVE e 📖 HISTÓRIA COLETIVA
// ------------------------------------------------------------
// Detetive: caso aberto por chat (em memória, 15 min). Cada pessoa acusa UMA vez.
// História: salva em dados/historias.json, uma por chat.
// ============================================================
const { carregar } = require('../../lib/conteudo')
const B = require('../../lib/brincadeiras')
const perfil = require('../../lib/perfil')
const { criarStore } = require('../../lib/store')
const { rng } = require('../../lib/aleatorio')
const { normalizar } = require('../../lib/util')

const casos = new Map()
const TTL = 15 * 60 * 1000
const aberto = (chat) => { const c = casos.get(chat); if (c && Date.now() > c.ate) casos.delete(chat); return casos.get(chat) }
const textoCaso = (c, p) => `🕵️ *CASO: ${c.caso.titulo}*\n\n${c.caso.caso}\n\n👥 Suspeitos: ${c.caso.suspeitos.join(', ')}\n\n${c.caso.pistas.slice(0, c.pistas).map((x, i) => `🔎 Pista ${i + 1}: ${x}`).join('\n')}\n\n_${p}pista · ${p}acusar <nome>_`

const historias = criarStore('historias', { chats: {} })
const INICIOS = ['Numa noite sem lua, o telefone tocou três vezes e parou.', 'Ninguém esperava encontrar uma porta no meio da floresta.', 'O grupo acordou e percebeu que a cidade estava vazia.', 'A última pizza da galáxia estava prestes a ser entregue.', 'O gato do vizinho começou a falar numa terça-feira.']
const LIMITE_HISTORIA = 3000

module.exports = [
    {
        name: 'detetive',
        aliases: ['caso'],
        description: 'Resolva um mistério com pistas',
        run: async (sock, msg, ctx) => {
            let c = aberto(ctx.from)
            if (!c) {
                c = { caso: B.sortearSemRepetir(ctx.from, 'detetive', carregar('detetive'), rng), pistas: 1, acusou: new Set(), ate: Date.now() + TTL }
                casos.set(ctx.from, c)
            }
            await ctx.reply(textoCaso(c, ctx.prefix))
        }
    },
    {
        name: 'pista',
        description: 'Mais uma pista do caso do detetive',
        run: async (sock, msg, ctx) => {
            const c = aberto(ctx.from)
            if (!c) return ctx.reply(`Não há caso aberto. Use *${ctx.prefix}detetive*.`)
            if (c.pistas >= c.caso.pistas.length) return ctx.reply('Todas as pistas já foram reveladas!')
            c.pistas++
            await ctx.reply(textoCaso(c, ctx.prefix))
        }
    },
    {
        name: 'acusar',
        description: 'Acusa um suspeito do caso',
        run: async (sock, msg, ctx) => {
            const c = aberto(ctx.from)
            if (!c) return ctx.reply(`Não há caso aberto. Use *${ctx.prefix}detetive*.`)
            const alvo = c.caso.suspeitos.find((s) => normalizar(s) === normalizar(ctx.text))
            if (!alvo) return ctx.reply(`Acuse um destes: ${c.caso.suspeitos.join(', ')}`)
            if (c.acusou.has(ctx.senderId)) return ctx.reply('Você já fez sua acusação neste caso.')
            c.acusou.add(ctx.senderId)
            if (alvo !== c.caso.culpado) return ctx.reply(`❌ ${ctx.pushname}, ${alvo} é inocente.`)
            casos.delete(ctx.from)
            perfil.obter(ctx.senderId, ctx.pushname)
            perfil.incrementar(ctx.senderId, 'brincadeiras', 'detetive')
            await ctx.reply(`🏆 *${ctx.pushname}* resolveu o caso! Foi *${alvo}*.`)
        }
    },
    {
        name: 'historia',
        aliases: ['historiacoletiva'],
        description: 'História coletiva: cada um escreve um pedaço',
        run: async (sock, msg, ctx) => {
            const atual = historias.data.chats[ctx.from]
            const sub = normalizar(ctx.args[0])
            const inteira = (h) => `📖 *NOSSA HISTÓRIA*\n\n${h.partes.join(' ')}`
            if (sub === 'nova' || (!atual && !ctx.text)) {
                if (atual && !ctx.isDonoOuAdmin && atual.autor !== ctx.senderId) return ctx.reply(`Já há uma história. Só quem começou (ou um admin) pode trocar. Continue com *${ctx.prefix}historia seu trecho*.`)
                const h = historias.data.chats[ctx.from] = { autor: ctx.senderId, partes: [INICIOS[rng.int(0, INICIOS.length - 1)]] }
                historias.salvar()
                return ctx.reply(`${inteira(h)}\n\n✍️ Continue: *${ctx.prefix}historia seu trecho*`)
            }
            if (!ctx.text) return ctx.reply(`${inteira(atual)}\n\n✍️ *${ctx.prefix}historia seu trecho* · *${ctx.prefix}historia fim*`)
            if (sub === 'fim' && ctx.args.length === 1) {
                if (!atual) return ctx.reply('Não há história aberta.')
                if (!ctx.isDonoOuAdmin && atual.autor !== ctx.senderId) return ctx.reply('Só quem começou (ou um admin) encerra a história.')
                delete historias.data.chats[ctx.from]
                historias.salvar()
                return ctx.reply(`${inteira(atual)}\n\n🎬 *FIM* — ${atual.partes.length} trechos`)
            }
            const trecho = ctx.text.slice(0, 200)
            const h = historias.data.chats[ctx.from] ||= { autor: ctx.senderId, partes: [] }
            if (h.partes.join(' ').length + trecho.length > LIMITE_HISTORIA) return ctx.reply(`A história ficou enorme! Encerre com *${ctx.prefix}historia fim*.`)
            h.partes.push(trecho)
            historias.salvar()
            await ctx.reply(`✅ Trecho ${h.partes.length} adicionado.\n\n…${h.partes.slice(-3).join(' ')}`)
        }
    }
]
