// ============================================================
// 🖼️ MÍDIA — receber arquivos dos usuários com segurança
// ------------------------------------------------------------
// Confere o CONTEÚDO real (não o nome nem o tipo informado), limita tamanho,
// dimensões e duração, usa pasta temporária própria e sempre apaga depois.
// Nada recebido é executado; o ffmpeg só lê arquivos locais.
// ============================================================
const { downloadContentFromMessage } = require('@itsliaaa/baileys')
const { execFile } = require('child_process')
const { promisify } = require('util')
const fs = require('fs')
const os = require('os')
const path = require('path')
const exec = promisify(execFile)

const MAX_ENTRADA = 30 * 1024 * 1024
const MAX_PIXELS = 40e6
const MAX_DURACAO = 60                       // vídeos para figurinha
const PREFIXOS = ['fig-', 'figsom-', 'bot-play-', 'bot-video-']

class ErroMidia extends Error {}             // mensagem pronta para o usuário

// foto/vídeo da mensagem ou da mensagem respondida (inclusive enviada como documento)
function encontrar(msg) {
    const citada = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage
    for (const m of [msg.message, citada]) {
        if (!m) continue
        const doc = m.documentMessage || m.documentWithCaptionMessage?.message?.documentMessage
        if (m.imageMessage) return { midia: m.imageMessage, tipo: 'image' }
        if (m.videoMessage) return { midia: m.videoMessage, tipo: 'video' }
        if (doc && /^(image|video)\//.test(doc.mimetype || '')) return { midia: doc, tipo: 'document' }
    }
    return null
}

// tipo real pelos primeiros bytes
function identificar(b) {
    if (b.length < 12) return null
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'imagem'
    if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'imagem'
    if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return b.subarray(0, 64).includes('ANIM') ? null : 'imagem'
    if (/^GIF8[79]a/.test(b.subarray(0, 6).toString('latin1'))) return 'video'
    if (b.subarray(4, 8).toString() === 'ftyp') return /^(hei|mif|avi)/.test(b.subarray(8, 12).toString()) ? null : 'video'
    if (b.readUInt32BE(0) === 0x1a45dfa3) return 'video'     // webm / mkv
    return null
}

const api = {
    // separado para os testes trocarem o download
    fluxo: (midia, tipo) => downloadContentFromMessage(midia, tipo)
}

async function baixar({ midia, tipo }) {
    const grande = () => new ErroMidia('arquivo grande demais (máximo 30 MB)')
    if (Number(midia.fileLength || 0) > MAX_ENTRADA) throw grande()
    const partes = []
    let total = 0
    const prazo = Date.now() + 90000
    try {
        for await (const c of await api.fluxo(midia, tipo)) {
            if ((total += c.length) > MAX_ENTRADA) throw grande()
            if (Date.now() > prazo) throw new ErroMidia('o download demorou demais')
            partes.push(c)
        }
    } catch (e) {
        if (e instanceof ErroMidia) throw e
        throw new ErroMidia('não consegui baixar o arquivo do WhatsApp. Envie de novo')
    }
    return Buffer.concat(partes)
}

// dimensões e duração, antes de gastar memória convertendo
async function conferir(arquivo) {
    let info
    try {
        const r = await exec('ffprobe', ['-v', 'error', '-protocol_whitelist', 'file', '-show_entries', 'stream=codec_type,width,height:format=duration', '-of', 'json', arquivo], { timeout: 30000 })
        info = JSON.parse(r.stdout)
    } catch (e) {
        throw new ErroMidia(e.code === 'ENOENT' ? 'o ffmpeg não está instalado (dono: `pkg install ffmpeg`)' : 'o arquivo está corrompido ou não é compatível')
    }
    const v = (info.streams || []).find((s) => s.codec_type === 'video')
    if (!v?.width) throw new ErroMidia('o arquivo está corrompido ou não é compatível')
    if (v.width * v.height > MAX_PIXELS) throw new ErroMidia('a resolução é grande demais')
    return { largura: v.width, altura: v.height, duracao: Number(info.format?.duration) || 0 }
}

// ------------------------------------------------------------ enquadramento
// Acha as faixas pretas em volta (vídeo repostado, print) para cortá-las.
// Devolve "crop=L:A:X:Y," ou "" quando não há o que cortar.
async function semFaixas(arquivo, parada = false) {
    try {
        const vf = `${parada ? 'loop=loop=4:size=1:start=0,' : 'fps=5,'}cropdetect=limit=24:round=2:reset=0`
        const { stderr } = await exec('ffmpeg', ['-hide_banner', '-nostats', '-protocol_whitelist', 'file', '-i', arquivo, '-t', '8', '-vf', vf, '-an', '-f', 'null', '-'], { timeout: 60000, killSignal: 'SIGKILL' })
        const achados = [...stderr.matchAll(/crop=(\d+):(\d+):(\d+):(\d+)/g)]
        if (!achados.length) return ''
        const [, l, a, x, y] = achados[achados.length - 1].map(Number)
        const { largura, altura } = await conferir(arquivo)
        // imagem quase toda escura: melhor não mexer
        if (l < 16 || a < 16 || l * a < largura * altura * 0.15 || (l >= largura && a >= altura)) return ''
        return `crop=${l}:${a}:${x}:${y},`
    } catch { return '' }        // detecção é só um capricho: se falhar, segue sem cortar
}

// Filtro que deixa no quadrado 512×512. Cheio (padrão): preenche e corta as sobras.
// Inteira: mostra tudo, com as bordas transparentes.
const quadrado = (lado = 512, inteira = false) => inteira
    ? `scale=${lado}:${lado}:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000`
    : `scale=${lado}:${lado}:force_original_aspect_ratio=increase,crop=${lado}:${lado},scale=512:512,format=rgba`

// figura com fundo transparente (logo, recorte) não deve ser cortada
async function temTransparencia(arquivo) {
    try {
        const r = await exec('ffprobe', ['-v', 'error', '-protocol_whitelist', 'file', '-select_streams', 'v:0', '-show_entries', 'stream=pix_fmt', '-of', 'csv=p=0', arquivo], { timeout: 30000 })
        return /^(rgba|bgra|argb|abgr|ya|yuva|gbrap|pal8)/.test(r.stdout.trim())
    } catch { return false }
}

// apaga temporários que sobraram de um fechamento no meio de uma conversão
function limparTemporarios(idadeMs = 60 * 60 * 1000, pasta = os.tmpdir()) {
    let n = 0
    for (const d of fs.readdirSync(pasta)) {
        if (!PREFIXOS.some((p) => d.startsWith(p))) continue
        try {
            const alvo = path.join(pasta, d)
            if (Date.now() - fs.statSync(alvo).mtimeMs < idadeMs) continue
            fs.rmSync(alvo, { recursive: true, force: true })
            n++
        } catch { /* em uso ou já apagado */ }
    }
    return n
}

module.exports = Object.assign(api, { encontrar, identificar, baixar, conferir, semFaixas, quadrado, temTransparencia, limparTemporarios, ErroMidia, MAX_ENTRADA, MAX_DURACAO })
