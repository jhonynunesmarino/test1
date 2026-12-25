// ============================================================
// ⚒️ PROFISSÕES: #profissoes · #receitas · #fabricar · #aprimorar
// Regras em src/lib/rpg/profissoes.js (valida tudo antes de consumir).
// ============================================================
const jogador = require('../../lib/jogador')
const F = require('../../lib/rpg/profissoes')
const E = require('../../lib/rpg/economia')
const { ITENS } = require('../../lib/rpg/conteudo-rpg')
const { enviarBotoes } = require('../../utils/interactive')
const { obter, num, nomeItem } = require('./_comum')
const { enviarTela, statsItem, paginar } = require('./_ui')
const { normalizar } = require('../../lib/util')

const ingredientesTexto = (j, r) => Object.entries(r.ingredientes).map(([id, q]) => `${ITENS[id].emoji}${E.qtdDe(j, id)}/${q}`).join(' ')

module.exports = [
    {
        name: 'profissoes',
        aliases: ['profissao', 'oficio'],
        description: 'Suas profissões (ferreiro e alquimista) e atalhos',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const linhas = Object.entries(F.PROFISSOES).map(([k, r]) => {
                const p = j.profissoes[k]
                return `${r} — nível ${p.nivel}/${F.NIVEL_MAX_PROF}${p.nivel < F.NIVEL_MAX_PROF ? ` (${p.xp}/${F.xpParaProx(p.nivel)} xp)` : ' (máx)'}`
            })
            await enviarBotoes(sock, ctx.from, {
                text: `⚒️ *PROFISSÕES*\n\n${linhas.join('\n')}\n\n• *${ctx.prefix}receitas* — lista de receitas\n• *${ctx.prefix}fabricar <receita>* — fabrica\n• *${ctx.prefix}aprimorar <equip>* — +1 a +10 (+8% atk/def por nível)\n_Materiais: drops de monstros e *${ctx.prefix}loja materiais*._`,
                buttons: [{ text: '📖 Receitas', id: 'receitas' }, { text: '🔨 Aprimorar', id: 'aprimorar' }, { text: '↩️ Voltar', id: 'menu rpg' }],
                quoted: msg, dono: ctx.senderId
            })
        }
    },
    {
        name: 'receitas',
        aliases: ['recipes'],
        description: 'Lista receitas: #receitas [ferreiro|alquimista]',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const args = ctx.args.map(normalizar)
            const iPg = args.indexOf('pagina')
            const pagina = iPg >= 0 ? Number(args.splice(iPg, 2)[1]) : 1
            const t = args[0] || ''
            const prof = Object.keys(F.PROFISSOES).find((k) => k === t) || null
            if (t && !prof) return ctx.reply('❌ Use: ferreiro ou alquimista.')
            // liberadas primeiro; dentro de cada grupo, da mais básica à mais avançada
            const pode = (r) => j.nivel >= r.nivelMin && j.profissoes[r.profissao].nivel >= r.nivelProf
            const lista = [...F.receitasDe(prof)].sort((a, b) => pode(b) - pode(a) || a.nivelMin - b.nivelMin)
            const cmd = prof ? `receitas ${prof}` : 'receitas'
            const pg = paginar(lista, pagina, {
                cmd, voltar: 'profissoes',
                linha: (r) => ({ titulo: r.nome.slice(0, 24), descricao: `💰${r.moedas} · ${ingredientesTexto(j, r)}`, id: `fabricar ${r.id}` })
            })
            const linhas = lista.slice((pg.pagina - 1) * 8, pg.pagina * 8).map((r) =>
                `${pode(r) ? '✅' : '🔒'} *${r.nome}* (${r.id}) — ${F.PROFISSOES[r.profissao].split(' ')[0]}${r.nivelProf} nv${r.nivelMin} 💰${r.moedas}\n   ${ingredientesTexto(j, r)}`)
            await enviarBotoes(sock, ctx.from, {
                text: `📖 *RECEITAS*${prof ? ` — ${F.PROFISSOES[prof]}` : ''} (${pg.pagina}/${pg.total})\n\n${linhas.join('\n')}\n\n_Fabricar: *${ctx.prefix}fabricar id [qtd]* · Próxima: *${ctx.prefix}${cmd} pagina ${pg.pagina % pg.total + 1}*_`,
                buttons: [{ text: '🔨 Fabricar', secoes: [{ titulo: 'Receitas', linhas: pg.linhas }] }, { text: prof === 'ferreiro' ? '⚗️ Alquimista' : '⚒️ Ferreiro', id: `receitas ${prof === 'ferreiro' ? 'alquimista' : 'ferreiro'}` }, { text: '↩️ Voltar', id: 'profissoes' }],
                quoted: msg, dono: ctx.senderId
            })
        }
    },
    {
        name: 'fabricar',
        aliases: ['craft', 'forjar'],
        description: 'Fabrica um item: #fabricar <receita> [qtd]',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const args = [...ctx.args]
            let qtd = 1
            if (args.length > 1 && /^\d+$/.test(args[args.length - 1])) qtd = Number(args.pop())
            if (!args.length) return ctx.reply(`❌ Use: *${ctx.prefix}fabricar vida-m 3* (veja *${ctx.prefix}receitas*)`)
            const r = F.fabricar(j, F.resolverReceita(args.join(' ')), qtd)
            if (!r.ok) return ctx.reply(`❌ ${r.erro}`)
            jogador.salvar()
            await enviarTela(sock, msg, ctx, `🔨 Fabricou *${nomeItem(Object.keys(ITENS).find((k) => ITENS[k] === r.item))}* x${r.qtd} por 💰${num(r.custo)}.${r.subiu ? `\n🎉 Sua profissão ${F.PROFISSOES[r.profissao]} subiu de nível!` : ''}`, { voltar: 'receitas', atualizar: 'receitas' })
        }
    },
    {
        name: 'aprimorar',
        aliases: ['upgrade', 'melhorar'],
        description: 'Aprimora um equipamento: #aprimorar <item|slot>',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            if (!ctx.text) {
                const eq = Object.entries(j.equip).filter(([, id]) => id && (ITENS[id].atk || ITENS[id].def))
                const rows = eq.slice(0, 10).map(([slot, id]) => {
                    const nv = j.melhorias[id] || 0
                    return { titulo: `${ITENS[id].emoji} ${ITENS[id].nome}`.slice(0, 24), descricao: nv >= 10 ? 'Máximo +10' : `+${nv} → +${nv + 1} · 💰${F.custoAprimorar(ITENS[id], nv)} + ${ITENS[F.pedraPara(nv)].nome}`, id: `aprimorar ${slot}` }
                })
                return enviarTela(sock, msg, ctx, `🔨 *APRIMORAR*\nCada nível dá +8% de ataque/defesa do item (até +10). Precisa de moedas e *pedras de aprimoramento* (loja → materiais).\n\n${eq.map(([s, id]) => `${nomeItem(id)} +${j.melhorias[id] || 0}`).join('\n') || '_Nada equipado para aprimorar._'}`,
                    { voltar: 'profissoes', extra: rows.length ? { text: '🔨 Escolher', secoes: [{ titulo: 'Equipados', linhas: rows }] } : { text: '🏪 Pedras', id: 'loja materiais' } })
            }
            const r = F.aprimorar(j, ctx.text)
            if (!r.ok) return ctx.reply(`❌ ${r.erro}`)
            jogador.salvar()
            await enviarTela(sock, msg, ctx, `🔨 *${r.item.nome}* agora é *+${r.nivel}*!\n${statsItem(r.item)} (+${r.nivel * 8}% atk/def)\n💰 -${num(r.custo)} · ${ITENS[r.pedra].emoji} -1`, { voltar: 'aprimorar', atualizar: 'aprimorar' })
        }
    }
]
