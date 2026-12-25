// ============================================================
// 🎬 LINK → VÍDEO  (yt-dlp baixa, ffmpeg converte para MP4 do WhatsApp)
// ------------------------------------------------------------
// Termux:  pkg install python ffmpeg -y  &&  pip install -U yt-dlp yt-dlp-ejs
// Nada passa por shell: o link vai como argumento separado, depois de "--".
// ============================================================
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawn } = require('child_process')
const { criarProxy, resolverSeguro } = require('./rede')

const LIMITE_ENVIO = 60 * 1024 * 1024       // maior arquivo enviado no chat
const LIMITE_DOWNLOAD = 150 * 1024 * 1024   // acima disso o download é cancelado
const TEMPO_DOWNLOAD = 5 * 60 * 1000
const TEMPO_CONVERSAO = 8 * 60 * 1000

class ErroVideo extends Error {}            // mensagem pronta para mostrar ao usuário

// Primeiro link http(s) do texto (sem usuário/senha embutidos)
function extrairLink(texto) {
    const m = String(texto || '').match(/https?:\/\/[^\s<>"']+/i)
    if (!m || m[0].length > 2000) return null
    try {
        const u = new URL(m[0].replace(/[)\].,;!?]+$/, ''))
        return u.username || u.password ? null : u.href
    } catch { return null }
}

const tamanhoDe = (dir) => fs.readdirSync(dir).reduce((t, f) => { try { return t + fs.statSync(path.join(dir, f)).size } catch { return t } }, 0)

function rodar(programa, args, { tempo, env, vigiar } = {}) {
    return new Promise((resolve, reject) => {
        const p = spawn(programa, args, { env: env || process.env, stdio: ['ignore', 'pipe', 'pipe'] })
        let out = '', err = '', motivo = null
        p.stdout.on('data', (d) => { if (out.length < 100000) out += d })
        p.stderr.on('data', (d) => { err = (err + d).slice(-5000) })
        const matar = (m) => { motivo = m; p.kill('SIGKILL') }
        const limite = setTimeout(() => matar('tempo'), tempo)
        const vigia = vigiar && setInterval(() => { if (vigiar()) matar('tamanho') }, 1000)
        const fim = () => { clearTimeout(limite); clearInterval(vigia) }
        p.on('error', (e) => { fim(); reject(e.code === 'ENOENT' ? new ErroVideo(`O *${programa}* não está instalado no servidor do bot.\n_Dono: \`pkg install python ffmpeg\` e \`pip install -U yt-dlp yt-dlp-ejs\`._`) : e) })
        p.on('close', (codigo) => {
            fim()
            if (motivo === 'tempo') return reject(new ErroVideo('Demorou demais. Tente um vídeo mais curto.'))
            if (motivo === 'tamanho') return reject(new ErroVideo('O vídeo é grande demais para enviar no chat.'))
            resolve({ codigo, out, err })
        })
    })
}

function traduzirErro(err) {
    if (/DRM/.test(err)) return 'Esse vídeo é protegido (DRM) e não pode ser baixado.'
    if (/HTTP Error 404|not available|removed|unavailable/i.test(err)) return 'Vídeo não encontrado ou removido.'
    if (/HTTP Error 403|Forbidden/i.test(err)) return 'O site recusou o acesso (ou o endereço não é permitido).'
    if (/Unsupported URL|no video formats|Unable to extract|No video could be found/i.test(err)) return 'Não encontrei um vídeo nesse link (ou o site não é suportado).'
    if (/private|log[ -]?in\b|sign in|cookies|registered users|age[- ]restricted|confirm your age/i.test(err)) return 'Esse vídeo é privado ou exige login.'
    return 'Não consegui baixar esse link. Se for de um site conhecido, o dono pode precisar atualizar o yt-dlp (`pip install -U yt-dlp yt-dlp-ejs`).'
}

async function baixarOriginal(url, dir, opcoesRede) {
    const proxy = await criarProxy(opcoesRede)
    try {
        const env = { ...process.env, http_proxy: proxy.url, https_proxy: proxy.url, HTTP_PROXY: proxy.url, HTTPS_PROXY: proxy.url }
        delete env.NO_PROXY; delete env.no_proxy           // nada pode "pular" o proxy
        const r = await rodar('yt-dlp', [
            '--ignore-config', '--js-runtimes', 'node', '--no-playlist', '--playlist-items', '1', '--no-progress', '--no-cache-dir',
            '--proxy', proxy.url, '--downloader', 'm3u8:native', '--downloader', 'dash:native',
            '--max-filesize', String(LIMITE_DOWNLOAD), '--match-filter', '!is_live',
            '--socket-timeout', '20', '--retries', '2',
            '-f', 'bv*+ba/b', '-S', 'res:720,vcodec:h264,acodec:aac', '--merge-output-format', 'mp4',
            '-o', path.join(dir, 'baixado.%(ext)s'), '--', url
        ], { tempo: TEMPO_DOWNLOAD, env, vigiar: () => tamanhoDe(dir) > LIMITE_DOWNLOAD * 2 })
        const arquivo = fs.readdirSync(dir).find((f) => f.startsWith('baixado.') && !/\.(part|ytdl)$/.test(f))
        if (r.codigo !== 0) throw new ErroVideo(traduzirErro(r.err))
        if (!arquivo) throw new ErroVideo(/larger than max-filesize/i.test(r.out + r.err) ? 'O vídeo é grande demais para enviar no chat.' : 'Não baixei nada: pode ser uma transmissão ao vivo, ou o link não tem vídeo.')
        return path.join(dir, arquivo)
    } finally { proxy.fechar() }
}

// Só as INFORMAÇÕES do link (sem baixar): usado para achar as fotos de uma postagem
async function infoMidia(url, opcoesRede = {}) {
    const u = new URL(url)
    await resolverSeguro(u.hostname, Number(u.port || (u.protocol === 'https:' ? 443 : 80)), opcoesRede)
    const proxy = await criarProxy(opcoesRede)
    try {
        const env = { ...process.env, http_proxy: proxy.url, https_proxy: proxy.url, HTTP_PROXY: proxy.url, HTTPS_PROXY: proxy.url }
        delete env.NO_PROXY; delete env.no_proxy
        let saida = ''
        await new Promise((resolve, reject) => {
            const p = spawn('yt-dlp', ['--ignore-config', '--no-cache-dir', '--proxy', proxy.url, '--skip-download', '--ignore-no-formats-error', '--playlist-items', '1:5', '--socket-timeout', '20', '-J', '--', url], { env, stdio: ['ignore', 'pipe', 'ignore'] })
            const limite = setTimeout(() => p.kill('SIGKILL'), 45000)
            p.stdout.on('data', (d) => { if (saida.length < 3e6) saida += d })
            p.on('error', (e) => { clearTimeout(limite); reject(e) })
            p.on('close', () => { clearTimeout(limite); resolve() })
        })
        return JSON.parse(saida)
    } finally { proxy.fechar() }
}

// Deixa em MP4 H.264 + AAC (o que o WhatsApp toca). Só recodifica quando precisa.
async function converter(entrada, dir) {
    const LOCAL = ['-protocol_whitelist', 'file']         // o arquivo baixado não pode mandar o ffmpeg buscar nada fora
    const probe = await rodar('ffprobe', ['-v', 'error', ...LOCAL, '-show_entries', 'stream=codec_type,codec_name,pix_fmt:stream_disposition=attached_pic', '-of', 'json', entrada], { tempo: 60000 })
    let faixas = []
    try { faixas = JSON.parse(probe.out).streams || [] } catch { /* arquivo ilegível */ }
    const v = faixas.find((s) => s.codec_type === 'video' && !s.disposition?.attached_pic)
    const a = faixas.find((s) => s.codec_type === 'audio')
    if (!v) throw new ErroVideo('Esse link não tem vídeo (só áudio, imagem ou página).')
    const compativel = v.codec_name === 'h264' && v.pix_fmt === 'yuv420p' && (!a || a.codec_name === 'aac')
    const grande = fs.statSync(entrada).size > LIMITE_ENVIO
    const saida = path.join(dir, 'video.mp4')
    const codec = compativel && !grande
        ? ['-c', 'copy']
        : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', grande ? '31' : '26', '-pix_fmt', 'yuv420p',
            '-vf', "scale=trunc(min(720\\,iw)/2)*2:-2", '-c:a', 'aac', '-b:a', '96k']
    const r = await rodar('ffmpeg', ['-v', 'error', '-y', ...LOCAL, '-i', entrada, '-map', `0:${faixas.indexOf(v)}`, '-map', '0:a:0?', ...codec, '-movflags', '+faststart', saida], { tempo: TEMPO_CONVERSAO })
    if (r.codigo !== 0) throw new ErroVideo('Falha ao converter o vídeo.')
    if (fs.statSync(saida).size > LIMITE_ENVIO) throw new ErroVideo('Mesmo comprimido, o vídeo passa de 60 MB. Tente um mais curto.')
    return saida
}

// Devolve { arquivo, limpar() }. Quem chama envia o arquivo e depois limpa.
async function baixarVideo(url, opcoesRede = {}) {
    try {
        const u = new URL(url)
        await resolverSeguro(u.hostname, Number(u.port || (u.protocol === 'https:' ? 443 : 80)), opcoesRede)
    } catch { throw new ErroVideo('Endereço inválido ou não permitido.') }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bot-video-'))
    const limpar = () => fs.rmSync(dir, { recursive: true, force: true })
    try {
        const original = await baixarOriginal(url, dir, opcoesRede)
        return { arquivo: await converter(original, dir), limpar }
    } catch (e) { limpar(); throw e }
}

module.exports = { baixarVideo, infoMidia, extrairLink, traduzirErro, ErroVideo, LIMITE_ENVIO }
