// ============================================================
// 🎵 #play — pesquisa uma música e mostra um cartão com capa e botões
// ------------------------------------------------------------
//   #play <nome>        → cartão: capa, título, canal, duração e visualizações
//                          botões: 🎧 Áudio · 🎬 Vídeo · 📋 Outros resultados
//   #playaudio <id>     → baixa e envia o áudio   (é o que o botão chama)
//   #playvideo <id>     → baixa e envia o vídeo   (é o que o botão chama)
// O download roda "por fora" (sem await no comando) para o bot não travar.
// ============================================================
const musica = require('../../lib/musica/play')
const video = require('../../lib/video/baixar')
const { enviarBotoes, citavel } = require('../../utils/interactive')

const ESPERA_MS = 20 * 1000
const MAX_SIMULTANEOS = 2

const emAndamento = new Set()
const ultimo = new Map()
const tarefas = new Set()
const buscando = new Set()        // 1 busca por pessoa e poucas ao todo: cada uma abre um yt-dlp
const MAX_BUSCAS = 3

// verifica + reserva a vaga ANTES de qualquer await (dois pedidos juntos não furam o limite)
function reservar(ctx) {
    if (emAndamento.has(ctx.senderId)) return '⏳ Já estou baixando algo seu. Aguarde terminar.'
    const falta = (ultimo.get(ctx.senderId) || 0) + ESPERA_MS - Date.now()
    if (falta > 0) return `⏳ Espere ${Math.ceil(falta / 1000)}s para pedir outra.`
    if (emAndamento.size >= MAX_SIMULTANEOS) return '⏳ Estou ocupado com outros downloads. Tente daqui a pouco.'
    emAndamento.add(ctx.senderId)
    ultimo.set(ctx.senderId, Date.now())
    return null
}

const q = (msg) => (citavel(msg) ? { quoted: msg } : {})

async function entregar(sock, msg, ctx, id, tipo) {
    let r = null
    try {
        if (tipo === 'audio') {
            r = await play.baixadorAudio(id)
            await sock.sendMessage(ctx.from, { audio: { url: r.arquivo }, mimetype: 'audio/mp4', fileName: `${r.titulo}.m4a` }, q(msg))
        } else {
            r = await play.baixadorVideo(musica.linkDe(id))
            await sock.sendMessage(ctx.from, { video: { url: r.arquivo }, mimetype: 'video/mp4', caption: '🎬 Aqui está o seu vídeo.' }, q(msg))
        }
    } catch (e) {
        const esperado = e instanceof musica.ErroMusica || e instanceof video.ErroVideo
        if (!esperado) console.error('[play]', e)
        await ctx.reply(`❌ ${esperado ? e.message : 'Não consegui processar essa música.'}`).catch(() => {})
    } finally {
        r?.limpar()
        emAndamento.delete(ctx.senderId)
    }
}

function iniciar(tipo) {
    return async (sock, msg, ctx) => {
        const id = String(ctx.args[0] || '')
        if (!musica.ID_VALIDO.test(id)) return ctx.reply(`🎵 Use *${ctx.prefix}play <nome da música>* e toque nos botões.`)
        const aviso = reservar(ctx)
        if (aviso) return ctx.reply(aviso)
        await ctx.reply(tipo === 'audio' ? '🎧 Baixando o áudio... só um instante.' : '🎬 Baixando o vídeo... pode levar alguns minutos.').catch(() => {})
        const t = entregar(sock, msg, ctx, id, tipo).finally(() => tarefas.delete(t))
        tarefas.add(t)
    }
}

const cartao = (m, total) => [
    '🎵 *TOCADOR*', '',
    `🎶 *${m.titulo}*`,
    `👤 ${m.canal}`,
    `⏱️ ${musica.formatarDuracao(m.duracao)}${m.views ? `   👁️ ${musica.formatarNumero(m.views)}` : ''}`,
    '', total > 1 ? `_Toque em um botão. Tem mais ${total - 1} resultado(s) na lista._` : '_Toque em um botão para baixar._'
].join('\n')

const play = {
        name: 'play',
        aliases: ['tocar', 'musica', 'música'],
        description: 'Pesquisa uma música e baixa o áudio ou o vídeo: #play <nome>',
        buscador: musica.pesquisar,           // os testes trocam por um falso
        baixadorAudio: musica.baixarAudio,
        baixadorVideo: video.baixarVideo,
        _tarefas: tarefas,
        _resetar: () => { emAndamento.clear(); ultimo.clear(); buscando.clear() },
        run: async (sock, msg, ctx) => {
            if (!ctx.text) return ctx.reply(`🎵 Use: *${ctx.prefix}play <nome da música>*\nExemplo: ${ctx.prefix}play Evidências Chitãozinho e Xororó`)
            if (emAndamento.has(ctx.senderId)) return ctx.reply('⏳ Já estou baixando algo seu. Aguarde terminar.')
            if (buscando.has(ctx.senderId) || buscando.size >= MAX_BUSCAS) return ctx.reply('⏳ Ainda estou fazendo outra busca. Tente em instantes.')
            buscando.add(ctx.senderId)
            await ctx.reply('🔎 Procurando...').catch(() => {})
            let achados
            try { achados = await play.buscador(ctx.text, 5) } catch (e) {
                if (!(e instanceof musica.ErroMusica)) console.error('[play]', e)
                return ctx.reply(`❌ ${e instanceof musica.ErroMusica ? e.message : 'Não consegui pesquisar agora.'}`)
            } finally { buscando.delete(ctx.senderId) }
            const [melhor, ...outros] = achados
            const botoes = [
                { text: '🎧 Áudio', id: `playaudio ${melhor.id}` },
                { text: '🎬 Vídeo', id: `playvideo ${melhor.id}` }
            ]
            if (outros.length) botoes.push({
                text: '📋 Outros resultados',
                secoes: [{ titulo: 'Baixar o áudio de…', linhas: outros.slice(0, 4).map((o) => ({ titulo: o.titulo, descricao: `${o.canal} • ${musica.formatarDuracao(o.duracao)}`, id: `playaudio ${o.id}` })) }]
            })
            await enviarBotoes(sock, ctx.from, {
                image: { url: musica.capaDe(melhor.id) },
                text: cartao(melhor, achados.length),
                footer: '🎵 Música via YouTube',
                buttons: botoes,
                quoted: msg,
                dono: ctx.senderId
            })
        }
}

module.exports = [
    play,
    { name: 'playaudio', aliases: ['playa'], description: 'Baixa o áudio de uma música (usado pelo botão do #play)', run: iniciar('audio') },
    { name: 'playvideo', aliases: ['playv'], description: 'Baixa o vídeo de uma música (usado pelo botão do #play)', run: iniciar('video') }
]
