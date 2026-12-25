// Parte 4: abreviações.
const path = require('path')

module.exports = async (handler, RAIZ) => {
    const { teste, secao, criarSock, msgDe } = require('./_helpers')
    const req = (m) => require(path.join(RAIZ, m))
    const commands = req('src/commands'), ATALHOS = req('src/lib/atalhos'), limite = req('src/lib/limite')
    const lista = commands[Symbol.for('garcom.lista')]
    const enviar = async (t) => {
        limite._limpar(); handler._resetar()
        const s = criarSock()
        await handler(s, msgDe(t, { de: '5599100000001' }))
        return s.enviados.map((e) => e.text || e.caption || '').join('\n')
    }

    secao('Parte 4 — atalhos')
    const usados = new Map(), repetidos = []
    for (const c of lista) for (const n of [c.name, ...(c.aliases || [])]) usados.set(n, [...(usados.get(n) || []), c.name])
    for (const [nome, curtos] of Object.entries(ATALHOS)) for (const a of curtos) usados.set(a, [...(usados.get(a) || []), nome])
    for (const [n, donos] of usados) if (new Set(donos).size > 1) repetidos.push(`${n}:${donos}`)
    teste('nenhum atalho repetido ou em conflito', !repetidos.length, repetidos.join(' '))
    const errados = Object.entries(ATALHOS).flatMap(([nome, curtos]) => curtos.filter((a) => !commands[nome] || commands[a]?.name !== nome))
    teste('todo atalho chama o comando certo', !errados.length, errados.join(' '))
    teste('#d, #p, #s, #inv e #aj', ['d', 'p', 's', 'inv', 'aj'].map((a) => commands[a]?.name).join() === 'descansar,play,sticker,inventario,ajuda')
    teste('maiúsculas, espaços e acentos', /AJUDA/.test(await enviar('#AJ')) && /AJUDA/.test(await enviar('   #  Aj  ')) && /MENU/.test(await enviar('#MENU    rpg')))
    teste('acento não impede o comando', !/não existe/.test(await enviar('#Caçar')) && (await enviar('#Caçar')).length > 0)
    teste('os argumentos são preservados', /2d6/i.test(await enviar('#R   2d6')))
    teste('palavra sem prefixo ou desconhecida não vira comando', (await enviar('d')) === '' && (await enviar('#xyzabc')) === '')
    teste('#atalhos lista as abreviações', /#d = #descansar/.test(await enviar('#atalhos')))
}
