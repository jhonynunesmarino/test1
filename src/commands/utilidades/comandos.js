// #comandos            → lista TODOS os comandos modulares, por categoria (gerado sozinho)
// #comandos jogos      → só uma categoria
// Cada comando novo que você colocar em src/commands/<categoria>/ aparece aqui automaticamente.
const ROTULOS = {
    utilidades: '🧰 UTILIDADES',
    grupo: '👥 GRUPO',
    rpg: '⚔️ RPG',
    dados: '🎲 DADOS',
    brincadeiras: '😂 BRINCADEIRAS',
    minijogos: '🎮 MINIJOGOS',
    dono: '👑 DONO',
    perfil: '👤 PERFIL E SOCIAL',
    geral: '📦 GERAIS'
}

module.exports = {
    name: 'comandos',
    aliases: ['listacomandos', 'cmds'],
    description: 'Lista todos os comandos por categoria',

    run: async (sock, msg, { reply, args, prefix }) => {
        // o carregador guarda a lista numa chave Symbol (não vira comando digitável)
        const lista = require('../index')[Symbol.for('garcom.lista')] || []
        const filtro = (args[0] || '').toLowerCase()

        const porCategoria = {}
        for (const c of lista) if (!c.oculto) (porCategoria[c.categoria] ||= []).push(c)

        const categorias = Object.keys(porCategoria).filter(k => !filtro || k.toLowerCase() === filtro)
        if (!categorias.length) {
            return reply(`❌ Categoria não encontrada.\nDisponíveis: ${Object.keys(porCategoria).join(', ')}`)
        }

        let out = `📚 *COMANDOS* (${lista.length})\n`
        for (const cat of categorias) {
            out += `\n*${ROTULOS[cat] || cat.toUpperCase()}*\n`
            for (const c of porCategoria[cat].sort((a, b) => a.name.localeCompare(b.name))) {
                out += `• ${prefix}${c.name} — ${c.description || ''}${c.ownerOnly ? ' 👑' : c.adminOnly ? ' 🛡️' : ''}\n`
            }
        }
        out += `\n👑 dono · 🛡️ admin\n_Menus interativos: ${prefix}menu_`
        await reply(out.trim())
    }
}
