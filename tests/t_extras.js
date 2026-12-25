// Os 500 comandos extras: cada um roda pelo handler com o próprio exemplo.
const path = require('path')
const { teste, secao, msgDe, admins } = require('./_helpers')

module.exports = async (handler, RAIZ) => {
    const R = (p) => require(path.join(RAIZ, p))
    const limite = R('src/lib/limite'), indice = R('src/lib/extras-indice')
    const DONO = R('configurações/configurações.json').numerodono[0]
    const GRUPO = '120363555555555555@g.us'   // id próprio: o handler guarda os participantes por 5s
    const OUTRO = '5511933330000', chamadas = []
    const membros = () => [...admins(DONO, '5500000000000'), { id: OUTRO + '@s.whatsapp.net' }]
    const enviar = async (texto, { grupo = true, mencoes = [] } = {}) => {
        limite._limpar(); handler._resetar()
        const enviados = []
        const sock = new Proxy({
            user: { id: '5500000000000:1@s.whatsapp.net' },
            sendMessage: async (jid, c) => { enviados.push(c) },
            groupMetadata: async () => ({ id: GRUPO, subject: 'Teste', desc: 'Descrição', participants: membros() }),
        }, { get: (a, p) => a[p] || (String(p).startsWith('group') ? async (...x) => { chamadas.push([p, ...x]); return p === 'groupInviteCode' ? 'ABC' : [] } : undefined) })
        const m = msgDe(texto, { grupo, de: DONO, mencoes })
        if (grupo) m.key.remoteJid = GRUPO
        await handler(sock, m)
        return enviados.map((e) => e.text || '').join('\n')
    }

    for (const [, rotulo, arq] of indice) {
        secao(`Extras — ${rotulo}`)
        const cmds = R(`src/commands/extras/${arq}`)
        teste('tem 100 comandos', cmds.length === 100, String(cmds.length))
        const ruins = []
        for (const c of cmds) {
            // o exemplo vai com o mesmo texto/quebras que o usuário digitaria
            const mencoes = ['ban', 'promover', 'rebaixar', 'advertir', 'perdoar'].includes(c.name) ? [OUTRO] : []
            if (/^del|^marcarfeito/.test(c.name)) await enviar(`#add${c.name === 'marcarfeito' ? 'tarefa' : c.name.slice(3)} item`)
            if (c.name === 'rsp') await enviar('#charada')
            if (/^(marcar|apagar)habito$/.test(c.name)) await enviar('#criarhabito leitura')
            const r = await enviar(`#${c.name} ${c.exemplo}`.trim(), { mencoes })
            const semResposta = !r && c.name !== 'apagarmsg'
            if (c.name === 'apagarmsg' && /Responda a mensagem/.test(r)) continue   // precisa de uma mensagem respondida
            if (semResposta || /^❌ (?!Ainda|Diferentes|Não (são|é|passa)|Errou)|^ℹ️|Ocorreu um erro|\bundefined\b|\bNaN\b|\[object/.test(r)) ruins.push(`${c.name}: ${r.slice(0, 80)}`)
        }
        teste('todos respondem ao exemplo sem erro', !ruins.length, `\n${ruins.join('\n')}`)
    }

    secao('Extras — resultados conferidos')
    const casos = [['#somar 2 3 4,5', /9,5/], ['#mdc 48 18', /: 6$/], ['#romano 2026', /MMXXVI/], ['#bhaskara 1 -5 6', /x1 = 3\nx2 = 2/], ['#pascoa 2026', /05\/04\/2026/], ['#diasemana 07/09/1822', /sábado/], ['#validarcpf 111.111.111-11', /inválido/], ['#troco 37,50 100', /62,50/], ['#demorse ... --- ...', /sos/], ['#debase64 Ym9tIGRpYQ==', /bom dia/], ['#cesar 3 abc', /def/]]
    for (const [c, re] of casos) { const r = await enviar(c); teste(c, re.test(r), r) }
    chamadas.length = 0
    await enviar('#ban', { mencoes: [OUTRO] })
    teste('#ban remove a pessoa marcada', chamadas.some((c) => c[0] === 'groupParticipantsUpdate' && c[3] === 'remove'))
    teste('menu extras abre', /Etapa 5/.test(await enviar('#menu extras')))
}
