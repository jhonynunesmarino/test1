// ============================================================
// 🎬 #video / #link — baixa o vídeo (ou a foto) de um link e envia no chat
// ------------------------------------------------------------
// O download roda "por fora" (sem await no comando): enquanto ele acontece,
// a pessoa continua usando o bot normalmente.
// ============================================================
const video = require('../../lib/video/baixar')
const { baixarFotos, EH_IMAGEM } = require('../../lib/video/foto')
const { citavel } = require('../../utils/interactive')

const ESPERA_MS = 30 * 1000       // intervalo entre pedidos da mesma pessoa
const MAX_SIMULTANEOS = 2         // downloads ao mesmo tempo (celular não aguenta muito mais)

const emAndamento = new Set()
const ultimo = new Map()
const tarefas = new Set()

// texto da mensagem respondida (para usar #video em cima de um link)
const textoRespondido = (msg) => {
    const q = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage
    return q ? q.conversation || q.extendedTextMessage?.text || q.imageMessage?.caption || q.videoMessage?.caption || '' : ''
}

// Manda as fotos do link. Devolve false se não achou nenhuma.
async function enviarFotos(sock, msg, ctx, url) {
    const { fotos, soCapa } = await module.exports.fotos(url).catch(() => ({ fotos: [] }))
    for (const [i, f] of fotos.entries()) {
        const legenda = soCapa ? '⚠️ Não consegui o vídeo, essa é só a *capa* dele.' : '🖼️ Aqui está a sua foto.'
        await sock.sendMessage(ctx.from, { image: f.buffer, mimetype: f.mime, ...(i === 0 ? { caption: legenda } : {}) }, i === 0 && citavel(msg) ? { quoted: msg } : {})
    }
    return fotos.length > 0
}

async function processar(sock, msg, ctx, url) {
    let r = null
    try {
        // link direto de imagem não passa pelo caminho de vídeo
        if (EH_IMAGEM.test(url) && await enviarFotos(sock, msg, ctx, url)) return
        try {
            r = await module.exports.baixador(url)
        } catch (e) {
            if (await enviarFotos(sock, msg, ctx, url)) return     // não era vídeo: era foto
            throw e
        }
        await sock.sendMessage(ctx.from, { video: { url: r.arquivo }, mimetype: 'video/mp4', caption: '🎬 Aqui está o seu vídeo.' }, citavel(msg) ? { quoted: msg } : {})
    } catch (e) {
        if (!(e instanceof video.ErroVideo)) console.error('[video]', e)
        await ctx.reply(`❌ ${e instanceof video.ErroVideo ? e.message : 'Não consegui processar esse link.'}\n_Também não achei foto pública nele._`).catch(() => {})
    } finally {
        r?.limpar()
        emAndamento.delete(ctx.senderId)
    }
}

module.exports = {
    name: 'video',
    aliases: ['vídeo', 'link', 'baixar'],
    description: 'Baixa o vídeo ou a foto de um link: #link <link> (ou responda uma mensagem com o link)',
    baixador: video.baixarVideo,          // os testes trocam por um falso
    fotos: baixarFotos,
    _tarefas: tarefas,
    _resetar: () => { emAndamento.clear(); ultimo.clear() },
    run: async (sock, msg, ctx) => {
        const url = video.extrairLink(ctx.text) || video.extrairLink(textoRespondido(msg))
        if (!url) return ctx.reply(`🎬 Use: *${ctx.prefix}video <link>*\nOu responda uma mensagem que tenha um link com *${ctx.prefix}video*.\n_Baixa vídeo ou foto de YouTube, TikTok, Instagram, X, Facebook e outros (só postagens públicas)._`)
        if (emAndamento.has(ctx.senderId)) return ctx.reply('⏳ Já estou baixando um vídeo seu. Aguarde terminar.')
        const falta = (ultimo.get(ctx.senderId) || 0) + ESPERA_MS - Date.now()
        if (falta > 0) return ctx.reply(`⏳ Espere ${Math.ceil(falta / 1000)}s para pedir outro vídeo.`)
        if (emAndamento.size >= MAX_SIMULTANEOS) return ctx.reply('⏳ Estou ocupado com outros vídeos. Tente daqui a pouco.')
        // reserva a vaga antes de qualquer await (dois pedidos juntos não furam o limite)
        emAndamento.add(ctx.senderId)
        ultimo.set(ctx.senderId, Date.now())
        await ctx.reply('⏳ Baixando... pode levar alguns minutos.').catch(() => {})
        const t = processar(sock, msg, ctx, url).finally(() => tarefas.delete(t))
        tarefas.add(t)
    }
}
