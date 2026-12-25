// Novidades: pesquisa melhorada, ferramentas, diversão e grupo (sem internet)
const path = require('path')
const { teste, secao, criarSock, msgDe, admins } = require('./_helpers')
// grupo próprio: o handler guarda os participantes em cache por 5 s
const GRUPO = '120363555000000000@g.us'
const ADM = '5533999999999'

module.exports = async (handler, RAIZ) => {
    const req = (m) => require(path.join(RAIZ, m))
    const C = req('src/lib/pesquisa/consulta'), F = req('src/lib/pesquisa/fontes'), P = req('src/lib/pesquisa')
    const FE = req('src/lib/ferramentas'), S = req('src/lib/social-grupo'), seg = req('src/lib/pesquisa/seguranca')
    const pesquisa = req('src/commands/utilidades/pesquisa')[0], limite = req('src/lib/limite')
    let n = 0
    const novo = () => String(5533000000000 + ++n)
    const cmd = async (t, { de = novo(), grupo = false, mencoes = [] } = {}) => {
        limite._limpar(); handler._resetar()
        const s = criarSock(admins(ADM))
        const m = msgDe(t, { de, grupo, mencoes })
        if (grupo) m.key.remoteJid = GRUPO
        await handler(s, m)
        await Promise.all([...pesquisa._tarefas])
        return s.enviados
    }
    const txt = (e) => e.map((x) => x.text || x.caption || '').join('\n')

    secao('Novidades — calculadora e consulta')
    for (const [e, v] of [['2+2*3', 8], ['(10+5)*3', 45], ['quanto é 25% de 80?', 20], ['2^10', 1024], ['7 x 8', 56], ['1.000 + 1,5', 1001.5], ['-2^2', -4]]) teste(`calcula ${e}`, C.calcular(e) === v, String(C.calcular(e)))
    for (const e of ['2024', 'process.exit()', '1/0', 'receita 2 bolos', '((((', '24/', '9'.repeat(200) + '+1']) teste(`não calcula ${e.slice(0, 20)}`, C.calcular(e) === null)
    teste('termos da pergunta', C.termosChave('quem foi Santos Dumont?') === 'Santos Dumont' && C.termosChave('o que é um buraco negro') === 'buraco negro' && C.termosChave('receita de bolo') === 'receita de bolo')
    teste('#pesquisar com conta responde na hora', /= \*42\*/.test(txt(await cmd('#pesquisar 6*7'))))
    teste('limpa rastreadores do link', C.limparUrl('https://a.com/x?utm_source=1&id=2') === 'https://a.com/x?id=2')

    const originais = { ...F.rede, dns: seg.servicos.dnsFamilia }
    try {
        seg.servicos.dnsFamilia = async () => false
        F.rede.ytdlp = async () => { throw new Error('sem yt-dlp') }
        F.rede.texto = async (url) => {
            if (url.includes('wikipedia')) return JSON.stringify({ query: { pages: { 1: { index: 1, title: 'Santos Dumont', fullurl: 'https://pt.wikipedia.org/wiki/SD', extract: 'Inventor brasileiro.' } } } })
            if (url.includes('duckduckgo') && url.includes('youtube')) return '<a class="result__a" href="https://www.youtube.com/watch?v=abcdefghijk">Aula</a>'
            if (url.includes('duckduckgo')) return '<a class="result__a" href="https://x.org/1">Nada a ver</a> <a class="result__a" href="https://x.org/2?utm_medium=a">Santos Dumont e o avião</a>'
            if (url.includes('open-meteo.com/v1/search')) return JSON.stringify({ results: [{ name: 'Maringá', latitude: -23.4, longitude: -51.9, country: 'Brasil' }] })
            if (url.includes('api.open-meteo')) return JSON.stringify({ current: { temperature_2m: 25, apparent_temperature: 26, relative_humidity_2m: 60, weather_code: 0, wind_speed_10m: 8 }, daily: { time: ['a', 'b', 'c'], weather_code: [0, 3, 61], temperature_2m_max: [30, 31, 25], temperature_2m_min: [18, 19, 17], precipitation_probability_max: [0, 10, 90] } })
            if (url.includes('awesomeapi')) return JSON.stringify({ USDBRL: { bid: '5.10', pctChange: '-0.5' } })
            if (url.includes('viacep')) return JSON.stringify({ cep: '87013-000', logradouro: 'Av. Brasil', localidade: 'Maringá', uf: 'PR' })
            if (url.includes('mymemory')) return JSON.stringify({ responseStatus: 200, responseData: { translatedText: 'good morning' } })
            throw new Error('fora do ar')
        }
        P._limpar(); pesquisa._resetar()
        secao('Novidades — respostas da pesquisa')
        let t = txt(await cmd('#pesquisar quem foi Santos Dumont?'))
        teste('mostra resposta rápida no topo', /Resposta rápida\*\nInventor brasileiro/.test(t), t)
        teste('o que tem a ver vem antes', t.indexOf('e o avião') < t.indexOf('Nada a ver'), t)
        t = txt(await cmd('#videos aula'))
        teste('vídeos usam plano B sem yt-dlp', /youtube\.com\/watch\?v=abcdefghijk/.test(t), t)
        t = txt(await cmd('#resumo Santos Dumont'))
        teste('#resumo traz o artigo', /Santos Dumont\*\n\nInventor/.test(t), t)

        secao('Novidades — ferramentas')
        teste('#clima', /Maringá[\s\S]*25°C[\s\S]*chuva 90%/.test(txt(await cmd('#clima Maringá'))))
        teste('#cotacao', /Dólar: \*R\$ 5,10\*/.test(txt(await cmd('#cotacao'))))
        const cep = txt(await cmd('#cep 87013-000'))
        teste('#cep', /Av\. Brasil/.test(cep) && !/undefined|false/.test(cep), cep)
        teste('#traduzir', /good morning/.test(txt(await cmd('#traduzir en bom dia'))))
        F.rede.texto = async () => { throw new Error('fora') }
        teste('serviço fora do ar avisa', /não respondeu/.test(txt(await cmd('#clima x'))))
        teste('#converter', /\*6,21371192 mi\*/.test(txt(await cmd('#converter 10 km para mi'))) && /212 f/.test(txt(await cmd('#converter 100 c f'))))
        teste('#converter recusa unidades misturadas', FE.converter(1, 'kg', 'km') === null && FE.converter(1, '__proto__', 'constructor') === null)
        teste('#senha não aparece no grupo', !/```/.test(txt(await cmd('#senha', { grupo: true }))) && /```.{16}```/.test(txt(await cmd('#senha 16'))))
    } finally {
        F.rede.texto = originais.texto; F.rede.ytdlp = originais.ytdlp; seg.servicos.dnsFamilia = originais.dns
        P._limpar(); pesquisa._resetar()
    }

    secao('Novidades — diversão')
    for (const c of ['#bola vai chover?', '#chance de ganhar', '#nota pizza', '#piada', '#curiosidade', '#elogio', '#frase', '#sorte', '#ship Ana e Beto', '#9', '#menu ferramentas']) teste(`${c} responde`, txt(await cmd(c, { grupo: true })).length > 5)

    secao('Novidades — grupo')
    const adm = ADM, comum = novo()
    await cmd('#regras definir Sem spam\nRespeite todos', { de: comum, grupo: true })
    teste('membro comum não define regras', S.grupo(GRUPO).regras === '')
    await cmd('#regras definir Sem spam\nRespeite todos', { de: adm, grupo: true })
    teste('admin define regras com linhas', S.grupo(GRUPO).regras === 'Sem spam\nRespeite todos', S.grupo(GRUPO).regras)
    await cmd('#boasvindas on', { de: adm, grupo: true })
    const s = criarSock()
    await S.aoEntrar(s, { id: GRUPO, action: 'add', participants: [{ id: '5511888888888@s.whatsapp.net' }] })
    teste('boas-vindas marca quem entrou', /@5511888888888/.test(txt(s.enviados)) && /Sem spam/.test(txt(s.enviados)) && s.enviados[0].mentions.length === 1, txt(s.enviados))
    const poll = await cmd('#enquete Hoje? | Sim | Não', { grupo: true })
    teste('#enquete cria votação', poll[0]?.poll?.values.length === 2)
    teste('#todos só para admin', /administradores/.test(txt(await cmd('#todos oi', { grupo: true }))))
    const todos = await cmd('#todos oi', { de: adm, grupo: true })
    teste('#todos marca o grupo', todos[0]?.mentions?.length === 1 && /@5533999999999/.test(todos[0].text))
    await cmd('#aniversario 24/12', { de: comum, grupo: true })
    teste('data inválida não é salva', !S.lerDia('31/02') && S.grupo(GRUPO).aniversarios[comum].d === 24)
    const natal = Date.parse('2026-12-24T12:00:00-03:00')
    teste('parabéns uma vez no dia', S.varrer(natal).some(([, m]) => /Parabéns/.test(m)) && !S.varrer(natal + 60000).some(([, m]) => /Parabéns/.test(m)))
    const u = novo()
    await cmd('#lembrete 10m beber água', { de: u })
    teste('lembrete sai só na hora', !S.varrer(Date.now()).some(([, m]) => /beber/.test(m)) && S.varrer(Date.now() + 11 * 60000).some(([, m]) => /beber água/.test(m)))
    await cmd('#boasvindas off', { de: adm, grupo: true })
}
