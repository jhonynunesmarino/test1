// ⚡ #atalhos — lista as abreviações (só as que o grupo pode usar)
const ATALHOS = require('../../lib/atalhos')
const grupos = require('../../lib/grupos')

module.exports = {
    name: 'atalhos',
    aliases: ['abreviacoes', 'abreviações'],
    description: 'Lista as abreviações dos comandos',
    run: async (sock, msg, ctx) => {
        const c = require('../index')
        const linhas = Object.entries(ATALHOS)
            .filter(([nome]) => ctx.isDono || (nome !== 'grupo' && (!ctx.isGroup || grupos.permitido(ctx.from, nome))))
            .map(([nome, curtos]) => `${curtos.map((a) => ctx.prefix + a).join(' ')} = ${ctx.prefix}${c[nome].name}`)
        await ctx.reply(`⚡ *ATALHOS*\n\n${linhas.join('\n')}\n\n_Os argumentos continuam iguais: ${ctx.prefix}p nome da música. ${ctx.prefix}s faz figurinha, ${ctx.prefix}inv abre a mochila._`)
    }
}
