// ============================================================
// 🛡️ REDE — proxy local que só deixa o yt-dlp falar com a INTERNET PÚBLICA
// ------------------------------------------------------------
// O link vem de qualquer pessoa do grupo. Sem esta trava, alguém poderia mandar
// "#video http://192.168.0.1/..." (ou um site que redireciona para lá) e fazer o
// seu celular acessar o roteador ou serviços internos. Como TODO o tráfego do
// download passa por aqui, redirecionamentos também são conferidos.
// ============================================================
const http = require('http')
const net = require('net')
const dns = require('dns').promises

const lista = (regras, tipo) => { const b = new net.BlockList(); for (const [ip, bits] of regras) b.addSubnet(ip, bits, tipo); return b }
const V4_INTERNOS = lista([['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
    ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]], 'ipv4')
// em IPv6 é o contrário: só libera o bloco público (2000::/3), sem os trechos especiais
const V6_PUBLICOS = lista([['2000::', 3]], 'ipv6')
const V6_ESPECIAIS = lista([['2001::', 32], ['2001:db8::', 32], ['2002::', 16]], 'ipv6')

function ipPublico(ip) {
    const v = net.isIP(ip)
    if (v === 4) return !V4_INTERNOS.check(ip, 'ipv4')
    if (v === 6) return V6_PUBLICOS.check(ip, 'ipv6') && !V6_ESPECIAIS.check(ip, 'ipv6')
    return false
}

const PORTAS = new Set([80, 443, 8080, 8443])

// Resolve o nome e devolve o IP a usar; lança erro se apontar para rede interna.
// Conectamos no IP já conferido (o DNS não pode "mudar de ideia" depois).
async function resolverSeguro(host, porta, { permitir = ipPublico, portas = PORTAS } = {}) {
    if (portas && !portas.has(porta)) throw new Error('porta bloqueada')
    const nome = String(host).replace(/^\[|\]$/g, '')
    const ips = net.isIP(nome) ? [{ address: nome }] : await dns.lookup(nome, { all: true })
    if (!ips.length || !ips.every((x) => permitir(x.address))) throw new Error('endereço interno bloqueado')
    return ips[0].address
}

function criarProxy(opcoes = {}) {
    const abertos = new Set()
    const server = http.createServer(async (req, res) => {
        try {
            const u = new URL(req.url)
            if (u.protocol !== 'http:') throw new Error('protocolo bloqueado')
            const porta = Number(u.port || 80)
            const ip = await resolverSeguro(u.hostname, porta, opcoes)
            const headers = { ...req.headers, host: u.host }
            delete headers['proxy-connection']
            const saida = http.request({ host: ip, port: porta, method: req.method, path: u.pathname + u.search, headers }, (r) => {
                res.writeHead(r.statusCode, r.headers)
                r.pipe(res)
            })
            saida.on('error', () => res.destroy())
            req.pipe(saida)
        } catch {
            res.writeHead(403); res.end('bloqueado')
        }
    })
    // HTTPS chega como CONNECT: abre um túnel só se o destino for público
    server.on('connect', async (req, cliente, inicio) => {
        cliente.on('error', () => {})
        try {
            const u = new URL('https://' + req.url)
            const porta = Number(u.port || 443)
            const ip = await resolverSeguro(u.hostname, porta, opcoes)
            const destino = net.connect(porta, ip, () => {
                cliente.write('HTTP/1.1 200 Connection Established\r\n\r\n')
                if (inicio.length) destino.write(inicio)
                destino.pipe(cliente); cliente.pipe(destino)
            })
            abertos.add(destino)
            destino.on('error', () => cliente.destroy())
            destino.on('close', () => { abertos.delete(destino); cliente.destroy() })
            cliente.on('close', () => destino.destroy())
        } catch {
            cliente.end('HTTP/1.1 403 Forbidden\r\n\r\n')
        }
    })
    server.on('connection', (s) => { abertos.add(s); s.on('close', () => abertos.delete(s)) })

    return new Promise((resolve, reject) => {
        server.once('error', reject)
        server.listen(0, '127.0.0.1', () => resolve({
            url: `http://127.0.0.1:${server.address().port}`,
            fechar: () => { for (const s of abertos) s.destroy(); server.close() }
        }))
    })
}

module.exports = { ipPublico, resolverSeguro, criarProxy }
