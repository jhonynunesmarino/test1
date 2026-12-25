// tests/t_pesquisa.js — pesquisa (sem internet: respostas simuladas)
const { teste, secao, criarSock, msgDe } = require('./_helpers')
const path = require('path'), http = require('http')

module.exports = async (handler, RAIZ) => {
    const L = (m) => require(path.join(RAIZ, 'src/lib/' + m))
    const T = L('pesquisa/tipos'), S = L('pesquisa/seguranca'), F = L('pesquisa/fontes'), P = L('pesquisa'), limite = L('limite')
    const comandos = require(path.join(RAIZ, 'src/commands/utilidades/pesquisa'))
    const base = comandos[0]
    const txt = (s) => s.enviados.map((e) => e.text || e.caption || '').join('\n')
    const ids = (s) => s.enviados.flatMap((e) => (e.buttons || []).flatMap((b) => [b.id, ...(b.sections || []).flatMap((x) => x.rows.map((r) => r.id))])).filter(Boolean)
    const fim = () => Promise.all([...base._tarefas])
    let n = 0
    const novoId = () => String(5544000000000 + ++n)
    const cmd = async (t, de = novoId()) => { limite._limpar(); handler._resetar(); const s = criarSock(); await handler(s, msgDe(t, { de })); await fim(); return s }
    const clique = async (idBotao, de = novoId()) => {
        limite._limpar(); handler._resetar()
        const s = criarSock()
        await handler(s, { key: { remoteJid: de + '@s.whatsapp.net', id: 'P' + Math.random() }, messageTimestamp: Math.floor(Date.now() / 1000), message: { listResponseMessage: { singleSelectReply: { selectedRowId: idBotao } } } })
        await fim()
        return s
    }

    secao('Pesquisa — tipo de conteúdo')
    for (const [frase, tipo, consulta] of [['vídeos de gato engraçado', 'video', 'gato engraçado'], ['me mostra fotos de arara azul', 'imagem', 'arara azul'], ['notícias sobre tecnologia', 'noticia', 'tecnologia'],
        ['quem foi Santos Dumont?', 'info', 'quem foi Santos Dumont?'], ['repositório bot whatsapp', 'codigo', 'bot whatsapp'], ['receita de bolo', 'geral', 'receita de bolo']]) {
        const r = T.interpretar(frase)
        teste(`"${frase}" → ${tipo}`, r.tipo === tipo && r.consulta === consulta, JSON.stringify(r))
    }
    teste('termos adultos são recusados, palavras parecidas não', T.consultaBloqueada('video porno') && !T.consultaBloqueada('pornschen river gorey'))

    secao('Pesquisa — segurança de links')
    const nivel = (u) => S.analisarLink(u).nivel
    teste('bloqueia o que é perigoso', ['javascript:alert(1)', 'file:///etc/passwd', 'data:text/html,x', 'http://192.168.0.1/', 'http://127.0.0.1/', 'http://[::1]/', 'http://2130706433/', 'https://u:s@site.com/', 'http://roteador.local/', 'https://site.com/app.apk', 'https://site.com/x%2Eexe', 'https://www.pornhub.com/a'].every((u) => nivel(u) === 'bloqueado'))
    teste('avisa o que pede cuidado', ['http://site.com/', 'https://bit.ly/abc', 'https://xn--pypal-4ve.com/', 'https://site.com/f.zip', 'https://site.com/d?file=virus.exe'].every((u) => nivel(u) === 'atencao'))
    teste('link comum passa', nivel('https://pt.wikipedia.org/wiki/Brasil') === 'ok')

    const originais = { ...F.rede, dns: S.servicos.dnsFamilia, img: base.baixarImagem }
    const pedidos = []
    const item = (i, extra = '') => `<item><title>Título ${i} &amp; cia</title><link>https://site${i}.com.br/pagina${extra}</link><description><![CDATA[<b>resumo</b> ${i}]]></description></item>`
    try {
        S.servicos.dnsFamilia = async (h) => h.startsWith('site3.')
        F.rede.texto = async (url) => {
            pedidos.push(url)
            if (url.includes('qualquer')) throw new Error('fora do ar')
            if (url.includes('duckduckgo')) return '<a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=' + encodeURIComponent('https://exemplo.org/a') + '&amp;rut=1">Exemplo <b>A</b></a> <a class="result__snippet" href="x">sobre A</a>'
            if (url.includes('bing')) return [1, 2, 3, 4, 5, 6, 7, 8].map((i) => item(i)).join('') + item(9, '.apk')
            if (url.includes('wikipedia')) return JSON.stringify({ query: { pages: { 1: { index: 1, title: 'Brasil', fullurl: 'https://pt.wikipedia.org/wiki/Brasil', extract: 'País.' } } } })
            if (url.includes('openverse')) return JSON.stringify({ results: [{ title: 'Arara', url: 'https://img.exemplo.org/a.jpg', foreign_landing_url: 'https://exemplo.org/arara' }] })
            throw new Error('fora do ar')
        }
        F.rede.ytdlp = async () => JSON.stringify({ entries: [{ id: 'abcdefghijk', title: 'Vídeo legal', duration: 125, channel: 'Canal' }, { id: 'ruim', title: 'x' }] })

        secao('Pesquisa — comandos e botões')
        P._limpar(); base._resetar()
        let s = await cmd('#pesquisar')
        teste('sem termos: mostra como usar, com botões', /PESQUISA/.test(txt(s)) && ids(s).length > 0)
        s = await cmd('#pesquisar brasil')
        teste('junta várias fontes', /Wikip/.test(txt(s)) && /exemplo\.org\/a/.test(txt(s)) && /Título 1 & cia/.test(txt(s)) && !/<b>/.test(txt(s)), txt(s))
        teste('remove link perigoso e bloqueado pelo filtro', !/\.apk|site3\.com/.test(txt(s)) && /2 link\(s\) inseguro/.test(txt(s)), txt(s))
        const prox = ids(s).find((i) => /pesquisar p=2 /.test(i))
        const antes = pedidos.length
        const s2 = await clique(prox)
        teste('botão "Mais" mostra a página 2 usando o cache', /\(2\//.test(txt(s2)) && pedidos.length === antes, txt(s2).slice(0, 150))
        s = await cmd('#pesquisar vídeos de gato')
        const baixar = ids(s).find((i) => /^#video https:\/\/www\.youtube\.com\/watch\?v=abcdefghijk$/.test(i))
        teste('vídeos: link direto, duração e botão de baixar', /2:05/.test(txt(s)) && !!baixar, JSON.stringify(ids(s)))
        teste('fonte fora do ar não derruba a busca', /1 fonte\(s\) sem resposta/.test(txt(s)))
        s = await cmd('#imagens arara')
        const ver = ids(s).find((i) => /imagens ver=1 arara/.test(i))
        base.baixarImagem = async () => ({ buffer: Buffer.from([0xff, 0xd8, 0xff]), mime: 'image/jpeg' })
        const s3 = await clique(ver)
        teste('botão "Ver" envia a imagem', s3.enviados.some((e) => e.image && e.mimetype === 'image/jpeg'), txt(s3))
        s = await cmd('#noticias qualquer coisa')
        teste('todas as fontes fora: explica e oferece tentar de novo', /não responderam/.test(txt(s)) && ids(s).some((i) => /noticias qualquer coisa/.test(i)), txt(s))
        teste('busca adulta é recusada', /Não faço/.test(txt(await cmd('#pesquisar porno'))))
        const u = novoId()
        await cmd('#sites um', u)
        teste('buscas seguidas da mesma pessoa esperam', /espere/.test(txt(await cmd('#sites dois', u))))
        teste('#verificar explica o risco sem abrir', /NÃO ABRA/.test(txt(await cmd('#verificar https://site.com/a.apk'))) && /Nenhum problema/.test(txt(await cmd('#verificar https://pt.wikipedia.org'))))
        for (const c of ['#buscar x1', '#google x2', '#wiki x3', '#codigo x4', '#web x5', '#news x6', '#foto x7', '#youtube x8']) teste(`${c.split(' ')[0]} responde`, txt(await cmd(c)).length > 0)
        teste('menu de pesquisa existe', /PESQUISA/.test(txt(await cmd('#menu pesquisa'))))

        secao('Pesquisa — download de imagem protegido')
        const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0])
        const srv = http.createServer((q, r) => { r.writeHead(200); r.end(q.url === '/ok' ? png : q.url === '/grande' ? Buffer.concat([png, Buffer.alloc(3000)]) : '<html>') })
        await new Promise((r) => srv.listen(0, '127.0.0.1', r))
        const url = 'http://127.0.0.1:' + srv.address().port
        const local = { permitir: (ip) => ip === '127.0.0.1', max: 1000 }
        const falha = (p) => p.then(() => false, () => true)
        teste('aceita imagem de verdade', (await S.baixarImagem(url + '/ok', local)).mime === 'image/png')
        teste('recusa o que não é imagem, o que é grande e a rede interna', await falha(S.baixarImagem(url + '/x', local)) && await falha(S.baixarImagem(url + '/grande', local)) && await falha(S.baixarImagem(url + '/ok')))
        srv.close()
    } finally {
        F.rede.texto = originais.texto; F.rede.ytdlp = originais.ytdlp; S.servicos.dnsFamilia = originais.dns; base.baixarImagem = originais.img
        P._limpar(); base._resetar()
    }
}
