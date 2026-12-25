// ============================================================
// ⚔️ COMBATE: #cacar · #chefe · #atacar · #habilidade · #fugir
// ------------------------------------------------------------
// Os mesmos #atacar/#habilidade/#fugir servem para o combate contra monstros
// E para o duelo entre jogadores (decide pelo estado de quem digitou).
// O estado do combate fica salvo na ficha: sobrevive a reinício do bot.
// ============================================================
const jogador = require('../../lib/jogador')
const C = require('../../lib/rpg/combate')
const mundo = require('../../lib/rpg/mundo')
const social = require('../../lib/rpg/social')
const { AREAS } = require('../../lib/rpg/conteudo-rpg')
const { obter, formatarDuracao } = require('./_comum')
const { statsDe } = require('../../lib/rpg/personagem')
const { custoMana } = require('../../lib/rpg/formulas')

const { painelCombate, enviarTela, linhasHabilidades, agir } = require('./_ui')
const { enviarBotoes } = require('../../utils/interactive')

// Se o jogador já está em combate, reabre o painel (recuperação de estado: nunca fica "preso" sem botões)
async function reabrir(sock, msg, ctx, j, aviso = '') {
    await painelCombate(sock, msg, ctx, `${aviso}${C.textoEstado(j)}`, j)
}

// Escolha de habilidade quando nenhuma foi indicada
function menuHabilidades(sock, msg, ctx, j) {
    const hab = linhasHabilidades(j)
    const s = statsDe(j)
    return enviarBotoes(sock, ctx.from, {
        text: `✨ *Escolha uma habilidade*\n💧 Mana: ${j.mana}\n\n${C.habilidadesDe(j).map((h, i) => `*${i + 1}.* ${h.emoji} ${h.nome} — 💧${custoMana(h, s)}`).join('\n')}`,
        buttons: [{ text: '✨ Habilidades', secoes: [{ titulo: 'Habilidades', linhas: hab }] }, { text: '↩️ Combate', id: 'combate' }],
        quoted: msg, dono: ctx.senderId
    })
}

module.exports = [
    {
        name: 'cacar',
        aliases: ['hunt', 'batalhar', 'lutar'],
        description: 'Caça um monstro: #cacar [área]',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            if (social.duelo(ctx.senderId)) return ctx.reply('⚔️ Você está em um duelo!')
            if (j.combate) return reabrir(sock, msg, ctx, j, '⚔️ Você já está em combate! Continue daqui:\n\n')
            if (j.vida <= 0) return ctx.reply('💀 Você está sem vida. Use *descansar* ou uma poção.')
            const r = mundo.cacar(j, ctx.text)
            if (!r.ok) return ctx.reply(`❌ ${r.erro}`)
            jogador.salvar()
            await painelCombate(sock, msg, ctx, `🌲 *${AREAS[r.area].emoji} ${AREAS[r.area].nome}*\nUm monstro apareceu!\n\n${C.textoEstado(j)}`, j)
        }
    },
    {
        name: 'chefe',
        aliases: ['boss'],
        description: 'Enfrenta o chefe da área (1x por hora)',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            if (social.duelo(ctx.senderId)) return ctx.reply('⚔️ Você está em um duelo!')
            if (j.combate) return reabrir(sock, msg, ctx, j, '⚔️ Você já está em combate! Continue daqui:\n\n')
            const r = mundo.chefe(j, ctx.text)
            if (!r.ok) return ctx.reply(r.falta ? `⏳ O chefe só reaparece em *${formatarDuracao(r.falta)}*.` : `❌ ${r.erro}`)
            jogador.salvar()
            await painelCombate(sock, msg, ctx, `👑 *CHEFE — ${AREAS[r.area].emoji} ${AREAS[r.area].nome}*\n\n${C.textoEstado(j)}\n\n_Dica: use poções e habilidades!_`, j)
        }
    },
    {
        name: 'combate',
        aliases: ['painel', 'lutando'],
        description: 'Reabre o painel do combate atual (botões)',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            if (!j.combate) {
                if (social.duelo(ctx.senderId)?.estado === 'ativo') return ctx.reply(`${social.textoDuelo(social.duelo(ctx.senderId))}\n\nUse *${ctx.prefix}atacar*, *${ctx.prefix}habilidade* ou *${ctx.prefix}usar*.`)
                return enviarTela(sock, msg, ctx, '⚠️ Você não está em combate.', { voltar: 'menu rpg', extra: { text: '🗡️ Caçar', id: 'cacar' } })
            }
            await reabrir(sock, msg, ctx, j)
        }
    },
    {
        name: 'atacar',
        aliases: ['atk', 'ataque'],
        description: 'Ataque básico no combate/duelo',
        run: (sock, msg, ctx) => agir(sock, msg, ctx, { tipo: 'atacar' }, { tipo: 'atacar' })
    },
    {
        name: 'habilidade',
        aliases: ['skill', 'hab', 'magia'],
        description: 'Usa uma habilidade: #habilidade <número> (sem número abre a lista)',
        run: async (sock, msg, ctx) => {
            const j0 = jogador.pegar(ctx.senderId)
            if (j0 && !ctx.args.length && (j0.combate || social.duelo(ctx.senderId)?.estado === 'ativo')) {
                return menuHabilidades(sock, msg, ctx, j0)
            }
            const resolver = (j) => {
                const h = C.acharHabilidade(j, ctx.args[0])
                return h ? { tipo: 'habilidade', habilidade: h } : { erro: `Habilidade não encontrada. Veja *${ctx.prefix}habilidades*.` }
            }
            return agir(sock, msg, ctx, resolver, resolver)
        }
    },
    {
        name: 'fugir',
        aliases: ['correr', 'run'],
        description: 'Foge do combate (ou desiste do duelo)',
        run: (sock, msg, ctx) => agir(sock, msg, ctx, { tipo: 'fugir' }, { tipo: 'desistir' })
    }
]
