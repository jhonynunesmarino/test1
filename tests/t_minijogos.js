const { teste, secao, criarSock, msgDe, GRUPO } = require('./_helpers')
const path = require('path')
module.exports = async (handler, RAIZ) => {
    const limite = require(path.join(RAIZ, 'src/lib/limite'))
    const motor = require(path.join(RAIZ, 'src/lib/minijogos/motor'))
    const perfil = require(path.join(RAIZ, 'src/lib/perfil'))
    const A = '5511111111111', B = '5522222222222', C = '5533333333333', D = '5544444444444'
    const parts = [A, B, C, D].map((n) => ({ id: n + '@s.whatsapp.net' }))
    const g = async (t, de = A) => { limite._limpar(); const s = criarSock(parts); await handler(s, msgDe(t, { grupo: true, de })); return s.enviados.map((e) => e.text || e.caption || '').join('\n') }
    const salaAtual = () => motor.obter(GRUPO)
    const limpar = () => motor._resetar()

    secao('Minijogos — salas e multiplayer')
    limpar()
    let r = await g('#forca')
    teste('abrir sala cria a sala com o dono', salaAtual() && salaAtual().dono === A && salaAtual().jogo === 'forca', r)
    r = await g('#adivinha', B)
    teste('outro jogo no mesmo grupo é recusado', /Já tem uma partida/.test(r))
    r = await g('#forca entrar', B)
    teste('B entra', salaAtual().jogadores.includes(B), r)
    r = await g('#forca entrar', B)
    teste('B não entra duas vezes', salaAtual().jogadores.filter((x) => x === B).length === 1)
    r = await g('#forca iniciar', B)
    teste('só o dono inicia', salaAtual().estado === 'aberta' && /❌/.test(r), r)
    r = await g('#forca sair', B)
    teste('B sai da sala', !salaAtual().jogadores.includes(B))
    await g('#forca entrar', B)
    r = await g('#forca iniciar', A)
    teste('dono inicia', salaAtual().estado === 'em_andamento' && /FORCA COMEÇOU/.test(r), r)
    r = await g('#forca entrar', C)
    teste('ninguém entra depois de iniciar', !salaAtual().jogadores.includes(C) && /❌/.test(r), r)
    // intruso não interfere
    const antes = JSON.stringify(salaAtual().estadoJogo)
    await g('a', C); await g('#forca z', C)
    teste('não-participante não altera a partida', JSON.stringify(salaAtual().estadoJogo) === antes)
    // controle de turno
    const vez = salaAtual().jogadores[salaAtual().estadoJogo.turno]
    const fora = salaAtual().jogadores.find((x) => x !== vez)
    const antes2 = JSON.stringify(salaAtual().estadoJogo)
    await g('e', fora)
    teste('jogada fora da vez é ignorada', JSON.stringify(salaAtual().estadoJogo) === antes2)
    r = await g('#forca fechar', C)
    teste('estranho não fecha a sala', !!salaAtual() && /⚠️/.test(r), r)
    await g('#forca fechar', B)
    teste('participante fecha a sala', !salaAtual())

    secao('Minijogos — inatividade')
    await g('#ligue4'); teste('sala aberta', !!salaAtual())
    salaAtual().atualizadoEm = Date.now() - 11 * 60 * 1000
    teste('sala inativa expira', salaAtual() === null)
    await g('#ligue4'); await g('#ligue4 iniciar')
    teste('partida em andamento (solo vs bot)', salaAtual() && salaAtual().estado === 'em_andamento')
    salaAtual().atualizadoEm = Date.now() - 11 * 60 * 1000
    const expiradas = motor.varrer ? motor.varrer(Date.now()) : []
    teste('varredura encerra partida parada', !salaAtual())
    limpar()

    secao('Minijogos — Forca (solo)')
    await g('#forca'); await g('#forca iniciar')
    const e = salaAtual().estadoJogo, palavra = e.palavra
    const letras = [...new Set(palavra.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, ''))]
    r = ''
    for (const l of letras) r += await g(l)
    teste('acertando todas as letras a partida termina e a sala fecha', !salaAtual(), r.slice(-200))
    teste('vitória registrada no ranking do perfil', (perfil.obter(A).jogos.forca || {}).v >= 1, JSON.stringify(perfil.obter(A).jogos))

    secao('Minijogos — Adivinha o número')
    limpar()
    await g('#adivinha'); await g('#adivinha iniciar')
    const seg = salaAtual().estadoJogo.segredo
    r = await g(String(seg === 1 ? 2 : 1))
    teste('chute errado dá dica', /Maior|Menor/.test(r), r)
    r = await g('999')
    teste('chute fora de 1..100 não conta como acerto', salaAtual() && !/acertou/.test(r), r)
    r = await g(String(seg))
    teste('acerto encerra e fecha sala', /acertou/.test(r) && !salaAtual(), r)
    teste('vitória no adivinha registrada', (perfil.obter(A).jogos.adivinha || {}).v >= 1, JSON.stringify(perfil.obter(A).jogos))
    limpar()
    await g('#adivinha'); await g('#adivinha iniciar')
    const sg = salaAtual().estadoJogo.segredo
    let fim = ''
    for (let n = 1, k = 0; k < 30 && salaAtual(); n++, k++) { if (n === sg) continue; fim = await g(String(n)) }
    teste('esgotar as tentativas encerra a partida (derrota)', !salaAtual() && /tentativas|número era/i.test(fim), fim)

    secao('Minijogos — Ligue 4, 21, Batalha naval, PPT')
    limpar()
    await g('#ligue4'); await g('#ligue4 iniciar')
    r = await g('4')
    teste('Ligue 4: jogada válida gera tabuleiro', /[🔴🟡⚪⚫🔵]/u.test(r) || r.length > 20, r)
    r = await g('99')
    teste('Ligue 4: coluna inválida não derruba', true)
    limpar()
    await g('#21'); r = await g('#21 iniciar')
    teste('21: iniciar mostra mão', r.length > 20, r)
    r = await g('#pedir'); teste('21: #pedir funciona', r.length > 5, r)
    r = await g('#parar'); teste('21: #parar funciona', r.length > 5, r)
    limpar()
    await g('#batalha'); r = await g('#batalha iniciar')
    teste('Batalha naval inicia', salaAtual() && salaAtual().estado === 'em_andamento', r)
    limpar()
    r = await g('#ppt pedra')
    teste('PPT contra o bot responde com resultado', /pedra|papel|tesoura|✊|✋|✌/i.test(r) && /empat|ganhou|perdeu|venceu|vitória|derrota|Eu/i.test(r), r)
    r = await g('#ppt zerar'); teste('PPT zerar placar', r.length > 0)
    r = await g('#ppt xyz'); teste('PPT jogada inválida não quebra', r.length > 0)

    secao('Minijogos — duelo PPT')
    r = await g(`#ppt @${B}`)
    teste('duelo PPT sem menção válida é tratado', r.length > 0, r)
    {
        const s = criarSock(parts); limite._limpar()
        await handler(s, msgDe(`#ppt @${B}`, { grupo: true, de: A, mencoes: [B] }))
        teste('duelo PPT é aberto com menção', /duelo|desafi/i.test(s.enviados.map((x) => x.text || '').join('\n')), s.enviados.map((x) => x.text).join('|'))
        // auto-duelo
        const s2 = criarSock(parts); limite._limpar()
        await handler(s2, msgDe(`#ppt @${A}`, { grupo: true, de: A, mencoes: [A] }))
        teste('não dá para duelar consigo mesmo', /você mesmo|si mesmo|outra pessoa|não/i.test(s2.enviados.map((x) => x.text || '').join('\n')), s2.enviados.map((x) => x.text).join('|'))
    }

    secao('Ranking de minijogos')
    r = await g('#rankjogos')
    teste('#rankjogos lista jogadores', r.length > 10 && /5511111111111|@|Teste|1\./.test(r), r)
    limpar()
}
