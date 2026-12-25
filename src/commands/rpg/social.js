// ============================================================
// 🤝 SOCIAL: #duelo · #aceitar · #recusar · #rank · #conquistas · #guilda · #perfil
// ============================================================
const jogador = require('../../lib/jogador')
const perfil = require('../../lib/perfil')
const social = require('../../lib/rpg/social')
const P = require('../../lib/rpg/personagem')
const { CONQUISTAS, CLASSES } = require('../../lib/rpg/conteudo-rpg')
const { enviarBotoes } = require('../../utils/interactive')
const { obter, alvoJogador, num, fichaTexto } = require('./_comum')
const { jidDe, lembrar } = require('../../lib/identidade')

const MEDALHAS = ['🥇', '🥈', '🥉']

module.exports = [
    {
        name: 'duelo',
        aliases: ['pvp', 'desafiar'],
        description: 'Desafia alguém: #duelo @pessoa [aposta]',
        groupOnly: true,
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const alvo = alvoJogador(ctx)
            if (!alvo) return ctx.reply(`❌ Marque (ou responda) um jogador que tenha personagem.\nUso: *${ctx.prefix}duelo @pessoa 50*`)
            const ultimo = [...ctx.args].reverse().find((a) => /^\d+$/.test(a))
            const aposta = ultimo ? Number(ultimo) : 0
            const r = social.desafiar(ctx.senderId, alvo.id, ctx.from, aposta)
            if (!r.ok) return ctx.reply(`❌ ${r.erro}`)
            await enviarBotoes(sock, ctx.from, {
                text: `⚔️ *DESAFIO DE DUELO*\n*${j.nome}* desafiou @${alvo.id}${aposta ? ` apostando 💰${num(aposta)} cada` : ''}!\n\n@${alvo.id}, você tem 2 minutos para aceitar.`,
                buttons: [{ text: '✅ Aceitar', id: 'aceitar' }, { text: '🚫 Recusar', id: 'recusar' }],
                mentions: [alvo.jid || jidDe(alvo.id)], quoted: msg
            })
        }
    },
    {
        name: 'aceitar',
        aliases: ['accept'],
        description: 'Aceita um desafio de duelo',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const r = social.aceitar(ctx.senderId, { grupo: ctx.from })
            if (!r.ok) return ctx.reply(`❌ ${r.erro}`)
            const d = r.duelo
            const vez = jogador.pegar(d[d.vez]).nome
            await sock.sendMessage(ctx.from, {
                text: `⚔️ *O DUELO COMEÇOU!*\n\n${social.textoDuelo(d)}\n\n➡️ Começa *${vez}*. Use *${ctx.prefix}atacar*, *${ctx.prefix}habilidade* ou *${ctx.prefix}fugir* (desistir).`,
                mentions: [jidDe(d.a), jidDe(d.b)].filter(Boolean)
            }, { quoted: msg })
        }
    },
    {
        name: 'recusar',
        aliases: ['decline'],
        description: 'Recusa/cancela um desafio de duelo pendente',
        run: async (sock, msg, ctx) => {
            const r = social.recusar(ctx.senderId)
            await ctx.reply(r.ok ? '🚫 Desafio recusado.' : `❌ ${r.erro}`)
        }
    },
    {
        name: 'rank',
        aliases: ['ranking', 'top'],
        description: 'Rankings: #rank [nivel|moedas|vitorias|monstros|conquistas|guildas|jogos]',
        run: async (sock, msg, ctx) => {
            const crit = (ctx.args[0] || 'nivel').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
            if (crit === 'jogos' || crit === 'minijogos') if (ctx.isGroup && !ctx.isDono && !require('../../lib/grupos').permitido(ctx.from, 'rankjogos')) return ctx.reply('⛔ Os minijogos não estão liberados neste grupo.')
            else return require('../minijogos/jogos').find((c) => c.name === 'rankjogos').run(sock, msg, { ...ctx, args: ctx.args.slice(1) })
            if (crit === 'guildas' || crit === 'guilda') {
                const g = social.rankingGuildas()
                if (!g.length) return ctx.reply('🏰 Ainda não há guildas. Funde uma com *guilda criar Nome*.')
                return ctx.reply(`🏰 *RANKING DE GUILDAS*\n\n${g.map((x, i) => `${MEDALHAS[i] || `${i + 1}.`} *${x.nome}* — nível total ${x.nivelTotal} (${x.membros.length} membros)`).join('\n')}`)
            }
            const r = social.ranking(crit)
            if (!r) return ctx.reply(`❌ Critério inválido. Use: ${Object.keys(social.CRITERIOS).join(', ')}, guildas, jogos`)
            if (!r.linhas.length) return ctx.reply('🏆 Ranking vazio por enquanto.')
            await ctx.reply(`🏆 *RANKING — ${r.rotulo}*\n\n${r.linhas.map((l, i) => `${MEDALHAS[i] || `${i + 1}.`} ${CLASSES[l.classe].emoji} *${l.nome}* — ${l.texto}`).join('\n')}`)
        }
    },
    {
        name: 'conquistas',
        aliases: ['achievements', 'trofeus'],
        description: 'Suas conquistas',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const linhas = CONQUISTAS.map((c) => {
                const ok = j.conquistas[c.id]
                const prog = Math.min(social.progressoDe(j, c.campo), c.meta)
                return ok ? `✅ ${c.emoji} *${c.nome}* — ${c.desc}` : `▫️ ${c.emoji} ${c.nome} — ${c.desc} (${num(prog)}/${num(c.meta)})`
            })
            await ctx.reply(`🏅 *CONQUISTAS* (${Object.keys(j.conquistas).length}/${CONQUISTAS.length})\n\n${linhas.join('\n')}`)
        }
    },
    {
        name: 'guilda',
        aliases: ['guild', 'clan'],
        description: 'Guildas: criar <nome> · entrar <nome> · sair · info · membros',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const sub = (ctx.args[0] || 'info').toLowerCase()
            const resto = ctx.args.slice(1).join(' ')
            const id = ctx.senderId
            if (sub === 'criar') {
                const r = social.criarGuilda(id, resto)
                return ctx.reply(r.ok ? `🏰 Guilda *${r.guilda.nome}* fundada! (-💰${social.CUSTO_GUILDA})\nConvide amigos: eles usam *${ctx.prefix}guilda entrar ${r.guilda.nome}*` : `❌ ${r.erro}`)
            }
            if (sub === 'entrar') {
                const r = social.entrarGuilda(id, resto)
                return ctx.reply(r.ok ? `✅ Você entrou na guilda *${r.guilda.nome}*!` : `❌ ${r.erro}`)
            }
            if (sub === 'sair') {
                const r = social.sairGuilda(id)
                return ctx.reply(r.ok ? `👋 Você saiu da guilda *${r.guilda.nome}*${r.dissolvida ? ' (dissolvida)' : ''}.` : `❌ ${r.erro}`)
            }
            if (sub === 'info' || sub === 'membros') {
                const g = resto ? social.guildas()[social.chaveGuilda(resto)] : social.guildaDe(j)
                if (!g) return ctx.reply(`❌ ${resto ? 'Guilda não encontrada.' : `Você não está em uma guilda. Use *${ctx.prefix}guilda criar Nome*.`}`)
                const i = social.infoGuilda(g)
                return ctx.reply(`🏰 *${i.nome}*\n👑 Líder: ${i.lider}\n👥 Membros (${i.membros.length}) — nível total ${i.nivelTotal}\n${i.membros.map((m) => `• ${m.nome} (nv ${m.nivel})`).join('\n')}`)
            }
            await ctx.reply(`🏰 Use: *${ctx.prefix}guilda criar|entrar|sair|info*`)
        }
    },
    {
        name: 'perfil',
        aliases: ['profile', 'eu'],
        description: 'Seu perfil: RPG, minijogos e brincadeiras',
        run: async (sock, msg, ctx) => {
            lembrar(ctx.senderId, ctx.sender)
            const p = perfil.obter(ctx.senderId, ctx.pushname)
            const j = jogador.pegar(ctx.senderId)
            if (j) P.regenerar(j)
            const jogos = Object.entries(p.jogos)
            const tot = jogos.reduce((a, [, s]) => ({ v: a.v + s.v, d: a.d + s.d, e: a.e + s.e }), { v: 0, d: 0, e: 0 })
            const g = j ? social.guildaDe(j) : null
            let t = `👤 *PERFIL — ${p.nome}*\n\n`
            t += j ? `⚔️ *RPG*\n${fichaTexto(j)}${g ? `\n🏰 Guilda: ${g.nome}` : ''}\n🏅 Conquistas: ${Object.keys(j.conquistas).length}/${CONQUISTAS.length}\n\n` : `⚔️ RPG: sem personagem (*${ctx.prefix}criar*)\n\n`
            t += `🎮 *Minijogos*: ${tot.v}V · ${tot.e}E · ${tot.d}D${jogos.length ? '\n' + jogos.map(([n, s]) => `• ${n}: ${s.v}V ${s.e}E ${s.d}D`).join('\n') : ''}\n\n`
            t += `🧠 Quiz: ${p.brincadeiras.quiz || 0} acertos · 🕵️ Adivinhe: ${p.brincadeiras.adivinhe || 0}\n🎲 Dados: ${p.dados.rolagens || 0} lançamentos · maior d20: ${p.dados.maiorD20 || 0}`
            jogador.salvar()
            await ctx.reply(t)
        }
    }
]
