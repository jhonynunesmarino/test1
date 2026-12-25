// ============================================================
// 🧬 EXPANSÃO: #racas · #raca · #classe · #comparar · #personagem
// ------------------------------------------------------------
// Raças e classes vêm de src/data (racas.json / classes.json); os números finais saem de
// lib/rpg/formulas.js (tetos) + personagem.statsDe — nada de conta solta aqui.
// ============================================================
const jogador = require('../../lib/jogador')
const E = require('../../lib/rpg/economia')
const P = require('../../lib/rpg/personagem')
const { ITENS, CLASSES, RACAS, SLOTS, RARIDADES } = require('../../lib/rpg/conteudo-rpg')
const { enviarBotoes } = require('../../utils/interactive')
const { obter, num, pc, nomeItem } = require('./_comum')
const { enviarTela, statsItem } = require('./_ui')
const { normalizar } = require('../../lib/util')

const NOMES_MOD = { atkPct: 'ataque', defPct: 'defesa', maxVidaPct: 'vida máx.', maxManaPct: 'mana máx.', crit: 'crítico', critDano: 'dano crítico', esquiva: 'esquiva', precisao: 'precisão',
    sorte: 'sorte', velocidade: 'velocidade', resElem: 'res. elemental', reducao: 'redução de dano', regenPct: 'regeneração', xpPct: 'XP', controle: 'controle mágico' }
const modsTexto = (m) => Object.entries(m || {}).filter(([, v]) => v).map(([k, v]) => `${v > 0 ? '+' : ''}${Math.round(v * 1000) / 10}% ${NOMES_MOD[k] || k}`).join(', ')
const attrsTexto = (a) => Object.entries(a || {}).filter(([, v]) => v).map(([k, v]) => `${v > 0 ? '+' : ''}${v} ${({ forca: 'FOR', inteligencia: 'INT', destreza: 'DES', vitalidade: 'VIT' })[k]}`).join(' ')

// Preço para trocar de raça depois da troca gratuita: cresce com o nível, para não virar "rotina" de min-max
const custoTrocaRaca = (j) => 2000 + 200 * j.nivel

function textoRaca(id, prefix) {
    const r = RACAS[id]
    const ideais = Object.entries(CLASSES).filter(([, c]) => (c.racasIdeais || []).includes(id)).map(([, c]) => c.nome)
    return `${r.emoji} *${r.nome}*\n_${r.historia}_\n\n${r.desc}\n📊 Atributos: ${attrsTexto(r.attrs) || '—'}\n✨ Bônus: ${modsTexto(r.mods) || '—'}\n` +
        `👍 ${r.vantagens}\n👎 ${r.desvantagens}\n⭐ Combina com: ${ideais.join(', ') || 'todas'}\n_Qualquer raça funciona com qualquer classe._`
}

const resolverRaca = (texto) => P.lerEscolhas(texto).raca
const resolverClasse = (texto) => P.lerEscolhas(texto).classe

module.exports = [
    {
        name: 'racas',
        aliases: ['raças', 'races'],
        description: 'Lista as 12 raças ou mostra uma: #racas [nome]',
        run: async (sock, msg, ctx) => {
            const alvo = ctx.text ? resolverRaca(ctx.text) : null
            if (ctx.text && !alvo) return ctx.reply(`❌ Raça não encontrada. Raças: ${Object.values(RACAS).map((r) => r.nome).join(', ')}.`)
            if (alvo) {
                const j = jogador.pegar(ctx.senderId)
                const botoes = j ? [{ text: j.racaEscolhida === false ? '🧬 Escolher (grátis)' : `🧬 Trocar (💰${num(custoTrocaRaca(j))})`, id: `raca ${alvo}` }, { text: '↩️ Raças', id: 'racas' }] : [{ text: '↩️ Raças', id: 'racas' }]
                return enviarBotoes(sock, ctx.from, { text: textoRaca(alvo, ctx.prefix), buttons: botoes, quoted: msg, dono: ctx.senderId })
            }
            const todas = Object.entries(RACAS)
            const metade = Math.ceil(todas.length / 2)
            const linhas = (arr) => arr.map(([id, r]) => ({ titulo: `${r.emoji} ${r.nome}`, descricao: `${attrsTexto(r.attrs)}`.slice(0, 70), id: `racas ${id}` }))
            await enviarBotoes(sock, ctx.from, {
                text: `🧬 *RAÇAS*\n\n${todas.map(([, r]) => `${r.emoji} *${r.nome}* — ${r.desc}`).join('\n')}\n\n_Detalhes: *${ctx.prefix}racas elfo* · Trocar: *${ctx.prefix}raca <nome>*_`,
                buttons: [{ text: '🧬 Raças 1-6', secoes: [{ titulo: 'Raças', linhas: linhas(todas.slice(0, metade)) }] }, { text: '🧬 Raças 7-12', secoes: [{ titulo: 'Raças', linhas: linhas(todas.slice(metade)) }] }, { text: '↩️ Voltar', id: 'menu personagem' }],
                quoted: msg, dono: ctx.senderId
            })
        }
    },
    {
        name: 'raca',
        aliases: ['raça', 'trocarraca'],
        description: 'Escolhe/troca sua raça: #raca <nome> (1ª troca grátis para fichas sem escolha)',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            if (!ctx.text) return enviarTela(sock, msg, ctx, `🧬 Sua raça: ${RACAS[j.raca].emoji} *${RACAS[j.raca].nome}*\n\n${textoRaca(j.raca, ctx.prefix)}\n\n${j.racaEscolhida === false ? '🎁 Você tem *1 troca grátis*.' : `Trocar custa 💰${num(custoTrocaRaca(j))}.`}`, { voltar: 'menu personagem', extra: { text: '🧬 Ver raças', id: 'racas' } })
            if (j.combate) return ctx.reply('⚔️ Não dá para mudar de raça em combate.')
            const alvo = resolverRaca(ctx.text)
            if (!alvo) return ctx.reply(`❌ Raça não encontrada. Veja *${ctx.prefix}racas*.`)
            if (alvo === j.raca && j.racaEscolhida !== false) return ctx.reply('✅ Você já é dessa raça.')
            const gratis = j.racaEscolhida === false
            const custo = gratis ? 0 : custoTrocaRaca(j)
            if (custo && !E.gastarMoedas(j, custo)) return ctx.reply(`❌ Moedas insuficientes: trocar de raça custa 💰${num(custo)}.`)
            j.raca = alvo
            j.racaEscolhida = true
            const s = P.statsDe(j)
            j.vida = Math.min(j.vida, s.maxVida); j.mana = Math.min(j.mana, s.maxMana)
            jogador.salvar()
            await enviarTela(sock, msg, ctx, `🧬 Agora você é ${RACAS[alvo].emoji} *${RACAS[alvo].nome}*${custo ? ` (−💰${num(custo)})` : ' (troca gratuita usada)'}.\n✨ ${modsTexto(RACAS[alvo].mods)}\n❤️ ${j.vida}/${s.maxVida} · ⚔️ ${s.atk} · 🛡️ ${s.def}`, { voltar: 'menu personagem', extra: { text: '🧙 Ficha', id: 'ficha' } })
        }
    },
    {
        name: 'classe',
        aliases: ['class'],
        description: 'Detalhes de uma classe: #classe <nome>',
        run: async (sock, msg, ctx) => {
            const id = ctx.text ? resolverClasse(ctx.text) : null
            if (!id) return ctx.reply(`❌ Use: *${ctx.prefix}classe paladino*. Classes: ${Object.values(CLASSES).map((c) => c.nome).join(', ')}.`)
            const c = CLASSES[id]
            const a = c.atributos
            const hab = c.habilidades.map((h) => `${h.emoji} ${h.nome} (nv${h.nivelMin}, 💧${h.custo})`).join('\n')
            const texto = `${c.emoji} *${c.nome}*\n_${c.historia || c.desc}_\n\n🎯 ${c.especialidade || c.desc}\n🎮 Estilo: ${c.estilo || '—'}\n` +
                `📊 Inicial: FOR ${a.forca} · INT ${a.inteligencia} · DES ${a.destreza} · VIT ${a.vitalidade}\n` +
                `✨ Passivas: ${c.passivasTexto || '—'}\n👍 ${c.vantagens || '—'}\n👎 ${c.desvantagens || '—'}\n⭐ Raças ideais: ${(c.racasIdeais || []).map((r) => RACAS[r].nome).join(', ')}\n\n*Habilidades:*\n${hab}`
            await enviarBotoes(sock, ctx.from, { text: texto, buttons: [{ text: '🏪 Equipamentos', id: `loja armas ${id}` }, { text: '↩️ Classes', id: 'classes' }], quoted: msg, dono: ctx.senderId })
        }
    },
    {
        name: 'comparar',
        aliases: ['compare', 'cmp'],
        description: 'Compara um item com o que você veste: #comparar <item>',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            if (!ctx.text) return ctx.reply(`❌ Use: *${ctx.prefix}comparar espada de aço*`)
            const pool = [...new Set([...E.itensDaLoja(j, null, { todasClasses: true }), ...Object.keys(j.inventario)])]
            const id = E.resolverItem(ctx.text, pool)
            if (!id) return ctx.reply('❌ Item não encontrado.')
            const novo = ITENS[id]
            if (!novo.slot) return ctx.reply('❌ Só dá para comparar equipamentos.')
            const atualId = j.equip[novo.slot]
            const antes = P.statsDe(j)
            // simula SEM tocar na ficha real: copia só o que a conta precisa
            const copia = { ...j, equip: { ...j.equip, [novo.slot]: id }, melhorias: j.melhorias }
            const depois = P.statsDe(copia)
            const dif = (a, b, f = (x) => x) => { const d = b - a; return d === 0 ? '=' : `${d > 0 ? '▲ +' : '▼ '}${f(Math.round(d * 1000) / 1000)}` }
            const req = []
            if (j.nivel < novo.nivelMin) req.push(`🔒 nível ${novo.nivelMin}`)
            if (novo.classes && !novo.classes.includes(j.classe)) req.push(`🚫 só ${novo.classes.map((c) => CLASSES[c].nome).join('/')}`)
            if (novo.reqChefes && (j.stats.chefes || 0) < novo.reqChefes) req.push(`👑 ${novo.reqChefes} chefes`)
            const texto = `⚖️ *COMPARAR* — ${SLOTS[novo.slot]}\n` +
                `Atual: ${atualId ? nomeItem(atualId) : '—'}\nNovo: ${nomeItem(id)} ${RARIDADES[novo.raridade] || ''}\n${req.length ? `⚠️ ${req.join(' · ')}\n` : ''}\n` +
                `⚔️ Ataque: ${antes.atk} → ${depois.atk} (${dif(antes.atk, depois.atk)})\n🛡️ Defesa: ${antes.def} → ${depois.def} (${dif(antes.def, depois.def)})\n` +
                `❤️ Vida: ${antes.maxVida} → ${depois.maxVida} (${dif(antes.maxVida, depois.maxVida)})\n💧 Mana: ${antes.maxMana} → ${depois.maxMana} (${dif(antes.maxMana, depois.maxMana)})\n` +
                `🎯 Crítico: ${pc(antes.crit)} → ${pc(depois.crit)}\n💨 Esquiva: ${pc(antes.esquiva)} → ${pc(depois.esquiva)}` +
                `${depois.sorte !== antes.sorte ? `\n🍀 Sorte: ${pc(antes.sorte)} → ${pc(depois.sorte)}` : ''}${depois.velocidade !== antes.velocidade ? `\n🏃 Velocidade: ${pc(antes.velocidade)} → ${pc(depois.velocidade)}` : ''}${depois.resElem !== antes.resElem ? `\n🌀 Res. elem.: ${pc(antes.resElem)} → ${pc(depois.resElem)}` : ''}`
            const botoes = []
            if (E.qtdDe(j, id) > 0 && !req.length) botoes.push({ text: '🔧 Equipar', id: `equipar ${id}` })
            else if (novo.loja && !E.motivoBloqueio(j, id, 1)) botoes.push({ text: `🛒 Comprar (💰${num(novo.preco)})`, id: `comprar ${id} 1` })
            botoes.push({ text: '📄 Detalhes', id: `item ${id}` })
            await enviarBotoes(sock, ctx.from, { text: texto, buttons: botoes.slice(0, 3), quoted: msg, dono: ctx.senderId })
        }
    },
    {
        name: 'personagem',
        aliases: ['heroi', 'hub'],
        description: 'Central do personagem: ficha, raça, classe, atributos, equipamentos, poções e descanso',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const s = P.statsDe(j)
            const r = RACAS[j.raca], c = CLASSES[j.classe]
            const linhas = [
                { titulo: '🧙 Ficha', descricao: 'Status completo', id: 'ficha' }, { titulo: '📊 Atributos', descricao: j.pontos ? `${j.pontos} ponto(s) livre(s)!` : 'Distribuição', id: 'atributos' },
                { titulo: '✨ Habilidades', descricao: 'Ativas e passivas', id: 'habilidades' }, { titulo: '🛡️ Equipamentos', descricao: 'O que você veste', id: 'equipamentos' },
                { titulo: '🎒 Inventário', descricao: 'Mochila', id: 'inventario' }, { titulo: '🧪 Poções', descricao: 'Usar e efeitos ativos', id: 'pocoes' },
                { titulo: '🧬 Raça', descricao: r.nome, id: 'raca' }, { titulo: '🏛️ Classe', descricao: c.nome, id: `classe ${j.classe}` },
                { titulo: '😴 Descansar', descricao: '100% de vida (10 min)', id: 'descansar' }, { titulo: '🏪 Loja', descricao: 'Comprar e vender', id: 'loja' }
            ]
            await enviarBotoes(sock, ctx.from, {
                text: `🧙 *${j.nome}* — ${r.emoji} ${r.nome} ${c.emoji} ${c.nome} · nv ${j.nivel}\n❤️ ${j.vida}/${s.maxVida} · 💧 ${j.mana}/${s.maxMana} · ⚔️ ${s.atk} · 🛡️ ${s.def}\n💰 ${num(j.moedas)}${j.pontos ? `\n✨ ${j.pontos} ponto(s) para distribuir` : ''}\n\nEscolha uma seção:`,
                buttons: [{ text: '📂 Seções', secoes: [{ titulo: 'Personagem', linhas }] }, { text: '🧙 Ficha', id: 'ficha' }, { text: '↩️ Voltar', id: 'menu rpg' }],
                quoted: msg, dono: ctx.senderId
            })
        }
    }
]
