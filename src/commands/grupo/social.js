// ============================================================
// 🤗 #regras #boasvindas #enquete #todos #aniversario #lembrete
// ============================================================
const S = require('../../lib/social-grupo')
const { parseDuracao, formatarDuracao } = require('../../lib/util')
const { jidDe, lembrar: guardarJid } = require('../../lib/identidade')
const { limitar } = require('../../lib/limite')

// texto depois do comando, mantendo as quebras de linha
const corpoDe = (ctx) => ctx.body.slice(ctx.prefix.length).trim().replace(/^\S+\s*/, '')

module.exports = [
    {
        name: 'regras',
        description: 'Mostra as regras do grupo (admin: #regras definir <texto>)',
        groupOnly: true,
        run: (sock, msg, ctx) => {
            const g = S.grupo(ctx.from)
            const acao = (ctx.args[0] || '').toLowerCase()
            if (acao !== 'definir' && acao !== 'apagar') {
                return ctx.reply(g.regras ? `📜 *REGRAS DO GRUPO*\n\n${g.regras}` : `📜 Sem regras cadastradas.\nAdmin: *${ctx.prefix}regras definir <texto>*`)
            }
            if (!ctx.isDonoOuAdmin) return ctx.reply('⛔ Apenas administradores.')
            const texto = acao === 'apagar' ? '' : corpoDe(ctx).replace(/^definir\s*/i, '').trim().slice(0, 1500)
            if (acao === 'definir' && !texto) return ctx.reply(`Escreva as regras depois de *${ctx.prefix}regras definir*`)
            g.regras = texto
            S.db.salvar()
            return ctx.reply(texto ? '✅ Regras salvas.' : '🗑️ Regras apagadas.')
        }
    },
    {
        name: 'boasvindas',
        aliases: ['bemvindo'],
        description: 'Liga/desliga boas-vindas: #boasvindas on | off | texto <msg>',
        groupOnly: true,
        adminOnly: true,
        run: (sock, msg, ctx) => {
            const g = S.grupo(ctx.from)
            const acao = (ctx.args[0] || '').toLowerCase()
            if (acao === 'on' || acao === 'off') g.boasVindas = acao === 'on'
            else if (acao === 'texto') g.mensagem = corpoDe(ctx).replace(/^texto\s*/i, '').trim().slice(0, 700)
            else return ctx.reply(`👋 Boas-vindas: *${g.boasVindas ? 'ligadas' : 'desligadas'}*\n\n• ${ctx.prefix}boasvindas on\n• ${ctx.prefix}boasvindas off\n• ${ctx.prefix}boasvindas texto Oi {nome}, esse é o {grupo}!\n_(texto vazio volta ao padrão)_`)
            S.db.salvar()
            return ctx.reply(acao === 'texto' ? '✅ Mensagem salva.' : `✅ Boas-vindas ${g.boasVindas ? 'ligadas' : 'desligadas'}.`)
        }
    },
    {
        name: 'enquete',
        aliases: ['votacao'],
        description: 'Cria enquete: #enquete Pizza ou lanche? | Pizza | Lanche',
        groupOnly: true,
        run: async (sock, msg, ctx) => {
            const [pergunta, ...opcoes] = ctx.text.split('|').map((s) => s.trim().slice(0, 100)).filter(Boolean)
            const values = [...new Set(opcoes)].slice(0, 12)
            if (!pergunta || values.length < 2) return ctx.reply(`📊 Use: *${ctx.prefix}enquete Pergunta | opção 1 | opção 2*`)
            if (!limitar(`${ctx.from}:enquete`, 30000)) return ctx.reply('⏳ Espere um pouco para criar outra enquete.')
            await sock.sendMessage(ctx.from, { poll: { name: pergunta, values, selectableCount: 1 } })
        }
    },
    {
        name: 'todos',
        aliases: ['chamar', 'marcar'],
        description: 'Marca todos do grupo: #todos reunião agora',
        groupOnly: true,
        adminOnly: true,
        run: async (sock, msg, ctx) => {
            if (!ctx.participants.length) return ctx.reply('❌ Não consegui ler os participantes.')
            if (!limitar(`${ctx.from}:todos`, 5 * 60 * 1000)) return ctx.reply('⏳ Só dá para chamar todos a cada 5 minutos.')
            const jids = ctx.participants.map((p) => p.id)
            await sock.sendMessage(ctx.from, { text: `📢 *ATENÇÃO, PESSOAL!*${ctx.text ? `\n\n${ctx.text.slice(0, 500)}` : ''}\n\n${jids.map((j) => `@${j.split('@')[0]}`).join(' ')}`, mentions: jids })
        }
    },
    {
        name: 'aniversario',
        aliases: ['niver', 'aniversarios'],
        description: 'Aniversários do grupo: #aniversario 25/12',
        groupOnly: true,
        run: async (sock, msg, ctx) => {
            const g = S.grupo(ctx.from)
            const acao = (ctx.args[0] || '').toLowerCase()
            if (acao === 'apagar') {
                delete g.aniversarios[ctx.senderId]
                S.db.salvar()
                return ctx.reply('🗑️ Seu aniversário foi apagado.')
            }
            if (acao) {
                const dia = S.lerDia(acao)
                if (!dia) return ctx.reply(`🎂 Use: *${ctx.prefix}aniversario 25/12* (só dia e mês)`)
                g.aniversarios[ctx.senderId] = dia
                guardarJid(ctx.senderId, ctx.sender)
                S.db.salvar()
                return ctx.reply(`🎂 Anotado: *${String(dia.d).padStart(2, '0')}/${String(dia.m).padStart(2, '0')}*. No dia eu dou os parabéns aqui!`)
            }
            const lista = Object.entries(g.aniversarios).sort(([, a], [, b]) => a.m - b.m || a.d - b.d).slice(0, 60)
            if (!lista.length) return ctx.reply(`🎂 Ninguém cadastrado ainda. Use *${ctx.prefix}aniversario 25/12*`)
            await sock.sendMessage(ctx.from, { text: `🎂 *ANIVERSÁRIOS*\n\n${lista.map(([u, a]) => `• ${String(a.d).padStart(2, '0')}/${String(a.m).padStart(2, '0')} — @${u}`).join('\n')}`, mentions: lista.map(([u]) => jidDe(u)) })
        }
    },
    {
        name: 'lembrete',
        aliases: ['lembrar', 'lembreme'],
        description: 'Lembrete: #lembrete 30m tirar o bolo',
        run: (sock, msg, ctx) => {
            const ms = parseDuracao(ctx.args[0])
            const texto = ctx.args.slice(1).join(' ').slice(0, 300)
            if (!ms || !texto || ms < 60000 || ms > 7 * 86400000) return ctx.reply(`⏰ Use: *${ctx.prefix}lembrete 30m tirar o bolo*\nTempo: m (minutos), h (horas), d (dias) — de 1m até 7d.`)
            guardarJid(ctx.senderId, ctx.sender)
            if (!S.lembrar(ctx.from, ctx.senderId, texto, ms)) return ctx.reply(`❌ Você já tem ${S.MAX_POR_PESSOA} lembretes esperando.`)
            return ctx.reply(`⏰ Combinado! Te lembro em *${formatarDuracao(ms)}*.`)
        }
    }
]
