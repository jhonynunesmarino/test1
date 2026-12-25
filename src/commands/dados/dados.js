// ============================================================
// 🎲 COMANDOS DE DADOS
// ------------------------------------------------------------
//   #dado · #d4 #d6 #d8 #d10 #d12 #d20 #d100   (aceitam modificador: #d20 +5)
//   #rolar 2d6 · #rolar 1d20+5
//   #moeda · #sorteio · #dados ajuda
// As regras ficam em src/lib/dados.js; aqui só lemos o ctx e respondemos.
// ============================================================
const dados = require('../../lib/dados')
const perfil = require('../../lib/perfil')
const { rng } = require('../../lib/aleatorio')
const { limitar } = require('../../lib/limite')
const { normalizarId, lembrar } = require('../../lib/identidade')

// Anti-flood: 1 lançamento a cada 1,2 s por pessoa (silencioso)
const livre = (senderId) => limitar(`${senderId}:dados`, 1200)

async function lancar(ctx, notacaoTexto) {
    const { reply, senderId, pushname, sender } = ctx
    if (!livre(senderId)) return
    lembrar(senderId, sender)
    const p = dados.interpretar(notacaoTexto)
    if (!p.ok) return reply(`❌ ${p.erro}\nVeja *${ctx.prefix}dados ajuda*.`)
    const r = dados.rolar(p, rng)
    const pf = perfil.obter(senderId, pushname)
    if (pf) {
        pf.dados.rolagens++
        if (r.qtd === 1 && r.lados === 20 && r.resultados[0] > (pf.dados.maiorD20 || 0)) pf.dados.maiorD20 = r.resultados[0]
        perfil.db.salvar()
    }
    return reply(dados.formatar(pushname, r))
}

const AJUDA = (p) =>
    `🎲 *SISTEMA DE DADOS*\n\n` +
    `• *${p}dado* — 1d6\n` +
    `• *${p}d4 ${p}d6 ${p}d8 ${p}d10 ${p}d12 ${p}d20 ${p}d100* — um dado (aceita modificador: *${p}d20 +5*)\n` +
    `• *${p}rolar 2d6* — vários dados\n` +
    `• *${p}rolar 1d20+5* — com modificador (+ ou -)\n` +
    `• *${p}moeda* — cara ou coroa\n` +
    `• *${p}sorteio* — sorteia um participante do grupo\n` +
    `• *${p}sorteio pizza, sushi, lanche* — sorteia entre opções\n\n` +
    `• *${p}rolar 100 de 1000000* — também aceita "de" e espaços\n\n` +
    `📏 Praticamente sem limite: até ${dados.LIMITES.maxDados.toLocaleString('pt-BR')} dados, e lados/modificador com até ${dados.LIMITES.maxDigitos} dígitos.\n` +
    `🔒 O resultado é sorteado pelo bot; ninguém consegue manipular.`

const comandos = []

comandos.push({
    name: 'dado',
    description: 'Lança um dado de 6 lados',
    run: (sock, msg, ctx) => lancar(ctx, '1d6')
})

// #d4 ... #d100 — um comando por tipo de dado
for (const lados of dados.ATALHOS) {
    comandos.push({
        name: `d${lados}`,
        description: `Lança 1d${lados} (aceita modificador, ex.: +3)`,
        oculto: lados !== 20 && lados !== 6,   // no #comandos só aparecem d6 e d20
        run: (sock, msg, ctx) => {
            // "#d20 +5" ou "#d20 -2"; qualquer outra coisa é ignorada com aviso
            const extra = ctx.args.join('').trim()
            if (extra && !/^[+-]\d{1,100}$/.test(extra)) return ctx.reply(`❌ Use só um modificador, ex.: *${ctx.prefix}d${lados} +3*`)
            return lancar(ctx, `1d${lados}${extra}`)
        }
    })
}

comandos.push({
    name: 'rolar',
    aliases: ['roll', 'r'],
    description: 'Rola dados. Ex.: #rolar 2d6 ou #rolar 1d20+5',
    run: (sock, msg, ctx) => lancar(ctx, ctx.text)
})

comandos.push({
    name: 'moeda',
    aliases: ['caraoucoroa', 'cc'],
    description: 'Cara ou coroa',
    run: async (sock, msg, { reply, senderId, pushname }) => {
        if (!livre(senderId)) return
        const r = dados.moeda(rng)
        await reply(`🪙 *${pushname}* jogou a moeda...\n${r === 'cara' ? '😎 *CARA!*' : '👑 *COROA!*'}`)
    }
})

comandos.push({
    name: 'sorteio',
    aliases: ['sortear'],
    description: 'Sorteia um participante ou uma opção',
    run: async (sock, msg, ctx) => {
        const { reply, senderId, text, participants, isGroup, from, prefix } = ctx
        if (!livre(senderId)) return
        const o = dados.interpretarOpcoes(text)
        if (!o.ok) return reply(`❌ ${o.erro}`)

        // Com opções: sorteia entre elas
        if (o.opcoes.length) {
            if (o.opcoes.length < 2) return reply(`❌ Informe pelo menos 2 opções. Ex.: *${prefix}sorteio pizza, sushi*`)
            const vencedor = o.opcoes[rng.int(0, o.opcoes.length - 1)]
            return reply(`🎰 *SORTEIO*\n📋 Opções: ${o.opcoes.length}\n🏆 Sorteado: *${vencedor}*`)
        }

        // Sem opções: sorteia alguém do grupo (exclui o próprio bot)
        if (!isGroup) return reply(`❌ No privado, informe opções: *${prefix}sorteio pizza, sushi*`)
        const eu = new Set([normalizarId(sock.user?.id), normalizarId(sock.user?.lid)].filter(Boolean))
        const candidatos = participants.filter((p) => !eu.has(normalizarId(p.id)) && !eu.has(normalizarId(p.lid)))
        if (!candidatos.length) return reply('❌ Não consegui ler os participantes do grupo agora.')
        const alvo = candidatos[rng.int(0, candidatos.length - 1)]
        const jid = alvo.id || alvo.lid
        await sock.sendMessage(from, {
            text: `🎰 *SORTEIO*\n👥 Participantes: ${candidatos.length}\n🏆 Sorteado: @${normalizarId(jid)}`,
            mentions: [jid]
        }, { quoted: msg })
    }
})

comandos.push({
    name: 'dados',
    aliases: ['dadosajuda'],
    description: 'Menu e ajuda do sistema de dados',
    run: async (sock, msg, ctx) => {
        const arg = (ctx.args[0] || '').toLowerCase()
        if (arg === 'ajuda' || arg === 'help' || arg === 'regras') return ctx.reply(AJUDA(ctx.prefix))
        return require('../utilidades/menu').enviarMenu(sock, msg, ctx, 'dados')
    }
})

module.exports = comandos
