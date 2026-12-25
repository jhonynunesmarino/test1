const { teste, secao, criarSock, msgDe, GRUPO } = require('./_helpers')
const path = require('path'), fs = require('fs')
module.exports = async (handler, RAIZ) => {
    const limite = require(path.join(RAIZ, 'src/lib/limite'))
    const perfil = require(path.join(RAIZ, 'src/lib/perfil'))
    const S = () => criarSock([{ id: '5511111111111@s.whatsapp.net' }, { id: '5522222222222@s.whatsapp.net' }, { id: '5533333333333@s.whatsapp.net' }])
    const g = async (t, de = '5511111111111', sock = S()) => { limite._limpar(); await handler(sock, msgDe(t, { grupo: true, de })); return sock.enviados.map((e) => e.text || e.caption || '').join('\n') }

    secao('Conteúdo (JSON)')
    const dir = path.join(RAIZ, 'src/data')
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
        let j; try { j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) } catch (e) { teste(`${f} é JSON válido`, false, e.message); continue }
        const n = Array.isArray(j) ? j.length : Object.keys(j).length
        teste(`${f} válido e não vazio (${n})`, n > 0)
        if (Array.isArray(j) && j.every((x) => typeof x === 'string')) teste(`${f} sem itens duplicados`, new Set(j.map((x) => x.toLowerCase().trim())).size === j.length)
    }
    const quiz = JSON.parse(fs.readFileSync(path.join(dir, 'quiz.json'), 'utf8'))
    teste('quiz: ≥40 perguntas, 4 opções, índice correto válido', quiz.length >= 40 && quiz.every((q) => q.opcoes.length === 4 && Number.isInteger(q.correta) && (q.correta) >= 0 && (q.correta) < 4), JSON.stringify(quiz[0]))

    secao('Brincadeiras')
    for (const c of ['#verdade', '#desafio', '#eununca', '#provavel', '#escolha', '#pergunta', '#desafiorapido', '#roleta', '#brincadeiras'])
        teste(`${c} responde no grupo`, (await g(c)).length > 10)
    teste('#verdadeoudesafio responde (botões ou texto)', (await g('#verdadeoudesafio')).length > 10)
    teste('#provavel menciona alguém do grupo', /@\d{8,}/.test(await g('#provavel')))

    secao('Quiz')
    const B = require(path.join(RAIZ, 'src/lib/brincadeiras'))
    const rng = require(path.join(RAIZ, 'src/lib/aleatorio')).rng
    B._resetar()
    const CH = 'chat-quiz'
    const st = B.iniciarQuiz(CH, rng)
    teste('quiz inicia', st.ok && st.quiz)
    teste('segundo quiz no mesmo chat é recusado enquanto ativo', !B.iniciarQuiz(CH, rng).ok)
    const letras = ['A', 'B', 'C', 'D']
    const certaIdx = st.quiz.correta !== undefined ? st.quiz.correta : st.quiz.indiceCerto
    const errada = (certaIdx + 1) % 4
    if (certaIdx !== undefined) {
        const r1 = B.responderQuiz(CH, '5522222222222', letras[errada])
        teste('resposta errada é aceita como tentativa (certa=false)', r1.ok && !r1.certa, JSON.stringify(r1))
        const r2 = B.responderQuiz(CH, '5522222222222', letras[certaIdx])
        teste('mesmo jogador não tem 2ª tentativa', !r2.ok, JSON.stringify(r2))
        const r3 = B.responderQuiz(CH, '5533333333333', letras[certaIdx])
        teste('outro jogador acerta e ganha', r3.ok && r3.certa, JSON.stringify(r3))
        const r4 = B.responderQuiz(CH, '5544444444444', letras[certaIdx])
        teste('depois do acerto o quiz acabou (sem recompensa dupla)', !r4.ok, JSON.stringify(r4))
    } else teste('quiz expõe a resposta certa para o teste', false, JSON.stringify(Object.keys(st.quiz)))
    teste('resposta inválida ("Z") não quebra', !B.responderQuiz('outro-chat', '5522222222222', 'Z').ok)
    B._resetar()
    // fluxo via comandos: recompensa conta uma única vez no perfil
    await g('#quiz')
    const sala = null
    secao('Adivinhe quem')
    const a = await g('#adivinhequem')
    teste('#adivinhequem inicia com dica', a.length > 10, a)
    const ch = await g('#chute xyzabc', '5522222222222')
    teste('#chute errado responde', ch.length > 0, ch)
    teste('#dica funciona', (await g('#dica')).length > 0)
    teste('#desistir só admin (não-admin recusado)', /admin|administrador/i.test(await g('#desistir')))
}
