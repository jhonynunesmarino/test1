// ============================================================
// 🎵 MÚSICA — busca no YouTube e baixa o áudio (yt-dlp + ffmpeg)
// ------------------------------------------------------------
// Termux:  pkg install python ffmpeg -y  &&  pip install -U yt-dlp yt-dlp-ejs
// Nada passa por shell: a busca e o id vão como argumentos separados.
// O vídeo reaproveita src/lib/video/baixar.js (não duplica nada).
// ============================================================
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawn } = require('child_process')

const MAX_MINUTOS = 20          // músicas maiores que isso são recusadas
const TEMPO_BUSCA = 40 * 1000
const TEMPO_DOWNLOAD = 4 * 60 * 1000
const TEMPO_CONVERSAO = 4 * 60 * 1000
const LIMITE_ARQUIVO = 40 * 1024 * 1024

class ErroMusica extends Error {}   // mensagem pronta para mostrar ao usuário

const ID_VALIDO = /^[A-Za-z0-9_-]{11}$/
const linkDe = (id) => `https://www.youtube.com/watch?v=${id}`
const capaDe = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`

function rodar(programa, args, tempo) {
    return new Promise((resolve, reject) => {
        const p = spawn(programa, args, { stdio: ['ignore', 'pipe', 'pipe'] })
        let out = '', err = '', estourou = false
        p.stdout.on('data', (d) => { if (out.length < 400000) out += d })
        p.stderr.on('data', (d) => { err = (err + d).slice(-4000) })
        const limite = setTimeout(() => { estourou = true; p.kill('SIGKILL') }, tempo)
        p.on('error', (e) => {
            clearTimeout(limite)
            reject(e.code === 'ENOENT' ? new ErroMusica(`O *${programa}* não está instalado no servidor do bot.\n_Dono: \`pkg install python ffmpeg\` e \`pip install -U yt-dlp yt-dlp-ejs\`._`) : e)
        })
        p.on('close', (codigo) => {
            clearTimeout(limite)
            if (estourou) return reject(new ErroMusica('Demorou demais. Tente de novo ou escolha outra música.'))
            resolve({ codigo, out, err })
        })
    })
}

// "3:05" / "1:02:10"
function formatarDuracao(seg) {
    seg = Math.round(Number(seg) || 0)
    if (seg <= 0) return '--:--'
    const h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60), s = seg % 60
    const dois = (n) => String(n).padStart(2, '0')
    return h ? `${h}:${dois(m)}:${dois(s)}` : `${m}:${dois(s)}`
}

// 1.234 → "1,2 mil" · 3.400.000 → "3,4 mi"
function formatarNumero(n) {
    n = Number(n) || 0
    const f = (v, sufixo) => `${v.toFixed(1).replace('.', ',').replace(',0', '')} ${sufixo}`
    if (n >= 1e9) return f(n / 1e9, 'bi')
    if (n >= 1e6) return f(n / 1e6, 'mi')
    if (n >= 1e3) return f(n / 1e3, 'mil')
    return String(n)
}

// Busca até `quantos` resultados. Devolve [{ id, titulo, canal, duracao, views }]
async function pesquisar(consulta, quantos = 5) {
    const termo = String(consulta || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 150)
    if (!termo) throw new ErroMusica('Digite o nome da música.')
    const r = await rodar('yt-dlp', [
        '--ignore-config', '--no-cache-dir', '--no-warnings', '--flat-playlist', '--skip-download',
        '-j', '--socket-timeout', '15', `ytsearch${quantos}:${termo}`
    ], TEMPO_BUSCA)
    const itens = []
    for (const linha of r.out.split('\n')) {
        try {
            const j = JSON.parse(linha)
            if (!ID_VALIDO.test(j.id || '')) continue
            itens.push({ id: j.id, titulo: String(j.title || 'Sem título'), canal: String(j.channel || j.uploader || '—'), duracao: Number(j.duration) || 0, views: Number(j.view_count) || 0 })
        } catch { /* linha que não é JSON */ }
    }
    if (!itens.length) throw new ErroMusica(r.codigo === 0 ? 'Não encontrei nada com esse nome.' : 'Não consegui pesquisar agora. Tente de novo em instantes.')
    return itens
}

// Baixa o áudio e devolve { arquivo, titulo, limpar() } em M4A (AAC), que o WhatsApp toca em qualquer celular.
async function baixarAudio(id) {
    if (!ID_VALIDO.test(String(id))) throw new ErroMusica('Música inválida.')
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bot-play-'))
    const limpar = () => fs.rmSync(dir, { recursive: true, force: true })
    try {
        const r = await rodar('yt-dlp', [
            '--ignore-config', '--js-runtimes', 'node', '--no-playlist', '--no-progress', '--no-cache-dir', '--no-warnings',
            '--match-filter', `!is_live & duration<=${MAX_MINUTOS * 60}`, '--max-filesize', String(LIMITE_ARQUIVO * 2),
            '--socket-timeout', '20', '--retries', '2', '-f', 'bestaudio/best',
            '--print-to-file', '%(title)s', path.join(dir, 'titulo.txt'),
            '-o', path.join(dir, 'original.%(ext)s'), '--', linkDe(id)
        ], TEMPO_DOWNLOAD)
        const original = fs.readdirSync(dir).find((f) => f.startsWith('original.') && !/\.(part|ytdl)$/.test(f))
        if (!original) {
            if (/does not pass filter|duration/i.test(r.out + r.err)) throw new ErroMusica(`Essa faixa passa de ${MAX_MINUTOS} minutos ou é uma transmissão ao vivo.`)
            if (/private|sign in|login|age/i.test(r.err)) throw new ErroMusica('Esse vídeo é privado ou exige login.')
            throw new ErroMusica('Não consegui baixar essa música. O dono pode precisar atualizar o yt-dlp (`pip install -U yt-dlp yt-dlp-ejs`).')
        }
        const saida = path.join(dir, 'musica.m4a')
        const c = await rodar('ffmpeg', ['-v', 'error', '-y', '-protocol_whitelist', 'file', '-i', path.join(dir, original), '-vn', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', saida], TEMPO_CONVERSAO)
        if (c.codigo !== 0 || !fs.existsSync(saida)) throw new ErroMusica('Falha ao converter o áudio.')
        if (fs.statSync(saida).size > LIMITE_ARQUIVO) throw new ErroMusica('O áudio ficou grande demais para enviar no chat.')
        let titulo = 'Música'
        try { titulo = fs.readFileSync(path.join(dir, 'titulo.txt'), 'utf8').trim() || titulo } catch { /* sem título */ }
        return { arquivo: saida, titulo, limpar }
    } catch (e) { limpar(); throw e }
}

module.exports = { pesquisar, baixarAudio, formatarDuracao, formatarNumero, linkDe, capaDe, ID_VALIDO, ErroMusica, MAX_MINUTOS }
