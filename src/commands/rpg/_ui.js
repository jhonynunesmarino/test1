// ============================================================
// 🎛️ UI DO RPG — painéis, botões padrão e resultado de turnos
// (começa com "_": o carregador não trata como comando)
// ------------------------------------------------------------
// PADRÃO VISUAL de todas as telas: título em negrito, poucas linhas, e SEMPRE
// uma saída: ↩️ Voltar (menu pai) e 🔄 Atualizar (reenvia a mesma tela).
// Os ids dos botões são comandos completos e sem estado → nunca "expiram".
// ============================================================
const jogador = require('../../lib/jogador')
const C = require('../../lib/rpg/combate')
const { statsDe } = require('../../lib/rpg/personagem')
const { custoMana } = require('../../lib/rpg/formulas')
const { ITENS, RARIDADES } = require('../../lib/rpg/conteudo-rpg')
const { enviarBotoes } = require('../../utils/interactive')
const social = require('../../lib/rpg/social')
const { jidDe } = require('../../lib/identidade')
const { obter, conquistas, num, nomeItem } = require('./_comum')

const rar = (it) => RARIDADES[it.raridade] || RARIDADES.comum

// Atributos do item em uma linha curta
const pc = (v) => Math.round(v * 1000) / 10
function statsItem(it) {
    const e = it.efeito || {}
    return [
        it.atk && `⚔️+${it.atk}`, it.def && `🛡️+${it.def}`, it.crit && `🎯+${Math.round(it.crit * 1000) / 10}%`, it.esquiva && `💨+${Math.round(it.esquiva * 1000) / 10}%`,
        it.vida && `❤️+${it.vida}`, it.mana && `💧+${it.mana}`,
        it.atkPct && `⚔️+${pc(it.atkPct)}%`, it.defPct && `🛡️+${pc(it.defPct)}%`, it.critDano && `💥+${pc(it.critDano)}%`, it.precisao && `🔍+${pc(it.precisao)}%`,
        it.sorte && `🍀+${pc(it.sorte)}%`, it.velocidade && `🏃+${pc(it.velocidade)}%`, it.resElem && `🌀+${pc(it.resElem)}%`, it.reducao && `🧱-${pc(it.reducao)}%`,
        it.regenPct && `🌱+${pc(it.regenPct)}%`, it.xpPct && `📈+${pc(it.xpPct)}%`, it.controle && `🧠+${pc(it.controle)}%`,
        it.duasMaos && '🤲2 mãos',
        e.vida && `❤️${e.vida >= 9999 ? ' total' : '+' + e.vida}`, e.vidaPct && `❤️+${Math.round(e.vidaPct * 100)}%`,
        e.mana && `💧${e.mana >= 9999 ? ' total' : '+' + e.mana}`, e.manaPct && `💧+${Math.round(e.manaPct * 100)}%`,
        e.buff && `✨${e.buff.min}min`, e.xp && `✨${e.xp}xp`
    ].filter(Boolean).join(' ')
}

// Paginação de listas (o WhatsApp mostra no máx. 10 linhas por lista): 8 itens + "próxima página" + "voltar".
// `cmd` é o comando que abre a página (ex.: "equipar" → id "equipar pagina 2"). Os ids são sem estado.
function paginar(ids, pagina, { cmd, voltar = 'menu rpg', linha, porPagina = 8 }) {
    const total = Math.max(1, Math.ceil(ids.length / porPagina))
    const pg = Math.min(total, Math.max(1, Number(pagina) || 1))
    const linhas = ids.slice((pg - 1) * porPagina, pg * porPagina).map(linha)
    if (pg < total) linhas.push({ titulo: '➡️ Próxima página', descricao: `Página ${pg + 1}/${total}`, id: `${cmd} pagina ${pg + 1}` })
    else if (total > 1) linhas.push({ titulo: '⏮️ Primeira página', descricao: `Volta à página 1/${total}`, id: `${cmd} pagina 1` })
    else linhas.push({ titulo: '↩️ Voltar', descricao: 'Voltar ao menu', id: voltar })
    return { linhas, pagina: pg, total }
}

// Botões "voltar / atualizar" + até 1 botão extra (ou lista) à esquerda
function navegacao({ voltar = 'menu', atualizar = null, extra = null } = {}) {
    const b = []
    if (extra) b.push(extra)
    if (atualizar) b.push({ text: '🔄 Atualizar', id: atualizar })
    b.push({ text: '↩️ Voltar', id: voltar })
    return b.slice(0, 3)
}

// Envia texto com navegação padrão (cai para texto simples se os botões falharem — ver interactive.js)
function enviarTela(sock, msg, ctx, texto, nav = {}) {
    return enviarBotoes(sock, ctx.from, { text: texto, buttons: navegacao(nav), quoted: msg, dono: ctx.senderId })
}

// ---------------------------------------------------------------- combate
function linhasHabilidades(j) {
    const s = statsDe(j)
    return C.habilidadesDe(j).map((h, i) => ({
        titulo: `${h.emoji} ${h.nome}`,
        descricao: `💧${custoMana(h, s)}${j.mana < custoMana(h, s) ? ' (sem mana)' : ''} · ${h.desc}`,
        id: `habilidade ${i + 1}`
    }))
}

// Poções/pergaminhos que servem em combate
function itensDeCombate(j) {
    return Object.keys(j.inventario).filter((id) => {
        const it = ITENS[id]
        if (!it) return false
        if (it.classes && !it.classes.includes(j.classe)) return false
        return it.tipo === 'pocao' || (it.tipo === 'pergaminho' && (it.efeito.fuga || it.efeito.buff))
    }).sort((a, b) => (ITENS[a].tipo === ITENS[b].tipo ? ITENS[a].nome.localeCompare(ITENS[b].nome) : ITENS[a].tipo === 'pocao' ? -1 : 1))
}

function linhasItensCombate(j) {
    const linhas = itensDeCombate(j).slice(0, 8).map((id) => ({
        titulo: `${ITENS[id].emoji} ${ITENS[id].nome}`.slice(0, 24),
        descricao: `x${j.inventario[id]} · ${statsItem(ITENS[id]) || ITENS[id].desc}`,
        id: `usar ${id}`
    }))
    linhas.push({ titulo: '🏃 Fugir', descricao: 'Tenta escapar do combate', id: 'fugir' })
    linhas.push({ titulo: '🔄 Atualizar painel', descricao: 'Mostra o estado atual da luta', id: 'combate' })
    return linhas
}

// Painel de combate: ⚔️ Atacar · ✨ Habilidades (lista) · 🧪 Itens e fuga (lista)
function painelCombate(sock, msg, ctx, texto, j) {
    const hab = linhasHabilidades(j)
    const buttons = [{ text: '⚔️ Atacar', id: 'atacar' }]
    if (hab.length) buttons.push({ text: '✨ Habilidades', secoes: [{ titulo: 'Habilidades', linhas: hab }] })
    buttons.push({ text: '🧪 Itens e fuga', secoes: [{ titulo: 'Itens', linhas: linhasItensCombate(j) }] })
    return enviarBotoes(sock, ctx.from, { text: texto, buttons, quoted: msg, dono: ctx.senderId })
}

// Texto do prêmio de uma vitória
function textoPremio(p, bonus) {
    let t = `\n🎁 +${num(p.xp)} XP · +${num(p.moedas)} 💰`
    if (p.drops.length) t += `\n📦 Drops: ${p.drops.map(nomeItem).join(', ')}`
    if (p.subiu) t += `\n🎉 *SUBIU DE NÍVEL!* Use *distribuir* para gastar seus pontos.`
    if (bonus) {
        t += `\n\n🏰 *MASMORRA COMPLETA!* +${num(bonus.xp)} XP · +${num(bonus.moedas)} 💰`
        if (bonus.itens.length) t += `\n📦 ${bonus.itens.map((i) => `${nomeItem(i.item)} x${i.qtd}`).join(', ')}`
        if (bonus.subiu) t += `\n🎉 *SUBIU DE NÍVEL!*`
    }
    return t
}

// Resposta a um turno (monstro): painel se a luta continua, tela final com atalhos se acabou
async function mostrarTurno(sock, msg, ctx, j, r) {
    let t = r.linhas.join('\n')
    if (r.fim === 'vitoria' || r.fim === 'masmorra') t += textoPremio(r.premio, r.bonus)
    else if (r.fim === 'andar') t += textoPremio(r.premio) + `\n\n🏰 *Próximo andar!*\n\n${C.textoEstado(j)}`
    else if (r.fim === null) t += `\n\n${C.textoEstado(j)}`
    jogador.salvar()

    if (j.combate) {
        await painelCombate(sock, msg, ctx, t, j)
    } else {
        await enviarBotoes(sock, ctx.from, {
            text: t,
            buttons: [{ text: '🗡️ Caçar de novo', id: 'cacar' }, { text: '😴 Descansar', id: 'descansar' }, { text: '↩️ Menu RPG', id: 'menu rpg' }],
            quoted: msg, dono: ctx.senderId
        })
    }
    await conquistas(ctx, j)
}

// Executa a ação no combate certo (monstro ou duelo)
async function agir(sock, msg, ctx, acaoMonstro, acaoDuelo) {
    const j = await obter(ctx)
    if (!j) return
    if (j.combate) {
        const a = typeof acaoMonstro === 'function' ? acaoMonstro(j) : acaoMonstro
        if (a.erro) return ctx.reply(`❌ ${a.erro}`)
        const r = C.turno(j, a)
        if (!r.ok) return ctx.reply(`❌ ${r.erro}`)
        return mostrarTurno(sock, msg, ctx, j, r)
    }
    if (social.duelo(ctx.senderId)?.estado === 'ativo') {
        const a = typeof acaoDuelo === 'function' ? acaoDuelo(j) : acaoDuelo
        if (a.erro) return ctx.reply(`❌ ${a.erro}`)
        const r = social.acao(ctx.senderId, a, { grupo: ctx.from })
        if (!r.ok) return ctx.reply(`❌ ${r.erro}`)
        let t = r.linhas.join('\n')
        if (r.fim === true) {
            t += `\n\n🏆 *${r.nomeV}* venceu${r.pote ? ` e levou 💰${num(r.pote)}` : ''}!${r.motivo === 'desistência' ? ' (desistência)' : ''}`
            await sock.sendMessage(ctx.from, { text: t }, { quoted: msg })
            const v = jogador.pegar(r.vencedor)
            if (v) await conquistas({ ...ctx, reply: (x) => ctx.reply(x) }, v)
            return
        }
        const d = r.duelo
        const prox = jogador.pegar(d[d.vez]).nome
        t += `\n\n${social.textoDuelo(d)}\n\n➡️ Vez de *${prox}*`
        return sock.sendMessage(ctx.from, { text: t, mentions: [jidDe(d[d.vez])].filter(Boolean) }, { quoted: msg })
    }
    return ctx.reply(`⚠️ Você não está em combate. Use *${ctx.prefix}cacar* para começar.`)
}


module.exports = {
    paginar, agir, rar, statsItem, navegacao, enviarTela, painelCombate, mostrarTurno, textoPremio, linhasHabilidades, itensDeCombate }
