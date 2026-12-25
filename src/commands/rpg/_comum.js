// ============================================================
// 🧰 HELPERS COMUNS DOS COMANDOS DE RPG
// (começa com "_": o carregador não trata este arquivo como comando)
// ------------------------------------------------------------
// Os comandos ficam finos: pegam o jogador, chamam as regras de
// src/lib/rpg/ (síncronas) e só depois respondem. Como a mudança de
// estado acontece ANTES de qualquer await, comandos simultâneos do
// mesmo jogador nunca se misturam.
// ============================================================
const jogador = require('../../lib/jogador')
const perfil = require('../../lib/perfil')
const P = require('../../lib/rpg/personagem')
const missoes = require('../../lib/rpg/missoes')
const social = require('../../lib/rpg/social')
const { ITENS, CLASSES, RACAS, PETS, ATRIBUTOS, ROTULO_ATRIBUTO } = require('../../lib/rpg/conteudo-rpg')
const { lembrar, idsPossiveis, alvosDaMensagem, normalizarId } = require('../../lib/identidade')
const { formatarDuracao } = require('../../lib/util')

const num = (n) => Number(n).toLocaleString('pt-BR')
const nomeItem = (id) => (ITENS[id] ? `${ITENS[id].emoji} ${ITENS[id].nome}` : id)

// Ficha do jogador (ou aviso). Também regenera vida/mana e renova as missões do dia.
async function obter(ctx) {
    const { reply, senderId, pushname, sender, prefix } = ctx
    lembrar(senderId, sender)
    const j = jogador.pegar(senderId)
    if (!j) {
        await reply(`❌ Você ainda não tem personagem. Use *${prefix}criar* e escolha uma classe.`)
        return null
    }
    P.regenerar(j)
    missoes.garantirMissoes(j)
    perfil.obter(senderId, pushname)
    return j
}

// Mensagem de bloqueio se o jogador está ocupado (combate ou duelo)
function ocupado(j, senderId, { permitirCombate = false } = {}) {
    if (!permitirCombate && j.combate) return '⚔️ Você está em combate! Termine (ou fuja) antes.'
    if (social.duelo(senderId)) return '⚔️ Você está em um duelo!'
    return null
}

// Acha o jogador-alvo (marcado ou respondido) que tenha personagem
function alvoJogador(ctx) {
    for (const jid of alvosDaMensagem(ctx.msg)) {
        for (const id of idsPossiveis(jid, ctx.participants)) {
            if (jogador.pegar(id)) { lembrar(id, jid); return { id, jid, j: jogador.pegar(id) } }
        }
        lembrar(normalizarId(jid), jid)
    }
    return null
}

// Anuncia conquistas novas (chamar depois de ações que mudam estatísticas)
async function conquistas(ctx, j) {
    const novas = social.verificarConquistas(j)
    jogador.salvar()
    if (novas.length) {
        await ctx.reply(novas.map((c) => `🏅 *Conquista desbloqueada:* ${c.emoji} ${c.nome}\n_${c.desc}_ — +${num(c.moedas)} 💰`).join('\n\n'))
    }
}

const pc = (v) => `${Math.round(v * 1000) / 10}%`
const minRestantes = (ate, agora = Date.now()) => Math.max(1, Math.ceil((ate - agora) / 60000))
// Linhas dos efeitos temporários ativos, com o tempo que falta
const buffsTexto = (j, agora = Date.now()) => P.buffsAtivos(j, agora).map((b) => `✨ ${b.nome} (${minRestantes(b.ate, agora)} min)`)

// atributos secundários só aparecem quando existem (mantém as telas curtas)
const extrasTexto = (s) => [s.precisao && `🔍 Precisão ${pc(s.precisao)}`, s.sorte && `🍀 Sorte ${pc(s.sorte)}`, s.velocidade && `🏃 Velocidade ${pc(s.velocidade)}`,
    s.resElem && `🌀 Res. elem. ${pc(s.resElem)}`, s.reducao && `🧱 Redução ${pc(s.reducao)}`, s.controle && `🧠 Controle ${pc(s.controle)}`,
    s.regenPct && `🌱 Regeneração ${pc(s.regenPct)}/turno`, s.xpPct && `📈 XP ${s.xpPct > 0 ? '+' : ''}${pc(s.xpPct)}`].filter(Boolean)

// "💪 Força: *15* (10 base +3 raça +2 poção)"
const atributosTexto = (j, agora = Date.now()) => {
    const com = P.composicaoAtributos(j, agora)
    const sinal = (v, nome) => (v ? ` ${v > 0 ? '+' : ''}${v} ${nome}` : '')
    return ATRIBUTOS.map((a) => {
        const c = com[a]
        return `${ROTULO_ATRIBUTO[a]}: *${c.total}*${c.total !== c.base ? ` (${c.base} base${sinal(c.raca, 'raça')}${sinal(c.pocao, 'poção')})` : ''}`
    }).join('\n')
}

const fichaTexto = (j) => {
    const s = P.statsDe(j)
    const c = CLASSES[j.classe]
    const r = RACAS[j.raca] || RACAS.humano
    const a = s.atributos
    const extras = extrasTexto(s)
    return `${c.emoji} *${j.nome}* — ${r.emoji} ${r.nome} ${c.nome}\n` +
        `⭐ Nível ${j.nivel}${j.nivel >= 50 ? ' (máx)' : ` (${num(j.xp)}/${num(P.xpParaProximo(j.nivel))} XP)`}\n` +
        `❤️ ${P.barra(j.vida, s.maxVida)} ${j.vida}/${s.maxVida}\n` +
        `💧 ${P.barra(j.mana, s.maxMana, 8)} ${j.mana}/${s.maxMana}\n` +
        `⚔️ Ataque ${s.atk} · 🛡️ Defesa ${s.def}\n` +
        `🎯 Crítico ${Math.round(s.crit * 100)}% · 💨 Esquiva ${Math.round(s.esquiva * 100)}%` +
        `${extras.length ? `\n${extras.join(' · ')}` : ''}\n` +
        `💪 FOR ${a.forca}  🧠 INT ${a.inteligencia}  🎯 DES ${a.destreza}  ❤️ VIT ${a.vitalidade}` +
        `${j.pontos ? `\n✨ Pontos livres: *${j.pontos}*` : ''}\n` +
        `💰 ${num(j.moedas)} moedas` +
        `${j.petAtivo && PETS[j.petAtivo] ? `\n🐾 ${PETS[j.petAtivo].emoji} ${PETS[j.petAtivo].nome} nv${j.pets[j.petAtivo].nivel}` : ''}` +
        `${buffsTexto(j).length ? `\n${buffsTexto(j).join('\n')}` : ''}`
}

module.exports = { pc, extrasTexto, atributosTexto, buffsTexto, minRestantes, obter, ocupado, alvoJogador, conquistas, fichaTexto, num, nomeItem, formatarDuracao }
