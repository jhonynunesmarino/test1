// ============================================================
// 🖼️ #sticker e #sanimado — foto/vídeo vira figurinha
// ------------------------------------------------------------
// Responda a uma foto/vídeo com o comando, ou envie com ele na legenda.
// Alvo do WhatsApp: 512×512 WebP, até 100 KB (parada) ou 500 KB (animada);
// a qualidade só cai o necessário. Requer: ffmpeg.
// Por padrão corta faixas pretas e preenche o quadrado; "#s inteira" mostra tudo.
// ============================================================
const { execFile } = require('child_process')
const { promisify } = require('util')
const fs = require('fs')
const os = require('os')
const path = require('path')
const midiaLib = require('../../lib/midia')
const { citavel } = require('../../utils/interactive')
const exec = promisify(execFile)

const SEGUNDOS = 6
const LIMITE_MAXIMO = 1000000
let ocupado = false      // uma por vez: celular não aguenta várias conversões

// devolve false se nem na menor qualidade couber
async function converter(entrada, saida, animada, inteira = false) {
    const parada = !animada
    if (parada && await midiaLib.temTransparencia(entrada)) inteira = true
    const corte = inteira ? '' : await midiaLib.semFaixas(entrada, parada)
    const quadro = (lado) => corte + midiaLib.quadrado(lado, inteira)
    const alvo = animada ? 500000 : 100000
    for (const [q, lado, fps] of [[75, 512, 12], [50, 512, 10], [30, 512, 8], [15, 384, 8], [5, 320, 6]]) {
        const args = animada
            ? ['-t', String(SEGUNDOS), '-an', '-vf', `fps=${fps},${quadro(lado)}`, '-c:v', 'libwebp', '-loop', '0', '-q:v', String(q)]
            : ['-vf', quadro(lado), '-frames:v', '1', '-c:v', 'libwebp', '-q:v', String(q)]
        await exec('ffmpeg', ['-y', '-v', 'error', '-protocol_whitelist', 'file', '-i', entrada, ...args, saida], { timeout: 60000, killSignal: 'SIGKILL' })
        if (fs.statSync(saida).size <= alvo) return true
    }
    return fs.statSync(saida).size <= LIMITE_MAXIMO
}

async function figurinha(sock, msg, ctx, exigirAnimada) {
    const achado = midiaLib.encontrar(msg)
    if (!achado) {
        return ctx.reply(`⚠️ Responda a ${exigirAnimada ? 'um *vídeo ou GIF*' : 'uma *foto ou vídeo*'} com *${ctx.prefix}${ctx.command}* (ou envie com esse comando na legenda).`)
    }
    if (ocupado) return ctx.reply('⏳ Estou fazendo outra figurinha. Tente de novo em instantes.')
    ocupado = true
    const inteira = /^inteir/i.test(ctx.args?.[0] || '')
    let dir = null
    try {
        const dados = await midiaLib.baixar(achado)
        const real = midiaLib.identificar(dados)
        if (!real) throw new midiaLib.ErroMidia('formato não compatível. Use JPG, PNG, WebP parado, GIF, MP4 ou WebM')
        if (exigirAnimada && real !== 'video') throw new midiaLib.ErroMidia(`isso é uma foto. Para figurinha parada use ${ctx.prefix}sticker`)
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fig-'))
        const entrada = path.join(dir, 'in'), saida = path.join(dir, 'fig.webp')
        fs.writeFileSync(entrada, dados)
        const { duracao } = await midiaLib.conferir(entrada)
        if (real === 'video' && duracao > midiaLib.MAX_DURACAO) throw new midiaLib.ErroMidia(`vídeo longo demais (máximo ${midiaLib.MAX_DURACAO}s; a figurinha usa os primeiros ${SEGUNDOS}s)`)
        if (!(await converter(entrada, saida, real === 'video', inteira))) throw new midiaLib.ErroMidia('a figurinha ficou grande demais. Tente um vídeo mais curto ou parado')
        await sock.sendMessage(ctx.from, { sticker: fs.readFileSync(saida) }, citavel(msg) ? { quoted: msg } : {})
    } catch (e) {
        if (!(e instanceof midiaLib.ErroMidia)) console.error('[sticker]', e.message)
        await ctx.reply(`❌ Não consegui criar a figurinha${e instanceof midiaLib.ErroMidia ? `: ${e.message}.` : '.'}`).catch(() => {})
    } finally {
        ocupado = false
        if (dir) fs.rmSync(dir, { recursive: true, force: true })
    }
}

module.exports = [
    { name: 'sticker', aliases: ['s', 'fig', 'figurinha'], description: 'Foto ou vídeo vira figurinha', converter, run: (sock, msg, ctx) => figurinha(sock, msg, ctx, false) },
    { name: 'sanimado', aliases: ['stickeranimado', 'figanimada'], description: 'Vídeo ou GIF vira figurinha animada', run: (sock, msg, ctx) => figurinha(sock, msg, ctx, true) }
]
module.exports.converter = converter
