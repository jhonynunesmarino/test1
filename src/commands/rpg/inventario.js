// ============================================================
// 🎒 INVENTÁRIO: #inventario · #equipamentos · #equipar · #desequipar · #usar · #pocoes
// ------------------------------------------------------------
// Tudo o que aparece aqui vem da MESMA ficha (j.inventario / j.equip) que a loja,
// o combate e o descanso usam: comprar na loja → aparece aqui; poção daqui → vale em combate.
// ============================================================
const jogador = require('../../lib/jogador')
const E = require('../../lib/rpg/economia')
const C = require('../../lib/rpg/combate')
const P = require('../../lib/rpg/personagem')
const uso = require('../../lib/rpg/uso')
const social = require('../../lib/rpg/social')
const { ITENS, SLOTS, RARIDADES } = require('../../lib/rpg/conteudo-rpg')
const { enviarBotoes } = require('../../utils/interactive')
const { obter, num, nomeItem } = require('./_comum')
const { statsItem, enviarTela, painelCombate, agir, paginar } = require('./_ui')
const { pc, buffsTexto } = require('./_comum')
const { normalizar } = require('../../lib/util')

const CATS = { armas: '⚔️ Armas', armaduras: '🛡️ Armaduras', acessorios: '💍 Acessórios', pocoes: '🧪 Poções', pergaminhos: '📜 Pergaminhos', materiais: '📦 Materiais', especiais: '🎁 Especiais', exclusivos: '🏆 Exclusivos' }
const ALIAS_SLOT = { elmo: 'capacete', capacete: 'capacete', peitoral: 'armadura', armadura: 'armadura', arma: 'arma', luva: 'luvas', luvas: 'luvas', bota: 'botas', botas: 'botas', anel: 'anel', amuleto: 'amuleto', colar: 'amuleto', acessorio: 'acessorio', reliquia: 'acessorio', escudo: 'secundaria', secundaria: 'secundaria', secundario: 'secundaria', offhand: 'secundaria', capa: 'capa', manto: 'capa' }

const linhaEquip = (j) => Object.entries(SLOTS).map(([s, r]) => `${r}: ${j.equip[s] ? `${nomeItem(j.equip[s])}${j.melhorias[j.equip[s]] ? ` +${j.melhorias[j.equip[s]]}` : ''}` : '—'}`).join('\n')

// Itens usáveis fora de combate (poções, pergaminhos, ovos, caixas)
const usaveis = (j) => Object.keys(j.inventario).filter((id) => ['pocao', 'pergaminho', 'especial'].includes(ITENS[id]?.tipo) && !(ITENS[id].classes && !ITENS[id].classes.includes(j.classe)))

// Lista (select) paginada de itens usáveis com o comando já pronto
function listaUsar(j, voltar = 'menu rpg', pagina = 1) {
    return paginar(usaveis(j), pagina, { cmd: 'usar', voltar, linha: (id) => ({ titulo: `${ITENS[id].emoji} ${ITENS[id].nome}`, descricao: `x${j.inventario[id]} · ${statsItem(ITENS[id]) || ITENS[id].desc}`.slice(0, 70), id: `usar ${id}` }) }).linhas
}
// itens da mochila que a classe pode equipar, organizados por slot
const equipaveis = (j) => Object.keys(j.inventario).filter((id) => ITENS[id]?.slot && (!ITENS[id].classes || ITENS[id].classes.includes(j.classe)))
    .sort((a, b) => Object.keys(SLOTS).indexOf(ITENS[a].slot) - Object.keys(SLOTS).indexOf(ITENS[b].slot) || ITENS[a].nivelMin - ITENS[b].nivelMin)
const listaEquipar = (j, pagina = 1) => paginar(equipaveis(j), pagina, { cmd: 'equipar', voltar: 'equipamentos', linha: (id) => ({ titulo: `${ITENS[id].emoji} ${ITENS[id].nome}`.slice(0, 24), descricao: `${j.nivel < ITENS[id].nivelMin ? `🔒nv${ITENS[id].nivelMin} · ` : ''}${statsItem(ITENS[id])}`.slice(0, 70), id: `equipar ${id}` }) })

module.exports = [
    {
        name: 'inventario',
        aliases: ['inv', 'mochila', 'bag'],
        description: 'Mochila: #inventario [categoria]',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const cat = ctx.args[0] ? normalizar(ctx.args[0]) : ''
            const catMapa = { pocoes: 'pocoes', pocao: 'pocoes', armas: 'armas', arma: 'armas', armaduras: 'armaduras', armadura: 'armaduras', acessorios: 'acessorios', materiais: 'materiais', pergaminhos: 'pergaminhos', especiais: 'especiais' }
            const nav = { voltar: 'menu rpg', atualizar: cat ? `inventario ${cat}` : 'inventario', extra: { text: '📂 Categorias', secoes: [{ titulo: 'Categorias', linhas: [{ titulo: '🎒 Tudo', descricao: 'Resumo da mochila', id: 'inventario' }, ...Object.entries(CATS).map(([k, r]) => ({ titulo: r, descricao: `${Object.keys(j.inventario).filter((id) => ITENS[id]?.categoria === k).length} tipo(s) de item`, id: `inventario ${k}` }))].slice(0, 9) }] } }
            if (cat && !catMapa[cat]) return ctx.reply(`❌ Categoria inválida. Use: ${Object.keys(CATS).join(', ')}`)
            if (cat) {
                const k = catMapa[cat]
                const ids = Object.keys(j.inventario).filter((id) => ITENS[id]?.categoria === k)
                const linhas = ids.map((id) => `${nomeItem(id)} x${j.inventario[id]} ${ITENS[id].raridade !== 'comum' ? `· ${RARIDADES[ITENS[id].raridade]}` : ''}`)
                return enviarTela(sock, msg, ctx, `🎒 *${CATS[k]}* — 💰${num(j.moedas)}\n\n${linhas.join('\n') || '_Nada aqui._'}`, nav)
            }
            const resumo = Object.entries(CATS).map(([k, r]) => {
                const ids = Object.keys(j.inventario).filter((id) => ITENS[id]?.categoria === k)
                const total = ids.reduce((a, id) => a + j.inventario[id], 0)
                return ids.length ? `${r}: ${total} (${ids.length} tipo${ids.length > 1 ? 's' : ''})` : null
            }).filter(Boolean)
            const pocoes = Object.keys(j.inventario).filter((id) => ITENS[id]?.tipo === 'pocao').map((id) => `${nomeItem(id)} x${j.inventario[id]}`)
            const buffs = P.buffsAtivos(j)
            await enviarTela(sock, msg, ctx,
                `🎒 *INVENTÁRIO* — 💰${num(j.moedas)}\n\n*Equipado*\n${linhaEquip(j)}\n\n` +
                (resumo.length ? `*Mochila*\n${resumo.join('\n')}\n` : '_Mochila vazia._\n') +
                (pocoes.length ? `\n*🧪 Poções*\n${pocoes.join('\n')}\n` : '') +
                (buffs.length ? `\n✨ Ativo: ${buffs.map((b) => `${b.nome} (${Math.ceil((b.ate - Date.now()) / 60000)}min)`).join(', ')}\n` : '') +
                `\n_${ctx.prefix}equipar · ${ctx.prefix}usar · ${ctx.prefix}vender · ${ctx.prefix}inventario <categoria>_`, nav)
        }
    },
    {
        name: 'equipamentos',
        aliases: ['equipado', 'gear'],
        description: 'Mostra o que você veste e os bônus totais',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const s = P.statsDe(j)
            const b = P.bonusEquip(j)
            const linhas = equipaveis(j).length ? listaEquipar(j).linhas : []
            await enviarTela(sock, msg, ctx,
                `🛡️ *EQUIPAMENTOS*\n\n${linhaEquip(j)}\n\n*Bônus dos itens:* ${[b.atk && `⚔️+${b.atk}`, b.def && `🛡️+${b.def}`, b.vida && `❤️+${b.vida}`, b.mana && `💧+${b.mana}`, b.crit && `🎯+${pc(b.crit)}`, b.esquiva && `💨+${pc(b.esquiva)}`, b.precisao && `🔍+${pc(b.precisao)}`, b.sorte && `🍀+${pc(b.sorte)}`, b.velocidade && `🏃+${pc(b.velocidade)}`, b.resElem && `🌀+${pc(b.resElem)}`, b.reducao && `🧱+${pc(b.reducao)}`].filter(Boolean).join(' ') || '—'}\n*Total:* ⚔️${s.atk} 🛡️${s.def} 🎯${pc(s.crit)} 💨${pc(s.esquiva)}`,
                { voltar: 'menu rpg', atualizar: 'equipamentos', extra: linhas.length ? { text: '🔧 Trocar item', secoes: [{ titulo: 'Na mochila', linhas }] } : null })
        }
    },
    {
        name: 'equipar',
        aliases: ['equip'],
        description: 'Equipa uma arma, armadura, capacete, luvas, botas, anel, amuleto ou relíquia',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            if (j.combate || social.duelo(ctx.senderId)) return ctx.reply('⚔️ Não dá para trocar de equipamento em combate.')
            const candidatos = Object.keys(j.inventario).filter((id) => ITENS[id]?.slot)
            if (!ctx.text || ctx.args[0] === 'pagina') {
                const pag = listaEquipar(j, ctx.args[1])
                if (!candidatos.length) return enviarTela(sock, msg, ctx, '🎒 Você não tem equipamentos na mochila. Veja a *loja*.', { voltar: 'menu rpg', extra: { text: '🏪 Loja', id: 'loja' } })
                return enviarTela(sock, msg, ctx, `🔧 *EQUIPAR* (página ${pag.pagina}/${pag.total})\nEscolha um item da mochila. Itens de outra classe ficam de fora.`,
                    { voltar: 'equipamentos', extra: { text: '🔧 Escolher', secoes: [{ titulo: `Mochila ${pag.pagina}/${pag.total}`, linhas: pag.linhas }] } })
            }
            const id = E.resolverItem(ctx.text, candidatos)
            if (!id) return ctx.reply('❌ Você não tem esse equipamento no inventário.')
            const r = E.equipar(j, id)
            if (!r.ok) return ctx.reply(`❌ ${r.erro}`)
            jogador.salvar()
            const s = P.statsDe(j)
            await enviarTela(sock, msg, ctx, `✅ Equipou *${nomeItem(id)}*${r.trocou ? ` (guardou ${r.trocou.nome})` : ''}${r.guardou ? ` · ${r.guardou.nome} voltou à mochila (arma de duas mãos)` : ''}.\n⚔️ Ataque ${s.atk} · 🛡️ Defesa ${s.def} · 🎯 ${Math.round(s.crit * 100)}% · 💨 ${Math.round(s.esquiva * 100)}%`, { voltar: 'equipamentos', atualizar: 'equipamentos' })
        }
    },
    {
        name: 'desequipar',
        aliases: ['unequip', 'tirar'],
        description: 'Remove um equipamento: #desequipar arma|armadura|capacete|luvas|botas|anel|amuleto|acessorio',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            if (j.combate || social.duelo(ctx.senderId)) return ctx.reply('⚔️ Não dá para trocar de equipamento em combate.')
            const t = normalizar(ctx.args[0] || '')
            if (!t) {
                const ocupados = Object.entries(j.equip).filter(([, id]) => id)
                return enviarTela(sock, msg, ctx, `🧤 *DESEQUIPAR*\nEscolha o que guardar na mochila.`, { voltar: 'equipamentos', extra: ocupados.length ? { text: '🧤 Escolher', secoes: [{ titulo: 'Equipado', linhas: ocupados.slice(0, 10).map(([slot, id]) => ({ titulo: `${ITENS[id].emoji} ${ITENS[id].nome}`, descricao: SLOTS[slot], id: `desequipar ${slot}` })) }] } : null })
            }
            const r = E.desequipar(j, ALIAS_SLOT[t] || t)
            if (!r.ok) return ctx.reply(`❌ ${r.erro}`)
            jogador.salvar()
            await enviarTela(sock, msg, ctx, `✅ Guardou *${nomeItem(r.id)}* na mochila.`, { voltar: 'equipamentos', atualizar: 'equipamentos' })
        }
    },
    {
        name: 'usar',
        aliases: ['use', 'pocao'],
        description: 'Usa poção/pergaminho/item: #usar [item] (em combate gasta o turno)',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const duelo = social.duelo(ctx.senderId)
            const usa = usaveis(j)
            if (!ctx.text || ctx.args[0] === 'pagina') {
                if (j.combate) {
                    return painelCombate(sock, msg, ctx, `🧪 *Itens de combate*\n${C.textoEstado(j)}\n\nEscolha na lista ou volte ao painel.`, j)
                }
                if (!usa.length) return enviarTela(sock, msg, ctx, '❌ Você não tem itens usáveis. Compre na *loja*.', { voltar: 'menu rpg', extra: { text: '🏪 Loja', id: 'loja pocoes' } })
                return enviarBotoes(sock, ctx.from, {
                    text: `🧪 *USAR ITEM*\n❤️ ${j.vida} · 💧 ${j.mana}\n${buffsTexto(j).join('\n')}\n\n${usa.length} itens usáveis — escolha na lista.`,
                    buttons: [{ text: '🧪 Escolher item', secoes: [{ titulo: 'Itens', linhas: listaUsar(j, 'menu rpg', ctx.args[1]) }] }, { text: '↩️ Voltar', id: 'menu rpg' }],
                    quoted: msg, dono: ctx.senderId
                })
            }
            const id = E.resolverItem(ctx.text, usa)
            if (!id) return ctx.reply('❌ Você não tem esse item (ou ele não pode ser usado).')
            if (j.combate || duelo?.estado === 'ativo') return agir(sock, msg, ctx, { tipo: 'item', item: id }, { tipo: 'item', item: id })
            if (duelo) return ctx.reply('⚔️ Você está em um duelo pendente.')
            const r = E.aplicarPocao(j, id)
            if (!r.ok) return ctx.reply(`❌ ${r.erro}`)
            jogador.salvar()
            await enviarTela(sock, msg, ctx, `${uso.textoUso(r)}\n❤️ ${j.vida} · 💧 ${j.mana}`, { voltar: 'usar', atualizar: 'usar', extra: null })
        }
    },
    {
        name: 'pocoes',
        aliases: ['pocoesmenu'],
        description: 'Lista suas poções (em combate abre o seletor)',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const ids = Object.keys(j.inventario).filter((id) => ITENS[id]?.tipo === 'pocao' && !(ITENS[id].classes && !ITENS[id].classes.includes(j.classe)))
                .sort((x, y) => ITENS[x].nivelMin - ITENS[y].nivelMin)
            if (j.combate) return painelCombate(sock, msg, ctx, `🧪 *Poções*\n${C.textoEstado(j)}`, j)
            const ativos = buffsTexto(j)
            if (!ids.length) return enviarTela(sock, msg, ctx, `🧪 Você não tem poções. Compre na *loja*.${ativos.length ? `\n\n*Efeitos ativos:*\n${ativos.join('\n')}` : ''}`, { voltar: 'menu rpg', extra: { text: '🏪 Loja', id: 'loja pocoes' } })
            const pag = paginar(ids, ctx.args[0] === 'pagina' ? ctx.args[1] : 1, { cmd: 'pocoes', linha: (id) => ({ titulo: `${ITENS[id].emoji} ${ITENS[id].nome}`.slice(0, 24), descricao: `x${j.inventario[id]} · ${statsItem(ITENS[id])}`.slice(0, 70), id: `usar ${id}` }) })
            await enviarBotoes(sock, ctx.from, {
                text: `🧪 *SUAS POÇÕES* (${pag.pagina}/${pag.total})\n❤️ ${j.vida} · 💧 ${j.mana}${ativos.length ? `\n\n*Efeitos ativos:*\n${ativos.join('\n')}` : ''}\n\n${ids.slice((pag.pagina - 1) * 8, pag.pagina * 8).map((id) => `${nomeItem(id)} x${j.inventario[id]} — ${statsItem(ITENS[id])}`).join('\n')}`,
                buttons: [{ text: '🧪 Usar poção', secoes: [{ titulo: 'Poções', linhas: pag.linhas }] }, { text: '↩️ Voltar', id: 'menu rpg' }],
                quoted: msg, dono: ctx.senderId
            })
        }
    }
]
