// =====================================================================
// handler.js — recebe CADA mensagem, monta o "contexto" e chama o comando
// =====================================================================
// O contexto (ctx) que todo comando recebe é o mesmo do GARÇOM antigo:
//   { from, sender, senderId, args, text, pushname, reply,
//     isGroup, isAdmin, isDono, isDonoOuAdmin, isBotAdmin,
//     participants, groupMetadata, msg, body, command, prefix, sock }
// Por isso os comandos copiados do bot antigo funcionam sem mudar nada.
// =====================================================================
const fs = require('fs')
const path = require('path')
const commands = require('./src/commands')
const { prefix, numerodono } = require('./configurações/configurações.json')
const interceptadores = require('./src/lib/interceptadores')
const grupos = require('./src/lib/grupos')
const motor = require('./src/lib/minijogos/motor')
const aluguel = require('./src/lib/aluguel')
const { canonico, aprender } = require('./src/lib/identidade')
const { limitar } = require('./src/lib/limite')
const opcoes = require('./src/lib/opcoes')
const { enviarBotoes, citavel } = require('./src/utils/interactive')

// Só dígitos de um JID: "5544999@s.whatsapp.net:12" -> "5544999"
const normalizarId = (jid) => String(jid || '').trim().split(':')[0].split('@')[0].replace(/\D/g, '')

// Conjunto de donos (aceita um número ou uma lista no JSON)
const DONOS = new Set([].concat(numerodono || []).map(normalizarId).filter(Boolean))

// ---------------------------------------------------------------------
// Cache de 5s dos dados do grupo (evita perguntar ao WhatsApp a cada msg)
// ---------------------------------------------------------------------
const cacheGrupo = new Map()
async function obterGroupMetadata(sock, jid) {
    const salvo = cacheGrupo.get(jid)
    if (salvo && Date.now() - salvo.at < 5000) return salvo.metadata
    const metadata = await sock.groupMetadata(jid)
    cacheGrupo.set(jid, { at: Date.now(), metadata })
    return metadata
}

// ---------------------------------------------------------------------
// Texto da mensagem (inclui legenda e resposta de botões)
// ---------------------------------------------------------------------
// Devolve { texto, botao }: `botao` é true quando o texto veio do clique em um botão/lista.
function pegarEntrada(m) {
    let botao = ''
    try {
        const json = m.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson
        if (json) botao = JSON.parse(json).id || ''
    } catch { /* JSON inválido: ignora */ }
    const doBotao =
        m.buttonsResponseMessage?.selectedButtonId ||
        m.templateButtonReplyMessage?.selectedId ||
        m.listResponseMessage?.singleSelectReply?.selectedRowId ||
        botao || ''
    if (doBotao) return { texto: String(doBotao), botao: true }
    return {
        texto: m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || '',
        botao: false
    }
}
const pegarTexto = (m) => pegarEntrada(m).texto

// ---------------------------------------------------------------------
// Proteções contra cliques repetidos e comandos simultâneos
// ---------------------------------------------------------------------
// 1) o mesmo id de mensagem nunca é processado duas vezes (reentrega do WhatsApp)
const vistos = new Map()
function jaProcessado(id, agora = Date.now()) {
    if (!id) return false
    if (vistos.has(id)) return true
    vistos.set(id, agora)
    if (vistos.size > 3000) for (const [k, t] of vistos) if (agora - t > 120000) vistos.delete(k)
    return false
}
// 2) duplo toque no mesmo botão (mesmo jogador, mesma ação, <700 ms) conta uma vez só
const cliques = new Map()
function cliqueDuplicado(chave, agora = Date.now()) {
    const t = cliques.get(chave) || 0
    cliques.set(chave, agora)
    if (cliques.size > 2000) for (const [k, v] of cliques) if (agora - v > 5000) cliques.delete(k)
    return agora - t < 700
}
// 3) fila por jogador: comandos do mesmo jogador rodam em ordem (ninguém "intercala" ações);
//    jogadores diferentes não esperam um pelo outro. Um comando travado libera a fila em 30 s.
const filas = new Map()
function emFila(chave, fn) {
    const anterior = filas.get(chave) || Promise.resolve()
    const atual = anterior.then(() => Promise.race([fn(), new Promise((r) => setTimeout(r, 30000).unref?.())]))
    filas.set(chave, atual)
    atual.finally(() => { if (filas.get(chave) === atual) filas.delete(chave) }).catch(() => {})
    return atual
}

// ---------------------------------------------------------------------
// AntiLink: o comando #antilink só liga/desliga (dados/antilink.json);
// quem apaga o link é este trecho. Relê o arquivo só se ele mudou.
// ---------------------------------------------------------------------
const ARQ_ANTILINK = path.join(process.cwd(), 'dados', 'antilink.json')
const antiLink = { data: {}, mtimeMs: 0 }
function antiLinkLigado(grupo) {
    try {
        const mtimeMs = fs.statSync(ARQ_ANTILINK).mtimeMs
        if (mtimeMs !== antiLink.mtimeMs) {
            antiLink.data = JSON.parse(fs.readFileSync(ARQ_ANTILINK, 'utf8')) || {}
            antiLink.mtimeMs = mtimeMs
        }
    } catch { /* arquivo ainda não existe */ }
    return antiLink.data[grupo] === true
}
const TEM_LINK = /(https?:\/\/|www\.|chat\.whatsapp\.com\/|t\.me\/|discord\.gg\/|discord\.com\/invite\/)/i
const CONVITE = /(chat\.whatsapp\.com\/|t\.me\/|discord\.gg\/|discord\.com\/invite\/)/i
const COMANDOS_COM_LINK = new Set(['video', 'verificar', 'pesquisar'])

// =====================================================================
module.exports = async function handler(sock, msg) {
    if (!msg?.message || msg.key.fromMe) return

    // Mensagens temporárias / de visualização única vêm "embrulhadas"
    msg.message =
        msg.message.ephemeralMessage?.message ||
        msg.message.viewOnceMessage?.message ||
        msg.message.viewOnceMessageV2?.message ||
        msg.message

    const from = msg.key.remoteJid
    if (!from || from === 'status@broadcast') return

    const isGroup = from.endsWith('@g.us')
    const sender = isGroup ? (msg.key.participant || msg.participant) : from
    if (!sender) return

    if (jaProcessado(msg.key.id && `${from}:${msg.key.id}`)) return

    const entrada = pegarEntrada(msg.message)
    let body = String(entrada.texto || '').trimStart()
    let viaBotao = entrada.botao
    aprender(sender, msg.key.participantAlt, isGroup ? '' : msg.key.remoteJidAlt)
    const senderId0 = canonico(normalizarId(sender))

    // Resposta numérica ("1") a um menu que foi enviado como texto numerado (botões falharam)
    if (!viaBotao && /^\d{1,2}$/.test(body.trim()) && !interceptadores.emJogo(from, senderId0)) {
        const alvoNum = opcoes.resolver(from, senderId0, body.trim())
        if (alvoNum) { body = alvoNum; viaBotao = true }
    }
    if (viaBotao && !body.startsWith(prefix)) body = prefix + body.trim()
    if (viaBotao && cliqueDuplicado(`${senderId0}|${from}|${body}`)) return

    const isCmd = body.startsWith(prefix)
    const [primeira = '', ...args] = body.slice(prefix.length).trim().split(/\s+/)
    let command = primeira.toLowerCase()
    // "#Caçar" e "#Missões" valem como "#cacar" e "#missoes"
    if (!Object.hasOwn(commands, command)) {
        const semAcento = command.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        if (Object.hasOwn(commands, semAcento)) command = semAcento
    }
    const text = args.join(' ')

    const senderId = senderId0
    const rawId = normalizarId(sender)
    // no privado o WhatsApp novo pode entregar o remetente como @lid; o número vem em remoteJidAlt
    const isDono = [rawId, normalizarId(msg.key.participantAlt), isGroup ? '' : normalizarId(msg.key.remoteJidAlt)].some((id) => DONOS.has(id))
    // hasOwn: "#constructor" ou "#__proto__" não são comandos
    const comando = isCmd && Object.hasOwn(commands, command) ? commands[command] : null

    // 💳 Aluguel: grupo sem aluguel em dia só recebe o aviso (o dono passa sempre)
    if (isGroup && !isDono && !aluguel.liberado(from) && comando?.name !== 'aluguel') {
        if (comando && limitar(`${from}:aluguel`, 10 * 60 * 1000)) {
            await sock.sendMessage(from, { text: `⛔ *O bot não está ativo neste grupo.*\n${aluguel.comoPagar(prefix)}` })
        }
        return
    }

    // Só pergunta os dados do grupo quando realmente precisa
    const precisaGrupo = isGroup && (comando || antiLinkLigado(from))
    let groupMetadata = null
    let participants = []
    if (precisaGrupo) {
        try {
            groupMetadata = await obterGroupMetadata(sock, from)
            participants = groupMetadata?.participants || []
            for (const p of participants) aprender(p?.id, p?.lid, p?.phoneNumber)
        } catch (e) {
            console.log('⚠️ Não foi possível obter os participantes:', e.message)
        }
    }

    // Admin: o WhatsApp novo identifica por id OU por lid, então testa os dois
    const acha = (alvos) => participants.find((p) => {
        const ids = [normalizarId(p?.id), normalizarId(p?.lid), normalizarId(p?.phoneNumber)]
        return alvos.some((a) => a && ids.includes(a))
    })
    const isAdmin = Boolean(isGroup && acha([rawId, normalizarId(msg.key.participantAlt)])?.admin)
    const isBotAdmin = Boolean(isGroup && acha([normalizarId(sock.user?.id), normalizarId(sock.user?.lid)])?.admin)
    const isDonoOuAdmin = isDono || isAdmin
    // todos os ids conhecidos de quem falou (número e @lid)
    const ids = [rawId, normalizarId(msg.key.participantAlt), isGroup ? '' : normalizarId(msg.key.remoteJidAlt)].filter(Boolean)
    // restrições do grupo (o dono do bot passa sempre)
    const liberado = (nome) => !isGroup || isDono || grupos.permitido(from, nome)

    // Responder a um clique de botão: nunca cita a própria resposta do botão (o envio falharia)
    const reply = (t) => sock.sendMessage(from, { text: t }, citavel(msg) ? { quoted: msg } : {})
    const sockCmd = citavel(msg) ? sock : new Proxy(sock, {
        get(alvo, prop) {
            if (prop === 'sendMessage') return (jid, conteudo, opts = {}) => alvo.sendMessage(jid, conteudo, opts && opts.quoted === msg ? { ...opts, quoted: undefined } : opts)
            const v = alvo[prop]
            return typeof v === 'function' ? v.bind(alvo) : v
        }
    })

    // 🔗 AntiLink (donos e admins podem mandar link)
    // Prefixo "#" não libera link: só os comandos que precisam de um link, e nunca para convite de grupo
    const linkPermitido = comando && liberado(comando.name) && COMANDOS_COM_LINK.has(comando.name) && !CONVITE.test(body)
    if (isGroup && antiLinkLigado(from) && TEM_LINK.test(body) && !isDono && !isAdmin && !linkPermitido) {
        try {
            await sock.sendMessage(from, { delete: msg.key })
            await sock.sendMessage(from, {
                text: `🚫 *ANTILINK*\n\n@${rawId}\n\n❌ Links não são permitidos neste grupo.`,
                mentions: [sender]
            })
        } catch (e) {
            console.log('⚠️ Erro ao remover link:', e.message)
        }
        return
    }

    // Mensagem SEM prefixo: pode ser uma jogada de minijogo ("a", "3", "B5", "pedir")
    // ou a jogada escondida do duelo de pedra-papel-tesoura no privado.
    // (hook novo; só consulta salas em memória, então é barato)
    if (!isCmd) {
        // jogo bloqueado no grupo também para as jogadas sem prefixo da partida aberta
        const sala = isGroup && motor.obter(from)
        if (sala && !liberado(sala.jogo === 'vinteum' ? '21' : sala.jogo)) return
        try { await interceptadores.aoMensagem(sock, msg, { from, sender, senderId, body, isGroup }) }
        catch (e) { console.error('[handler] erro em jogada de minijogo:', e) }
        return
    }

    if (!comando) {
        // Clique em botão antigo/inexistente: responde em vez de ficar mudo
        if (viaBotao) {
            const aviso = `⚠️ Essa opção não existe mais (*${body.split(/\s+/)[0]}*). Abra o menu para continuar.`
            try { await enviarBotoes(sockCmd, from, { text: aviso, buttons: [{ text: '🏰 Menu', id: 'menu' }], dono: senderId }) } catch { /* sem resposta possível */ }
        }
        return
    }

    if (!liberado(comando.name)) {
        // um aviso a cada 30 s por pessoa: comando bloqueado não pode virar flood
        if (grupos.obter(from).avisar && limitar(`${senderId}|${from}:bloqueado`, 30000)) await reply(`⛔ *${prefix}${command}* não está liberado neste grupo.`)
        return
    }

    await emFila(senderId, () => executar())

    async function executar() {
    try {
        await comando.run(sockCmd, msg, {
            from, sender, senderId, args, text, pushname: msg.pushName || 'Usuário', reply,
            isGroup, isAdmin, isDono, isDonoOuAdmin, isBotAdmin,
            participants, groupMetadata, msg, body, command, prefix, sock: sockCmd, viaBotao, ids
        })
    } catch (e) {
        console.error(`[handler] erro em ${prefix}${command}:`, e)
        try {
            await enviarBotoes(sockCmd, from, { text: '❌ Ocorreu um erro ao executar essa ação. Seu personagem não foi prejudicado; tente de novo.', buttons: [{ text: '🔄 Tentar de novo', id: body.slice(prefix.length) }, { text: '🏰 Menu', id: 'menu' }], dono: senderId })
        } catch { reply('❌ Ocorreu um erro ao executar o comando.').catch(() => {}) }
    }
    }
}

// Só para testes: zera as proteções em memória (ids vistos e duplo clique)
module.exports._resetar = () => { vistos.clear(); cliques.clear(); filas.clear() }
