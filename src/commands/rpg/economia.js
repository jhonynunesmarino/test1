// ============================================================
// 💰 ECONOMIA: #trabalhar · #diario · #loja · #comprar · #vender · #transferir
// As regras (validação, taxa, cooldown) estão em src/lib/rpg/economia.js.
// ============================================================
const jogador = require('../../lib/jogador')
const E = require('../../lib/rpg/economia')
const missoes = require('../../lib/rpg/missoes')
const P = require('../../lib/rpg/personagem')
const { ITENS, CLASSES, RARIDADES, SLOTS } = require('../../lib/rpg/conteudo-rpg')
const { statsItem, enviarTela } = require('./_ui')
const { enviarBotoes } = require('../../utils/interactive')
const { normalizar } = require('../../lib/util')
const { obter, ocupado, alvoJogador, conquistas, num, nomeItem, formatarDuracao } = require('./_comum')
const { jidDe } = require('../../lib/identidade')
const { limitar } = require('../../lib/limite')

// Último argumento numérico vira quantidade; o resto é o nome do item
function itemEQuantidade(args) {
    let qtd = 1
    const resto = [...args]
    if (resto.length > 1 && /^\d+$/.test(resto[resto.length - 1])) qtd = Number(resto.pop())
    return { nome: resto.join(' '), qtd }
}

const POR_PAGINA = 8
const CATS_LOJA = { armas: '⚔️ Armas', armaduras: '🛡️ Armaduras', acessorios: '💍 Acessórios', pocoes: '🧪 Poções', exclusivos: '🏆 Exclusivos', pergaminhos: '📜 Pergaminhos', materiais: '📦 Materiais', especiais: '🎁 Especiais' }
const EMOJI_RAR = { comum: '⚪', incomum: '🟢', raro: '🔵', epico: '🟣', lendario: '🟠', mitico: '🔴' }

// Texto resumido de um item da loja (nome, raridade, preço, bloqueios e atributos)
function linhaLoja(j, id) {
    const it = ITENS[id]
    const trava = []
    if (j.nivel < it.nivelMin) trava.push(`🔒nv${it.nivelMin}`)
    if (it.reqChefes && (j.stats.chefes || 0) < it.reqChefes) trava.push(`👑${it.reqChefes} chefes`)
    if (it.classes && !it.classes.includes(j.classe)) trava.push(`🚫${it.classes.map((c) => CLASSES[c].nome).join('/')}`)
    if (it.estoqueDia) trava.push(`📦${E.estoqueRestante(j, id)}/${it.estoqueDia} hoje`)
    return `${it.emoji} *${it.nome}* ${EMOJI_RAR[it.raridade] || ''} — 💰${num(it.preco)} ${trava.join(' ')}\n   ${statsItem(it) || it.desc}`
}

// Detalhe completo de um item (usado por #item e pelo botão de cada linha da loja)
function detalheItem(j, id) {
    const it = ITENS[id]
    const req = [`nível ${it.nivelMin}`, it.reqChefes && `${it.reqChefes} chefes derrotados`, it.classes && `classe: ${it.classes.map((c) => CLASSES[c].nome).join(', ')}`].filter(Boolean).join(' · ')
    const melhoria = j.melhorias[id] ? ` (+${j.melhorias[id]})` : ''
    const slot = it.slot ? `\n🧩 Slot: ${it.slot}` : ''
    return `${it.emoji} *${it.nome}*${melhoria}\n${RARIDADES[it.raridade] || ''} · ${CATS_LOJA[it.categoria] || it.tipo}${slot}\n` +
        `📝 ${it.desc}\n📊 ${statsItem(it) || '—'}\n` +
        `📋 Requer: ${req}\n` +
        (it.loja ? `💰 Preço: ${num(it.preco)}${it.estoqueDia ? ` · estoque hoje: ${E.estoqueRestante(j, id)}/${it.estoqueDia}` : ''}\n` : '🛠️ Não vendido na loja (fabricação/drop)\n') +
        `💱 Venda: ${num(it.venda || 0)} · Você tem: ${E.qtdDe(j, id)}`
}

module.exports = [
    {
        name: 'trabalhar',
        aliases: ['work'],
        description: 'Ganha moedas e XP (a cada 1 hora)',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const bloqueio = ocupado(j, ctx.senderId)
            if (bloqueio) return ctx.reply(bloqueio)
            const ev = missoes.eventoDoDia()
            const r = E.trabalhar(j, { multMoedas: ev.moedas, multXp: ev.xp })
            if (!r.ok) return ctx.reply(`⏳ Descanse mais *${formatarDuracao(r.falta)}* antes de trabalhar de novo.`)
            missoes.registrarProgresso(j, 'trabalhar', 1)
            jogador.salvar()
            await ctx.reply(`${r.trabalho.emoji} Você trabalhou como *${r.trabalho.nome}* e ganhou *${num(r.moedas)}* moedas e *${num(r.xp)}* XP.${r.subiu ? `\n🎉 Subiu para o nível *${j.nivel}*! Use *distribuir*.` : ''}`)
            await conquistas(ctx, j)
        }
    },
    {
        name: 'diario',
        aliases: ['daily'],
        description: 'Recompensa diária (a cada 24 h, com sequência)',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const r = E.diario(j, { multMoedas: missoes.eventoDoDia().moedas })
            if (!r.ok) return ctx.reply(`⏳ Você já pegou o diário. Volte em *${formatarDuracao(r.falta)}*.`)
            jogador.salvar()
            await ctx.reply(`🎁 *RECOMPENSA DIÁRIA*\n💰 +${num(r.moedas)} moedas · ✨ +${num(r.xp)} XP · 🧪 +1 Poção de Vida Pequena\n🔥 Sequência: *${r.sequencia}* dia(s)${r.subiu ? `\n🎉 Subiu para o nível *${j.nivel}*!` : ''}`)
            await conquistas(ctx, j)
        }
    },
    {
        name: 'loja',
        aliases: ['shop', 'mercado'],
        description: 'Loja: #loja [categoria] [classe] [raridade] [slot] [página]  (armas, armaduras, acessorios, pocoes, exclusivos, pergaminhos, materiais, especiais)',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            let cat = null, pagina = 1, classe = null, raridade = null, slot = null
            const SLOT_TXT = { arma: 'arma', armadura: 'armadura', capacete: 'capacete', elmo: 'capacete', luvas: 'luvas', botas: 'botas', capa: 'capa', escudo: 'secundaria', secundaria: 'secundaria', anel: 'anel', amuleto: 'amuleto', reliquia: 'acessorio' }
            for (const a of ctx.args) {
                const t = normalizar(a)
                if (RARIDADES[t]) raridade = t
                else if (SLOT_TXT[t]) slot = SLOT_TXT[t]
                else if (E.CATEGORIAS_LOJA[t]) cat = t
                else if (/^\d+$/.test(t)) pagina = Math.max(1, Number(t))
                else if (P.acharClasse(t)) classe = P.acharClasse(t)
                else return ctx.reply(`❌ Filtro inválido: *${a}*. Categorias: ${Object.keys(E.CATEGORIAS_LOJA).join(', ')} · raridades: ${Object.keys(RARIDADES).join(', ')} · slots: ${Object.keys(SLOT_TXT).join(', ')} · classes: ${Object.keys(CLASSES).join(', ')}`)
            }
            // tela inicial: categorias
            if (!cat) {
                const contagem = (k) => E.itensDaLoja(j, k, { classe, raridade, slot }).length
                const linhas = Object.entries(CATS_LOJA).map(([k, r]) => ({ titulo: r, descricao: `${contagem(k)} item(ns)${classe ? ` p/ ${CLASSES[classe].nome}` : ''}`, id: `loja ${k}${classe ? ' ' + classe : ''}${raridade ? ' ' + raridade : ''}${slot ? ' ' + slot : ''}` }))
                return enviarBotoes(sock, ctx.from, {
                    text: `🏪 *LOJA*\n💰 Você tem: ${num(j.moedas)} · ${CLASSES[j.classe].emoji} ${CLASSES[j.classe].nome} · nv ${j.nivel}\n\n${Object.values(CATS_LOJA).join('\n')}\n\n_Itens da sua classe. Filtros: classe, raridade, slot — ex.: *${ctx.prefix}loja armaduras raro capacete*_\n_Comparar com o que você veste: *${ctx.prefix}comparar nome*_\n_Detalhes: *${ctx.prefix}item nome* · Comprar: *${ctx.prefix}comprar nome [qtd]*_`,
                    buttons: [{ text: '📂 Categorias', secoes: [{ titulo: 'Categorias', linhas }] }, { text: '🔄 Atualizar', id: 'loja' }, { text: '↩️ Voltar', id: 'menu rpg' }],
                    quoted: msg, dono: ctx.senderId
                })
            }
            const ids = E.itensDaLoja(j, cat, { classe, todasClasses: false, raridade, slot })
            const paginas = Math.max(1, Math.ceil(ids.length / POR_PAGINA))
            pagina = Math.min(pagina, paginas)
            const fatia = ids.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)
            const sufixo = `${classe ? ' ' + classe : ''}${raridade ? ' ' + raridade : ''}${slot ? ' ' + slot : ''}`
            const linhas = fatia.map((id) => ({ titulo: `${ITENS[id].emoji} ${ITENS[id].nome}`, descricao: `💰${num(ITENS[id].preco)}${j.nivel < ITENS[id].nivelMin ? ` 🔒nv${ITENS[id].nivelMin}` : ''}`, id: `item ${id}` }))
            if (pagina > 1) linhas.push({ titulo: '◀️ Página anterior', descricao: `Página ${pagina - 1}/${paginas}`, id: `loja ${cat}${sufixo} ${pagina - 1}` })
            if (pagina < paginas) linhas.push({ titulo: '▶️ Próxima página', descricao: `Página ${pagina + 1}/${paginas}`, id: `loja ${cat}${sufixo} ${pagina + 1}` })
            await enviarBotoes(sock, ctx.from, {
                text: `🏪 *LOJA — ${CATS_LOJA[cat]}* (${pagina}/${paginas})${classe ? ` · ${CLASSES[classe].nome}` : ''}${raridade ? ` · ${RARIDADES[raridade]}` : ''}${slot ? ` · ${SLOTS[slot] || slot}` : ''}\n💰 Você tem: ${num(j.moedas)}\n\n${fatia.map((id) => linhaLoja(j, id)).join('\n') || '_Nenhum item disponível._'}\n\n_Toque em um item para ver detalhes e comprar._`,
                buttons: [
                    ...(linhas.length ? [{ text: '🛒 Itens', secoes: [{ titulo: 'Itens', linhas }] }] : []),
                    { text: '🔄 Atualizar', id: `loja ${cat}${sufixo} ${pagina}` },
                    { text: '↩️ Voltar', id: 'loja' }
                ],
                quoted: msg, dono: ctx.senderId
            })
        }
    },
    {
        name: 'item',
        aliases: ['info', 'detalhes'],
        description: 'Detalhes de um item: #item <nome>',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            if (!ctx.text) return ctx.reply(`❌ Use: *${ctx.prefix}item espada de ferro*`)
            const pool = [...new Set([...E.itensDaLoja(j, null, { todasClasses: true }), ...Object.keys(j.inventario), ...Object.values(j.equip).filter(Boolean)])]
            const id = E.resolverItem(ctx.text, pool)
            if (!id) return ctx.reply('❌ Item não encontrado.')
            const it = ITENS[id]
            const botoes = []
            const bloqueio = it.loja ? E.motivoBloqueio(j, id, 1) : 'não vendido'
            if (it.loja && !bloqueio) botoes.push({ text: '🛒 Comprar 1', id: `comprar ${id} 1` })
            if (it.loja && !bloqueio && !it.slot) botoes.push({ text: '🛒 Comprar 5', id: `comprar ${id} 5` })
            if (E.qtdDe(j, id) > 0) botoes.push(it.slot ? { text: '🔧 Equipar', id: `equipar ${id}` } : { text: '💱 Vender 1', id: `vender ${id} 1` })
            botoes.push({ text: '↩️ Loja', id: `loja ${it.categoria || ''}` })
            await enviarBotoes(sock, ctx.from, {
                text: `${detalheItem(j, id)}${it.loja && bloqueio ? `\n\n⚠️ ${bloqueio}` : ''}`,
                buttons: botoes.slice(0, 3), quoted: msg, dono: ctx.senderId
            })
        }
    },
    {
        name: 'comprar',
        aliases: ['buy'],
        description: 'Compra um item: #comprar <item> [qtd]',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const { nome, qtd } = itemEQuantidade(ctx.args)
            if (!nome) return ctx.reply(`❌ Use: *${ctx.prefix}comprar poção de vida pequena 3*`)
            const id = E.resolverItem(nome, E.itensDaLoja(j, null, { todasClasses: true }))
            if (!id) return ctx.reply('❌ Item não encontrado na loja.')
            const r = E.comprar(j, id, qtd)
            if (!r.ok) return ctx.reply(`❌ ${r.erro}`)
            jogador.salvar()
            const equip = !!r.item.slot
            await enviarBotoes(sock, ctx.from, {
                text: `🛒 Comprou *${nomeItem(id)}* x${r.qtd} por 💰${num(r.custo)}.\nSaldo: 💰${num(j.moedas)}${equip ? `\n_Equipe com *${ctx.prefix}equipar ${r.item.nome}*_` : ''}`,
                buttons: [equip ? { text: '🔧 Equipar', id: `equipar ${id}` } : { text: '🛒 Comprar +1', id: `comprar ${id} 1` }, { text: '🎒 Mochila', id: 'inventario' }, { text: '↩️ Loja', id: `loja ${r.item.categoria}` }],
                quoted: msg, dono: ctx.senderId
            })
        }
    },
    {
        name: 'vender',
        aliases: ['sell'],
        description: 'Vende itens: #vender <item> [qtd] ou #vender tudo (materiais)',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            if (!ctx.args.length) return ctx.reply(`❌ Use: *${ctx.prefix}vender osso 2* ou *${ctx.prefix}vender tudo*`)
            if (ctx.args.length === 1 && ['tudo', 'materiais', 'all'].includes(ctx.args[0].toLowerCase())) {
                const r = E.venderMateriais(j)
                jogador.salvar()
                return ctx.reply(r.qtd ? `💱 Vendeu ${r.qtd} materiais por 💰${num(r.ganho)}.` : '❌ Você não tem materiais para vender.')
            }
            const { nome, qtd } = itemEQuantidade(ctx.args)
            const id = E.resolverItem(nome, Object.keys(j.inventario))
            if (!id) return ctx.reply('❌ Você não tem esse item (itens equipados não podem ser vendidos).')
            const r = E.vender(j, id, qtd)
            if (!r.ok) return ctx.reply(`❌ ${r.erro}`)
            jogador.salvar()
            await enviarTela(sock, msg, ctx, `💱 Vendeu *${nomeItem(id)}* x${r.qtd} por 💰${num(r.ganho)}.\nSaldo: 💰${num(j.moedas)}`, { voltar: 'inventario', atualizar: 'inventario' })
        }
    },
    {
        name: 'transferir',
        aliases: ['pix', 'pagar', 'dar'],
        description: 'Transfere moedas: #transferir @pessoa <valor> (taxa de 5%)',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            if (!limitar(`${ctx.senderId}:transf`, 2000)) return
            const alvo = alvoJogador(ctx)
            if (!alvo) return ctx.reply(`❌ Marque (ou responda) alguém que tenha personagem.\nUso: *${ctx.prefix}transferir @pessoa 100*`)
            // o valor é o último argumento que seja só dígitos (a menção também aparece como texto)
            const ultimo = [...ctx.args].reverse().find((a) => /^\d+$/.test(a))
            if (!ultimo) return ctx.reply(`❌ Informe o valor. Ex.: *${ctx.prefix}transferir @pessoa 100*`)
            const valor = Number(ultimo)
            const r = E.transferir(j, alvo.j, valor)
            if (!r.ok) return ctx.reply(`❌ ${r.erro}`)
            jogador.salvar()
            await sock.sendMessage(ctx.from, {
                text: `💸 *${j.nome}* enviou 💰${num(r.valor)} para @${alvo.id}\n🏦 Taxa: ${num(r.taxa)} · Recebido: ${num(r.recebe)}\nSeu saldo: 💰${num(j.moedas)}`,
                mentions: [alvo.jid || jidDe(alvo.id)]
            }, { quoted: msg })
        }
    }
]
