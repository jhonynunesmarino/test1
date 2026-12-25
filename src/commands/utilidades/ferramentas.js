// ============================================================
// 🧰 #calc #converter #senha #clima #cotacao #cep #traduzir
// ============================================================
const F = require('../../lib/ferramentas')
const { calcular, numeroBR } = require('../../lib/pesquisa/consulta')
const { textoCitado } = require('../../lib/util')
const { limitar } = require('../../lib/limite')

// comandos que usam internet: 1 a cada 4 s por pessoa, com aviso de falha amigável
const online = (fn) => async (sock, msg, ctx) => {
    if (!limitar(`${ctx.senderId}:ferramenta`, 4000)) return ctx.reply('⏳ Calma, espere uns segundos.')
    try { await fn(sock, msg, ctx) } catch { await ctx.reply('❌ O serviço não respondeu agora. Tente de novo em instantes.') }
}

module.exports = [
    {
        name: 'calc',
        aliases: ['calcular', 'calculadora'],
        description: 'Calculadora: #calc 25% de 80 · #calc (10+5)*3',
        run: (sock, msg, ctx) => {
            const v = calcular(ctx.text)
            if (v === null) return ctx.reply(`🧮 Use: *${ctx.prefix}calc (10+5)*3* ou *${ctx.prefix}calc 15% de 200*`)
            return ctx.reply(`🧮 ${ctx.text}\n= *${numeroBR(v)}*`)
        }
    },
    {
        name: 'converter',
        aliases: ['conv'],
        description: 'Converte unidades: #converter 10 km mi',
        run: (sock, msg, ctx) => {
            const [valor, de, ...resto] = ctx.args.filter((a) => !/^(para|em|pra)$/i.test(a))
            const r = F.converter(valor, de, resto[0])
            if (!r) return ctx.reply(`📏 Use: *${ctx.prefix}converter 10 km mi*\nVale: mm cm m km pol pe mi · g kg t lb arroba · ml l galao · c f k · kb mb gb tb · s min h dia`)
            return ctx.reply(`📏 ${numeroBR(r.valor)} ${r.de} = *${numeroBR(r.resultado)} ${r.para}*`)
        }
    },
    {
        name: 'senha',
        aliases: ['gerarsenha'],
        description: 'Gera uma senha forte (só no privado): #senha 16',
        run: async (sock, msg, ctx) => {
            if (ctx.isGroup) return ctx.reply(`🔐 Peça a senha no *privado* do bot, para ninguém do grupo ver: ${ctx.prefix}senha`)
            await ctx.reply(`🔐 Sua senha:\n\n\`\`\`${F.gerarSenha(Number(ctx.args[0]))}\`\`\`\n\n_Guarde em um lugar seguro e apague esta mensagem depois._`)
        }
    },
    {
        name: 'clima',
        aliases: ['tempo', 'previsao'],
        description: 'Previsão do tempo: #clima Maringá',
        run: online(async (sock, msg, ctx) => {
            const cidade = ctx.text.trim().slice(0, 60)
            if (!cidade) return ctx.reply(`🌦️ Use: *${ctx.prefix}clima <cidade>*`)
            await ctx.reply((await F.clima(cidade)) || `😕 Não achei a cidade *${cidade}*. Escreva só o nome dela.`)
        })
    },
    {
        name: 'cotacao',
        aliases: ['dolar', 'euro', 'bitcoin'],
        description: 'Dólar, euro, libra, peso e bitcoin agora',
        run: online(async (sock, msg, ctx) => ctx.reply((await F.cotacao()) || '😕 Não consegui ler as cotações agora.'))
    },
    {
        name: 'cep',
        description: 'Consulta um CEP: #cep 87013-000',
        run: online(async (sock, msg, ctx) => {
            if (ctx.text.replace(/\D/g, '').length !== 8) return ctx.reply(`📮 Use: *${ctx.prefix}cep 87013000* (8 números)`)
            await ctx.reply((await F.cep(ctx.text)) || '😕 CEP não encontrado.')
        })
    },
    {
        name: 'traduzir',
        aliases: ['traducao', 'translate'],
        description: 'Traduz: #traduzir en bom dia (ou responda uma mensagem)',
        run: online(async (sock, msg, ctx) => {
            const para = F.idioma(ctx.args[0])
            const texto = (para ? ctx.args.slice(1).join(' ') : ctx.text) || textoCitado(msg)
            if (!texto) return ctx.reply(`🌍 Use: *${ctx.prefix}traduzir en bom dia* ou responda uma mensagem com *${ctx.prefix}traduzir*\nIdiomas: ${Object.keys(F.IDIOMAS).join(', ')} (sem idioma = português)`)
            const r = await F.traduzir(texto, para || 'pt')
            await ctx.reply(r ? `🌍 *Tradução (${para || 'pt'})*\n\n${r}\n\n_Tradução automática: MyMemory_` : '😕 Não consegui traduzir esse texto.')
        })
    }
]
