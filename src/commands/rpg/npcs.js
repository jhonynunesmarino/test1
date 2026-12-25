// ============================================================
// 🧑‍🌾 NPCs: #npcs · #falar <nome> · #entregar <nome>
// ------------------------------------------------------------
// Missão de entrega: o NPC pede materiais e paga. Renova a cada 20 h.
// Verifica, retira, paga e grava o cooldown ANTES de qualquer await.
// ============================================================
const jogador = require('../../lib/jogador')
const E = require('../../lib/rpg/economia')
const P = require('../../lib/rpg/personagem')
const { carregar } = require('../../lib/conteudo')
const { AREAS } = require('../../lib/rpg/conteudo-rpg')
const { normalizar, formatarDuracao } = require('../../lib/util')
const { painel } = require('../../ui/whatsapp')
const { obter, conquistas, num, nomeItem } = require('./_comum')

const NPCS = carregar('npcs')
const ESPERA = 20 * 60 * 60 * 1000

const achar = (texto) => {
    const t = normalizar(texto)
    return t ? Object.keys(NPCS).find((id) => id === t || normalizar(NPCS[id].nome).includes(t)) || null : null
}

// Regra pura (testável): devolve o resultado da entrega
function entregar(j, id, agora = Date.now()) {
    const n = NPCS[id]
    if (j.nivel < n.nivelMin) return { ok: false, erro: `Requer nível ${n.nivelMin}.` }
    const falta = P.faltaPara(j, `npc:${id}`, agora)
    if (falta) return { ok: false, erro: `${n.nome} só terá outro pedido em ${formatarDuracao(falta)}.` }
    const tem = E.qtdDe(j, n.entrega.item)
    if (tem < n.entrega.qtd) return { ok: false, erro: `Faltam ${n.entrega.qtd - tem}x ${nomeItem(n.entrega.item)} (você tem ${tem}).` }
    P.iniciarCooldown(j, `npc:${id}`, ESPERA, agora)
    E.removerItem(j, n.entrega.item, n.entrega.qtd)
    E.ganharMoedas(j, n.premio.moedas)
    E.addItem(j, n.premio.item, n.premio.qtd)
    j.stats.entregas = (j.stats.entregas || 0) + 1
    return { ok: true, subiu: P.ganharXp(j, n.premio.xp), npc: n }
}

const pedido = (n) => `${n.entrega.qtd}x ${nomeItem(n.entrega.item)}`
const premio = (n) => `${num(n.premio.moedas)} 💰 · ${num(n.premio.xp)} XP · ${n.premio.qtd}x ${nomeItem(n.premio.item)}`

const comandos = [
    {
        name: 'npcs',
        aliases: ['npc'],
        description: 'Personagens do mundo e seus pedidos',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            await ctx.reply(painel('🧑‍🌾 NPCs', [
                { linhas: Object.entries(NPCS).map(([id, n]) => `${j.nivel >= n.nivelMin ? '✅' : '🔒'} ${n.emoji} *${n.nome}* (${id})\n   ${AREAS[n.area].nome} · nv ${n.nivelMin}+`) },
                { linhas: [`${ctx.prefix}falar nome`, `${ctx.prefix}entregar nome`] }
            ]))
        }
    },
    {
        name: 'falar',
        aliases: ['conversar'],
        description: 'Conversa com um NPC: #falar ferreiro',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const id = achar(ctx.text)
            if (!id) return ctx.reply(`Com quem? Veja *${ctx.prefix}npcs*.`)
            const n = NPCS[id]
            if (j.nivel < n.nivelMin) return ctx.reply(`🔒 ${n.nome} só fala com aventureiros nível ${n.nivelMin}+.`)
            await ctx.reply(`${n.emoji} *${n.nome}*\n_"${n.fala}"_\n\n📦 Pede: ${pedido(n)} (você tem ${E.qtdDe(j, n.entrega.item)})\n🎁 Paga: ${premio(n)}\n\nEntregar: *${ctx.prefix}entregar ${id}*`)
        }
    },
    {
        name: 'entregar',
        description: 'Entrega o pedido de um NPC',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const id = achar(ctx.text)
            if (!id) return ctx.reply(`Para quem? Veja *${ctx.prefix}npcs*.`)
            if (j.combate) return ctx.reply('⚔️ Termine o combate antes.')
            const r = entregar(j, id)
            if (!r.ok) return ctx.reply(`❌ ${r.erro}`)
            jogador.salvar()
            await ctx.reply(`✅ *${r.npc.nome}* agradece!\n🎁 ${premio(r.npc)}${r.subiu ? '\n🎉 *SUBIU DE NÍVEL!*' : ''}`)
            await conquistas(ctx, j)
        }
    }
]
comandos.entregar = entregar
module.exports = comandos
