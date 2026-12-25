const { teste, secao, criarSock, msgDe } = require('./_helpers')
const path = require('path')
module.exports = async (handler, RAIZ) => {
    const D = require(path.join(RAIZ, 'src/lib/dados'))
    const A = require(path.join(RAIZ, 'src/lib/aleatorio'))
    const limite = require(path.join(RAIZ, 'src/lib/limite'))
    const rodar = async (t, o) => { limite._limpar(); const s = criarSock(); await handler(s, msgDe(t, o)); return s.enviados.map((e) => e.text || '').join('\n') }

    secao('Dados — regras')
    const ok = (t) => D.interpretar(t)
    teste('2d6+3 interpretado', ok('2d6+3') && ok('2d6+3').qtd === 2 && ok('2d6+3').lados === 6)
    teste('d20 = 1 dado', ok('d20') && ok('d20').qtd === 1)
    teste('modificadores múltiplos 1d8+2-1', (() => { const r = ok('1d8+2-1'); return r && (r.mod === 1 || r.modificador === 1) })(), JSON.stringify(ok('1d8+2-1')))
    for (const ruim of ['100001d6', '0d6', '1d1', '1d0', '1d' + '9'.repeat(102), 'abc', '', '2d', 'd', '1d6;rm', '-1d6'])
        teste(`rejeita "${ruim}"`, !ok(ruim) || ok(ruim).erro, JSON.stringify(ok(ruim)))
    teste('números que antes eram recusados agora valem', ['21d6', '1d1001', '1 d 10000', '100 de 10000000000', '1d6+99999', '100000d6'].every((x) => ok(x).ok))
    {
        const g = D.rolar(ok('3d' + '9'.repeat(100)))
        teste('dado gigante: faces dentro do limite e soma exata', g.resultados.every((x) => BigInt(x) >= 1n && BigInt(x) <= BigInt('9'.repeat(100))) && BigInt(g.soma) === g.resultados.reduce((a, b) => a + BigInt(b), 0n))
        const muitos = D.formatar('x', D.rolar(ok('100000d6')))
        teste('muitos dados viram resumo curto', muitos.length < 400 && /resumo/.test(muitos) && /Maior: 6/.test(muitos), muitos)
    }
    // distribuição
    const cont = Array(7).fill(0)
    for (let i = 0; i < 6000; i++) cont[A.rng.int(1, 6)]++
    teste('rng nunca sai de 1..6 e cobre todas as faces', cont[0] === 0 && cont.slice(1).every((c) => c > 700 && c < 1300), cont.join(','))
    const det1 = A.rngDeterministico(42), det2 = A.rngDeterministico(42)
    teste('rng determinístico repete com mesma semente', [1, 2, 3, 4, 5].every(() => det1.int(1, 100) === det2.int(1, 100)))
    const m = D.moeda ? D.moeda() : null
    teste('moeda devolve cara ou coroa', !!m)

    secao('Dados — comandos')
    let r = await rodar('#d20')
    teste('#d20 mostra quem rolou, dados e resultado', /Teste/.test(r) && /1d20/.test(r) && /Dados/.test(r) && /Resultado final/.test(r), r)
    r = await rodar('#rolar 3d8+2')
    teste('#rolar 3d8+2 mostra 3 dados, modificador e total', (r.match(/\[\d+\]/g) || []).length === 3 && /\+2/.test(r) && /Soma/.test(r), r)
    const total = Number((r.match(/Resultado final: \*(-?\d+)\*/) || [])[1]), faces = (r.match(/\[(\d+)\]/g) || []).map((x) => Number(x.slice(1, -1)))
    teste('total confere com a soma dos dados + modificador', total === faces.reduce((a, b) => a + b, 0) + 2, r)
    teste('faces dentro do limite 1..8', faces.every((f) => f >= 1 && f <= 8))
    for (const c of ['#d4', '#d6', '#d8', '#d10', '#d12', '#d100', '#dado'])
        teste(`${c} responde`, /Resultado final|🎲/.test(await rodar(c)))
    teste('#rolar 1 d 10000 e 100 de 10000000000 funcionam', /1d10000/.test(await rodar('#rolar 1 d 10000')) && /100d10000000000/.test(await rodar('#rolar 100 de 10000000000')))
    teste('#rolar além do teto é recusado com aviso', /travaria/.test(await rodar('#rolar 999999999d6')))
    teste('#rolar sem argumento mostra ajuda', /Informe a rolagem/.test(await rodar('#rolar')))
    teste('#moeda responde', /cara|coroa/i.test(await rodar('#moeda')))
    teste('#dados ajuda responde', /d20|dados/i.test(await rodar('#dados ajuda')))
    r = await rodar('#sorteio pizza, sushi, hambúrguer')
    teste('#sorteio escolhe uma das opções', /pizza|sushi|hamb/i.test(r), r)
    teste('#sorteio com 1 opção é recusado', !/🎉.*pizza/i.test(await rodar('#sorteio pizza')) )
    { limite._limpar(); const sk = criarSock([{ id: '5511999999999@s.whatsapp.net' }, { id: '5522888888888@s.whatsapp.net' }]); await handler(sk, msgDe('#sorteio', { grupo: true }))
      teste('#sorteio sem opções sorteia participante do grupo', /@55(11999999999|22888888888)/.test(sk.enviados.map((e) => e.text || '').join('\n')), sk.enviados.map((e) => e.text).join('|')) }
    // throttle
    const s = criarSock(); limite._limpar()
    await handler(s, msgDe('#d20')); await handler(s, msgDe('#d20'))
    teste('anti-flood: segunda rolagem imediata não vira 2 respostas de dado', s.enviados.filter((e) => /Resultado final/.test(e.text || '')).length === 1)
    // resultado não manipulável por args
    r = await rodar('#d20 +5 resultado=20')
    teste('argumentos extras não forçam resultado', !/Resultado final: \*(2[6-9]|[3-9]\d)\*/.test(r), r)
}
