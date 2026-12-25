// ============================================================
// 😂 BRINCADEIRAS PARA GRUPOS
// ------------------------------------------------------------
// Verdade ou desafio · Eu nunca · Quem é mais provável · Você prefere
// Quiz · Adivinhe quem · Pergunta aleatória · Desafio rápido · Roleta
// (Cara ou coroa e sorteio ficam em dados/; Pedra-papel-tesoura em minijogos/)
// Todo o texto vem de src/data/*.json, escolhido sem repetir seguido.
// ============================================================
const { carregar } = require('../../lib/conteudo')
const B = require('../../lib/brincadeiras')
const perfil = require('../../lib/perfil')
const dados = require('../../lib/dados')
const { rng } = require('../../lib/aleatorio')
const { limitar } = require('../../lib/limite')
const { normalizarId } = require('../../lib/identidade')
const { enviarBotoes } = require('../../utils/interactive')

const sorteia = (ctx, nome) => B.sortearSemRepetir(ctx.from, nome, carregar(nome), rng)
const calma = (ctx, ms = 1500) => limitar(`${ctx.senderId}:brinc`, ms)

const comandos = []

comandos.push({
    name: 'verdadeoudesafio',
    aliases: ['vod', 'vd'],
    description: 'Verdade ou desafio (com botões)',
    run: async (sock, msg, ctx) => {
        if (!calma(ctx)) return
        await enviarBotoes(sock, ctx.from, {
            text: `🎭 *VERDADE OU DESAFIO*\n\n@${ctx.senderId}, escolha:\n• *${ctx.prefix}verdade*\n• *${ctx.prefix}desafio*`,
            footer: 'Tudo na brincadeira, sem pressão!',
            buttons: [
                { text: '🤔 Verdade', id: 'verdade' },
                { text: '🔥 Desafio', id: 'desafio' }
            ],
            mentions: [ctx.sender],
            quoted: msg
        })
    }
})

comandos.push({
    name: 'verdade',
    description: 'Uma pergunta de verdade',
    run: async (sock, msg, ctx) => {
        if (!calma(ctx)) return
        await ctx.reply(`🤔 *VERDADE* — ${ctx.pushname}\n\n${sorteia(ctx, 'verdade')}\n\n_Responda com sinceridade (e só o que quiser!)._`)
    }
})

comandos.push({
    name: 'desafio',
    description: 'Um desafio leve e divertido',
    run: async (sock, msg, ctx) => {
        if (!calma(ctx)) return
        await ctx.reply(`🔥 *DESAFIO* — ${ctx.pushname}\n\n${sorteia(ctx, 'desafio')}\n\n_Sem pressão: se não quiser, peça outro com ${ctx.prefix}desafio._`)
    }
})

comandos.push({
    name: 'eununca',
    aliases: ['nunca'],
    description: 'Eu nunca... (quem já fez, conta!)',
    run: async (sock, msg, ctx) => {
        if (!calma(ctx)) return
        await ctx.reply(`🙈 *EU NUNCA*\n\n${sorteia(ctx, 'nunca')}\n\n_Quem já fez, manda um 🙋 no grupo!_`)
    }
})

comandos.push({
    name: 'provavel',
    aliases: ['maisprovavel', 'quemeprovavel'],
    description: 'Quem é mais provável de...? (o bot aponta alguém)',
    run: async (sock, msg, ctx) => {
        if (!calma(ctx)) return
        const pergunta = sorteia(ctx, 'provavel')
        // Em grupo, o bot "aponta" um participante aleatório (exceto ele mesmo)
        const eu = new Set([normalizarId(sock.user?.id), normalizarId(sock.user?.lid)].filter(Boolean))
        const lista = (ctx.participants || []).filter((p) => !eu.has(normalizarId(p.id)) && !eu.has(normalizarId(p.lid)))
        if (!ctx.isGroup || !lista.length) return ctx.reply(`🤔 *QUEM É MAIS PROVÁVEL?*\n\n${pergunta}\n\n_Marquem quem vocês acham!_`)
        const alvo = lista[rng.int(0, lista.length - 1)]
        const jid = alvo.id || alvo.lid
        await sock.sendMessage(ctx.from, {
            text: `🤔 *QUEM É MAIS PROVÁVEL?*\n\n${pergunta}\n\n👉 O bot aponta: @${normalizarId(jid)}\n_Concordam? Discutam no grupo!_`,
            mentions: [jid]
        }, { quoted: msg })
    }
})

comandos.push({
    name: 'escolha',
    aliases: ['vocepref', 'voceprefere', 'wyr'],
    description: 'Você prefere A ou B?',
    run: async (sock, msg, ctx) => {
        if (!calma(ctx)) return
        // Com argumentos: "#escolha pizza ou hambúrguer" — decide por você
        if (ctx.text) {
            const partes = ctx.text.split(/\s+ou\s+|[,|;]/i).map((s) => s.trim()).filter(Boolean)
            if (partes.length < 2 || partes.some((p) => p.length > 60) || partes.length > 10) return ctx.reply(`❌ Use: *${ctx.prefix}escolha pizza ou sushi*`)
            return ctx.reply(`⚖️ *ESCOLHA*\n\nEu fico com: *${partes[rng.int(0, partes.length - 1)]}*`)
        }
        const [a, b] = sorteia(ctx, 'escolhas')
        await ctx.reply(`⚖️ *VOCÊ PREFERE...*\n\n🅰️ ${a}\n\n🅱️ ${b}\n\n_Responda A ou B e conte por quê!_`)
    }
})

comandos.push({
    name: 'pergunta',
    aliases: ['perguntaaleatoria', 'papo'],
    description: 'Pergunta aleatória para puxar assunto',
    run: async (sock, msg, ctx) => {
        if (!calma(ctx)) return
        await ctx.reply(`💬 *PERGUNTA DO DIA*\n\n${sorteia(ctx, 'perguntas')}`)
    }
})

comandos.push({
    name: 'desafiorapido',
    aliases: ['dr', 'rapido'],
    description: 'Desafio relâmpago de palavras',
    run: async (sock, msg, ctx) => {
        if (!calma(ctx)) return
        await ctx.reply(`⚡ *DESAFIO RÁPIDO*\n\n${sorteia(ctx, 'desafios_rapidos')}\n\n_Vale o primeiro que responder no grupo!_`)
    }
})

comandos.push({
    name: 'roleta',
    aliases: ['roletadeatividades', 'atividade'],
    description: 'Roleta de atividades (ou de opções suas)',
    run: async (sock, msg, ctx) => {
        if (!calma(ctx)) return
        const o = dados.interpretarOpcoes(ctx.text, { max: 20 })
        if (!o.ok) return ctx.reply(`❌ ${o.erro}`)
        if (o.opcoes.length === 1) return ctx.reply(`❌ Informe 2 ou mais opções, ou deixe vazio para a roleta de atividades.`)
        const escolha = o.opcoes.length ? o.opcoes[rng.int(0, o.opcoes.length - 1)] : sorteia(ctx, 'roleta')
        await ctx.reply(`🎡 *ROLETA*\n\n🎯 Caiu em: *${escolha}*`)
    }
})

// ---------------------------- QUIZ ----------------------------
comandos.push({
    name: 'quiz',
    aliases: ['conhecimentos', 'perguntaquiz'],
    description: 'Quiz de conhecimentos gerais (responda com #resp A)',
    run: async (sock, msg, ctx) => {
        if (!calma(ctx, 1000)) return
        const r = B.iniciarQuiz(ctx.from, rng)
        if (!r.ok) return ctx.reply(`⏳ ${r.erro}\n\n${B.textoQuiz(r.quiz)}`)
        await ctx.reply(`${B.textoQuiz(r.quiz)}\n\n✍️ Responda com *${ctx.prefix}resp A* (60 s, uma tentativa por pessoa)`)
    }
})

comandos.push({
    name: 'resp',
    aliases: ['responder', 'resposta'],
    description: 'Responde ao quiz (A, B, C ou D)',
    run: async (sock, msg, ctx) => {
        const r = B.responderQuiz(ctx.from, ctx.senderId, ctx.args[0])
        if (!r.ok) return ctx.reply(`⚠️ ${r.erro}`)
        if (!r.certa) return ctx.reply(`❌ ${ctx.pushname}, não foi dessa vez! Outros ainda podem tentar.`)
        perfil.obter(ctx.senderId, ctx.pushname)
        perfil.incrementar(ctx.senderId, 'brincadeiras', 'quiz')
        await ctx.reply(`🏆 *${ctx.pushname}* acertou! A resposta era *${r.resposta}*.\n_Use ${ctx.prefix}quiz para a próxima._`)
    }
})

// ------------------------ ADIVINHE QUEM -----------------------
comandos.push({
    name: 'adivinhequem',
    aliases: ['quemsoueu', 'adivinhe'],
    description: 'Adivinhe quem sou eu (dicas progressivas)',
    run: async (sock, msg, ctx) => {
        if (!calma(ctx, 1000)) return
        const r = B.iniciarAdivinhe(ctx.from, rng)
        if (!r.ok) return ctx.reply(`⏳ ${r.erro}\n\n${B.textoAdivinhe(r.jogo)}`)
        await ctx.reply(B.textoAdivinhe(r.jogo))
    }
})

comandos.push({
    name: 'chute',
    aliases: ['palpite'],
    description: 'Chuta a resposta do Adivinhe quem',
    run: async (sock, msg, ctx) => {
        if (!ctx.text) return ctx.reply(`✍️ Use: *${ctx.prefix}chute sua resposta*`)
        const r = B.chutar(ctx.from, ctx.senderId, ctx.text)
        if (!r.ok) return ctx.reply(`⚠️ ${r.erro}`)
        if (!r.certa) return ctx.reply(`❌ Não é isso, ${ctx.pushname}. Palpites restantes: ${r.restantes}`)
        perfil.obter(ctx.senderId, ctx.pushname)
        perfil.incrementar(ctx.senderId, 'brincadeiras', 'adivinhe')
        await ctx.reply(`🎉 *${ctx.pushname}* acertou! Era *${r.resposta}*!`)
    }
})

comandos.push({
    name: 'dica',
    description: 'Mais uma dica do Adivinhe quem',
    run: async (sock, msg, ctx) => {
        if (!calma(ctx, 800)) return
        const r = B.pedirDica(ctx.from)
        if (!r.ok) return ctx.reply(`⚠️ ${r.erro}`)
        await ctx.reply(B.textoAdivinhe(r.jogo))
    }
})

comandos.push({
    name: 'desistir',
    aliases: ['revelar'],
    adminOnly: true,
    groupOnly: true,
    description: 'Revela a resposta do Adivinhe quem e encerra a rodada',
    run: async (sock, msg, ctx) => {
        const r = B.revelarAdivinhe(ctx.from)
        await ctx.reply(r ? `🏳️ A resposta era *${r}*.` : '⚠️ Não há rodada aberta.')
    }
})

comandos.push({
    name: 'brincadeiras',
    aliases: ['menubrincadeiras', 'brincar'],
    description: 'Menu de brincadeiras',
    run: (sock, msg, ctx) => require('../utilidades/menu').enviarMenu(sock, msg, ctx, 'brincadeiras')
})

module.exports = comandos
