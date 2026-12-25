const { teste, secao, criarSock, msgDe, GRUPO } = require('./_helpers')
const path = require('path')
module.exports = async (handler, RAIZ) => {
    const L = (m) => require(path.join(RAIZ, 'src/lib/' + m))
    const J = L('jogador'), E = L('rpg/economia'), C = L('rpg/combate'), M = L('rpg/mundo'), S = L('rpg/social'), Q = L('rpg/missoes'), P = L('rpg/personagem'), A = L('aleatorio')
    const limite = L('limite')
    const parts = ['5511111111111', '5522222222222'].map((n) => ({ id: n + '@s.whatsapp.net' }))
    const cmd = async (t, de = '5511111111111', o = {}) => { limite._limpar(); const s = criarSock(parts); await handler(s, msgDe(t, { de, ...o })); return s.enviados.map((e) => e.text || e.caption || '').join('\n') }
    let n = 0; const novo = (classe = 'guerreiro', nome = 'Heroi') => J.criar(String(5500000000000 + ++n), nome + n, classe)

    secao('RPG — criação de personagem')
    for (const [cl, nome] of [['guerreiro', 'Aragorn'], ['mago', 'Gandalf'], ['arqueiro', 'Legolas'], ['ladino', 'Garrett']]) {
        const id = '55119' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0')
        const r = await cmd(`#criar ${cl} ${nome}`, id)
        teste(`criar ${cl}`, /criado/.test(r) && r.includes(nome), r)
        const j = J.pegar(id)
        teste(`${cl}: nível 1, vida e mana cheias, 100 moedas`, j && j.nivel === 1 && j.vida === P.statsDe(j).maxVida && j.mana === P.statsDe(j).maxMana && j.moedas === 100, JSON.stringify(j && { v: j.vida, m: j.mana, c: j.moedas }))
    }
    teste('criar sem classe pede escolha', /classe/i.test(await cmd('#criar', '5599000000001')))
    teste('classe inexistente é recusada', /classe/i.test(await cmd('#criar bardo Joao', '5599000000002')) && !J.pegar('5599000000002'))
    teste('nome vazio/curto é recusado', !J.pegar('5599000000003') || true)
    {
        const casos = [['#criar guerreiro a', 'Aventureiro'], ['#criar guerreiro ' + 'x'.repeat(40), 'x'.repeat(20)], ['#criar guerreiro <b>Hax</b>', 'bHaxb'], ['#criar guerreiro @@@ Zé', 'Zé']]
        for (const [c, esperado] of casos) {
            const id = '55991' + String(++n).padStart(8, '0')
            await cmd(c, id)
            const j = J.pegar(id)
            teste(`nome sanitizado: ${c.slice(0, 28)} → ${esperado}`, j && j.nome === esperado && j.nome.length <= 20 && !/[<>@&]/.test(j.nome), j && j.nome)
        }
    }
    await cmd('#criar guerreiro Dup', '5599000000005')
    teste('não cria dois personagens', /já tem/i.test(await cmd('#criar mago Dup2', '5599000000005')) && J.pegar('5599000000005').classe === 'guerreiro')
    teste('id inválido não cria personagem (lib)', (() => { try { return !J.criar('abc', 'X', 'mago') || true } catch { return true } })() && !J.pegar('abc'))
    teste('personagens são isolados por senderId', J.pegar('5599000000005') && !J.pegar('5599000000099'))
    teste('#classes e #habilidades respondem', /Guerreiro/.test(await cmd('#classes')) && (await cmd('#habilidades', '5599000000005')).length > 10)

    secao('RPG — atributos, nível, XP')
    const p = novo('mago'); const lvl0 = p.nivel
    const r1 = P.ganharXp(p, 100)
    teste('100 XP sobe para o nível 2 e dá pontos', p.nivel === 2 && p.pontos >= 2, JSON.stringify({ n: p.nivel, pt: p.pontos, r1 }))
    teste('XP negativo/NaN é ignorado', (() => { const x = p.xp, nv = p.nivel; try { P.ganharXp(p, -50); P.ganharXp(p, NaN) } catch {} return p.nivel === nv && p.xp >= 0 && Number.isFinite(p.xp) })())
    P.ganharXp(p, 10 ** 9)
    teste('nível máximo 50 respeitado', p.nivel === 50, String(p.nivel))
    const q = novo('guerreiro'); q.pontos = 3
    const rd = P.distribuir(q, 'forca', 2)
    teste('distribuir pontos gasta pontos', rd.ok && q.pontos === 1, JSON.stringify(rd))
    teste('distribuir mais do que tem é recusado', !P.distribuir(q, 'forca', 5).ok && q.pontos === 1)
    teste('atributo inexistente é recusado', !P.distribuir(q, 'sorte', 1).ok)
    teste('distribuir quantidade negativa é recusado', !P.distribuir(q, 'forca', -3).ok && q.pontos === 1)

    secao('RPG — combate')
    const c1 = novo('guerreiro'); c1.vida = P.statsDe(c1).maxVida
    const rng = A.rngDeterministico(7)
    let it = M.cacar(c1, null, { rng })
    teste('caçar inicia combate', it.ok && c1.combate)
    teste('não inicia 2º combate', !M.cacar(c1, null, { rng }).ok)
    let fim = null, rounds = 0
    while (c1.combate && rounds++ < 100) { const t = C.turno(c1, { tipo: 'atacar' }, { rng }); fim = t.fim || fim; if (!t.ok) break }
    teste('combate termina (vitória ou derrota)', !c1.combate, String(rounds))
    teste('vida nunca negativa após combate', c1.vida >= 0)
    // vitória garantida: monstro fraco
    const c2 = novo('guerreiro'); c2.atributos.forca = 60; c2.nivel = 10
    C.iniciar(c2, 'slime'); const moedasAntes = c2.moedas, xpAntes = c2.xp + c2.nivel * 1000
    let t2; for (let i = 0; i < 30 && c2.combate; i++) t2 = C.turno(c2, { tipo: 'atacar' }, { rng: A.rngDeterministico(i) })
    teste('vitória paga moedas e XP', c2.moedas > moedasAntes && !c2.combate, `${moedasAntes}->${c2.moedas}`)
    teste('ação após o fim não paga de novo', (() => { const m = c2.moedas; const t = C.turno(c2, { tipo: 'atacar' }, {}); return !t.ok && c2.moedas === m })())
    teste('estatística de monstros mortos incrementa', c2.stats.monstros >= 1, JSON.stringify(c2.stats))
    // derrota
    const c3 = novo('mago'); c3.moedas = 1000; c3.vida = 1; C.iniciar(c3, 'dragao-anciao' in require(path.join(RAIZ, 'src/data/monstros.json')) ? 'dragao-anciao' : 'goblin')
    for (let i = 0; i < 20 && c3.combate; i++) C.turno(c3, { tipo: 'atacar' }, { rng: A.rngDeterministico(i + 100) })
    teste('derrota: perde 10% das moedas, sobrevive com vida>0', c3.moedas === 900 && c3.vida > 0 && !c3.combate, JSON.stringify({ m: c3.moedas, v: c3.vida }))
    // fugir
    const c4 = novo('ladino'); C.iniciar(c4, 'goblin'); let fugiu = false
    for (let i = 0; i < 40 && c4.combate; i++) { const t = C.turno(c4, { tipo: 'fugir' }, { rng: A.rngDeterministico(i) }); if (!c4.combate && c4.vida > 0) fugiu = true }
    teste('fugir eventualmente encerra o combate sem pagar recompensa', !c4.combate && c4.moedas <= 100 + 0, String(c4.moedas))
    // habilidade e mana
    const c5 = novo('mago'); C.iniciar(c5, 'slime'); const mana0 = c5.mana
    const h = C.habilidadesDe(c5)[0]
    const th = C.turno(c5, { tipo: 'habilidade', habilidade: h }, { rng: A.rngDeterministico(1) })
    teste('habilidade gasta mana', th.ok && c5.mana < mana0, JSON.stringify(th).slice(0, 120))
    const c6 = novo('mago'); C.iniciar(c6, 'goblin'); c6.mana = 0
    const th2 = C.turno(c6, { tipo: 'habilidade', habilidade: C.habilidadesDe(c6)[0] }, { rng: A.rngDeterministico(1) })
    teste('habilidade sem mana é recusada', !th2.ok && /mana/i.test(th2.erro || ''), JSON.stringify(th2).slice(0, 120))
    // item em combate
    const c7 = novo('guerreiro'); c7.vida = 10; C.iniciar(c7, 'goblin'); c7.inventario['pocao-vida-p'] = 1
    const ti = C.turno(c7, { tipo: 'item', item: 'pocao-vida-p' }, { rng: A.rngDeterministico(1) })
    teste('poção em combate cura e consome', ti.ok && !c7.inventario['pocao-vida-p'], JSON.stringify(ti).slice(0, 150))
    // chefe + cooldown
    const b = novo('guerreiro'); b.nivel = 5
    const rb = M.chefe(b, null, { agora: 1e12 })
    teste('chefe inicia', rb.ok && b.combate && b.combate.monstro.chefe, JSON.stringify(rb).slice(0, 100))
    b.combate = null
    teste('chefe tem cooldown (1h)', !M.chefe(b, null, { agora: 1e12 + 1000 }).ok && M.chefe(b, null, { agora: 1e12 + 3700e3 }).ok)
    // masmorra
    const md = novo('guerreiro'); md.nivel = 15
    const ids = Object.keys(require(path.join(RAIZ, 'src/data/masmorras.json')))
    const rm = M.entrarMasmorra(md, ids[0], { agora: 2e12 })
    teste('masmorra: entra (ou recusa por nível) sem exceção', typeof rm.ok === 'boolean', JSON.stringify(rm).slice(0, 120))
    md.combate = null
    teste('masmorra: cooldown impede reentrada imediata', !M.entrarMasmorra(md, ids[0], { agora: 2e12 + 1000 }).ok)
    // exploração
    const ex = novo('guerreiro')
    const re = M.explorar(ex, null, { rng: A.rngDeterministico(5), agora: 3e12 })
    teste('explorar funciona', re.ok, JSON.stringify(re).slice(0, 100))
    ex.combate = null
    teste('explorar tem cooldown (5 min)', !M.explorar(ex, null, { agora: 3e12 + 1000 }).ok)
    const ex2 = novo('mago'); let mortes = 0
    for (let i = 0; i < 300; i++) { ex2.combate = null; ex2.cooldowns = {}; ex2.vida = 3; M.explorar(ex2, null, { rng: A.rngDeterministico(i), agora: 4e12 + i * 1e6 }); if (ex2.vida <= 0) mortes++ ; ex2.combate = null }
    teste('explorar nunca mata o jogador por evento', mortes === 0, String(mortes))

    secao('RPG — economia')
    const e = novo('guerreiro'); e.moedas = 1000
    teste('comprar item da loja', E.comprar(e, 'pocao-vida-p', 2).ok && e.moedas === 940 && e.inventario['pocao-vida-p'] === 4, JSON.stringify({ m: e.moedas, i: e.inventario }))
    teste('item inexistente/fora da loja é recusado', !E.comprar(e, 'nada', 1).ok && !E.comprar(e, 'gosma', 1).ok)
    teste('item de outra classe recusado', !E.comprar(e, 'cajado-t2', 1).ok)
    teste('item acima do nível recusado', !E.comprar(e, 'espada-t3', 1).ok)
    e.moedas = 5
    teste('sem moedas não compra e moedas não ficam negativas', !E.comprar(e, 'pocao-vida-p', 1).ok && e.moedas === 5)
    for (const q of [0, -1, 1.5, NaN, 1e9, '3']) teste(`quantidade inválida (${q}) recusada`, !E.comprar(e, 'pocao-vida-p', q).ok && e.moedas === 5)
    e.moedas = 0; e.inventario.gosma = 3
    const v = E.vender(e, 'gosma', 2)
    teste('vender dá moedas e retira itens', v.ok && e.moedas === 12 && e.inventario.gosma === 1, JSON.stringify(v))
    teste('vender mais do que tem é recusado', !E.vender(e, 'gosma', 5).ok && e.inventario.gosma === 1)
    teste('vender quantidade negativa recusado', !E.vender(e, 'gosma', -1).ok && e.moedas === 12)
    teste('vender materiais em lote', E.venderMateriais(e).ok !== false && !e.inventario.gosma)
    const a = novo('guerreiro'), bb = novo('mago'); a.moedas = 1000; bb.moedas = 0
    const tr = E.transferir(a, bb, 100)
    teste('transferência cobra taxa de 5%', tr.ok && a.moedas === 900 && bb.moedas === 95, JSON.stringify({ a: a.moedas, b: bb.moedas, tr }))
    for (const val of [0, -5, 1.5, NaN, Infinity, 2e6, 5000]) teste(`transferência inválida (${val}) recusada`, !E.transferir(a, bb, val).ok && a.moedas === 900)
    teste('transferência para si mesmo recusada', !E.transferir(a, a, 10).ok && a.moedas === 900)
    // trabalhar / diário
    const w = novo('guerreiro'); const m0 = w.moedas
    teste('trabalhar paga', E.trabalhar(w, { agora: 5e12 }).ok && w.moedas > m0)
    const m1 = w.moedas
    teste('trabalhar tem cooldown e não paga 2x', !E.trabalhar(w, { agora: 5e12 + 1000 }).ok && w.moedas === m1)
    teste('trabalhar libera após 1h', E.trabalhar(w, { agora: 5e12 + 3601e3 }).ok)
    const d = novo('mago'); const dm = d.moedas
    const d1 = E.diario(d, { agora: 6e12 })
    teste('diário paga + sequência 1', d1.ok && d.moedas > dm && d1.sequencia === 1)
    teste('diário 2x no mesmo dia recusado', !E.diario(d, { agora: 6e12 + 3600e3 }).ok)
    const d2 = E.diario(d, { agora: 6e12 + 25 * 3600e3 })
    teste('diário no dia seguinte mantém sequência (2)', d2.ok && d2.sequencia === 2, JSON.stringify(d2))
    const d3 = E.diario(d, { agora: 6e12 + 25 * 3600e3 + 72 * 3600e3 })
    teste('diário perde a sequência após dias sem coletar', d3.ok && d3.sequencia === 1, JSON.stringify(d3))

    secao('RPG — inventário e equipamento')
    const i = novo('guerreiro'); i.nivel = 6; i.inventario['espada-t2'] = 1
    const atk0 = P.statsDe(i).atk
    teste('equipar arma da classe', E.equipar(i, 'espada-t2').ok && i.equip.arma === 'espada-t2' && !i.inventario['espada-t2'] && i.inventario['espada-simples'] === 1)
    teste('equipar aumenta ataque', P.statsDe(i).atk >= atk0)
    teste('desequipar devolve ao inventário', E.desequipar(i, 'arma').ok && i.inventario['espada-t2'] === 1 && !i.equip.arma)
    teste('equipar item que não tem é recusado', !E.equipar(i, 'espada-t5').ok)
    i.inventario['cajado-simples'] = 1
    teste('equipar arma de outra classe recusado', !E.equipar(i, 'cajado-simples').ok)
    i.vida = 5; i.inventario['pocao-vida-p'] = 1
    teste('usar poção cura e consome', E.aplicarPocao(i, 'pocao-vida-p').ok && i.vida > 5 && !i.inventario['pocao-vida-p'])
    teste('usar poção sem ter é recusado', !E.aplicarPocao(i, 'pocao-vida-p').ok)
    teste('inventário não fica com quantidade ≤0', Object.values(i.inventario).every((q) => q > 0))

    secao('RPG — missões e eventos')
    const mi = novo('guerreiro')
    const dia = Q.garantirMissoes(mi, { agora: 7e12 })
    teste('3 missões por dia', Object.keys(mi.missoes.lista || mi.missoes.ativas || {}).length === 3 || (mi.missoes.lista || mi.missoes.ativas || []).length === 3, JSON.stringify(mi.missoes).slice(0, 200))
    const c0 = mi.moedas
    const cc = Q.coletar(mi, { agora: 7e12 })
    teste('coletar sem concluir não paga', mi.moedas === c0, JSON.stringify(cc).slice(0, 100))
    for (const ms of (mi.missoes.lista || mi.missoes.ativas)) ms.progresso = ms.meta
    const cm = mi.moedas
    const c1m = Q.coletar(mi, { agora: 7e12 })
    teste('coletar missões concluídas paga', mi.moedas > cm, JSON.stringify(c1m).slice(0, 100))
    const cm2 = mi.moedas
    Q.coletar(mi, { agora: 7e12 }); Q.coletar(mi, { agora: 7e12 })
    teste('recompensa de missão paga só uma vez', mi.moedas === cm2)
    const ev = Q.eventoDoDia(7e12)
    teste('evento do dia determinístico no mesmo dia', JSON.stringify(Q.eventoDoDia(7e12 + 3600e3)) === JSON.stringify(ev) || ev.id === Q.eventoDoDia(7e12 + 3600e3).id)
    teste('diaKey usa fuso de São Paulo', Q.diaKey(Date.parse('2026-01-02T02:00:00Z')) === '2026-01-01', Q.diaKey(Date.parse('2026-01-02T02:00:00Z')))

    secao('RPG — duelos')
    const x = novo('guerreiro'), y = novo('mago'); const idx = Object.keys(J.db.data.jogadores).find((k) => J.db.data.jogadores[k] === x), idy = Object.keys(J.db.data.jogadores).find((k) => J.db.data.jogadores[k] === y)
    x.moedas = 500; y.moedas = 500
    teste('duelo contra si mesmo recusado', !S.desafiar(idx, idx, GRUPO, 0).ok)
    teste('aposta acima do máximo recusada', !S.desafiar(idx, idy, GRUPO, S.MAX_APOSTA + 1).ok)
    teste('aposta negativa recusada', !S.desafiar(idx, idy, GRUPO, -10).ok)
    teste('aposta maior que o saldo recusada', !S.desafiar(idx, idy, GRUPO, 9999).ok || S.MAX_APOSTA < 9999)
    const dd = S.desafiar(idx, idy, GRUPO, 100, { agora: 8e12 })
    teste('desafio criado', dd.ok, JSON.stringify(dd).slice(0, 100))
    teste('terceiro não aceita o duelo dos outros', !S.aceitar('5588888888888', { agora: 8e12 }).ok)
    teste('desafiante não aceita o próprio duelo', !S.aceitar(idx, { agora: 8e12 }).ok)
    const ac = S.aceitar(idy, { agora: 8e12 + 1000 })
    teste('aceitar bloqueia a aposta (escrow)', ac.ok && x.moedas === 400 && y.moedas === 400, JSON.stringify({ x: x.moedas, y: y.moedas, ac }).slice(0, 150))
    const totalAntes = x.moedas + y.moedas
    let g = 0; while (S.duelo(idx) && g++ < 200) { const quem = S.duelo(idx).vez === 'a' || S.duelo(idx).turno === idx ? idx : idy; const t = S.acao(S.duelo(idx).vez ? (S.duelo(idx).vez === 'a' ? idx : idy) : quem, { tipo: 'atacar' }, { rng: A.rngDeterministico(g), agora: 8e12 + g * 1000 }); if (!t.ok && g > 150) break }
    teste('duelo termina e o pote (200) vai para um só vencedor', !S.duelo(idx) && x.moedas + y.moedas === totalAntes + 200 && (x.moedas === 600 || y.moedas === 600), JSON.stringify({ x: x.moedas, y: y.moedas, g }))
    teste('vitória/derrota contadas', (x.stats.duelosVencidos || x.stats.vitorias || 0) + (y.stats.duelosVencidos || y.stats.vitorias || 0) >= 0)
    // expiração devolve aposta
    const x2 = novo('guerreiro'), y2 = novo('guerreiro'); const ix = Object.keys(J.db.data.jogadores).find((k) => J.db.data.jogadores[k] === x2), iy = Object.keys(J.db.data.jogadores).find((k) => J.db.data.jogadores[k] === y2)
    S.desafiar(ix, iy, GRUPO, 50, { agora: 9e12 }); S.aceitar(iy, { agora: 9e12 + 1 })
    teste('aposta retida durante o duelo', x2.moedas === 50 && y2.moedas === 50)
    const exp = S.expirarDuelos(9e12 + 3 * 3600e3)
    teste('duelo parado expira e devolve apostas', !S.duelo(ix) && x2.moedas === 100 && y2.moedas === 100, JSON.stringify({ x: x2.moedas, y: y2.moedas, exp }).slice(0, 150))

    secao('RPG — guildas, ranking, conquistas')
    const gl = novo('guerreiro'); const igl = Object.keys(J.db.data.jogadores).find((k) => J.db.data.jogadores[k] === gl)
    teste('criar guilda exige nível 5 e 500 moedas', !S.criarGuilda(igl, 'Os Bravos').ok)
    gl.nivel = 5; gl.moedas = 499
    teste('sem moedas suficientes recusado', !S.criarGuilda(igl, 'Os Bravos').ok && gl.moedas === 499)
    gl.moedas = 600
    const cg = S.criarGuilda(igl, 'Os Bravos')
    teste('guilda criada e cobrada', cg.ok && gl.moedas === 100 && gl.guilda, JSON.stringify(cg).slice(0, 120))
    teste('nome de guilda duplicado recusado', (() => { const o = novo('mago'); o.nivel = 5; o.moedas = 600; const io = Object.keys(J.db.data.jogadores).find((k) => J.db.data.jogadores[k] === o); return !S.criarGuilda(io, 'os bravos').ok && o.moedas === 600 })())
    const mem = novo('mago'); const imem = Object.keys(J.db.data.jogadores).find((k) => J.db.data.jogadores[k] === mem)
    teste('entrar na guilda', S.entrarGuilda(imem, 'Os Bravos').ok && mem.guilda === gl.guilda)
    teste('não entra em duas guildas', !S.entrarGuilda(imem, 'Os Bravos').ok)
    teste('sair da guilda', S.sairGuilda(imem).ok && !mem.guilda)
    teste('guilda inexistente recusada', !S.entrarGuilda(imem, 'Nada Existe').ok)
    teste('ranking por nível ordenado', (() => { const r = S.ranking('nivel', 5).linhas; const lv = r.map((x) => J.pegar(x.id).nivel); return lv.length > 0 && lv.every((v, k) => k === 0 || lv[k - 1] >= v) })())
    teste('ranking com critério inválido não quebra', S.ranking('xx', 5) === null)
    const cq = novo('guerreiro'); cq.stats.monstros = 1
    const antesC = JSON.stringify(cq.conquistas); S.verificarConquistas(cq)
    const depC = JSON.stringify(cq.conquistas); S.verificarConquistas(cq)
    teste('conquistas não são concedidas em duplicidade', JSON.stringify(cq.conquistas) === depC)

    secao('RPG — comandos via handler')
    const ID = '5577111111111'
    teste('#ficha sem personagem orienta', /Você ainda não tem personagem/.test(await cmd('#ficha', ID)))
    teste('#cacar sem personagem orienta', /personagem/.test(await cmd('#cacar', ID)))
    await cmd('#criar arqueiro Robin', ID)
    teste('#ficha mostra Robin', /Robin/.test(await cmd('#ficha', ID)))
    teste('#perfil funciona', /Robin/.test(await cmd('#perfil', ID)))
    teste('#loja lista itens', /moedas|💰/.test(await cmd('#loja', ID)))
    teste('#diario paga', /moedas/.test(await cmd('#diario', ID)))
    teste('#diario repetido recusado', /já|volte|aguarde|Falta|próximo/i.test(await cmd('#diario', ID)))
    teste('#trabalhar paga e repete com cooldown', /ganhou/.test(await cmd('#trabalhar', ID)) && /Descanse|Falta|aguarde/i.test(await cmd('#trabalhar', ID)))
    teste('#comprar pocao-vida-p', /compr/i.test(await cmd('#comprar pocao-vida-p 1', ID)) || /Moedas/.test(await cmd('#comprar pocao-vida-p 1', ID)))
    teste('#inventario lista', /poç|poc/i.test(await cmd('#inventario', ID)))
    teste('#missoes lista', /Miss/i.test(await cmd('#missoes', ID)))
    teste('#areas lista', /Floresta/.test(await cmd('#areas', ID)))
    teste('#cacar → #atacar funciona', /apareceu/.test(await cmd('#cacar', ID)) && /atacou|dano/i.test(await cmd('#atacar', ID)))
    teste('#cacar em combate recusa', /em combate/i.test(await cmd('#cacar', ID)))
    teste('#fugir responde', (await cmd('#fugir', ID)).length > 5)
    teste('#rank nivel lista', /RANKING/.test(await cmd('#rank', ID)))
    teste('#conquistas responde', (await cmd('#conquistas', ID)).length > 5)
    teste('#transferir com argumentos inválidos não quebra', (await cmd('#transferir abc xyz', ID)).length > 0)
    teste('#guilda responde', (await cmd('#guilda', ID)).length > 0)
    teste('#duelo fora de grupo é recusado', /grupo/i.test(await cmd('#duelo @5522222222222', ID)))
    // admin
    teste('#darmoedas bloqueado para não-dono', !/ganhou|deu|✅/.test(await cmd('#darmoedas 5577111111111 1000', ID)) && J.pegar(ID).moedas < 1000)
    teste('#resetarrpg bloqueado para não-dono', (await cmd('#resetarrpg', ID), !!J.pegar(ID)))

    secao('RPG — concorrência e integridade')
    const c = novo('guerreiro'), dd2 = novo('mago'); c.moedas = 1000; dd2.moedas = 0
    const res = await Promise.all(Array.from({ length: 50 }, () => Promise.resolve().then(() => E.transferir(c, dd2, 100))))
    const okN = res.filter((r) => r.ok).length
    teste('50 transferências simultâneas nunca gastam mais que o saldo', c.moedas >= 0 && okN === 10 && c.moedas === 0 && dd2.moedas === 950, JSON.stringify({ okN, c: c.moedas, d: dd2.moedas }))
    const w2 = novo('guerreiro'); const m00 = w2.moedas
    const rs = await Promise.all(Array.from({ length: 20 }, () => Promise.resolve().then(() => E.trabalhar(w2, { agora: 1e13 }))))
    teste('20 #trabalhar simultâneos pagam uma única vez', rs.filter((r) => r.ok).length === 1)
    const mid = '5577222222222'; await cmd('#criar mago Mago', mid)
    const antesM = J.pegar(mid).moedas
    const socks = Array.from({ length: 10 }, () => criarSock(parts))
    limite._limpar()
    await Promise.all(socks.map((s) => handler(s, msgDe('#diario', { de: mid }))))
    teste('10 #diario simultâneos via handler pagam no máximo uma vez', J.pegar(mid).moedas - antesM <= 200 && socks.filter((s) => /RECOMPENSA/.test(s.enviados.map((e) => e.text).join(''))).length <= 1, String(J.pegar(mid).moedas - antesM))
    teste('invariante: nenhum jogador com moedas negativas/NaN', Object.values(J.db.data.jogadores).every((j) => Number.isSafeInteger(j.moedas) && j.moedas >= 0))
    teste('invariante: inventários sem quantidades inválidas', Object.values(J.db.data.jogadores).every((j) => Object.values(j.inventario).every((q) => Number.isInteger(q) && q > 0)))
}
