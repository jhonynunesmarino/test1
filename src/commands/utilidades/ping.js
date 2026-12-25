// #ping — teste rápido: o bot está vivo e quanto demorou pra responder?
module.exports = {
    name: 'ping',
    description: 'Testa se o bot está online',

    run: async (sock, msg, { reply }) => {
        // timestamp da mensagem vem em segundos; Date.now() em milissegundos
        const atraso = Date.now() - Number(msg.messageTimestamp || 0) * 1000
        await reply(`🏓 Pong! BOT DIVERSÃO online${atraso > 0 && atraso < 60000 ? ` (${atraso} ms)` : ''}.`)
    }
}
