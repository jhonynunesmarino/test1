const { enviarBotoes } = require('../utils/interactive')

module.exports = {
    name: 'testebotao',
    aliases: ['botao', 'botoes'],
    description: 'Exemplo de mensagem com botões (máx. 3)',
    run: async (sock, msg, { from }) => {
        await enviarBotoes(sock, from, {
            text: '🧪 *TESTE DE BOTÕES*\n\nToque em uma opção. O id do botão vira um comando (id ping = #ping).',
            footer: 'Base Interativa',
            buttons: [
                { text: '📋 Menu', id: 'menu' },
                { text: '🏓 Ping', id: 'ping' },
                { text: '⚔️ Ficha', id: 'ficha' }
            ],
            quoted: msg
        })
    }
}
