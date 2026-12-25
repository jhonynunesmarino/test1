// ============================================================
// 🗺️ MUNDO: #areas · #explorar · #masmorra · #missoes · #evento
// ============================================================
const jogador = require('../../lib/jogador')
const mundo = require('../../lib/rpg/mundo')
const missoes = require('../../lib/rpg/missoes')
const C = require('../../lib/rpg/combate')
const social = require('../../lib/rpg/social')
const { AREAS, MASMORRAS, MONSTROS } = require('../../lib/rpg/conteudo-rpg')
const { enviarBotoes } = require('../../utils/interactive')
const { obter, conquistas, num, nomeItem, formatarDuracao } = require('./_comum')

const { painelCombate, enviarTela } = require('./_ui')

module.exports = [
    {
        name: 'areas',
        aliases: ['mapa', 'regioes'],
        description: 'Áreas de exploração e seus chefes',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const linhas = Object.entries(AREAS).map(([id, a]) => {
                const livre = j.nivel >= a.nivelMin
                const boss = MONSTROS[a.chefe]
                return `${livre ? '✅' : '🔒'} ${a.emoji} *${a.nome}* (${id}) — nv ${a.nivelMin}+\n   ${a.desc}\n   👑 Chefe: ${boss.emoji} ${boss.nome} (nv ${boss.nivel})`
            })
            await ctx.reply(`🗺️ *ÁREAS*\n\n${linhas.join('\n\n')}\n\n_Use: *${ctx.prefix}cacar floresta* · *${ctx.prefix}explorar caverna* · *${ctx.prefix}chefe*_`)
        }
    },
    {
        name: 'explorar',
        aliases: ['explore'],
        description: 'Explora uma área e encontra eventos (a cada 5 min)',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            if (social.duelo(ctx.senderId)) return ctx.reply('⚔️ Você está em um duelo!')
            const r = mundo.explorar(j, ctx.text)
            if (!r.ok) return ctx.reply(r.falta ? `⏳ Você está cansado de andar. Explore de novo em *${formatarDuracao(r.falta)}*.` : `❌ ${r.erro}`)
            jogador.salvar()
            const a = AREAS[r.area]
            let t = `${a.emoji} *${a.nome}*\n${r.evento.texto}`
            if (r.moedas) t += `\n💰 +${num(r.moedas)} moedas`
            if (r.item) t += `\n📦 ${nomeItem(r.item)}`
            if (r.cura) t += `\n❤️ +${num(r.cura)} de vida`
            if (r.xp) t += `\n✨ +${num(r.xp)} XP${r.subiu ? '\n🎉 *SUBIU DE NÍVEL!*' : ''}`
            if (r.dano) t += `\n💥 -${num(r.dano)} de vida`
            if (r.combate) {
                return painelCombate(sock, msg, ctx, `${t}\n\n${C.textoEstado(j)}`, j)
            }
            await ctx.reply(t)
            await conquistas(ctx, j)
        }
    },
    {
        name: 'masmorra',
        aliases: ['dungeon', 'masmorras'],
        description: 'Masmorras: #masmorra (lista) · #masmorra <nome> (entra)',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            if (!ctx.text) {
                const linhas = Object.entries(MASMORRAS).map(([id, m]) =>
                    `${j.nivel >= m.nivelMin ? '✅' : '🔒'} ${m.emoji} *${m.nome}* (${id}) — nv ${m.nivelMin}+ · ${m.andares.length} andares\n   🎁 ${num(m.bonus.xp)} XP · ${num(m.bonus.moedas)} 💰 + itens`)
                const rows = Object.entries(MASMORRAS).filter(([, m]) => j.nivel >= m.nivelMin).slice(0, 10).map(([id, m]) => ({ titulo: `${m.emoji} ${m.nome}`, descricao: `${m.andares.length} andares · nv ${m.nivelMin}+`, id: `masmorra ${id}` }))
                return enviarBotoes(sock, ctx.from, { text: `🏰 *MASMORRAS*\n_Sem recuperar vida entre os andares. Fugir encerra a masmorra._\n\n${linhas.join('\n\n')}\n\nEntrar: *${ctx.prefix}masmorra ninho-goblin*`, buttons: [...(rows.length ? [{ text: '🏰 Entrar', secoes: [{ titulo: 'Masmorras', linhas: rows }] }] : []), { text: '🔄 Atualizar', id: 'masmorra' }, { text: '↩️ Voltar', id: 'menu rpg' }], quoted: msg, dono: ctx.senderId })
            }
            if (social.duelo(ctx.senderId)) return ctx.reply('⚔️ Você está em um duelo!')
            if (j.combate) return painelCombate(sock, msg, ctx, `⚔️ Você já está em combate! Continue daqui:\n\n${C.textoEstado(j)}`, j)
            const id = mundo.resolverMasmorra(j, ctx.text)
            if (!id) return ctx.reply('❌ Masmorra não encontrada. Veja a lista com *masmorra*.')
            const r = mundo.entrarMasmorra(j, id)
            if (!r.ok) return ctx.reply(r.falta ? `⏳ Você só pode entrar de novo em *${formatarDuracao(r.falta)}*.` : `❌ ${r.erro}`)
            jogador.salvar()
            await painelCombate(sock, msg, ctx, `${MASMORRAS[id].emoji} *${MASMORRAS[id].nome}*\nVocê entra na masmorra...\n\n${C.textoEstado(j)}`, j)
        }
    },
    {
        name: 'missoes',
        aliases: ['missao', 'quests'],
        description: 'Missões diárias (use #missoes coletar)',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            if (/^(coletar|resgatar|pegar)$/i.test(ctx.args[0] || '')) {
                const r = missoes.coletar(j)
                if (!r.ok) return ctx.reply('❌ Nenhuma missão concluída para coletar.')
                jogador.salvar()
                await ctx.reply(`🎁 *${r.qtd} missão(ões) coletada(s)!*\n💰 +${num(r.moedas)} · ✨ +${num(r.xp)} XP${r.subiu ? '\n🎉 *SUBIU DE NÍVEL!*' : ''}`)
                return conquistas(ctx, j)
            }
            jogador.salvar()
            const linhas = j.missoes.lista.map((m, i) => {
                const ok = m.progresso >= m.meta
                return `${m.coletada ? '✅' : ok ? '🎉' : '▫️'} *${i + 1}.* ${m.texto}\n   ${num(m.progresso)}/${num(m.meta)} · 🎁 ${num(m.xp)} XP + ${num(m.moedas)} 💰${m.coletada ? ' _(coletada)_' : ok ? ' ← pronta!' : ''}`
            })
            await ctx.reply(`📜 *MISSÕES DE HOJE*\n\n${linhas.join('\n\n')}\n\n_Colete com *${ctx.prefix}missoes coletar*. Renovam à meia-noite._`)
        }
    },
    {
        name: 'evento',
        aliases: ['eventodia', 'hoje'],
        description: 'Evento do dia (bônus de XP/moedas)',
        run: (sock, msg, ctx) => {
            const e = missoes.eventoDoDia()
            return ctx.reply(`${e.emoji} *EVENTO DO DIA: ${e.nome}*\n${e.desc}\n\n_Vale para caça, missões, trabalho e masmorras._`)
        }
    }
]
