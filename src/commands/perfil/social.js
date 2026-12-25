// ============================================================
// 🪪 PERFIL E SOCIAL — cartão, títulos, histórico, rankings, interações
// ------------------------------------------------------------
// Só LÊ os dados existentes (perfis/rpg). Grava apenas o título escolhido,
// o histórico (perfil.js) e o contador de interações.
// ============================================================
const perfil = require('../../lib/perfil')
const jogador = require('../../lib/jogador')
const P = require('../../lib/rpg/personagem')
const social = require('../../lib/rpg/social')
const { CLASSES, RACAS, CONQUISTAS } = require('../../lib/rpg/conteudo-rpg')
const { lembrar, jidDe, idsDosAlvos } = require('../../lib/identidade')
const { limitar } = require('../../lib/limite')
const { normalizar } = require('../../lib/util')
const { painel } = require('../../ui/whatsapp')
const T = require('../../lib/titulos')

const eu = (ctx) => { lembrar(ctx.senderId, ctx.sender); return perfil.obter(ctx.senderId, ctx.pushname) }
const NOMES = { vinteum: '21', 'duelo-ppt': 'duelo PPT' }
const RES = { v: '🏆 vitória', d: '💀 derrota', e: '🤝 empate' }

const INTERACOES = {
    abraco: ['🤗', 'deu um abraço em', 'abraçar'],
    tocaaqui: ['🙏', 'bateu um toca aqui com', 'toca aqui'],
    aplaudir: ['👏', 'aplaudiu', 'aplaudir'],
    parabenizar: ['🎉', 'deu os parabéns a', 'parabenizar']
}

const lista = [
    {
        name: 'cartao',
        aliases: ['card', 'carteirinha'],
        description: 'Seu cartão de jogador',
        run: async (sock, msg, ctx) => {
            const p = eu(ctx)
            const j = jogador.pegar(ctx.senderId)
            const s = T.estatisticas(p, j)
            const titulo = T.ativo(p, j)
            await ctx.reply(painel('🪪 CARTÃO', [
                { linhas: [`👤 *${p.nome}*`, `🎖️ ${titulo ? titulo.nome : 'Sem título ainda'}`] },
                { titulo: 'RPG', linhas: j ? [`${CLASSES[j.classe].emoji} ${RACAS[j.raca]?.nome || ''} ${CLASSES[j.classe].nome} · nv ${j.nivel}`] : [`Sem herói (${ctx.prefix}criar)`] },
                { titulo: 'Jogos', linhas: [`🏆 ${s.v} vitórias · 🤝 ${s.e} · 💀 ${s.d}`, `📈 Aproveitamento: ${s.partidas ? Math.round((s.v / s.partidas) * 100) : 0}%`, `🧠 Quiz ${s.quiz} · 🕵️ Casos ${s.detetive}`] },
                { titulo: 'Social', linhas: [`🤝 ${p.interacoes || 0} interações recebidas`] }
            ]))
        }
    },
    {
        name: 'estatisticas',
        aliases: ['stats', 'meustats'],
        description: 'Estatísticas detalhadas',
        run: async (sock, msg, ctx) => {
            const p = eu(ctx)
            const j = jogador.pegar(ctx.senderId)
            const s = T.estatisticas(p, j)
            const porJogo = Object.entries(p.jogos).map(([n, x]) => `• ${NOMES[n] || n}: ${x.v}V ${x.e}E ${x.d}D`)
            const rpg = j ? [`Monstros: ${j.stats.monstros} · Chefes: ${j.stats.chefes}`, `Masmorras: ${j.stats.masmorras} · Trabalhos: ${j.stats.trabalhos}`, `Duelos: ${j.stats.duelosV}V ${j.stats.duelosD}D`, `Entregas a NPCs: ${j.stats.entregas || 0}`] : []
            await ctx.reply(painel('📊 ESTATÍSTICAS', [
                { titulo: `Partidas: ${s.partidas}`, linhas: porJogo.length ? porJogo : ['Nenhuma ainda.'] },
                { titulo: 'RPG', linhas: rpg },
                { titulo: 'Outros', linhas: [`Quiz: ${s.quiz} · Adivinhe: ${s.adivinhe} · Casos: ${s.detetive}`, `Dados lançados: ${p.dados.rolagens || 0}`] }
            ]))
        }
    },
    {
        name: 'historico',
        aliases: ['partidas'],
        description: 'Últimas partidas de minijogos',
        run: async (sock, msg, ctx) => {
            const h = eu(ctx).historico || []
            if (!h.length) return ctx.reply(`Sem partidas no histórico ainda. Jogue algo em *${ctx.prefix}menu minijogos*.`)
            const quando = (t) => new Date(t).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
            await ctx.reply(painel('🕘 HISTÓRICO', [{ linhas: h.slice(0, 10).map((x) => `${quando(x.em)} · ${NOMES[x.jogo] || x.jogo} · ${RES[x.r]}`) }]))
        }
    },
    {
        name: 'titulos',
        description: 'Seus títulos (liberados jogando)',
        run: async (sock, msg, ctx) => {
            const p = eu(ctx), j = jogador.pegar(ctx.senderId)
            const linhas = T.TITULOS.map((t) => `${T.liberado(t, p, j) ? '✅' : '🔒'} *${t.nome}* — ${t.desc}`)
            await ctx.reply(painel('🎖️ TÍTULOS', [{ linhas }, { linhas: [`Usar: ${ctx.prefix}titulo nome`] }]))
        }
    },
    {
        name: 'titulo',
        description: 'Escolhe o título do seu cartão',
        run: async (sock, msg, ctx) => {
            const p = eu(ctx), j = jogador.pegar(ctx.senderId)
            const t = T.TITULOS.find((x) => normalizar(x.nome) === normalizar(ctx.text))
            if (!t) return ctx.reply(`Use *${ctx.prefix}titulo nome*. Veja a lista em *${ctx.prefix}titulos*.`)
            if (!T.liberado(t, p, j)) return ctx.reply(`🔒 Ainda bloqueado: ${t.desc}.`)
            p.titulo = t.id
            perfil.db.salvar()
            await ctx.reply(`🎖️ Seu título agora é *${t.nome}*.`)
        }
    },
    {
        name: 'rankgeral',
        aliases: ['rankjogadores'],
        description: 'Ranking geral de jogadores (jogos + RPG)',
        run: async (sock, msg, ctx) => {
            const ids = new Set([...Object.keys(perfil.db.data.perfis), ...Object.keys(jogador.db.data.jogadores)])
            const linhas = [...ids].map((id) => {
                const p = perfil.db.data.perfis[id], j = jogador.db.data.jogadores[id]
                const s = T.estatisticas(p, j)
                const pontos = s.v * 3 + s.e + s.quiz + s.adivinhe + s.detetive + (j ? j.nivel * 5 : 0)
                return { nome: j?.nome || p?.nome || 'Jogador', pontos }
            }).filter((x) => x.pontos > 0).sort((a, b) => b.pontos - a.pontos).slice(0, 10)
            if (!linhas.length) return ctx.reply('Ainda não há pontuação.')
            await ctx.reply(painel('👑 RANKING GERAL', [
                { linhas: linhas.map((x, i) => `${['🥇', '🥈', '🥉'][i] || `${i + 1}.`} ${x.nome} — ${x.pontos} pts`) },
                { linhas: ['Vitória 3 · empate 1', 'quiz/adivinhe/caso 1 · nível RPG 5'] }
            ]))
        }
    }
]

for (const [name, [emoji, verbo, rotulo]] of Object.entries(INTERACOES)) {
    lista.push({
        name,
        description: `Interação: ${rotulo} alguém (marque com @)`,
        run: async (sock, msg, ctx) => {
            const alvo = idsDosAlvos(ctx.msg).find((id) => id !== ctx.senderId)
            if (!alvo) return ctx.reply(`Marque alguém: *${ctx.prefix}${name} @pessoa*`)
            if (!limitar(`${ctx.senderId}:social`, 5000)) return
            eu(ctx)
            const p = perfil.obter(alvo)
            if (p) { p.interacoes = (p.interacoes || 0) + 1; perfil.db.salvar() }
            await sock.sendMessage(ctx.from, { text: `${emoji} @${ctx.senderId} ${verbo} @${alvo}!`, mentions: [ctx.sender, jidDe(alvo)] })
        }
    })
}

module.exports = lista
