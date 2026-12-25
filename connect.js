// =====================================================================
// connect.js — conexão com o WhatsApp (código de pareamento) + reconexão
// =====================================================================
// 1ª vez: pede seu número e mostra um CÓDIGO de 8 letras. No WhatsApp:
//   Aparelhos conectados > Conectar com número de telefone > digite o código.
// (QR Code não serve quando o bot roda no mesmo celular que o WhatsApp.)
// Depois a sessão fica salva em database/nero-qr e não pede mais nada.
// =====================================================================
const {
    makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
    makeCacheableSignalKeyStore
} = require('@itsliaaa/baileys')
const NodeCache = require('node-cache')
const readline = require('readline')
const pino = require('pino')

const handler = require('./handler')
const ui = require('./src/ui/terminal')
const boot = require('./src/services/boot') // agenda/lembretes + boas-vindas

const PASTA_SESSAO = './database/nero-qr'
const msgRetryCounterCache = new NodeCache({ stdTTL: 3600, checkperiod: 120 })

const perguntar = (t) => new Promise((ok) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    rl.question(t, (r) => { rl.close(); ok(r) })
})

let tentativas = 0
let jaConectou = false
const INICIO = Date.now()

async function conectar() {
    const { state, saveCreds } = await useMultiFileAuthState(PASTA_SESSAO)
    const { version } = await fetchLatestBaileysVersion()
    const logger = pino({ level: 'silent' })

    const sock = makeWASocket({
        version,
        logger,
        auth: {
            creds: state.creds,
            keys: makeCacheableSignalKeyStore(state.keys, logger)
        },
        browser: ['Ubuntu', 'Chrome', '20.0.04'],
        msgRetryCounterCache,
        markOnlineOnConnect: false,
        syncFullHistory: false
    })

    sock.ev.on('creds.update', saveCreds)

    // Primeira vez (sem sessão): pede o número e gera o código
    if (!sock.authState.creds.registered) {
        let numero = String(await perguntar('📞 Seu número com DDI (código do país), sem +: ')).replace(/\D/g, '')
        if (!numero) throw new Error('Número não informado.')
        if (numero.length < 10) throw new Error('Número inválido: use DDI + DDD + número (ex: 5544999999999).')

        // pequeno atraso: o socket precisa terminar de abrir antes de pedir o código
        await new Promise((r) => setTimeout(r, 3000))
        const codigo = await sock.requestPairingCode(numero)
        ui.codigoPareamento(codigo?.match(/.{1,4}/g)?.join('-') || codigo)
    }
    ui.aguardar('Conectando ao WhatsApp...')

    sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
        if (connection === 'open') {
            tentativas = 0
            // a tela completa aparece na 1ª conexão; reconexões mostram só uma linha
            if (!jaConectou) ui.conectado({ numero: sock.user?.id?.split(/[:@]/)[0], inicio: INICIO })
            else ui.ok('Reconectado ao WhatsApp.')
            jaConectou = true
            boot.aoConectar(sock)
        }

        if (connection === 'close') {
            boot.aoDesconectar()
            const codigo = lastDisconnect?.error?.output?.statusCode

            if (codigo === DisconnectReason.loggedOut) {
                ui.parar()
                console.log('🔴 Sessão encerrada. Apague a pasta database/nero-qr e rode de novo.')
                return process.exit(1)
            }
            ui.parar()
            if (++tentativas > 10) {
                console.log('🔴 Muitas falhas seguidas. Confira a internet e rode npm start.')
                return process.exit(1)
            }
            console.log(`🟡 Conexão caiu (${codigo || '?'}). Reconectando (${tentativas}/10)...`)
            setTimeout(() => conectar().catch((e) => console.error('[reconexão]', e.message)), 3000)
        }
    })

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return
        for (const msg of messages) {
            // try/catch por mensagem: uma com erro não trava as outras do lote
            try { await handler(sock, msg) } catch (e) { console.error('[handler]', e) }
        }
    })
}

module.exports = conectar
