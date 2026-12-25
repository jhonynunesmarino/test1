// Parte 5: figurinhas (conversão real com ffmpeg; download e envio simulados).
const path = require('path'), fs = require('fs')
const { execFileSync } = require('child_process')

module.exports = async (handler, RAIZ, { tmp }) => {
    const { teste, secao, criarSock, msgDe } = require('./_helpers')
    const req = (m) => require(path.join(RAIZ, m))
    const M = req('src/lib/midia'), limite = req('src/lib/limite')
    const dir = fs.mkdtempSync(path.join(tmp, 'midia-'))
    const gerar = (nome, args) => { execFileSync('ffmpeg', ['-v', 'error', '-y', ...args, path.join(dir, nome)]); return fs.readFileSync(path.join(dir, nome)) }

    let atual
    const original = M.fluxo
    M.fluxo = async () => (async function* () { yield atual })()
    const enviar = async (texto, tipo, extra = {}) => {
        limite._limpar(); handler._resetar()
        const s = criarSock()
        s.user = { id: '5500000000000@s.whatsapp.net' }
        s.waUploadToServer = async () => ({ mediaUrl: 'https://exemplo/x', directPath: '/x' })
        s.relayMessage = extra.relay || (async (j, m) => s.enviados.push({ relay: m }))
        const m = msgDe(texto, { de: '5599200000001' })
        const midia = { [tipo + 'Message']: { caption: texto, ...(extra.campos || {}) } }
        if (tipo === 'respondida') m.message = { extendedTextMessage: { text: texto, contextInfo: { quotedMessage: { imageMessage: {} } } } }
        else if (tipo) m.message = midia
        await handler(s, m)
        return { enviados: s.enviados, texto: s.enviados.map((e) => e.text || '').join('\n'), fig: s.enviados.find((e) => e.sticker)?.sticker }
    }

    try {
        const foto = gerar('f.png', ['-f', 'lavfi', '-i', 'testsrc=size=900x600', '-frames:v', '1'])
        const video = gerar('v.mp4', ['-f', 'lavfi', '-i', 'testsrc=size=640x480:rate=15:duration=3', '-f', 'lavfi', '-i', 'sine=duration=3', '-pix_fmt', 'yuv420p', '-shortest'])
        const longo = gerar('l.mp4', ['-f', 'lavfi', '-i', 'color=size=64x64:rate=1:duration=70', '-pix_fmt', 'yuv420p'])

        secao('Parte 5 — figurinhas')
        atual = foto
        let r = await enviar('#s', 'image')
        teste('foto com legenda vira figurinha webp leve', r.fig?.subarray(8, 12).toString() === 'WEBP' && r.fig.length <= 100000 && !r.fig.includes('ANIM'), r.texto)
        teste('responder a uma foto também funciona', !!(await enviar('#figurinha', 'respondida')).fig)
        r = await enviar('#sanimado', 'image')
        teste('#sanimado recusa foto e explica', !r.fig && /isso é uma foto/.test(r.texto), r.texto)
        atual = video
        r = await enviar('#stickeranimado', 'video')
        teste('vídeo vira figurinha animada até 500 KB', r.fig?.includes('ANIM') && r.fig.length <= 500000, r.texto)
        atual = longo
        teste('vídeo longo demais é recusado', /longo demais/.test((await enviar('#s', 'video')).texto))
        atual = Buffer.from('#EXTM3U\nfile:///etc/passwd\n')
        teste('arquivo disfarçado é recusado pelo conteúdo', /não compatível/.test((await enviar('#s', 'image')).texto))
        atual = Buffer.concat([foto.subarray(0, 40), Buffer.alloc(40)])
        teste('imagem corrompida avisa', /corrompido/.test((await enviar('#s', 'image')).texto))
        teste('arquivo grande demais é recusado antes de baixar', /grande demais/.test((await enviar('#s', 'image', { campos: { fileLength: 40 * 1024 * 1024 } })).texto))

        secao('Figurinha no quadrado')
        // vídeo em pé com faixas pretas, como o repostado do Instagram
        const emPe = gerar('p.mp4', ['-f', 'lavfi', '-i', 'color=white:size=360x260:rate=10:duration=2', '-vf', 'pad=360:640:0:190:black', '-pix_fmt', 'yuv420p'])
        const cantos = (arquivo, buf) => {
            fs.writeFileSync(path.join(dir, arquivo), buf)
            const px = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(dir, arquivo), '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 2e6 })
            return [[4, 4], [507, 4], [4, 507], [507, 507]].map(([x, y]) => [...px.subarray((y * 512 + x) * 4, (y * 512 + x) * 4 + 4)])
        }
        const branco = (c) => c.every((p) => p[0] > 200 && p[3] === 255)
        atual = gerar('p.jpg', ['-i', path.join(dir, 'p.mp4'), '-frames:v', '1'])
        r = await enviar('#s', 'image')
        teste('foto com faixas preenche o quadrado', r.fig && branco(cantos('q.webp', r.fig)), r.texto)
        r = await enviar('#s inteira', 'image')
        teste('#s inteira mantém tudo, com bordas transparentes', r.fig && cantos('i.webp', r.fig)[0][3] === 0, r.texto)
        const corte = await M.semFaixas(path.join(dir, 'p.mp4'))
        teste('vídeo em pé: faixas detectadas', /^crop=360:260:0:19\d,$/.test(corte) || /^crop=360:26\d:0:1[89]\d,$/.test(corte), corte)
        atual = gerar('ps.mp4', ['-i', path.join(dir, 'p.mp4'), '-f', 'lavfi', '-i', 'sine=duration=2', '-pix_fmt', 'yuv420p', '-shortest'])
        r = await enviar('#sanimado', 'video')
        teste('figurinha animada com faixas sai menor que 500 KB e animada', r.fig?.includes('ANIM') && r.fig.length <= 500000, r.texto)

        secao('Parte 5 — figurinha com som')
        atual = video
        r = await enviar('#sa', 'video')
        teste('#sa monta a figurinha com som', !!r.enviados.find((e) => e.relay?.audioStickerMessage), r.texto)
        r = await enviar('#sa separado', 'video')
        teste('modo separado envia figurinha, áudio e explica', !!r.fig && r.enviados.some((e) => e.audio) && /não é uma figurinha com som/.test(r.texto), r.texto)
        r = await enviar('#stickeraudio', 'video', { relay: async () => { throw new Error('recusado') } })
        teste('se o envio nativo falha, cai na alternativa', !!r.fig && r.enviados.some((e) => e.audio), r.texto)

        secao('Parte 5 — menu e limpeza')
        teste('menu de mídia e ajuda', /sanimado/.test((await enviar('#menu midia')).texto || '') && /AJUDA DE MÍDIA/.test((await enviar('#ajudamidia')).texto))
        const velho = fs.mkdtempSync(path.join(dir, 'fig-')), novo = fs.mkdtempSync(path.join(dir, 'fig-'))
        fs.utimesSync(velho, new Date(0), new Date(0))
        teste('apaga só temporário antigo', M.limparTemporarios(3600000, dir) === 1 && !fs.existsSync(velho) && fs.existsSync(novo))
    } finally { M.fluxo = original }
}
