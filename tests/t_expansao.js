// =====================================================================
// tests/t_expansao.js — expansão: 12 classes × 12 raças, poções,
// equipamentos, loja, descanso, habilidades (PvE e duelo), chefes,
// masmorras, botões, persistência e migração de fichas antigas.
// =====================================================================
const { teste, secao, criarSock, msgDe, GRUPO } = require('./_helpers')
const fs = require('fs')
const path = require('path')

module.exports = async (handler, RAIZ) => {
    const L = (m) => require(path.join(RAIZ, 'src/lib/' + m))
    const J = L('jogador'), E = L('rpg/economia'), C = L('rpg/combate'), M = L('rpg/mundo'), S = L('rpg/social'), P = L('rpg/personagem')
    const U = L('rpg/uso'), F = L('rpg/formulas'), limite = L('limite')
    const { ITENS, CLASSES, RACAS, MONSTROS, MASMORRAS, SLOTS, RECEITAS } = L('rpg/conteudo-rpg')

    let n = 0
    const novo = (classe = 'guerreiro', raca = 'humano', nivel = 1) => {
        const id = String(5588000000000 + ++n)
        const j = J.criar(id, 'Exp' + n, classe, raca)
        if (nivel > 1) { j.nivel = nivel; for (const [a, v] of Object.entries(CLASSES[classe].crescimento)) j.atributos[a] += v * (nivel - 1) }
        const s = P.statsDe(j); j.vida = s.maxVida; j.mana = s.maxMana
        return { id, j }
    }
    const fixo = (v) => ({ float: () => v, int: (a, b) => (b <= a ? a : a + Math.floor(v * (b - a + 1))), pick: (l) => l[Math.min(l.length - 1, Math.floor(v * l.length))], chance: (p) => v < p })
    const txt = (s) => s.enviados.map((e) => [e.text, e.caption].filter(Boolean).join('\n')).join('\n')
    const cmd = async (t, de) => { limite._limpar(); handler._resetar(); const s = criarSock(); await handler(s, msgDe(t, { de })); return s }
    const clique = async (idBotao, de) => {
        limite._limpar(); handler._resetar()
        const s = criarSock()
        await handler(s, {
            key: { remoteJid: de + '@s.whatsapp.net', id: 'X' + Math.random() }, pushName: 'Teste', messageTimestamp: Math.floor(Date.now() / 1000),
            message: { interactiveResponseMessage: { nativeFlowResponseMessage: { name: 'quick_reply', paramsJson: JSON.stringify({ id: idBotao }) } } }
        })
        return s
    }
    // todos os ids de botões e linhas de lista de uma resposta
    const idsBotoes = (s) => s.enviados.flatMap((e) => (e.buttons || []).flatMap((b) => [b.id, ...(b.sections || []).flatMap((sec) => sec.rows.map((r) => r.id))])).filter(Boolean)
    const listas = (s) => s.enviados.flatMap((e) => (e.buttons || []).filter((b) => b.sections).map((b) => b.sections.reduce((a, sec) => a + sec.rows.length, 0)))
    const alvoDummy = (j, hp = 100000) => { C.iniciar(j, 'golem-pedra'); j.combate.monstro.hp = j.combate.monstro.hpMax = hp; j.combate.monstro.atk = 1; return j.combate }
    const POCOES = Object.keys(ITENS).filter((i) => ITENS[i].tipo === 'pocao')
    const BUFFS = POCOES.filter((i) => ITENS[i].efeito?.buff)

    // ================================================================ CONTEÚDO
    secao('Expansão — conteúdo')
    teste('12 classes e 12 raças', Object.keys(CLASSES).length === 12 && Object.keys(RACAS).length === 12)
    teste('há poções de vida, mana e efeito temporário', POCOES.length >= 20 && BUFFS.length >= 10, `${POCOES.length}/${BUFFS.length}`)
    teste('toda receita usa e produz itens que existem', Object.values(RECEITAS).every((r) => ITENS[r.resultado?.item || r.item] && Object.keys(r.ingredientes || r.materiais || {}).every((i) => ITENS[i])),
        Object.entries(RECEITAS).find(([, r]) => !ITENS[r.resultado?.item || r.item])?.[0])

    // ================================================================ 12 × 12
    secao('Expansão — 12 classes × 12 raças dentro dos tetos')
    {
        const fora = []
        const CHAVES = ['crit', 'esquiva', 'precisao', 'sorte', 'velocidade', 'resElem', 'reducao', 'regenPct', 'xpPct', 'controle']
        for (const classe of Object.keys(CLASSES)) for (const raca of Object.keys(RACAS)) for (const nivel of [1, 50]) {
            const j = P.novoPersonagem('t', classe, Date.now(), raca)
            j.nivel = nivel
            // o pior caso de acúmulo: os melhores itens da classe + várias poções fortes
            for (const slot of Object.keys(SLOTS)) {
                const melhor = Object.keys(ITENS).filter((i) => ITENS[i].slot === slot && (!ITENS[i].classes || ITENS[i].classes.includes(classe)) && ITENS[i].nivelMin <= nivel)
                    .sort((a, b) => ITENS[b].nivelMin - ITENS[a].nivelMin)[0]
                if (melhor) j.equip[slot] = melhor
            }
            for (const p of BUFFS) U.aplicarBuff(j, p, ITENS[p].efeito.buff)
            const s = P.statsDe(j)
            const ruim = CHAVES.filter((k) => s[k] > F.CAPS[k] + 1e-9)
            if (s.critDano > 1.6 + F.CAPS.critDano + 1e-9) ruim.push('critDano')
            if (ruim.length || !(s.maxVida > 0 && s.maxMana > 0 && s.atk > 0 && s.def >= 0) || [s.maxVida, s.atk, s.def].some((v) => !Number.isFinite(v))) fora.push(`${classe}/${raca}/${nivel}:${ruim}`)
        }
        teste('288 combinações (nv 1 e 50) válidas e dentro dos tetos', fora.length === 0, fora.slice(0, 5).join(' '))
    }
    {
        const ok = []
        for (const classe of Object.keys(CLASSES)) for (const raca of Object.keys(RACAS)) {
            const { j } = novo(classe, raca, 5)
            alvoDummy(j, 1)
            ok.push(C.turno(j, { tipo: 'atacar' }, { rng: fixo(0.5) }).fim === 'vitoria')
        }
        teste('as 144 combinações criam, lutam e vencem', ok.length === 144 && ok.every(Boolean))
        const { id } = { id: '5588999000001' }
        const s = await cmd('#criar cavaleiro arcano elfo negro Zed', id)
        const j = J.pegar(id)
        teste('#criar aceita classe e raça com nome composto', j && j.classe === 'cavaleiro-arcano' && j.raca === 'elfo-negro', txt(s))
    }

    // ================================================================ POÇÕES
    secao('Expansão — poções')
    {
        const { j } = novo('guerreiro', 'humano', 50)
        j.moedas = 1e6
        const r = E.comprar(j, 'pocao-forca', 2)
        teste('compra poção e desconta o preço', r.ok && j.inventario['pocao-forca'] === 2 && j.moedas === 1e6 - ITENS['pocao-forca'].preco * 2, r.erro)
        const atk0 = P.statsDe(j).atk, t0 = Date.now()
        U.usar(j, 'pocao-forca', { agora: t0 })
        const dur = ITENS['pocao-forca'].efeito.buff.min * 60000
        teste('uso consome 1 e aumenta o ataque', j.inventario['pocao-forca'] === 1 && P.statsDe(j, t0 + 1).atk > atk0)
        teste('o efeito dura exatamente o tempo anunciado', P.statsDe(j, t0 + dur - 1000).atk > atk0 && P.statsDe(j, t0 + dur + 1000).atk === atk0)
        U.usar(j, 'pocao-forca', { agora: t0 })
        teste('repetir a mesma poção renova, não soma', j.buffs.length === 1)
        j.inventario['pocao-berserker'] = 1
        U.usar(j, 'pocao-berserker', { agora: t0 })
        teste('poção do mesmo grupo substitui a anterior', j.buffs.length === 1 && j.buffs[0].id === 'pocao-berserker', JSON.stringify(j.buffs.map((b) => b.id)))
        for (const p of BUFFS) U.aplicarBuff(j, p, ITENS[p].efeito.buff, t0)
        teste(`no máximo ${U.MAX_BUFFS} efeitos simultâneos`, j.buffs.length === U.MAX_BUFFS, String(j.buffs.length))
    }
    {
        const passou = []
        for (const p of POCOES.filter((i) => !ITENS[i].efeito.buff)) {
            const classe = ITENS[p].classes?.[0] || 'guerreiro'
            const { j } = novo(classe, 'humano', 50)
            const s = P.statsDe(j)
            j.inventario = { [p]: 2 }
            const cheio = U.usar(j, p)
            j.vida = s.maxVida - 1; j.mana = Math.max(0, s.maxMana - 1)
            const r = U.usar(j, p)
            passou.push(!cheio.ok && r.ok && j.vida <= s.maxVida && j.mana <= s.maxMana && j.inventario[p] === 1 ? null : p)
        }
        teste('toda poção de cura: recusada quando cheio e nunca passa do máximo', passou.every((x) => !x), passou.filter(Boolean).join(' '))
    }

    // ================================================================ EQUIPAMENTOS
    secao('Expansão — equipamento por classe, slots e duas mãos')
    {
        const falhas = []
        for (const classe of Object.keys(CLASSES)) {
            const { j } = novo(classe, 'humano', 50)
            const meus = Object.keys(ITENS).filter((i) => ITENS[i].slot && ITENS[i].classes?.includes(classe))
            if (!meus.some((i) => ITENS[i].slot === 'arma' && ITENS[i].loja)) falhas.push(classe + ':sem arma na loja')
            for (const id of meus) {
                j.equip.secundaria = null; if (ITENS[id].slot === 'secundaria') j.equip.arma = null
                j.inventario = { [id]: 1 }
                const r = E.equipar(j, id)
                if (!r.ok || j.equip[ITENS[id].slot] !== id) falhas.push(`${classe}:${id}:${r.erro}`)
            }
            const alheio = Object.keys(ITENS).find((i) => ITENS[i].slot && ITENS[i].classes && !ITENS[i].classes.includes(classe))
            j.inventario = { [alheio]: 1 }
            if (E.equipar(j, alheio).ok) falhas.push(classe + ':equipou item alheio')
        }
        teste('cada classe equipa todos os seus itens e recusa os de outra', falhas.length === 0, falhas.slice(0, 4).join(' | '))

        const duas = Object.keys(ITENS).find((i) => ITENS[i].duasMaos && ITENS[i].classes)
        const classe = ITENS[duas].classes[0]
        const sec = Object.keys(ITENS).find((i) => ITENS[i].slot === 'secundaria' && (!ITENS[i].classes || ITENS[i].classes.includes(classe)))
        const { j } = novo(classe, 'humano', 50)
        j.equip.arma = null
        j.inventario = { [duas]: 1, [sec]: 1 }
        teste('item secundário equipa sem arma de duas mãos', E.equipar(j, sec).ok)
        const r = E.equipar(j, duas)
        teste('arma de duas mãos guarda o item secundário na mochila', r.ok && r.guardou && !j.equip.secundaria && j.inventario[sec] === 1)
        const r2 = E.equipar(j, sec)
        teste('com arma de duas mãos a mão secundária é recusada', !r2.ok && /duas mãos/.test(r2.erro) && j.inventario[sec] === 1)
        teste('trocar de slot devolve o item anterior', E.desequipar(j, 'arma').ok && j.inventario[duas] === 1 && E.equipar(j, sec).ok)
    }

    // ================================================================ LOJA
    secao('Expansão — loja, filtros e comparar')
    {
        const { id, j } = novo('monge', 'humano', 20)
        const meus = E.itensDaLoja(j)
        teste('loja mostra por padrão só o que a classe usa', meus.length > 0 && meus.every((i) => !ITENS[i].classes || ITENS[i].classes.includes('monge')))
        teste('filtro por classe', E.itensDaLoja(j, 'armas', { classe: 'mago' }).every((i) => ITENS[i].categoria === 'armas' && (!ITENS[i].classes || ITENS[i].classes.includes('mago'))))
        teste('filtro por raridade', E.itensDaLoja(j, null, { raridade: 'raro' }).every((i) => ITENS[i].raridade === 'raro') && E.itensDaLoja(j, null, { raridade: 'raro' }).length > 0)
        teste('filtro por slot', E.itensDaLoja(j, null, { slot: 'capa' }).every((i) => ITENS[i].slot === 'capa') && E.itensDaLoja(j, null, { slot: 'capa' }).length > 0)
        for (const t of ['#loja', '#loja armas', '#loja pocoes', '#loja armas mago', '#loja armaduras raro', '#loja pocoes 2']) {
            const s = await cmd(t, id)
            teste(`${t}: responde e respeita o limite de 10 linhas`, txt(s).length > 0 && listas(s).every((x) => x <= 10), JSON.stringify(listas(s)))
        }
        const s1 = await cmd('#loja pocoes', id), prox = idsBotoes(s1).find((i) => /^#?loja pocoes 2$/.test(i))
        const s2 = prox ? await clique(prox, id) : null
        teste('botão de próxima página funciona (id sem estado)', !!prox && /2\//.test(txt(s2)), String(prox))
        const alvo = E.itensDaLoja(j, 'armas').filter((i) => ITENS[i].nivelMin <= 20).pop()
        const antes = JSON.stringify(j.equip)
        const s = await cmd('#comparar ' + ITENS[alvo].nome, id)
        teste('#comparar mostra atual × novo sem alterar a ficha', /COMPARAR/.test(txt(s)) && /Ataque: \d+ → \d+/.test(txt(s)) && JSON.stringify(j.equip) === antes, txt(s))
    }

    // ================================================================ DESCANSO
    secao('Expansão — descanso de 10 minutos')
    {
        const { id, j } = novo('paladino', 'anao', 10)
        const s = P.statsDe(j), t0 = Date.now()
        j.vida = 1; j.mana = 0
        const r = P.descansar(j, t0)
        teste('recupera 100% da vida e da mana', r.ok && j.vida === s.maxVida && j.mana === s.maxMana)
        teste('o intervalo é de exatamente 10 minutos', P.DESCANSO_MS === 600000)
        j.vida = 1
        const c = P.descansar(j, t0 + 599999)
        teste('1 ms antes ainda está em espera e informa o que falta', !c.ok && c.falta === 1 && j.vida === 1, JSON.stringify(c))
        teste('aos 10:00 está liberado', P.descansar(j, t0 + 600000).ok && j.vida === s.maxVida)
        j.vida = 1
        const t = txt(await cmd('#descansar', id))
        teste('#descansar em espera mostra o tempo restante', /\d+\s*(min|m|s)/i.test(t) && j.vida === 1, t)
    }

    // ================================================================ HABILIDADES
    secao('Expansão — cada habilidade em PvE e em duelo')
    {
        const pve = [], duelo = []
        for (const [classe, c] of Object.entries(CLASSES)) {
            for (const h of c.habilidades) {
                const preparar = (j) => {
                    const s = P.statsDe(j)
                    j.mana = h.tipo === 'mana' ? Math.min(s.maxMana - 1, h.custo + 1) : s.maxMana
                    j.vida = h.vidaMax ? Math.max(1, Math.floor(s.maxVida * h.vidaMax)) : h.tipo === 'cura' ? Math.floor(s.maxVida / 2) : s.maxVida
                }
                { // PvE
                    const { j } = novo(classe, 'humano', 50)
                    alvoDummy(j); preparar(j)
                    const turno0 = j.combate.turno
                    const r = C.turno(j, { tipo: 'habilidade', habilidade: h }, { rng: fixo(0.99) })
                    if (!(r.ok && r.linhas.length && j.combate && j.combate.turno === turno0 + 1 && Number.isFinite(j.vida) && Number.isFinite(j.combate.monstro.hp))) pve.push(`${classe}:${h.id}:${r.erro || r.fim}`)
                }
                { // duelo
                    const a = novo(classe, 'humano', 50), b = novo('guerreiro', 'humano', 50)
                    S.desafiar(a.id, b.id, GRUPO, 0); S.aceitar(b.id)
                    const d = S.duelo(a.id)
                    d.vez = 'a'
                    const s = P.statsDe(a.j)
                    if (h.tipo === 'mana') d.mana.a = Math.min(s.maxMana - 1, h.custo + 1)
                    if (h.vidaMax) d.hp.a = Math.max(1, Math.floor(s.maxVida * h.vidaMax))
                    if (h.tipo === 'cura') d.hp.a = Math.floor(s.maxVida / 2)
                    const vida0 = a.j.vida
                    const r = S.acao(a.id, { tipo: 'habilidade', habilidade: h }, { rng: fixo(0.99) })
                    if (!(r.ok && r.linhas.length && a.j.vida === vida0 && (r.fim || (Number.isFinite(d.hp.a) && Number.isFinite(d.hp.b))))) duelo.push(`${classe}:${h.id}:${r.erro}`)
                    if (S.duelo(a.id)) S.acao(a.id, { tipo: 'desistir' })
                }
            }
        }
        teste('todas as habilidades funcionam em combate PvE', pve.length === 0, pve.join(' | '))
        teste('todas as habilidades funcionam em duelo (sem mexer na vida real)', duelo.length === 0, duelo.join(' | '))
    }
    {
        // invocação acompanha o jogador entre andares
        const { j } = novo('invocador', 'humano', 30)
        M.entrarMasmorra(j, 'ninho-goblin')
        const h = CLASSES.invocador.habilidades.find((x) => x.tipo === 'invocacao')
        C.turno(j, { tipo: 'habilidade', habilidade: h }, { rng: fixo(0.99) })
        if (j.combate) j.combate.monstro.hp = 1
        const r = C.turno(j, { tipo: 'atacar' }, { rng: fixo(0.5) })
        teste('invocação continua ativa no próximo andar', r.fim === 'andar' && j.combate.invoc?.turnos > 0, `${r.fim} ${JSON.stringify(j.combate?.invoc)}`)
    }

    // ================================================================ MASMORRAS E CHEFES
    secao('Expansão — masmorras e chefes')
    {
        const falhas = []
        for (const [id, m] of Object.entries(MASMORRAS)) {
            const { j } = novo('guerreiro', 'humano', 50)
            if (!M.entrarMasmorra(j, id).ok) { falhas.push(id + ':entrada'); continue }
            let r = null
            for (let i = 0; i < m.andares.length && j.combate; i++) { j.combate.monstro.hp = 1; r = C.turno(j, { tipo: 'atacar' }, { rng: fixo(0.5) }) }
            if (!(r?.fim === 'masmorra' && !j.combate && r.bonus.itens.every((it) => ITENS[it.item] && j.inventario[it.item] >= 1) && r.bonus.itens.some((it) => ITENS[it.item].tipo === 'pocao'))) falhas.push(id + ':' + r?.fim)
        }
        teste('todas as masmorras concluem e pagam bônus com poção', falhas.length === 0, falhas.join(' '))
        const chefes = Object.keys(MONSTROS).filter((k) => MONSTROS[k].chefe)
        const ruins = chefes.filter((k) => {
            const { j } = novo('guerreiro', 'humano', 50)
            C.iniciar(j, k); j.combate.monstro.hp = 1
            const r = C.turno(j, { tipo: 'atacar' }, { rng: fixo(0.5) })
            return !(r.fim === 'vitoria' && j.stats.chefes === 1)
        })
        teste('todos os chefes podem ser vencidos e contam na ficha', chefes.length > 0 && ruins.length === 0, ruins.join(' '))
    }

    // ================================================================ BOTÕES E TELAS
    secao('Expansão — telas e botões')
    {
        const { id, j } = novo('invocador', 'fada', 12)
        j.pontos = 3
        j.inventario = { 'pocao-forca': 1, 'pocao-vida-p': 2 }
        U.usar(j, 'pocao-forca')
        for (const t of ['#habilidades', '#atributos', '#distribuir', '#classes', '#racas', '#personagem', '#ficha', '#receitas', '#receitas ferreiro', '#receitas pagina 2']) {
            const s = await cmd(t, id)
            teste(`${t}: responde, sem erro e com listas de até 10 linhas`, txt(s).length > 0 && !/ocorreu um erro/i.test(txt(s)) && listas(s).every((x) => x <= 10), txt(s).slice(0, 200))
        }
        teste('#habilidades mostra os números da habilidade', /📊/.test(txt(await cmd('#habilidades', id))))
        teste('#atributos separa base, raça e poção', /base/.test(txt(await cmd('#atributos', id))) && /raça/.test(txt(await cmd('#atributos', id))))
        teste('#classes é curta', txt(await cmd('#classes', id)).length < 1800, String(txt(await cmd('#classes', id)).length))
        const r1 = await cmd('#receitas', id), prox = idsBotoes(r1).find((i) => /receitas.*pagina 2/.test(i))
        teste('#receitas é paginada', !!prox && /2\//.test(txt(await clique(prox, id))), JSON.stringify(idsBotoes(r1)))
        const s = await cmd('#racas', id)
        const botao = idsBotoes(s).find((i) => /racas /.test(i))
        teste('clicar numa raça abre os detalhes', /Vantagens|👍/.test(txt(await clique(botao, id))), String(botao))
    }

    // ================================================================ PERSISTÊNCIA E MIGRAÇÃO
    secao('Expansão — persistência e migração')
    {
        const { id, j } = novo('druida', 'celestial', 8)
        j.inventario['pocao-sorte'] = 2; U.usar(j, 'pocao-sorte')
        J.salvar()
        await new Promise((r) => setTimeout(r, 600))
        const disco = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'dados', 'rpg.json'), 'utf8')).jogadores[id]
        teste('raça, classe, poções e efeitos são gravados em disco', disco && disco.raca === 'celestial' && disco.classe === 'druida' && disco.inventario['pocao-sorte'] === 1 && disco.buffs.length === 1)

        // ficha no formato VERSAO 2 (sem raça, sem slots novos)
        const antiga = {
            nome: 'Velha', classe: 'mago', nivel: 14, xp: 320, pontos: 4, moedas: 7777, vida: 40, mana: 20,
            atributos: { forca: 4, inteligencia: 30, destreza: 8, vitalidade: 15 },
            inventario: { 'pocao-vida-m': 3, 'cristal-bruto': 5 }, equip: { arma: 'cajado-t2', armadura: 'roupas-simples', acessorio: null },
            stats: { monstros: 90, chefes: 2 }, conquistas: { x: 1 }, guilda: null, _v: 2
        }
        const idV = '5588999000002'
        J.db.data.jogadores[idV] = structuredClone(antiga)
        const m = J.pegar(idV)
        teste('VERSAO 2 → 3: vira Humano com 1 troca grátis', m._v === P.VERSAO && m.raca === 'humano' && m.racaEscolhida === false)
        teste('migração preserva progresso, itens e equipamento', ['nivel', 'xp', 'pontos', 'moedas'].every((k) => m[k] === antiga[k]) && JSON.stringify(m.atributos) === JSON.stringify(antiga.atributos) &&
            m.inventario['pocao-vida-m'] === 3 && m.inventario['cristal-bruto'] === 5 && m.equip.arma === 'cajado-t2' && m.stats.monstros === 90 && m.conquistas.x === 1)
        teste('slots novos existem e vida/mana não passam do máximo', Object.keys(SLOTS).every((s) => s in m.equip) && m.vida <= P.statsDe(m).maxVida && m.mana <= P.statsDe(m).maxMana)
        const moedas = m.moedas
        await cmd('#raca elfo', idV)
        teste('1ª troca de raça é gratuita', m.raca === 'elfo' && m.moedas === moedas && m.racaEscolhida === true)
        await cmd('#raca orc', idV)
        teste('a 2ª troca é paga', m.raca === 'orc' && m.moedas < moedas)
        teste('migrar de novo não altera nada', JSON.stringify(P.migrar(m)) === JSON.stringify(m))
    }
}
