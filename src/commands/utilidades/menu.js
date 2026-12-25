// ============================================================
// 🏰 #menu — menu principal e submenus (RPG, dados, minijogos...)
// ------------------------------------------------------------
//   #menu           menu principal           #menu 1..7 ou #menu rpg
//   #1 ... #7       atalhos numéricos (ocultos)
//   #ajuda          menu de ajuda            #comandos  lista completa
// Botões interativos quando o Baileys aceitar; se falhar (ou se
// "botoes": false na configuração), cai sozinho para texto puro.
// O texto SEMPRE traz a lista completa: botão é só atalho.
// ============================================================
const config = require('../../../configurações/configurações.json')
const menus = require('../../lib/menus')
const grupos = require('../../lib/grupos')
const opcoes = require('../../lib/opcoes')
const { enviarBotoes } = require('../../utils/interactive')

async function enviarMenu(sock, msg, ctx, chave) {
    const pode = !ctx.isGroup || ctx.isDono ? null : (nome) => {
        const c = require('../index')
        return !Object.hasOwn(c, nome) || grupos.permitido(ctx.from, c[nome].name)
    }
    if (chave === 'dono' && !ctx.isDono) return ctx.reply('⛔ Menu exclusivo do dono.')
    let texto = menus.montarTexto(chave, ctx.prefix, pode)
    if (chave === 'principal' && ctx.isDono) texto += `\n👑 Dono: *${ctx.prefix}menu dono*`
    // responder só o número abre a categoria (vale 3 min, só para quem pediu)
    const numerar = () => {
        if (chave !== 'principal') return
        opcoes.registrar(ctx.from, ctx.senderId, Object.values(menus.NUMEROS).map((c) => `${ctx.prefix}menu ${c}`), Date.now(), 3 * 60 * 1000)
    }
    let m = menus.filtrar(chave, pode)
        if (config.botoes === false || (!m.botoes && !m.rapidos)) { numerar(); return ctx.reply(texto) }
    // Padrão de todos os menus: [📋 lista de opções] [🔄 Atualizar] [↩️ Voltar]
    const voltar = !m.pai || chave === 'principal' ? null : (m.pai === 'principal' ? 'menu' : `menu ${m.pai}`)
    const botoes = []
    if (m.rapidos?.length) botoes.push({ text: chave === 'principal' ? '📂 Abrir menu' : '📋 Opções', secoes: [{ titulo: m.titulo.replace(/\*/g, '').slice(0, 24), linhas: m.rapidos.slice(0, 10).map(([titulo, id]) => ({ titulo, descricao: '', id })) }] })
    else if (m.botoes && m.botoes[0]) botoes.push(m.botoes[0], ...(m.botoes[1] && !voltar ? [m.botoes[1]] : []))
    botoes.push({ text: '🔄 Atualizar', id: `menu ${chave === 'principal' ? '' : chave}`.trim() })
    if (voltar) botoes.push({ text: '↩️ Voltar', id: voltar })
    else if (botoes.length < 3) botoes.push({ text: '📚 Ajuda', id: 'ajuda' })
    try {
        await enviarBotoes(sock, ctx.from, { text: texto, footer: config.NomeDoBot, buttons: botoes.slice(0, 3), quoted: msg, dono: ctx.senderId })
    } catch (e) {
        await ctx.reply(texto)        // fallback final: texto puro
    }
    numerar()
}

const lista = [
    {
        name: 'ajudamidia',
        description: 'Como usar música, figurinhas e vídeo',
        run: (sock, msg, ctx) => ctx.reply(['🎵 *AJUDA DE MÍDIA*', '',
            '*Música* — {p}play nome da música e toque em Áudio ou Vídeo.',
            '*Figurinha* — envie uma foto com {p}s na legenda, ou responda a foto com {p}s.',
            '*Figurinha animada* — o mesmo com um vídeo ou GIF: {p}sanimado (usa os primeiros 6 s).',
            '*Quadrado* — a figurinha preenche o quadrado e tira faixas pretas. Para mostrar tudo: {p}s inteira',
            '*Figurinha com som* — responda um vídeo com {p}sa (até 8 s). É um recurso novo do WhatsApp: se quem recebe não conseguir ouvir, use {p}sa separado.',
            '*Vídeo ou foto por link* — {p}link endereço', '',
            '_Limite dos arquivos: 30 MB e 60 s._'].join('\n').replace(/\{p\}/g, ctx.prefix))
    },
    {
        name: 'menu',
        aliases: ['start', 'inicio', 'm'],
        description: 'Menu principal (ou #menu rpg, #menu 3...)',
        run: async (sock, msg, ctx) => {
            const chave = menus.resolverMenu(ctx.args[0])
            if (!chave) return ctx.reply(`❌ Menu não encontrado. Use *${ctx.prefix}menu* para ver as opções.`)
            return enviarMenu(sock, msg, ctx, chave)
        }
    },
    {
        name: 'rpg',
        aliases: ['menurpg'],
        description: 'Menu do RPG',
        run: (sock, msg, ctx) => enviarMenu(sock, msg, ctx, 'rpg')
    },
    {
        name: 'menudados',
        description: 'Menu de dados',
        oculto: true,
        run: (sock, msg, ctx) => enviarMenu(sock, msg, ctx, 'dados')
    },
    {
        name: 'menudiversao',
        aliases: ['diversao'],
        description: 'Menu de diversão',
        oculto: true,
        run: (sock, msg, ctx) => enviarMenu(sock, msg, ctx, 'brincadeiras')
    },
    {
        name: 'menuadm',
        aliases: ['admin', 'administracao'],
        description: 'Menu de administração',
        oculto: true,
        run: (sock, msg, ctx) => enviarMenu(sock, msg, ctx, 'admin')
    },
    {
        name: 'menuperfil',
        description: 'Menu de perfil',
        run: (sock, msg, ctx) => enviarMenu(sock, msg, ctx, 'perfil')
    },
    {
        name: 'menurank',
        aliases: ['rankings', 'menurankings'],
        description: 'Menu de rankings',
        run: (sock, msg, ctx) => enviarMenu(sock, msg, ctx, 'rankings')
    },
    {
        name: 'ajuda',
        aliases: ['help', 'ajudar'],
        description: 'Ajuda',
        run: (sock, msg, ctx) => enviarMenu(sock, msg, ctx, 'ajuda')
    }
]

// #1 .. #7 → atalhos do menu principal
for (const [n, chave] of Object.entries(menus.NUMEROS)) {
    lista.push({ name: n, description: `Atalho do menu principal (${chave})`, oculto: true, run: (sock, msg, ctx) => enviarMenu(sock, msg, ctx, chave) })
}

lista.enviarMenu = enviarMenu     // usado por dados/jogos/brincadeiras
module.exports = lista
