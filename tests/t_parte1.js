// Regressões da Parte 1: cada teste reproduz um bug que existia antes.
const fs = require('fs')
const path = require('path')
const { spawn, execFileSync } = require('child_process')

module.exports = async (handler, RAIZ, { tmp }) => {
    const H = require('./_helpers')
    const { teste, secao, criarSock, msgDe, GRUPO } = H
    const J = require(path.join(RAIZ, 'src/lib/jogador'))
    const S = require(path.join(RAIZ, 'src/lib/rpg/social'))
    const P = require(path.join(RAIZ, 'src/lib/rpg/personagem'))
    const { PETS } = require(path.join(RAIZ, 'src/lib/rpg/conteudo-rpg'))
    const DONO = require(path.join(RAIZ, 'configurações/configurações.json')).numerodono[0]
    const cmd = async (t, o = {}, chave = {}) => {
        handler._resetar()
        const s = criarSock(), m = msgDe(t, o)
        Object.assign(m.key, chave)
        await handler(s, m)
        return s.enviados
    }
    const txt = (e) => e.map((x) => (x.delete ? '[APAGOU]' : x.text || '')).join('\n')
    const A = '5577200000001', B = '5577200000002'
    J.criar(A, 'Ana'); J.criar(B, 'Bia')

    secao('Parte 1 — comandos e permissões')
    for (const nome of ['#constructor', '#__proto__', '#toString']) teste(`${nome} não é tratado como comando`, !/erro/i.test(txt(await cmd(nome, { de: A }))))
    const ids = Object.keys(PETS)
    Object.assign(J.pegar(A), { pets: { [ids[0]]: { nivel: 1 }, [ids[1]]: { nivel: 1 } }, petAtivo: ids[1] })
    J.pegar(A).inventario['racao-pet'] = 5
    await cmd('#alimentar', { de: A })
    teste('#alimentar sem nome evolui o pet ATIVO', J.pegar(A).pets[ids[1]].nivel === 2 && J.pegar(A).pets[ids[0]].nivel === 1)
    const lid = '99999999999999'
    const r = await cmd('#backup', { de: lid }, { remoteJid: `${lid}@lid`, remoteJidAlt: `${DONO}@s.whatsapp.net` })
    teste('dono é reconhecido no privado quando vem como @lid', /Backup/.test(txt(r)), txt(r))

    secao('Parte 1 — antilink')
    fs.mkdirSync('dados', { recursive: true })
    const arqAnti = path.join('dados', 'antilink.json')
    fs.writeFileSync(arqAnti, JSON.stringify({ [GRUPO]: true }))
    const apagou = async (t) => (await cmd(t, { grupo: true, de: A })).some((x) => x.delete)
    teste('link simples é apagado', await apagou('veja https://exemplo.com'))
    teste('"#" na frente não libera o link', await apagou('#oi https://exemplo.com'))
    teste('comando comum com link também é apagado', await apagou('#ping https://exemplo.com'))
    teste('convite de grupo é apagado mesmo em #video', await apagou('#video https://chat.whatsapp.com/abc'))
    teste('#verificar <link> continua funcionando', !(await apagou('#verificar https://exemplo.com')))
    fs.rmSync(arqAnti)

    secao('Parte 1 — duelos')
    const saldo = () => [J.pegar(A).moedas, J.pegar(B).moedas]
    const antes = saldo()
    S.desafiar(A, B, GRUPO, 10)
    await cmd('#aceitar', { de: B })
    teste('não dá para aceitar o duelo fora do grupo', S.duelo(A).estado === 'pendente')
    await cmd('#aceitar', { de: B, grupo: true })
    teste('no grupo certo o duelo começa', S.duelo(A).estado === 'ativo')
    await cmd('#fugir', { de: A })
    teste('não dá para agir no duelo fora do grupo', S.duelo(A)?.estado === 'ativo')
    await cmd(`#resetarrpg @${B}`, { de: DONO, mencoes: [B] })
    teste('apagar personagem em duelo cancela o duelo', !S.duelo(A))
    teste('e devolve a aposta de quem ficou', J.pegar(A).moedas === antes[0], `${antes[0]} → ${J.pegar(A).moedas}`)

    secao('Parte 1 — descanso')
    const j = J.pegar(A), t0 = Date.now()
    const max = P.statsDe(j)
    j.vida = 1; j.mana = 0
    const d1 = P.descansar(j, t0)
    teste('recupera 100% de vida e mana', d1.ok && j.vida === max.maxVida && j.mana === max.maxMana)
    j.vida = 1
    const d2 = P.descansar(j, t0 + 60000)
    teste('repetir antes do prazo é negado e informa o tempo', !d2.ok && d2.falta === P.DESCANSO_MS - 60000 && j.vida === 1)
    const copia = JSON.parse(JSON.stringify(j))
    teste('o horário fica na ficha (sobrevive a reinício)', !P.descansar(copia, t0 + 120000).ok)
    teste('libera depois do prazo', P.descansar(copia, t0 + P.DESCANSO_MS).ok)

    secao('Parte 1 — persistência')
    const STORE = JSON.stringify(path.join(RAIZ, 'src/lib/store.js'))
    for (const sinal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
        const nome = 'sinal-' + sinal
        await new Promise((ok) => {
            const p = spawn(process.execPath, ['-e', `const s=require(${STORE}).criarStore('${nome}',{n:0});s.data.n=1;s.salvar();console.log('ok');setInterval(()=>{},1000)`], { cwd: tmp })
            p.stdout.once('data', () => p.kill(sinal))
            p.on('close', ok)
        })
        const arq = path.join(tmp, 'dados', nome + '.json')
        teste(`${sinal} logo após salvar não perde dados`, fs.existsSync(arq) && JSON.parse(fs.readFileSync(arq)).n === 1)
    }
    const no = (codigo) => execFileSync(process.execPath, ['-e', codigo], { cwd: tmp }).toString()
    const dados = path.join(tmp, 'dados')
    fs.writeFileSync(path.join(dados, 'cor.json'), '{"n": 5, quebrado')
    no(`require(${STORE}).criarStore('cor',{n:0}).salvarAgora()`)
    const guardado = fs.readdirSync(dados).find((f) => f.startsWith('cor.json.corrompido-'))
    teste('JSON corrompido é guardado, não sobrescrito', !!guardado && fs.readFileSync(path.join(dados, guardado), 'utf8').includes('quebrado'))
    fs.writeFileSync(path.join(dados, 'rec.json'), '{"n":7}')
    no(`const s=require(${STORE}).criarStore('rec',{n:0});s.data.n=8;s.salvarAgora()`)
    fs.writeFileSync(path.join(dados, 'rec.json'), 'lixo')
    teste('e a cópia .bak é usada para recuperar', no(`process.stdout.write('|'+require(${STORE}).criarStore('rec',{n:0}).data.n)`).endsWith('|7'))

    secao('Parte 1 — figurinha com som e play')
    const figsom = require(path.join(RAIZ, 'src/commands/utilidades/figsom'))
    let resposta = ''
    await figsom.run({}, { message: { videoMessage: { fileLength: 31 * 1024 * 1024 } } }, { prefix: '#', reply: async (t) => { resposta = t } })
    teste('#figsom recusa vídeo acima de 30 MB antes de baixar', /grande demais/.test(resposta))
    const play = require(path.join(RAIZ, 'src/commands/utilidades/play'))[0]
    const original = play.buscador
    let chamadas = 0, soltar
    const trava = new Promise((ok) => { soltar = ok })
    play._resetar()
    play.buscador = async () => { chamadas++; await trava; return [{ id: 'aaaaaaaaaaa', titulo: 'A', canal: 'C', duracao: 1, views: 0 }] }
    const ctx = { senderId: A, from: A, text: 'x', prefix: '#', reply: async () => {} }
    const sock = criarSock()
    const p1 = play.run(sock, {}, ctx), p2 = play.run(sock, {}, ctx)
    soltar(); await Promise.all([p1, p2])
    teste('#play não abre duas buscas da mesma pessoa ao mesmo tempo', chamadas === 1, String(chamadas))
    play.buscador = original
}
