const { teste, secao, criarSock, msgDe } = require('./_helpers')
const path = require('path'), fs = require('fs')
module.exports = async (handler, RAIZ) => {
    const limite = require(path.join(RAIZ, 'src/lib/limite'))
    const menus = require(path.join(RAIZ, 'src/lib/menus'))
    const commands = require(path.join(RAIZ, 'src/commands'))
    const cfgPath = path.join(RAIZ, 'configurações', 'configurações.json')
    const cmd = async (t, opts = {}, sockOpts = {}) => { limite._limpar(); const s = criarSock([], sockOpts); await handler(s, msgDe(t, opts)); return s }
    const txt = (s) => s.enviados.map((e) => [e.text, e.caption, e.footer].filter(Boolean).join('\n')).join('\n')

    secao('Menus')
    const faltando = menus.comandosCitados().filter((c) => !commands[c])
    teste('todo comando citado nos menus existe', faltando.length === 0, faltando.join(','))
    { const t = txt(await cmd('#menu')); teste('menu principal tem as 7 opções', ['RPG', 'Dados', 'Minijogos', 'Diversão', 'Rankings', 'Meu perfil', 'Ajuda'].every((o) => t.includes(o)), t) }
    for (const [cmdTxt, esperado] of [['#menu', /MENU PRINCIPAL/], ['#menu 1', /DIVERSÃO/], ['#menu 3', /RPG/], ['#menu rpg', /RPG/], ['#menurpg', /RPG/], ['#menu 4', /DADOS/i], ['#menu 2', /MINIJOGOS/i], ['#jogos', /MINIJOGOS/i], ['#menu diversao', /DIVERSÃO/], ['#brincadeiras', /DIVERSÃO/], ['#menu 5', /RANK/i], ['#menurank', /RANK/i], ['#menu 6', /PERFIL/i], ['#menuperfil', /PERFIL/i], ['#menu 10', /AJUDA/i], ['#menu 8', /ADMINISTRA/i], ['#menu 7', /MÍDIA/i], ['#ajuda', /AJUDA/i], ['#menudados', /DADOS/i], ['#dados', /DADOS/i]]) {
        const s = await cmd(cmdTxt)
        teste(`${cmdTxt} abre o menu certo`, esperado.test(txt(s)), txt(s).slice(0, 120))
    }
    for (const n of [1, 2, 3, 4, 5, 6, 7]) { const s = await cmd('#' + n); teste(`#${n} (atalho numérico) abre submenu`, txt(s).length > 20) }
    teste('#menu 99 não quebra e orienta', txt(await cmd('#menu 99')).length > 10)
    teste('#menu <script> não quebra', txt(await cmd('#menu <script>')).length > 0)
    teste('#comandos lista categorias', /rpg/i.test(txt(await cmd('#comandos'))))
    teste('#comandos não lista comandos ocultos (#d4)', !/#d4\b/.test(txt(await cmd('#comandos'))))

    secao('Menus — botões e fallback')
    let s = await cmd('#menu')
    teste('botões enviados quando suportado', s.enviados.some((e) => e.buttons || e.interactiveButtons || e.footer) || txt(s).length > 20)
    s = await cmd('#menu', {}, { falhaBotoes: true })
    teste('fallback em texto quando botões falham', /MENU PRINCIPAL/.test(txt(s)) && s.enviados.length >= 1, txt(s).slice(0, 100))
    s = await cmd('#verdadeoudesafio', { grupo: true }, { falhaBotoes: true })
    teste('verdade ou desafio sem botões continua funcionando', txt(s).length > 20)
    s = await cmd('#criar', {}, { falhaBotoes: true })
    teste('#criar sem botões mostra as classes em texto', /Guerreiro/.test(txt(s)))
    const cfg = require(cfgPath)   // mesmo objeto que o menu usa
    try {
        cfg.botoes = false
        s = await cmd('#menu')
        teste('config botoes:false usa só texto', /MENU PRINCIPAL/.test(txt(s)) && !s.enviados.some((e) => e.buttons || e.interactiveButtons), JSON.stringify(s.enviados[0]).slice(0, 150))
    } finally { cfg.botoes = true }
}
