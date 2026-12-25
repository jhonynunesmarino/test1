// tests/t_video.js — #video (sem internet: o download é falso)
const { teste, secao, criarSock, msgDe } = require('./_helpers')
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http')

module.exports = async (handler, RAIZ) => {
    const R = require(path.join(RAIZ, 'src/lib/video/rede'))
    const V = require(path.join(RAIZ, 'src/lib/video/baixar'))
    const comando = require(path.join(RAIZ, 'src/commands/utilidades/video'))
    const limite = require(path.join(RAIZ, 'src/lib/limite'))
    const txt = (s) => s.enviados.map((e) => e.text || e.caption || '').join('\n')
    const cmd = async (t, de) => { limite._limpar(); handler._resetar(); const s = criarSock(); await handler(s, msgDe(t, { de })); return s }
    const fim = () => Promise.all([...comando._tarefas])

    secao('Vídeo — links e segurança')
    teste('extrai o link do texto', V.extrairLink('olha https://youtu.be/abc?t=1, muito bom') === 'https://youtu.be/abc?t=1')
    teste('recusa outros protocolos e link com senha', !V.extrairLink('file:///etc/passwd') && !V.extrairLink('ftp://x.com/a') && !V.extrairLink('http://u:s@x.com/a'))
    teste('endereços internos são bloqueados', ['127.0.0.1', '10.0.0.5', '192.168.0.1', '172.20.1.1', '169.254.1.1', '::1', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1'].every((ip) => !R.ipPublico(ip)))
    teste('endereços públicos passam', ['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111'].every((ip) => R.ipPublico(ip)))
    {
        const proxy = await R.criarProxy()
        const status = await new Promise((resolve) => {
            const p = new URL(proxy.url)
            http.get({ host: p.hostname, port: p.port, path: 'http://127.0.0.1/segredo' }, (r) => { r.resume(); resolve(r.statusCode) }).on('error', () => resolve(0))
        })
        proxy.fechar()
        teste('o proxy recusa pedido para a própria máquina', status === 403, String(status))
        let erro = null
        await V.baixarVideo('http://192.168.0.1/a.mp4').catch((e) => { erro = e })
        teste('link para a rede local é recusado antes de baixar', erro instanceof V.ErroVideo, String(erro))
    }

    teste('erro 404 não é confundido com vídeo privado', /não encontrado/.test(V.traduzirErro('ERROR: [generic] Unable to download webpage: HTTP Error 404: Not Found')))
    teste('redirecionamento bloqueado avisa que o acesso foi recusado', /recusou/.test(V.traduzirErro('Unable to download webpage: HTTP Error 403: Forbidden')))

    secao('Vídeo — comando #video')
    const original = comando.baixador
    const fotosOriginal = comando.fotos
    comando.fotos = async () => ({ fotos: [] })
    let pedidos = [], limpou = 0
    const falso = async (url) => { pedidos.push(url); return { arquivo: path.join(os.tmpdir(), 'falso.mp4'), limpar: () => limpou++ } }
    try {
        comando._resetar(); comando.baixador = falso
        secao('Link — fotos')
        const foto = { buffer: Buffer.from([0xff, 0xd8, 0xff]), mime: 'image/jpeg' }
        comando.baixador = async () => { throw new V.ErroVideo('Não encontrei um vídeo nesse link.') }
        comando.fotos = async () => ({ fotos: [foto, foto], soCapa: false })
        let f = await cmd('#link https://instagram.com/p/abc', '5566000000101'); await fim()
        teste('postagem sem vídeo envia as fotos', f.enviados.filter((e) => e.image).length === 2 && !/❌/.test(txt(f)), txt(f))
        comando.fotos = async () => ({ fotos: [foto], soCapa: true })
        f = await cmd('#link https://instagram.com/reel/abc', '5566000000102'); await fim()
        teste('capa de vídeo é avisada como capa', /só a \*capa\*/.test(txt(f)), txt(f))
        comando.fotos = async () => ({ fotos: [] })
        f = await cmd('#link https://instagram.com/p/x', '5566000000103'); await fim()
        teste('sem vídeo e sem foto explica', /Não encontrei um vídeo/.test(txt(f)) && /não achei foto/.test(txt(f)), txt(f))
        const Fo = require(path.join(RAIZ, 'src/lib/video/foto'))
        const reais = { ...Fo.servicos }
        try {
            Fo.servicos.info = async () => { throw new Error('sem yt-dlp') }
            Fo.servicos.pagina = async () => '<meta content="https://cdn.exemplo.com/a.jpg?x=1&amp;y=2" property="og:image">'
            let pedida = ''
            Fo.servicos.imagem = async (u) => { pedida = u; return foto }
            const r = await Fo.baixarFotos('https://instagram.com/p/abc')
            teste('usa a imagem de prévia da página', r.fotos.length === 1 && !r.soCapa && pedida === 'https://cdn.exemplo.com/a.jpg?x=1&y=2', pedida)
            Fo.servicos.info = async () => ({ entries: [{ thumbnail: 'https://c.com/1.jpg' }, { thumbnail: 'https://c.com/2.jpg' }] })
            teste('pega várias fotos quando o yt-dlp entrega', (await Fo.baixarFotos('https://instagram.com/p/abc')).fotos.length === 2)
            Fo.servicos.info = async () => null
            Fo.servicos.pagina = async () => '<meta property="og:image" content="https://static.x.com/rsrc.php/logo.png">'
            teste('logotipo de tela de login não conta como foto', (await Fo.baixarFotos('https://instagram.com/p/abc')).fotos.length === 0)
        } finally { Object.assign(Fo.servicos, reais) }
        comando._resetar(); comando.baixador = falso; comando.fotos = async () => ({ fotos: [] })
        teste('sem link: explica como usar', /Use: \*#video/.test(txt(await cmd('#video', '5566000000001'))) && pedidos.length === 0)
        let s = await cmd('#video https://exemplo.com/v/1', '5566000000002'); await fim()
        teste('envia o vídeo e apaga o temporário', s.enviados.some((e) => e.video?.url && e.mimetype === 'video/mp4') && limpou === 1, txt(s))
        teste('segundo pedido logo em seguida espera', /Espere \d+s/.test(txt(await cmd('#video https://exemplo.com/v/2', '5566000000002'))) && pedidos.length === 1)
        for (const [i, nome] of ['#link', '#vídeo', '#baixar'].entries()) { await cmd(`${nome} https://exemplo.com/a/${i}`, '556600000001' + i); await fim() }
        teste('atalhos #link, #vídeo e #baixar funcionam', pedidos.length === 4, String(pedidos.length))
        limite._limpar(); handler._resetar(); s = criarSock()
        const m = msgDe('#video', { de: '5566000000020' })
        m.message = { extendedTextMessage: { text: '#video', contextInfo: { quotedMessage: { conversation: 'veja https://exemplo.com/r' } } } }
        await handler(s, m); await fim()
        teste('responder uma mensagem com link usa o link dela', pedidos.at(-1) === 'https://exemplo.com/r', String(pedidos.at(-1)))

        const travas = []
        comando.baixador = () => new Promise((resolve) => travas.push(resolve))
        await cmd('#video https://exemplo.com/1', '5566000000030')
        await cmd('#video https://exemplo.com/2', '5566000000031')
        teste('no máximo 2 downloads ao mesmo tempo', /ocupado/.test(txt(await cmd('#video https://exemplo.com/3', '5566000000032'))) && travas.length === 2)
        teste('enquanto baixa, o bot continua respondendo', txt(await cmd('#ping', '5566000000030')).length > 0)
        travas.forEach((r) => r({ arquivo: 'x.mp4', limpar() {} })); await fim()

        comando._resetar()
        comando.baixador = async () => { throw new V.ErroVideo('Vídeo não encontrado ou removido.') }
        s = await cmd('#video https://exemplo.com/404', '5566000000040'); await fim()
        teste('erro vira mensagem clara', /não encontrado/.test(txt(s)), txt(s))
    } finally { comando.baixador = original; comando.fotos = fotosOriginal; comando._resetar() }
}
