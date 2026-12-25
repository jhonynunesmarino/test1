// tests/t_play.js — #play e #figsom (sem internet: busca e download são falsos)
// Rodar: node tests/run.js t_play
const { teste, secao, criarSock, msgDe } = require('./_helpers')
const path = require('path')

module.exports = async (handler, RAIZ) => {
    const M = require(path.join(RAIZ, 'src/lib/musica/play'))
    const [play] = require(path.join(RAIZ, 'src/commands/utilidades/play'))
    const limite = require(path.join(RAIZ, 'src/lib/limite'))
    const txt = (s) => s.enviados.map((e) => e.text || e.caption || '').join('\n')
    const cmd = async (t, de) => { limite._limpar(); handler._resetar(); const s = criarSock(); await handler(s, msgDe(t, { de })); return s }
    const fim = () => Promise.all([...play._tarefas])

    secao('Play — formatação e segurança')
    teste('duração formatada', M.formatarDuracao(185) === '3:05' && M.formatarDuracao(3725) === '1:02:05' && M.formatarDuracao(0) === '--:--')
    teste('visualizações formatadas', M.formatarNumero(3400000) === '3,4 mi' && M.formatarNumero(1200) === '1,2 mil' && M.formatarNumero(87) === '87')
    teste('id do vídeo é validado', M.ID_VALIDO.test('dQw4w9WgXcQ') && !M.ID_VALIDO.test('x; rm -rf /') && !M.ID_VALIDO.test('--exec=ls'))
    let erro = null
    await M.baixarAudio('--exec=ls').catch((e) => { erro = e })
    teste('id estranho é recusado antes de baixar', erro instanceof M.ErroMusica, String(erro))

    secao('Play — comando #play')
    const achados = [
        { id: 'aaaaaaaaaaa', titulo: 'Música A', canal: 'Canal A', duracao: 185, views: 3400000 },
        { id: 'bbbbbbbbbbb', titulo: 'Música B', canal: 'Canal B', duracao: 200, views: 10 },
        { id: 'ccccccccccc', titulo: 'Música C', canal: 'Canal C', duracao: 210, views: 0 }
    ]
    const orig = { b: play.buscador, a: play.baixadorAudio, v: play.baixadorVideo }
    const pedidos = []; let limpou = 0
    try {
        play._resetar(); play.buscador = async (c) => { pedidos.push(c); return achados }
        play.baixadorAudio = async (id) => { pedidos.push('audio:' + id); return { arquivo: '/tmp/x.m4a', titulo: 'Música A', limpar: () => limpou++ } }
        play.baixadorVideo = async (url) => { pedidos.push('video:' + url); return { arquivo: '/tmp/x.mp4', limpar: () => limpou++ } }

        teste('sem nome: explica como usar', /Use: \*#play/.test(txt(await cmd('#play', '5566100000001'))) && pedidos.length === 0)
        const s = await cmd('#play evidencias', '5566100000002')
        const card = s.enviados.find((e) => e.image)
        teste('mostra o cartão com capa, título, canal e duração', !!card && /ytimg\.com\/vi\/aaaaaaaaaaa/.test(card.image.url) && /Música A/.test(card.caption) && /Canal A/.test(card.caption) && /3:05/.test(card.caption) && /3,4 mi/.test(card.caption), JSON.stringify(card)?.slice(0, 200))
        const ids = JSON.stringify(card?.buttons || [])
        teste('botões de áudio, vídeo e lista de outros resultados', /playaudio aaaaaaaaaaa/.test(ids) && /playvideo aaaaaaaaaaa/.test(ids) && /playaudio bbbbbbbbbbb/.test(ids) && /playaudio ccccccccccc/.test(ids), ids.slice(0, 300))

        let r = await cmd('#playaudio aaaaaaaaaaa', '5566100000003'); await fim()
        teste('botão de áudio envia o áudio e apaga o temporário', r.enviados.some((e) => e.audio?.url && e.mimetype === 'audio/mp4') && limpou === 1 && pedidos.includes('audio:aaaaaaaaaaa'), txt(r))
        r = await cmd('#playvideo bbbbbbbbbbb', '5566100000004'); await fim()
        teste('botão de vídeo envia o vídeo', r.enviados.some((e) => e.video?.url) && pedidos.includes('video:https://www.youtube.com/watch?v=bbbbbbbbbbb'), txt(r))
        teste('id inválido não baixa nada', /Use \*#play/.test(txt(await cmd('#playaudio abc; ls', '5566100000005'))) && !pedidos.includes('audio:abc'))
        teste('segundo pedido logo em seguida espera', /Espere \d+s/.test(txt(await cmd('#playaudio bbbbbbbbbbb', '5566100000003'))))
        teste('atalhos #tocar e #playa funcionam', /Procurando/.test(txt(await cmd('#tocar teste', '5566100000006'))) && (await cmd('#playa ccccccccccc', '5566100000007'), await fim(), pedidos.includes('audio:ccccccccccc')))
    } finally { play.buscador = orig.b; play.baixadorAudio = orig.a; play.baixadorVideo = orig.v }

    secao('Figurinha com som — #figsom')
    teste('sem vídeo: explica como usar', /Responda a um \*vídeo/.test(txt(await cmd('#figsom', '5566100000010'))))
    const { proto } = require('@itsliaaa/baileys')
    const bytes = proto.Message.encode({ audioStickerMessage: { message: { stickerMessage: { isAnimated: true, audioMessage: { seconds: 3 } } } } }).finish()
    teste('o Baileys do bot codifica o campo 134 (sound sticker)', bytes.length > 4 && (bytes[0] >> 3) === 130 % 128 || bytes[0] === 0xb2, Buffer.from(bytes).toString('hex'))
}
