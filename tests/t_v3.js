// Testes da versão 3.0: menus, jogos novos, perfil, RPG novo e tela de terminal.
const { teste, secao, criarSock, msgDe, GRUPO } = require('./_helpers')
const path = require('path')
module.exports = async (handler, RAIZ) => {
    const R = (p) => require(path.join(RAIZ, p))
    const limite = R('src/lib/limite'), motor = R('src/lib/minijogos/motor'), sala = R('src/lib/minijogos/jogos-sala')
    const commands = R('src/commands'), menus = R('src/lib/menus'), perfil = R('src/lib/perfil'), opcoes = R('src/lib/opcoes')
    const txt = (s) => s.enviados.map((e) => e.text || e.caption || '').join('\n')
    const cmd = async (t, o = {}) => { limite._limpar(); handler._resetar(); const s = criarSock([]); await handler(s, msgDe(t, o)); return txt(s) }
    const lista = commands[Symbol.for('garcom.lista')]

    secao('v3 — menus')
    const citados = new Set(menus.comandosCitados().map((c) => commands[c]?.name))
    const fora = lista.filter((c) => !c.oculto && !citados.has(c.name) && !/^(menu|rpg|ajuda)/.test(c.name)).map((c) => c.name)
    teste('todo comando visível está em algum menu', fora.length === 0, fora.join(','))
    const vistos = new Set(['principal'])
    for (const chave of Object.keys(menus.MENUS)) for (const [c] of menus.MENUS[chave].rapidos || []) if (c.length) vistos.add(chave)
    for (const chave of Object.keys(menus.MENUS)) {
        const t = menus.montarTexto(chave, '#')
        teste(`menu ${chave}: desenhado, com navegação e menor que 4000 caracteres`, t.startsWith('╭') && t.endsWith('╯') && (chave === 'principal' || t.includes('↩️')) && t.length < 4000, String(t.length))
    }
    const de = '5511922220000'
    opcoes._limpar()
    await cmd('#menu', { de })
    teste('responder "2" depois do menu abre Minijogos', /MINIJOGOS/.test(await cmd('2', { de })))

    secao('v3 — jogos de sala')
    motor._resetar()
    const A = '5511900000001', B = '5511900000002', C = '5511900000003'
    const ctx = (nome, sender, args = []) => sala.comando(nome, { grupo: GRUPO, sender, args, isAdmin: false, prefix: '#', mencionados: [] })
    const jogar = (sender, texto) => sala.mensagem({ grupo: GRUPO, sender, texto })
    const tudo = (l) => l.map((m) => m.texto).join('\n')
    const abrir = (nome, jogadores) => { motor._resetar(); ctx(nome, jogadores[0]); for (const j of jogadores.slice(1)) ctx(nome, j, ['entrar']); return ctx(nome, jogadores[0], ['iniciar']) }

    abrir('velha', [A, B])
    jogar(A, '1'); jogar(B, '4'); jogar(A, '2'); jogar(B, '5')
    teste('velha: três em linha vence e fecha a sala', /venceu/.test(tudo(jogar(A, '3'))) && !motor.obter(GRUPO))
    teste('velha: vitória vai para o ranking e o histórico', perfil.obter(A).jogos.velha.v === 1 && perfil.obter(B).jogos.velha.d === 1 && perfil.obter(A).historico[0].jogo === 'velha')
    abrir('velha', [A])
    for (let n = 1; n <= 9 && motor.obter(GRUPO); n++) jogar(A, String(n))
    teste('velha contra o bot sempre termina', !motor.obter(GRUPO))

    abrir('memoria', [A])
    const cartas = motor.obter(GRUPO).estadoJogo.cartas
    let fim = ''
    for (const fig of new Set(cartas)) { const [x, y] = cartas.map((c, i) => (c === fig ? i + 1 : 0)).filter(Boolean); fim = tudo(jogar(A, `${x} ${y}`)) }
    teste('memória: achar os 8 pares encerra', /TODOS OS PARES/.test(fim) && !motor.obter(GRUPO) && perfil.obter(A).jogos.memoria.v === 1)

    abrir('corrida', [A, B])
    jogar(A, '1')
    teste('corrida: resultado só depois de todos apostarem', /RESULTADO/.test(tudo(jogar(B, '2'))) && !motor.obter(GRUPO))

    abrir('maratona', [A])
    for (let i = 0; i < 5; i++) { const e = motor.obter(GRUPO).estadoJogo; fim = tudo(jogar(A, 'ABCD'[e.lista[e.i].correta])) }
    teste('maratona: 5 acertos = 5 pontos', /FIM DA MARATONA/.test(fim) && /— 5/.test(fim) && !motor.obter(GRUPO), fim)

    abrir('anagrama', [A])
    teste('anagrama ignora conversa normal', jogar(A, 'oi gente').length === 0)
    for (let i = 0; i < 5; i++) { const e = motor.obter(GRUPO).estadoJogo; fim = tudo(jogar(A, e.lista[e.i].p.toLowerCase())) }
    teste('anagrama: 5 palavras encerram', /FIM DO ANAGRAMA/.test(fim) && !motor.obter(GRUPO), fim)

    motor._resetar(); ctx('impostor', A); ctx('impostor', B, ['entrar'])
    teste('impostor exige 3 jogadores', /pelo menos 3/.test(tudo(ctx('impostor', A, ['iniciar']))))
    const ini = abrir('impostor', [A, B, C])
    const e = motor.obter(GRUPO).estadoJogo
    teste('impostor: 3 mensagens privadas e a palavra não vai ao grupo', ini.filter((m) => m.para).length === 3 && !ini.find((m) => !m.para).texto.includes(e.p))
    teste('impostor: o impostor não recebe a palavra', !ini.find((m) => m.para === e.impostor).texto.includes(e.p))
    const num = [A, B, C].indexOf(e.impostor) + 1
    for (const j of [A, B, C]) fim = tudo(jogar(j, String(j === e.impostor ? (num % 3) + 1 : num)))
    teste('impostor: votação encerra e revela', /PEGARAM/.test(fim) && !motor.obter(GRUPO), fim)

    secao('v3 — comandos novos')
    teste('#pptls joga', /Você:/.test(await cmd('#pptls spock')))
    teste('#pptls sem jogada explica', /lagarto/.test(await cmd('#pptls')))
    teste('#pptls __proto__ não quebra', /Use:/.test(await cmd('#pptls __proto__')))
    teste('#detetive mostra o caso', /CASO/.test(await cmd('#detetive', { grupo: true })))
    teste('#pista revela mais', /Pista 2/.test(await cmd('#pista', { grupo: true })))
    let resolvido = ''
    for (const [i, s] of R('src/data/detetive.json').flatMap((c) => c.suspeitos).entries()) {
        if (/resolveu/.test(resolvido)) break
        resolvido = await cmd(`#acusar ${s}`, { grupo: true, de: `55119${String(30000000 + i)}` })
    }
    teste('#acusar o culpado resolve o caso', /resolveu/.test(resolvido), resolvido)
    teste('todo caso tem culpado entre os suspeitos', R('src/data/detetive.json').every((c) => c.suspeitos.includes(c.culpado)))
    teste('#historia começa', /HISTÓRIA/.test(await cmd('#historia', { grupo: true })))
    teste('#historia acrescenta', /adicionado/.test(await cmd('#historia e então choveu', { grupo: true })))
    teste('#historia fim encerra', /FIM/.test(await cmd('#historia fim', { grupo: true })))
    for (const c of ['#cartao', '#estatisticas', '#historico', '#titulos', '#rankgeral']) teste(`${c} responde`, (await cmd(c, { de: A })).length > 20)
    teste('#titulo bloqueado é recusado', /bloqueado/.test(await cmd('#titulo mito', { de: A })))
    teste('#titulo liberado é escolhido', /agora é/.test(await cmd('#titulo novato', { de: A })))
    teste('#abraco marcando alguém', /abraço/.test(await cmd('#abraco @x', { grupo: true, de: A, mencoes: [B] })))

    secao('v3 — RPG')
    const P = R('src/lib/rpg/personagem'), W = R('src/lib/rpg/mundo'), Cb = R('src/lib/rpg/combate'), npcs = R('src/commands/rpg/npcs'), Al = R('src/lib/aleatorio')
    const { CLASSES, ITENS, MONSTROS, AREAS, MASMORRAS, CONQUISTAS } = R('src/lib/rpg/conteudo-rpg')
    teste('toda área, chefe, drop e andar aponta para algo que existe',
        Object.values(AREAS).every((a) => MONSTROS[a.chefe]) && Object.values(MONSTROS).every((m) => AREAS[m.area] && m.drops.every((d) => ITENS[d.item])) && Object.values(MASMORRAS).every((m) => m.andares.every((x) => MONSTROS[x]) && m.bonus.itens.every((i) => ITENS[i.item])))
    teste('cada classe (menos o Ladino, que já tem 10) tem a técnica do nível 45', Object.values(CLASSES).filter((c) => c.nome !== 'Ladino').every((c) => c.habilidades.some((h) => h.nivelMin === 45)))
    teste('ids de conquista não se repetem', new Set(CONQUISTAS.map((c) => c.id)).size === CONQUISTAS.length)
    const j = P.novoPersonagem('T', 'guerreiro'); j.nivel = 45; j.vida = P.statsDe(j).maxVida
    teste('caça na Geleira inicia combate', W.cacar(j, 'geleira', { rng: Al.rngDeterministico(3) }).ok && MONSTROS[j.combate.monstro?.id || Object.keys(MONSTROS).find((k) => MONSTROS[k].nome === j.combate.monstro.nome)].area === 'geleira')
    j.combate = null
    teste('NPC recusa sem materiais', !npcs.entregar(j, 'explorador').ok)
    j.inventario['cristal-gelo'] = 12
    const antes = j.moedas
    teste('NPC paga uma vez', npcs.entregar(j, 'explorador').ok && j.inventario['cristal-gelo'] === 6 && j.moedas === antes + 2600)
    teste('NPC em espera não paga de novo', !npcs.entregar(j, 'explorador').ok && j.inventario['cristal-gelo'] === 6)
    teste('todo NPC pede e paga itens que existem', Object.values(R('src/data/npcs.json')).every((n) => ITENS[n.entrega.item] && ITENS[n.premio.item] && AREAS[n.area]))

    secao('v3 — terminal')
    const ui = R('src/ui/terminal')
    const caixa = ui.caixa([['um texto muito comprido que precisa ser cortado para caber na caixa'], ['curto']]).split('\n')
    teste('caixa do terminal tem todas as linhas com a mesma largura', new Set(caixa.map((l) => l.replace(/\x1b\[\d+m/g, '').length)).size === 1)
}
