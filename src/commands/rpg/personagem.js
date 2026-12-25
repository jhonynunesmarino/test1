// ============================================================
// 🧙 PERSONAGEM: #criar · #ficha · #classes · #habilidades · #distribuir · #descansar
// (substitui o exemplo "basico.js" da base: mesmos nomes #criar/#ficha, agora com classes)
// ============================================================
const jogador = require('../../lib/jogador')
const perfil = require('../../lib/perfil')
const P = require('../../lib/rpg/personagem')
const C = require('../../lib/rpg/combate')
const { CLASSES, RACAS, ATRIBUTOS, ROTULO_ATRIBUTO } = require('../../lib/rpg/conteudo-rpg')
const { enviarBotoes } = require('../../utils/interactive')
const { obter, ocupado, fichaTexto, alvoJogador, num, pc, extrasTexto, atributosTexto, buffsTexto, formatarDuracao } = require('./_comum')
const { custoMana } = require('../../lib/rpg/formulas')
const { enviarTela } = require('./_ui')
const { lembrar } = require('../../lib/identidade')

// Lista curta: 1 linha por classe. Detalhes completos em #classe <nome>.
const listaClasses = (prefix) =>
    Object.entries(CLASSES).map(([, c]) => `${c.emoji} *${c.nome}* — ${c.estilo || c.desc} (${PRINCIPAL[c.principal]})`).join('\n') +
    `\n\n_Detalhes: *${prefix}classe paladino* · Criar: *${prefix}criar mago elfo Merlin*_`
const PRINCIPAL = { forca: 'FOR', inteligencia: 'INT', destreza: 'DES', vitalidade: 'VIT' }


module.exports = [
    {
        name: 'criar',
        aliases: ['registrar'],
        description: 'Cria seu personagem: #criar <classe> [raça] [nome]',
        run: async (sock, msg, ctx) => {
            const { reply, senderId, sender, text, pushname, prefix, from } = ctx
            lembrar(senderId, sender)
            if (jogador.pegar(senderId)) return reply(`⚠️ Você já tem personagem. Veja com *${prefix}ficha*.`)

            // classe, raça e nome em qualquer ordem: #criar mago elfo Merlin
            const lido = P.lerEscolhas(text)
            const { classe, resto } = lido
            // com nome mas sem raça: cria Humano e libera UMA troca grátis depois (#raca)
            const semRaca = !lido.raca && !!resto
            const raca = lido.raca || (semRaca ? 'humano' : null)
            const linhasDe = (entradas, fn) => entradas.map(([id, x]) => ({ titulo: `${x.emoji} ${x.nome}`, descricao: x.desc.slice(0, 70), id: fn(id) }))
            const metade = (arr) => [arr.slice(0, Math.ceil(arr.length / 2)), arr.slice(Math.ceil(arr.length / 2))]
            if (!classe) {
                const [a, b] = metade(Object.entries(CLASSES))
                return enviarBotoes(sock, from, {
                    text: `🧙 *CRIAR PERSONAGEM* — 1/2\nEscolha sua classe:\n\n${listaClasses(prefix)}`,
                    buttons: [
                        { text: `🧙 Classes 1-${a.length}`, secoes: [{ titulo: 'Classes', linhas: linhasDe(a, (id) => `criar ${id}`) }] },
                        { text: `🧙 Classes ${a.length + 1}-${a.length + b.length}`, secoes: [{ titulo: 'Classes', linhas: linhasDe(b, (id) => `criar ${id}`) }] }
                    ],
                    dono: ctx.senderId,
                    quoted: msg
                })
            }
            if (!raca) {
                const todas = Object.entries(RACAS).map(([id, r]) => [id, { ...r, desc: `${r.desc}` }])
                const [a, b] = metade(todas)
                const nomeUrl = resto ? ` ${resto}` : ''
                return enviarBotoes(sock, from, {
                    text: `🧬 *CRIAR PERSONAGEM* — 2/2\nClasse: ${CLASSES[classe].emoji} *${CLASSES[classe].nome}*\nAgora escolha a *raça* (veja *${prefix}racas*). Nenhuma raça é obrigatória: todas funcionam com todas as classes; as ⭐ combinam melhor.\n\n⭐ ${CLASSES[classe].racasIdeais.map((r) => RACAS[r].emoji + ' ' + RACAS[r].nome).join(' · ')}`,
                    buttons: [
                        { text: '🧬 Raças 1-6', secoes: [{ titulo: 'Raças', linhas: linhasDe(a, (id) => `criar ${classe} ${id}${nomeUrl}`) }] },
                        { text: '🧬 Raças 7-12', secoes: [{ titulo: 'Raças', linhas: linhasDe(b, (id) => `criar ${classe} ${id}${nomeUrl}`) }] }
                    ],
                    dono: ctx.senderId,
                    quoted: msg
                })
            }
            let nome = (resto || pushname).replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 20)
            if (nome.length < 2) nome = 'Aventureiro'

            const j = jogador.criar(senderId, nome, classe, raca)
            if (semRaca) j.racaEscolhida = false
            perfil.obter(senderId, pushname)
            const c = CLASSES[classe]
            await reply(
                `✅ *${j.nome}* — ${RACAS[raca].emoji} ${RACAS[raca].nome} ${c.emoji} ${c.nome} criado!\n\n${fichaTexto(j)}\n\n` +
                `🎁 Você ganhou 2 poções de vida.\n` +
                `${semRaca ? `🧬 Você começou como *Humano*. Veja as raças em *${prefix}racas* e troque *1 vez de graça* com *${prefix}raca <nome>*.\n` : ''}➡️ Próximos passos: *${prefix}cacar* · *${prefix}missoes* · *${prefix}diario*`
            )
        }
    },
    {
        name: 'ficha',
        aliases: ['perfilrpg', 'status'],
        description: 'Mostra a ficha do seu personagem (ou de quem você marcar)',
        run: async (sock, msg, ctx) => {
            const alvo = ctx.text || ctx.msg.message?.extendedTextMessage?.contextInfo ? alvoJogador(ctx) : null
            if (alvo) return ctx.reply(fichaTexto(alvo.j))
            const j = await obter(ctx)
            if (!j) return
            await ctx.reply(fichaTexto(j))
            jogador.salvar()
        }
    },
    {
        name: 'classes',
        description: 'Lista as classes e seus atributos iniciais',
        run: (sock, msg, ctx) => ctx.reply(`🧙 *CLASSES*\n\n${listaClasses(ctx.prefix)}`)
    },
    {
        name: 'habilidades',
        aliases: ['skills', 'magias'],
        description: 'Suas habilidades de classe',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const c = CLASSES[j.classe]
            const st = P.statsDe(j)
            const liberadas = C.habilidadesDe(j)
            const custo = (h) => { const real = custoMana(h, st); return real === h.custo ? `💧${h.custo}` : `💧${real} (base ${h.custo})` }
            const linhas = c.habilidades.map((h) =>
                j.nivel >= h.nivelMin
                    ? `*${liberadas.findIndex((x) => x.id === h.id) + 1}.* ${h.emoji} ${h.nome} — ${custo(h)}${h.recarga ? ` · ⏳${h.recarga}t` : ''}\n   ${h.desc}${C.resumoHabilidade(h, st) ? `\n   📊 ${C.resumoHabilidade(h, st)}` : ''}`
                    : `🔒 ${h.emoji} ${h.nome} — libera no nível ${h.nivelMin} (💧${h.custo})`)
            const passivas = c.passivasTexto ? `\n\n*Passivas*\n${c.passivasTexto.join('\n')}` : ''
            const extras = extrasTexto(st)
            const atuais = `\n\n*Agora:* ⚔️ ${st.atk}${c.secundario ? ` · ✨ ${st.atkSec} (mágico)` : ''} · 🛡️ ${st.def} · ❤️ ${st.maxVida} · 💧 ${st.maxMana} · 🎯 ${pc(st.crit)}${extras.length ? `\n${extras.join(' · ')}` : ''}`
            await enviarTela(sock, msg, ctx, `✨ *HABILIDADES — ${c.nome}*\n\n${linhas.join('\n')}${passivas}${atuais}\n\n_Em combate: *${ctx.prefix}habilidade 1* (ou abra a lista)_`, { voltar: 'menu rpg', atualizar: 'habilidades' })
        }
    },
    {
        name: 'distribuir',
        aliases: ['atributo', 'pontos'],
        description: 'Gasta pontos livres: #distribuir força 2',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const { args, prefix, reply } = ctx
            if (!args.length) {
                return reply(`✨ *PONTOS LIVRES: ${j.pontos}*\n\n${atributosTexto(j)}\n\nUse: *${prefix}distribuir força 2*`)
            }
            const qtd = args[1] === undefined ? 1 : /^\d+$/.test(args[1]) ? Number(args[1]) : NaN
            const antes = P.statsDe(j)
            const r = P.distribuir(j, args[0], qtd)
            if (!r.ok) return reply(`❌ ${r.erro}`)
            // ajustar atributos pode subir o máximo de vida/mana: não restaura o atual (evita truque de cura)
            jogador.salvar()
            const depois = P.statsDe(j)
            const mud = [['❤️', 'maxVida'], ['💧', 'maxMana'], ['⚔️', 'atk'], ['🛡️', 'def']].filter(([, k]) => antes[k] !== depois[k]).map(([e, k]) => `${e} ${antes[k]} → ${depois[k]}`)
            if (antes.crit !== depois.crit) mud.push(`🎯 ${pc(antes.crit)} → ${pc(depois.crit)}`)
            if (antes.esquiva !== depois.esquiva) mud.push(`💨 ${pc(antes.esquiva)} → ${pc(depois.esquiva)}`)
            await reply(`✅ +${r.qtd} em ${ROTULO_ATRIBUTO[r.atributo]}. Pontos restantes: ${j.pontos}${mud.length ? `\n${mud.join(' · ')}` : ''}\n\n${atributosTexto(j)}`)
        }
    },
    {
        name: 'atributos',
        aliases: ['attr'],
        description: 'Seus atributos e pontos livres (com botões para distribuir)',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const st = P.statsDe(j)
            const linhas = ATRIBUTOS.map((a) => ({ titulo: `+1 ${ROTULO_ATRIBUTO[a]}`, descricao: `Atual: ${st.atributos[a]}`, id: `distribuir ${a} 1` }))
            linhas.push(...ATRIBUTOS.map((a) => ({ titulo: `+5 ${ROTULO_ATRIBUTO[a]}`, descricao: 'Requer 5 pontos livres', id: `distribuir ${a} 5` })))
            const extras = extrasTexto(st), efeitos = buffsTexto(j)
            await enviarTela(sock, msg, ctx,
                `📊 *ATRIBUTOS*\n✨ Pontos livres: *${j.pontos}*\n\n${atributosTexto(j)}\n\n❤️ ${st.maxVida} · 💧 ${st.maxMana} · ⚔️ ${st.atk} · 🛡️ ${st.def}\n🎯 Crítico ${Math.round(st.crit * 100)}% (x${st.critDano.toFixed(1)}) · 💨 Esquiva ${Math.round(st.esquiva * 100)}%${extras.length ? `\n${extras.join(' · ')}` : ''}${efeitos.length ? `\n${efeitos.join('\n')}` : ''}`,
                { voltar: 'menu rpg', atualizar: 'atributos', extra: j.pontos ? { text: '➕ Distribuir', secoes: [{ titulo: 'Pontos', linhas: linhas.slice(0, 8) }] } : null })
        }
    },
    {
        name: 'descansar',
        aliases: ['dormir', 'rest'],
        description: 'Recupera 100% de vida e mana (recarga de 10 min; não gasta se já estiver cheio)',
        run: async (sock, msg, ctx) => {
            const j = await obter(ctx)
            if (!j) return
            const bloqueio = ocupado(j, ctx.senderId)
            if (bloqueio) return ctx.reply(bloqueio)
            const r = P.descansar(j)
            const nav = { voltar: 'menu rpg', extra: { text: '🗡️ Caçar', id: 'cacar' } }
            if (r.cheio) return enviarTela(sock, msg, ctx, `✅ Você já está com vida e mana cheias.\n❤️ ${j.vida}/${P.statsDe(j).maxVida}  💧 ${j.mana}/${P.statsDe(j).maxMana}`, nav)
            if (!r.ok) return ctx.reply(r.falta ? `⏳ Você ainda está cansado. Descanse de novo em *${formatarDuracao(r.falta)}*.` : `❌ ${r.erro}`)
            jogador.salvar()
            await enviarTela(sock, msg, ctx, `😴 *Descanso completo!*\n❤️ +${r.vida} → ${j.vida}/${r.maxVida}\n💧 +${r.mana} → ${j.mana}/${r.maxMana}\n_Vida e mana em 100%._`, nav)
        }
    }
]
