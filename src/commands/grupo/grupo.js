// ============================================================
// 👥 #grupo — restrições e permissões por grupo
// ------------------------------------------------------------
// Só o dono do bot usa (ownerOnly).
// ============================================================
const G = require('../../lib/grupos')

const resolverComando = (t) => {
    const c = require('../index')
    return Object.hasOwn(c, t) ? c[t].name : null
}
const onOff = (t) => ({ on: true, ligar: true, sim: true, off: false, desligar: false, nao: false, não: false })[String(t || '').toLowerCase()]

const ajuda = (p) => `👥 *GERENCIAR GRUPO*

*Consultar*
• ${p}grupo info — situação deste grupo
• ${p}grupo permissões — quem pode configurar
• ${p}grupo categorias — categorias e comandos

*Bloquear e liberar*
• ${p}grupo restringir minijogos dados
• ${p}grupo restringir #transferir #vender
• ${p}grupo restringir tudo
• ${p}grupo liberar dungeons #ficha
• ${p}grupo liberar tudo

*Configurar*
• ${p}grupo configurar perfil avisos|trocas|clans|dungeons|global
• ${p}grupo configurar modo lista|livre
• ${p}grupo configurar aviso on|off — avisar quando bloquear
• ${p}grupo ativar · ${p}grupo desativar
• ${p}grupo padrao — apaga a configuração

*Outros grupos*
• ${p}grupo listar — todos os grupos do bot
• ${p}grupo em 2 restringir tudo — configura o grupo nº 2 (pode ser no privado)`

const lista = (v) => (v.length ? v.join(', ') : '—')
function info(id, nome, p) {
    const c = G.obter(id)
    const cats = Object.entries(G.CATEGORIAS).map(([k, [rotulo, cmds]]) => {
        const n = cmds.filter((x) => G.permitido(id, x)).length
        return `${n === cmds.length ? '✅' : n ? '🟡' : '⛔'} ${rotulo} (${k})`
    })
    return `👥 *${nome}*\n\n` +
        (G.configurado(id) ? `Restrições: *${c.ativo ? 'ativas' : 'desativadas'}*\nModo: *${c.modo}* ${c.modo === 'lista' ? '(só o liberado funciona)' : '(tudo funciona, menos o bloqueado)'}\n` : 'Sem configuração: *tudo liberado*.\n') +
        `\n${cats.join('\n')}\n\n` +
        `Comandos bloqueados: ${lista(c.cmdBloqueados)}\nComandos liberados: ${lista(c.cmdPermitidos)}\n` +
        `Aviso ao bloquear: ${c.avisar ? 'sim' : 'não'}\n` +
        `_🟡 = parte liberada. O dono do bot passa por qualquer restrição. Ajuda: ${p}grupo_`
}

module.exports = {
    name: 'grupo',
    aliases: ['grupos'],
    categoria: 'grupo',
    description: 'Restrições por grupo (só o dono)',
    ownerOnly: true,
    run: async (sock, msg, ctx) => {
        const { reply, isGroup, prefix, groupMetadata } = ctx
        const args = [...ctx.args]
        let sub = (args.shift() || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        let alvo = isGroup ? ctx.from : null
        let nome = groupMetadata?.subject || 'Este grupo'

        if (sub === 'listar' || sub === 'em') {
            let grupos
            try { grupos = await G.gruposDoBot(sock) } catch { return reply('❌ Não consegui obter a lista de grupos agora.') }
            if (sub === 'listar') {
                let comunidade = null
                const linhas = grupos.map((g, i) => {
                    const titulo = g.comunidade !== comunidade ? `\n*${(comunidade = g.comunidade) ? '🏘️ ' + comunidade : '👥 Grupos independentes'}*\n` : ''
                    return `${titulo}${i + 1}. ${g.subject}${g.isCommunityAnnounce ? ' 📢' : ''}${G.configurado(g.id) ? ' ⚙️' : ''}`
                })
                return reply(linhas.length ? `📋 *GRUPOS DO BOT*\n${linhas.join('\n')}\n\n⚙️ = configurado\n_${prefix}grupo em <número> info_` : 'O bot não está em nenhum grupo.')
            }
            const g = grupos[Number(args.shift()) - 1]
            if (!g) return reply(`❌ Número inválido. Veja *${prefix}grupo listar*.`)
            alvo = g.id
            nome = g.subject
            sub = (args.shift() || 'info').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        }

        if (!sub || sub === 'ajuda') return reply(ajuda(prefix))
        if (sub === 'categorias') return reply(Object.entries(G.CATEGORIAS).map(([k, [r, c]]) => `*${r}* (${k})\n${c.filter((x) => !/^\d$/.test(x)).join(', ')}`).join('\n\n'))
        if (!alvo) return reply(`Use dentro de um grupo, ou *${prefix}grupo listar* e *${prefix}grupo em <número> ...*.`)

        if (sub === 'info') return reply(info(alvo, nome, prefix))
        if (sub === 'permissoes') {
            return reply(`🔐 *PERMISSÕES — ${nome}*\nSó o dono do bot configura restrições, AntiLink e aluguel.\nAdmins e membros apenas usam o que estiver liberado.`)
        }
        if (sub === 'restringir' || sub === 'bloquear' || sub === 'liberar') {
            const acao = sub === 'liberar' ? 'liberar' : 'restringir'
            if (!args.length) return reply(`Diga o quê: *${prefix}grupo ${acao} minijogos* · *${prefix}grupo ${acao} #loja* · *${prefix}grupo ${acao} tudo*`)
            if (args.length === 1 && args[0].toLowerCase() === 'tudo') {
                G.tudo(alvo, acao)
                return reply(acao === 'liberar' ? `✅ Tudo liberado em *${nome}*.` : `⛔ Tudo restrito em *${nome}*. Libere o que quiser com *${prefix}grupo liberar ...*`)
            }
            const a = G.interpretarAlvos(args, resolverComando)
            if (a.desconhecidos.length) return reply(`❌ Não reconheci: ${a.desconhecidos.join(', ')}. Nada foi alterado. Veja *${prefix}grupo categorias*.`)
            if (a.protegidos.length) return reply(`❌ Comandos de administração não podem ser restringidos (${a.protegidos.join(', ')}). Nada foi alterado.`)
            G.aplicar(alvo, acao, a)
            return reply(`${acao === 'liberar' ? '✅ Liberado' : '⛔ Restrito'} em *${nome}*: ${[...a.categorias, ...a.comandos.map((c) => prefix + c)].join(', ')}`)
        }
        if (sub === 'ativar' || sub === 'desativar') {
            G.editar(alvo, (c) => { c.ativo = sub === 'ativar' })
            return reply(`✅ Restrições ${sub === 'ativar' ? 'ativadas' : 'desativadas'} em *${nome}*.`)
        }
        if (sub === 'padrao' || sub === 'restaurar' || sub === 'resetar') {
            G.restaurar(alvo)
            return reply(`♻️ *${nome}* voltou ao padrão: tudo liberado.`)
        }
        if (sub === 'configurar') {
            const [o, v] = [String(args[0] || '').toLowerCase(), args.slice(1).join(' ')]
            if (o === 'perfil') {
                const p = G.aplicarPerfil(alvo, v)
                return reply(p ? `✅ Perfil aplicado em *${nome}*.\n${p.rotulo}` : `Perfis: ${Object.keys(G.PERFIS).join(', ')}`)
            }
            if (o === 'modo' && ['lista', 'livre'].includes(v.toLowerCase())) {
                G.editar(alvo, (c) => { c.modo = v.toLowerCase() })
                return reply(`✅ Modo *${v.toLowerCase()}* em *${nome}*.`)
            }
            if (o === 'aviso' && onOff(v) !== undefined) {
                G.editar(alvo, (c) => { c.avisar = onOff(v) })
                return reply(`✅ Aviso de bloqueio: *${onOff(v) ? 'ligado' : 'desligado'}*.`)
            }
            return reply(`Use: *${prefix}grupo configurar perfil|modo|aviso <valor>*`)
        }
        return reply(ajuda(prefix))
    }
}
