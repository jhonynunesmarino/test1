// ============================================================
// 🔊 #figsom — vídeo vira FIGURINHA COM SOM (novidade do WhatsApp, dez/2026)
// ------------------------------------------------------------
// Responda a um vídeo com #figsom (ou mande o vídeo com #figsom na legenda).
// A figurinha usa até 8 s do vídeo e o próprio som dele; quem recebe toca no
// ícone de som. O @itsliaaa/baileys já conhece o formato (audioStickerMessage),
// então não precisa de patch nem de dependência nova. Se o envio falhar (ou com
// "#figsom separado"), manda a figurinha e o áudio separados e avisa.
// Requer: ffmpeg (pkg install ffmpeg).
// ============================================================
const { prepareWAMessageMedia, generateMessageIDV2 } = require('@itsliaaa/baileys')
const { execFile } = require('child_process')
const { promisify } = require('util')
const crypto = require('crypto')
const fs = require('fs')
const os = require('os')
const path = require('path')
const midiaLib = require('../../lib/midia')
const exec = promisify(execFile)
// prazo em cada conversão; o arquivo do usuário não pode mandar o ffmpeg buscar nada fora do disco
const ffmpeg = (entrada, resto) => exec('ffmpeg', ['-y', '-v', 'error', '-protocol_whitelist', 'file', '-i', entrada, ...resto], { timeout: 60000, killSignal: 'SIGKILL' })
    .catch((e) => { throw e.code === 'ENOENT' ? new ErroFig('o ffmpeg não está instalado (dono: `pkg install ffmpeg`)') : e })
class ErroFig extends Error {}

const SEGUNDOS = 8
let ocupado = false   // um por vez: celular não aguenta converter vários ao mesmo tempo

module.exports = {
    name: 'figsom',
    aliases: ['figaudio', 'stickersom', 'sa', 'stickeraudio', 'figurinhaaudio'],
    description: 'Vídeo vira figurinha com som: responda um vídeo com #figsom',
    run: async (sock, msg, ctx) => {
        const achado = midiaLib.encontrar(msg)
        const video = achado && (achado.tipo === 'video' || /^video\//.test(achado.midia.mimetype || ''))
        if (!video) return ctx.reply(`⚠️ Responda a um *vídeo com som* com *${ctx.prefix}figsom* (ou envie o vídeo com esse comando na legenda).`)
        if (ocupado) return ctx.reply('⏳ Estou fazendo outra figurinha. Tente de novo em instantes.')
        const separado = /^separad/i.test(ctx.args?.[0] || '')
        ocupado = true

        let dir = null
        try {
            dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'figsom-'))
            const entrada = path.join(dir, 'in.mp4'), webp = path.join(dir, 'fig.webp'), ogg = path.join(dir, 'som.ogg')
            const dados = await midiaLib.baixar(achado)
            if (midiaLib.identificar(dados) !== 'video') throw new ErroFig('esse arquivo não é um vídeo compatível')
            await fs.promises.writeFile(entrada, dados)
            const { duracao } = await midiaLib.conferir(entrada)
            if (duracao > midiaLib.MAX_DURACAO) throw new ErroFig(`vídeo longo demais (máximo ${midiaLib.MAX_DURACAO}s; uso os primeiros ${SEGUNDOS}s)`)

            await ffmpeg(entrada, ['-t', String(SEGUNDOS), '-vn', '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '48k', ogg])
                .catch((e) => { throw e instanceof ErroFig ? e : new ErroFig('não consegui ler o áudio desse vídeo (ele tem som?)') })

            // preenche o quadrado todo (sem faixas); "#sa inteira" mostra o vídeo completo
            const inteira = ctx.args?.some((a) => /^inteir/i.test(a))
            const corte = inteira ? '' : await midiaLib.semFaixas(entrada)

            // baixa a qualidade até a figurinha ficar abaixo de 1 MB
            let cabe = false
            for (const qualidade of [50, 30, 10]) {
                await ffmpeg(entrada, ['-t', String(SEGUNDOS), '-an', '-vf',
                    `fps=10,${corte}${midiaLib.quadrado(512, inteira)}`,
                    '-c:v', 'libwebp', '-loop', '0', '-q:v', String(qualidade), webp])
                if ((cabe = (await fs.promises.stat(webp)).size < 1000000)) break
            }
            if (!cabe) throw new ErroFig('a figurinha passou de 1 MB. Tente um vídeo mais curto ou com menos movimento')

            // alternativa quando a figurinha com som não dá certo: figurinha animada + áudio à parte
            const emSeparado = async (motivo) => {
                await sock.sendMessage(ctx.from, { sticker: await fs.promises.readFile(webp) })
                await sock.sendMessage(ctx.from, { audio: await fs.promises.readFile(ogg), mimetype: 'audio/ogg; codecs=opus' })
                await ctx.reply(`ℹ️ ${motivo} Mandei a *figurinha* e o *áudio* separados (não é uma figurinha com som).`)
            }
            if (separado) return await emSeparado('Modo separado.')

            try {
                const envio = { upload: sock.waUploadToServer }
                const { stickerMessage } = await prepareWAMessageMedia({ sticker: { url: webp } }, envio)
                const { audioMessage } = await prepareWAMessageMedia({ audio: { url: ogg }, mimetype: 'audio/ogg; codecs=opus', ptt: false }, envio)
                stickerMessage.isAnimated = true
                stickerMessage.width = stickerMessage.height = 512
                stickerMessage.audioMessage = audioMessage

                await sock.relayMessage(ctx.from, {
                    messageContextInfo: { messageSecret: crypto.randomBytes(32) },
                    audioStickerMessage: { message: { stickerMessage } }
                }, { messageId: generateMessageIDV2(sock.user.id) })
            } catch (e) {
                console.error('[figsom] envio nativo falhou:', e.message)
                await emSeparado('A figurinha com som não pôde ser enviada.')
            }
        } catch (e) {
            console.error('[figsom]', e)
            await ctx.reply('❌ Não consegui criar a figurinha' + (e instanceof ErroFig || e instanceof midiaLib.ErroMidia ? `: ${e.message}.` : '.')).catch(() => {})
        } finally {
            ocupado = false
            if (dir) await fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {})
        }
    }
}
