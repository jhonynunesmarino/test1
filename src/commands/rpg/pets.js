// ============================================================
// 🐾 PETS: #pets · #pet · #alimentar · #guardarpet
// Ovos vêm da loja (especiais) e são chocados com #usar ovo.
// ============================================================
const jogador = require('../../lib/jogador')
const Pt = require('../../lib/rpg/pets')
const E = require('../../lib/rpg/economia')
const P = require('../../lib/rpg/personagem')
const { PETS, RARIDADES } = require('../../lib/rpg/conteudo-rpg')
const { enviarBotoes } = require('../../utils/interactive')
const { obter } = require('./_comum')
const { enviarTela } = require('./_ui')

module.exports = [
    {
        name: 'pets',
        aliases: ['meuspets', 'zoologico'],
        description: 'Seus pets e o pet ativo',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const ids = Object.keys(j.pets)
            if (!ids.length) return enviarTela(sock, msg, ctx, `🐾 *PETS*\nVocê ainda não tem pets.\nCompre um *ovo* na loja (especiais) e use *${ctx.prefix}usar ovo*.`, { voltar: 'menu rpg', extra: { text: '🥚 Ovos', id: 'loja especiais' } })
            const linhas = ids.map((id) => `${j.petAtivo === id ? '✅' : '▫️'} ${PETS[id].emoji} *${PETS[id].nome}* nv${j.pets[id].nivel}/${P.NIVEL_MAX_PET} ${RARIDADES[PETS[id].raridade]}\n   ${Pt.bonusTexto(id, j.pets[id].nivel)}`)
            await enviarBotoes(sock, ctx.from, {
                text: `🐾 *SEUS PETS*\n\n${linhas.join('\n')}\n\n🍖 Rações: ${E.qtdDe(j, 'racao-pet')}\n_Ativar: *${ctx.prefix}pet nome* · Evoluir: *${ctx.prefix}alimentar nome* (custa rações = nível atual)_`,
                buttons: [{ text: '🐾 Ativar pet', secoes: [{ titulo: 'Pets', linhas: ids.slice(0, 8).map((id) => ({ titulo: `${PETS[id].emoji} ${PETS[id].nome}`, descricao: `nv${j.pets[id].nivel} · ${Pt.bonusTexto(id, j.pets[id].nivel)}`, id: `pet ${id}` })).concat(ids.slice(0, 2).map((id) => ({ titulo: `🍖 Evoluir ${PETS[id].nome}`.slice(0, 24), descricao: 'Gasta rações', id: `alimentar ${id}` }))) }] }, { text: '🔄 Atualizar', id: 'pets' }, { text: '↩️ Voltar', id: 'menu rpg' }],
                quoted: msg, dono: ctx.senderId
            })
        }
    },
    {
        name: 'pet',
        description: 'Ativa um pet: #pet <nome>',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            if (!ctx.text) return ctx.reply(`❌ Use: *${ctx.prefix}pet lobinho* (veja *${ctx.prefix}pets*)`)
            const id = Pt.resolverPet(j, ctx.text)
            if (!id) return ctx.reply('❌ Você não tem esse pet.')
            const r = Pt.ativar(j, id)
            if (!r.ok) return ctx.reply(`❌ ${r.erro}`)
            jogador.salvar()
            await enviarTela(sock, msg, ctx, `${r.pet.emoji} *${r.pet.nome}* agora está ao seu lado!\n${Pt.bonusTexto(id, j.pets[id].nivel)}`, { voltar: 'pets', atualizar: 'pets' })
        }
    },
    {
        name: 'guardarpet',
        description: 'Guarda o pet ativo',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const r = Pt.guardar(j)
            if (!r.ok) return ctx.reply(`❌ ${r.erro}`)
            jogador.salvar()
            await enviarTela(sock, msg, ctx, `🐾 ${r.pet.nome} foi guardado.`, { voltar: 'pets', atualizar: 'pets' })
        }
    },
    {
        name: 'alimentar',
        aliases: ['evoluirpet'],
        description: 'Evolui um pet com rações: #alimentar <pet>',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const id = Pt.resolverPet(j, ctx.text) || (j.petAtivo && !ctx.text ? j.petAtivo : null)
            if (!id) return ctx.reply(`❌ Informe o pet: *${ctx.prefix}alimentar lobinho*`)
            const r = Pt.alimentar(j, id)
            if (!r.ok) return ctx.reply(`❌ ${r.erro}`)
            jogador.salvar()
            await enviarTela(sock, msg, ctx, `🍖 ${r.pet.emoji} *${r.pet.nome}* evoluiu para o nível *${r.nivel}*!\n${Pt.bonusTexto(id, r.nivel)}`, { voltar: 'pets', atualizar: 'pets' })
        }
    }
]
