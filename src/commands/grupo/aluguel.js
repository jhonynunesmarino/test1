// ============================================================
// 💳 #aluguel — situação (todos) e administração (só o dono)
// ============================================================
const A = require('../../lib/aluguel')
const G = require('../../lib/grupos')

const ajudaDono = (p) => `👑 *ALUGUEL — comandos do dono*
• ${p}aluguel ligar | desligar
• ${p}aluguel liberar 30 — 30 dias (soma ao que resta)
• ${p}aluguel liberar 31/01/2027 — até essa data
• ${p}aluguel liberar ilimitado
• ${p}aluguel liberar todos 7 — todos os grupos atuais
• ${p}aluguel bloquear
• ${p}aluguel listar — grupos e validade
• ${p}aluguel em 2 liberar 30 — grupo nº 2, pode ser no privado
• ${p}aluguel preco R$ 20 por mês
• ${p}aluguel pix <chave>
• ${p}aluguel contato <número>`

module.exports = {
    name: 'aluguel',
    aliases: ['alugar'],
    categoria: 'grupo',
    description: 'Aluguel do bot no grupo',
    run: async (sock, msg, ctx) => {
        const { reply, isDono, isGroup, prefix, groupMetadata } = ctx
        const args = [...ctx.args]
        let sub = (args.shift() || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        let alvo = isGroup ? ctx.from : null
        let nome = groupMetadata?.subject

        if (!isDono) {
            if (!alvo) return reply(`💳 *ALUGUEL DO BOT*\n\n${A.comoPagar(prefix)}`)
            const estado = A.db.data.ativo ? A.situacao(alvo) : 'liberado (aluguel desligado)'
            return reply(`💳 *ALUGUEL DO BOT*\n\nEste grupo: *${estado}*\n\n${A.comoPagar(prefix)}`)
        }

        if (sub === 'ligar' || sub === 'desligar') {
            A.definir('ativo', sub === 'ligar')
            return reply(sub === 'ligar'
                ? `✅ Aluguel ligado. O bot agora só atende grupos liberados.\nPara não parar os grupos atuais: *${prefix}aluguel liberar todos 7*`
                : '✅ Aluguel desligado. O bot atende todos os grupos.')
        }
        if (sub === 'preco' || sub === 'pix' || sub === 'contato') {
            const valor = args.join(' ').slice(0, 100)
            A.definir(sub, valor)
            return reply(valor ? `✅ ${sub}: ${valor}` : `✅ ${sub} apagado.`)
        }

        let grupos = null
        const buscar = async () => grupos || (grupos = await G.gruposDoBot(sock))
        try {
            if (sub === 'listar') {
                const linhas = (await buscar()).map((g, i) => `${i + 1}. ${g.subject} — ${A.situacao(g.id)}`)
                return reply(`📋 *ALUGUÉIS* (${A.db.data.ativo ? 'ligado' : 'desligado'})\n${linhas.join('\n') || 'O bot não está em nenhum grupo.'}`)
            }
            if (sub === 'em') {
                const g = (await buscar())[Number(args.shift()) - 1]
                if (!g) return reply(`❌ Número inválido. Veja *${prefix}aluguel listar*.`)
                alvo = g.id
                nome = g.subject
                sub = (args.shift() || '').toLowerCase()
            }
            if (sub === 'liberar' && args[0]?.toLowerCase() === 'todos') {
                if (!A.calcularPrazo(args[1])) return reply(`❌ Use *${prefix}aluguel liberar todos 7* (dias, data ou ilimitado).`)
                const lista = (await buscar()).filter((g) => !A.vigente(g.id))
                for (const g of lista) A.liberar(g.id, args[1], g.subject)
                return reply(`✅ ${lista.length} grupo(s) liberado(s). Quem já tinha aluguel em dia não mudou.`)
            }
        } catch { return reply('❌ Não consegui obter a lista de grupos agora.') }

        if (sub === 'liberar' || sub === 'bloquear') {
            if (!alvo) return reply(`Use no grupo, ou *${prefix}aluguel em <número> ${sub}*.`)
            if (sub === 'bloquear') {
                A.bloquear(alvo)
                return reply(`⛔ Aluguel removido de *${nome || 'este grupo'}*.${A.db.data.ativo ? '' : ' (o aluguel está desligado, então o bot continua atendendo)'}`)
            }
            if (!A.liberar(alvo, args[0], nome)) return reply(`❌ Use *${prefix}aluguel liberar 30*, *31/01/2027* (data futura) ou *ilimitado*.`)
            return reply(`✅ *${nome || 'Grupo'}*: ${A.situacao(alvo)}.`)
        }

        return reply((alvo ? `💳 *${nome || 'Este grupo'}*: ${A.situacao(alvo)} · cobrança ${A.db.data.ativo ? 'ligada' : 'desligada'}\n\n` : '') + ajudaDono(prefix))
    }
}
