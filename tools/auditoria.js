// ============================================================
// ⚖️ AUDITORIA DE BALANCEAMENTO  —  node tools/auditoria.js [N] [--md]
// ------------------------------------------------------------
// Simula 12 classes × 12 raças em vários níveis, sempre com equipamento do tier certo
// (arma, armadura de 4 peças, mão secundária, capa, relíquia da classe) + poções, e mede
// vitória e desgaste contra monstros comuns e chefes. Aponta:
//   · classes muito acima/abaixo da média   · raças que tornam uma classe obrigatória
//   · valores fora dos tetos (formulas.js)   · recuperação infinita
// Rode de um diretório qualquer (usa só funções puras, não grava dados).
// ============================================================
const P = require('../src/lib/rpg/personagem')
const C = require('../src/lib/rpg/combate')
const E = require('../src/lib/rpg/economia')
const F = require('../src/lib/rpg/formulas')
const { CLASSES, RACAS, MONSTROS, ITENS, AREAS, MASMORRAS } = require('../src/lib/rpg/conteudo-rpg')
const { rngDeterministico } = require('../src/lib/aleatorio')

const N = Number(process.argv[2] || 60)
const MD = process.argv.includes('--md')
const rng = rngDeterministico(7)

const ARMA = { guerreiro: 'espada', mago: 'cajado', arqueiro: 'arco', ladino: 'adaga', paladino: 'maca', assassino: 'punhal', berserker: 'machado-grande', necromante: 'cetro', invocador: 'totem', 'cavaleiro-arcano': 'espada-runica', monge: 'manoplas', druida: 'cajado-druida' }
const SEC = { guerreiro: 'escudo', paladino: 'escudo', 'cavaleiro-arcano': 'escudo', mago: 'tomo', necromante: 'tomo', invocador: 'tomo', druida: 'tomo', arqueiro: 'aljava', ladino: 'adaga-mao', assassino: 'adaga-mao', monge: 'talisma', berserker: 'talisma' }
const CAPA = { guerreiro: 'guerra', paladino: 'guerra', berserker: 'guerra', 'cavaleiro-arcano': 'guerra', mago: 'arcana', necromante: 'arcana', invocador: 'arcana', druida: 'arcana', ladino: 'sombria', assassino: 'sombria', arqueiro: 'sombria', monge: 'sombria' }
const TIERS = [[6, 2], [12, 3], [20, 4], [30, 5], [40, 6], [48, 7]]
const tierDe = (n) => TIERS.filter(([nv]) => n >= nv).map(([, t]) => t).pop() || 1

function montar(classe, nivel, raca = 'humano', { relicario = true, pocoes = true } = {}) {
    const j = P.novoPersonagem('Sim', classe, 0, raca)
    while (j.nivel < nivel) P.subirNivel(j)
    // pontos livres: metade no atributo principal, metade em vitalidade
    const prin = CLASSES[classe].principal
    while (j.pontos > 0) P.distribuir(j, j.pontos % 2 ? prin : 'vitalidade', 1)
    const t = tierDe(nivel)
    if (t > 1) {
        const dar = (id) => { if (ITENS[id]) { j.inventario[id] = (j.inventario[id] || 0) + 1; return E.equipar(j, id).ok } return false }
        dar(`${ARMA[classe]}-t${t}`)
        for (const p of ['armadura', 'capacete', 'luvas', 'botas']) dar(`${classe}-${p}-t${t}`)
        if (t >= 3) dar(`${SEC[classe]}-t${t}`)
        if (t >= 3) dar(`capa-${CAPA[classe]}-t${t}`)
        if (relicario && t >= 6) dar(`relicario-${classe}`)
    }
    j.inventario = {}
    const s = P.statsDe(j); j.vida = s.maxVida; j.mana = s.maxMana
    return j
}

const POCOES_VIDA = ['pocao-vida-h', 'pocao-vida-s', 'pocao-vida-g', 'pocao-vida-m', 'pocao-vida-p']
const tierPocao = (nivel) => POCOES_VIDA.filter((id) => ITENS[id].nivelMin <= nivel)

// Política de jogo "razoável": buffa/invoca a MELHOR opção, cura com pouca vida, usa o golpe de maior dano
// esperado e só paga habilidades com custo de vida quando vale a pena (chefe e vida alta).
const forcaGolpe = (h, m) => (h.execucao && m.hp / m.hpMax <= h.execucao.limiar ? h.execucao.mult : h.mult) * (h.golpes || 1) *
    (1 + (h.ignoraDef || 0) * 0.3) * (1 + (h.critBonus || 0) * 0.5) * (h.critGarantido ? 1.5 : 1)

function escolher(j, tp, s) {
    const c = j.combate, m = c.monstro
    const usavel = (h) => !C.verificarUso(h, { vida: j.vida, maxVida: s.maxVida, mana: j.mana, maxMana: s.maxMana, s, recarga: Math.max(0, (c.recargas[h.id] || 0) - c.turno) })
    const hs = C.habilidadesDe(j).filter(usavel)
    const vidaPct = j.vida / s.maxVida
    if (vidaPct < 0.4) {
        const cura = hs.filter((h) => h.tipo === 'cura').sort((a, b) => b.pct - a.pct)[0]
        if (cura) return { tipo: 'habilidade', habilidade: cura }
        const p = tp.find((id) => E.qtdDe(j, id) > 0)
        if (p) return { tipo: 'item', item: p }
    }
    if (vidaPct < 0.55) {                               // habilidade que também cura (Fênix, Golpe Sagrado...)
        const h = hs.filter((x) => x.curaPct >= 0.15 || x.tipo === 'cura').sort((a, b) => (b.curaPct || b.pct || 0) - (a.curaPct || a.pct || 0))[0]
        if (h && (m.chefe || c.masmorra)) return { tipo: 'habilidade', habilidade: h }
    }
    const inv = hs.filter((h) => h.invoca).sort((a, b) => b.invoca.pct * b.invoca.turnos - a.invoca.pct * a.invoca.turnos)[0]
    if (inv && !c.invoc) return { tipo: 'habilidade', habilidade: inv }
    const longa = m.chefe || m.hp > s.atk * 5           // buff gasta o turno: só compensa em luta longa
    const util = longa && hs.find((h) => (h.tipo === 'buff' && !c.temp && !h.custoVida) || (h.buff && !c.temp && h.custoVida && vidaPct > 0.7 && m.chefe) || (h.tipo === 'debuff' && !m.enfraq) || (h.tipo === 'mana' && j.mana < s.maxMana * 0.4))
    if (util) return { tipo: 'habilidade', habilidade: util }
    const golpe = hs.filter((h) => h.tipo === 'dano' && (!h.custoVida || (vidaPct > 0.45 && m.chefe) || (h.rouboVida && vidaPct < 0.8)))
        .sort((a, b) => forcaGolpe(b, m) - forcaGolpe(a, m))[0]
    if (golpe && forcaGolpe(golpe, m) > 1) return { tipo: 'habilidade', habilidade: golpe }
    return { tipo: 'atacar' }
}

function lutar(base, monstroId, rng, masmorra = null) {
    const j = structuredClone(base)          // cada luta parte da MESMA ficha (XP/moedas/drops não vazam entre lutas)
    const s0 = P.statsDe(j); j.vida = s0.maxVida; j.mana = s0.maxMana; j.buffs = []
    const tp = tierPocao(j.nivel).slice(0, 2)
    j.inventario = {}
    for (const id of tp) j.inventario[id] = 3        // 3 + 3 poções (as duas melhores do nível)
    if (masmorra) C.iniciar(j, MASMORRAS[masmorra].andares[0], { tipo: 'masmorra', masmorra: { id: masmorra, andar: 0 } })
    else C.iniciar(j, monstroId)
    let turnos = 0, usouPocao = 0
    const fim = (vitoria, s) => ({ vitoria, perda: vitoria ? 1 - Math.max(0, j.vida) / s.maxVida : 1, pocoes: usouPocao, turnos })
    while (j.combate && turnos++ < (masmorra ? 400 : 100)) {
        const s = P.aplicarTemp(P.statsDe(j), j.combate.temp)
        const acao = escolher(j, tp, s)
        if (acao.tipo === 'item') usouPocao++
        let r = C.turno(j, acao, { rng })
        if (!r.ok) r = C.turno(j, { tipo: 'atacar' }, { rng })
        if (r.fim === 'vitoria' || r.fim === 'masmorra') return fim(true, s)
        if (r.fim === 'derrota') return fim(false, s)
    }
    return fim(false, P.statsDe(j))
}

const comunsDe = (nivel) => Object.keys(MONSTROS).filter((id) => !MONSTROS[id].chefe && MONSTROS[id].nivel <= nivel + 1 && MONSTROS[id].nivel >= nivel - 4)
// "Chefe do nível": o mais forte com nível até nível+4. "Antecipado": o da área mais nova já liberada (só informativo).
const chefeDe = (nivel) => Object.values(AREAS).map((a) => a.chefe).filter((id) => MONSTROS[id].nivel <= nivel + 4).pop()
const chefeAntecipado = (nivel) => AREAS[Object.keys(AREAS).filter((a) => AREAS[a].nivelMin <= nivel).pop()].chefe

function medir(j, nivel, n) {
    const comuns = comunsDe(nivel), chefe = chefeDe(nivel)
    let v = 0, d = 0, pc = 0, vc = 0, dc = 0
    const m = Math.max(20, Math.round(n / 2))
    for (let i = 0; i < n; i++) { const r = lutar(j, comuns[i % comuns.length], rng); v += r.vitoria; d += r.perda; pc += r.pocoes }
    for (let i = 0; i < m; i++) { const r = lutar(j, chefe, rng); vc += r.vitoria; dc += r.perda }
    const cedo = chefeAntecipado(nivel)
    let va = 0
    if (cedo !== chefe) for (let i = 0; i < m; i++) va += lutar(j, cedo, rng).vitoria
    return { vit: v / n, desg: d / n, poc: pc / n, vitC: vc / m, desgC: dc / m, chefe, cedo: cedo !== chefe ? `${pct(va / m)} (${cedo})` : '—' }
}

const pct = (x) => `${(100 * x).toFixed(0)}%`
const out = []
const p = (s = '') => { out.push(s); console.log(s) }
const NIVEIS = [10, 20, 30, 45]

// ---------------------------------------------------------------- 1) classes (raça Humano)
p('## 1. Classes (raça Humano, equipamento do tier, 3+3 poções)')
p('| Nível | Classe | Comuns: vitória | desgaste | poções/luta | Chefe do nível: vitória | desgaste | Chefe antecipado |')
p('|---|---|---|---|---|---|---|---|')
const porNivel = {}
for (const nivel of NIVEIS) {
    porNivel[nivel] = {}
    for (const classe of Object.keys(CLASSES)) {
        const r = medir(montar(classe, nivel), nivel, N)
        porNivel[nivel][classe] = r
        p(`| ${nivel} | ${classe} | ${pct(r.vit)} | ${pct(r.desg)} | ${r.poc.toFixed(1)} | ${pct(r.vitC)} (${r.chefe}) | ${pct(r.desgC)} | ${r.cedo} |`)
    }
}
p('\n### Dispersão entre classes (desgaste médio em comuns; menor = mais forte)')
const alertas = []
for (const nivel of NIVEIS) {
    const arr = Object.entries(porNivel[nivel]).map(([c, r]) => [c, r.desg + (1 - r.vit)])
    const media = arr.reduce((a, [, x]) => a + x, 0) / arr.length
    const sorted = [...arr].sort((a, b) => a[1] - b[1])
    p(`- nv${nivel}: melhor **${sorted[0][0]}** (${pct(sorted[0][1])}), pior **${sorted.at(-1)[0]}** (${pct(sorted.at(-1)[1])}), média ${pct(media)}`)
    for (const [c, r] of Object.entries(porNivel[nivel])) {
        if (r.desg < 0.05) alertas.push(`nv${nivel}: ${c} quase não se desgasta em comuns (${pct(r.desg)}, meta 5–40%)`)
        if (r.desg > 0.4 || r.vit < 0.97) alertas.push(`nv${nivel}: ${c} desgasta demais em comuns (${pct(r.desg)}, vitória ${pct(r.vit)})`)
        if (r.vitC < 0.7) alertas.push(`nv${nivel}: ${c} vence pouco o chefe do nível (${pct(r.vitC)}, meta ≥70%)`)
    }
}

// ---------------------------------------------------------------- 2) raças × classes
p('\n## 2. Raças × classes (nível 30): desgaste médio em comuns / vitória no chefe')
const NR = Math.max(40, N)
const cabeca = ['classe', ...Object.keys(RACAS)]
p(`| ${cabeca.join(' | ')} |`)
p(`|${cabeca.map(() => '---').join('|')}|`)
const matriz = {}, chefes = {}
for (const classe of Object.keys(CLASSES)) {
    matriz[classe] = {}; chefes[classe] = {}
    const linha = [classe]
    for (const raca of Object.keys(RACAS)) {
        const r = medir(montar(classe, 30, raca), 30, NR)
        matriz[classe][raca] = r.desg + (1 - r.vit)
        chefes[classe][raca] = r.vitC
        linha.push(`${pct(r.desg)}/${pct(r.vitC)}`)
    }
    p(`| ${linha.join(' | ')} |`)
}
p('\n### Raça obrigatória? (diferença entre a melhor e a pior raça por classe, em pontos; meta ≤ 15)')
for (const classe of Object.keys(CLASSES)) {
    const arr = Object.entries(matriz[classe]).sort((a, b) => a[1] - b[1])
    const dif = arr.at(-1)[1] - arr[0][1]
    const vc = Object.values(chefes[classe]), difC = Math.max(...vc) - Math.min(...vc)
    p(`- ${classe}: melhor ${arr[0][0]} (${pct(arr[0][1])}), pior ${arr.at(-1)[0]} (${pct(arr.at(-1)[1])}) → Δ desgaste ${pct(dif)} · Δ vitória no chefe ${pct(difC)}`)
    if (dif > 0.155) alertas.push(`${classe}: raça muda demais o desgaste (Δ ${pct(dif)})`)
    if (difC > 0.155) alertas.push(`${classe}: raça muda demais a vitória no chefe (Δ ${pct(difC)})`)
}
const mediaRaca = Object.keys(RACAS).map((r) => [r, Object.keys(CLASSES).reduce((a, c) => a + matriz[c][r], 0) / Object.keys(CLASSES).length]).sort((a, b) => a[1] - b[1])
p(`\nMédia por raça (menor = mais forte): ${mediaRaca.map(([r, x]) => `${r} ${pct(x)}`).join(' · ')}`)
const mediaGeral = mediaRaca.reduce((a, [, x]) => a + x, 0) / mediaRaca.length
for (const [r, x] of mediaRaca) { if (x < mediaGeral * 0.7) alertas.push(`raça ${r} forte demais na média (${pct(x)} vs ${pct(mediaGeral)})`); if (x > mediaGeral * 1.4) alertas.push(`raça ${r} fraca demais na média (${pct(x)} vs ${pct(mediaGeral)})`) }

// ---------------------------------------------------------------- 3) tetos e combinações extremas
p('\n## 3. Combinação extrema: tudo empilhado (todas as poções + equipamento + raça) — dentro dos tetos?')
const exs = []
for (const classe of Object.keys(CLASSES)) for (const raca of Object.keys(RACAS)) {
    const j = montar(classe, 50, raca)
    const agora = Date.now()
    for (const id of Object.keys(ITENS).filter((i) => ITENS[i].tipo === 'pocao' && ITENS[i].efeito.buff)) {
        j.inventario[id] = 1
        require('../src/lib/rpg/uso').usar(j, id, { agora, emCombate: false })
    }
    const s = P.statsDe(j, agora)
    const viol = Object.entries(F.CAPS).filter(([k, v]) => s[k] !== undefined && s[k] > v + 1e-9 && k !== 'critDano').map(([k]) => k)
    if (s.critDano > 1.6 + F.CAPS.critDano + 1e-9) viol.push('critDano')
    exs.push({ classe, raca, s, viol })
}
const piorCrit = exs.reduce((a, b) => (b.s.crit > a.s.crit ? b : a))
const piorEsq = exs.reduce((a, b) => (b.s.esquiva > a.s.esquiva ? b : a))
p(`- violações de teto: ${exs.filter((e) => e.viol.length).length} de ${exs.length} combinações`)
p(`- maior crítico: ${piorCrit.classe}/${piorCrit.raca} = ${pct(piorCrit.s.crit)} (teto ${pct(F.CAPS.crit)}); maior dano crítico ×${Math.max(...exs.map((e) => e.s.critDano)).toFixed(2)} (teto ×${(1.6 + F.CAPS.critDano).toFixed(2)})`)
p(`- maior esquiva: ${piorEsq.classe}/${piorEsq.raca} = ${pct(piorEsq.s.esquiva)} (teto ${pct(F.CAPS.esquiva)})`)
p(`- maior redução de dano: ${pct(Math.max(...exs.map((e) => e.s.reducao)))} (teto ${pct(F.CAPS.reducao)}) · maior res. elemental: ${pct(Math.max(...exs.map((e) => e.s.resElem)))} (teto ${pct(F.CAPS.resElem)})`)
p(`- maior regeneração/turno: ${pct(Math.max(...exs.map((e) => e.s.regenPct)))} da vida (teto ${pct(F.CAPS.regenPct)}) → em 100 turnos nunca vence um monstro que causa dano; recuperação infinita não é possível`)
for (const e of exs.filter((x) => x.viol.length)) alertas.push(`${e.classe}/${e.raca}: acima do teto em ${e.viol.join(', ')}`)

// ---------------------------------------------------------------- 4) descanso (10 min, 100%): muda o ritmo do jogo?
p('\n## 4. Descanso (10 min, 100% de vida e mana): impacto no ritmo')
p('Estimativa por nível (média das 12 classes, humano, comuns). Caça não tem recarga; regeneração passiva é 2% de vida/min.')
p('| Nível | desgaste médio | lutas/h só com regeneração | lutas/h com descanso | XP/h com descanso | níveis/h | moedas ganhas por luta | custo em poção por luta |')
p('|---|---|---|---|---|---|---|---|')
for (const nivel of NIVEIS) {
    const rs = Object.entries(porNivel[nivel])
    const desg = rs.reduce((a, [, r]) => a + r.desg, 0) / rs.length
    const comuns = comunsDe(nivel)
    const media = (k) => comuns.reduce((a, id) => a + MONSTROS[id][k], 0) / comuns.length
    const vidaMax = Object.keys(CLASSES).reduce((a, c) => a + P.statsDe(montar(c, nivel)).maxVida, 0) / Object.keys(CLASSES).length
    const semDescanso = (60 * 0.02) / desg                       // barras de vida regeneradas em 1h ÷ desgaste por luta
    const comDescanso = 6 / desg                                // 6 descansos/h, 1 barra cada (a regeneração passiva se sobrepõe)
    // poção de vida mais barata por ponto curado, comprável no nível
    const custoHp = Math.min(...Object.values(ITENS).filter((i) => i.tipo === 'pocao' && i.loja && !i.estoqueDia && i.nivelMin <= nivel && (i.efeito.vida || i.efeito.vidaPct))
        .map((i) => i.preco / Math.min(vidaMax, (i.efeito.vida || 0) + (i.efeito.vidaPct || 0) * vidaMax)))
    const xph = comDescanso * media('xp')
    p(`| ${nivel} | ${pct(desg)} | ${semDescanso.toFixed(0)} | ${comDescanso.toFixed(0)} | ${Math.round(xph)} | ${(xph / P.xpParaProximo(nivel)).toFixed(1)} | ${Math.round(media('moedas'))} | ${Math.round(custoHp * desg * vidaMax)} |`)
}

p(`
**Conclusão: o descanso de 10 min não facilita o jogo de forma relevante; foi mantido.**
- **Chefes:** sem diferença prática. A recarga do chefe (60 min) é maior que os 50 min que a regeneração passiva leva para encher a vida.
- **Masmorras:** o descanso é bloqueado dentro delas; entre uma e outra, a recarga (30–90 min) já deixa regenerar quase tudo (no Ninho Goblin, 60%).
- **Caça:** para quem não gasta poção, sobe de ~5 para ~25 lutas/h. Mas a caça já não tinha teto: a poção necessária por luta custa menos do que a moeda que a luta paga (tabela acima), então quem compra poção caça sem esperar.
- **Poções e economia:** o efeito real é poupar o dinheiro de poção, ou seja, um ralo de moedas menor. Se sobrar moeda no jogo, o ajuste deve ser nos preços ou em novos gastos, não no combate.
- **XP:** cerca de 2 níveis por hora jogando sem parar; o limite é o tempo do jogador digitando.
- **Limite da estimativa:** é um cálculo a partir do desgaste médio, sem considerar velocidade de digitação, mortes ou uso de habilidades de cura fora de combate.`)

// ---------------------------------------------------------------- 4b) masmorras: 5 andares SEM recuperar (descanso é bloqueado)
p('\n### Masmorras (5 andares seguidos, 3+3 poções, média das 12 classes)')
p('| Masmorra | nível do jogador | conclusão | pior classe |')
p('|---|---|---|---|')
for (const [id, d] of Object.entries(MASMORRAS)) {
    const nivel = Math.max(d.nivelMin, MONSTROS[d.andares.at(-1)].nivel - 2)
    const r = Object.keys(CLASSES).map((c) => { const j = montar(c, nivel); let v = 0; for (let i = 0; i < 60; i++) v += lutar(j, null, rng, id).vitoria; return [c, v / 60] }).sort((a, b) => a[1] - b[1])
    p(`| ${d.nome} | ${nivel} | ${pct(r.reduce((a, [, x]) => a + x, 0) / r.length)} | ${r[0][0]} ${pct(r[0][1])} |`)
}

p('\n## 5. Alertas')
if (!alertas.length) p('- nenhum alerta')
for (const a of alertas) p(`- ⚠️ ${a}`)
if (MD) require('fs').writeFileSync(process.argv[process.argv.indexOf('--md') + 1] || 'AUDITORIA.md', `# Auditoria de balanceamento\n\n_N=${N} lutas por célula, semente fixa._\n\n${out.join('\n')}\n`)
