// =====================================================================
// index.js — ponto de entrada (npm start)
// =====================================================================
// Mostra a apresentação, carrega cada sistema de verdade (com ✓/✗) e só
// então conecta ao WhatsApp. O "conectado" só aparece quando o WhatsApp
// confirma (ver connect.js).
// =====================================================================
const ui = require('./src/ui/terminal')

// Um erro solto não pode derrubar o bot
process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e))
process.on('uncaughtException', (e) => console.error('[uncaughtException]', e))

async function iniciar() {
    const inicio = new Date()
    await ui.banner()

    const modulos = []
    const carregar = async (rotulo, fn) => { const r = await ui.etapa(rotulo, fn); modulos.push(r); return r }

    // o carregador de comandos imprime avisos próprios; conflitos continuam visíveis
    const cmds = await carregar('Comandos', () => require('./src/commands'))
    await carregar('Menus', () => require('./src/lib/menus'))
    await carregar('Minijogos', () => require('./src/lib/minijogos/jogos-sala'))
    await carregar('RPG', () => require('./src/lib/rpg/mundo'))
    await carregar('Perfis e rankings', () => require('./src/lib/perfil'))
    await carregar('Mídia', () => require('./src/lib/midia'))
    await carregar('Administração', () => require('./src/lib/grupos'))
    const nucleo = await carregar('Conexão', () => require('./connect'))

    if (!cmds.ok || !nucleo.ok) {
        ui.erro('Não dá para iniciar: corrija o erro acima e rode npm start de novo.')
        process.exit(1)
    }

    const commands = cmds.valor
    ui.resumo({
        modulos,
        comandos: commands[Symbol.for('garcom.lista')].filter((c) => !c.oculto).length,
        nomes: Object.keys(commands).length,
        funcionalidades: require('./src/lib/menus').totalFuncionalidades?.() ?? '—',
        inicio
    })
    await nucleo.valor()
}

iniciar().catch((e) => { ui.erro(`Falha na inicialização: ${e.message}`); process.exit(1) })
