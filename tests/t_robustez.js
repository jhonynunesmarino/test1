const { teste, secao, criarSock, msgDe, GRUPO, admins } = require('./_helpers')
const path = require('path'), fs = require('fs'), os = require('os')
const { execFileSync } = require('child_process')
module.exports = async (handler, RAIZ, { tmp }) => {
    const L = (m) => require(path.join(RAIZ, 'src/lib/' + m))
    const limite = L('limite'), J = L('jogador'), perfil = L('perfil')
    const cmd = async (t, o = {}, parts = []) => { limite._limpar(); const s = criarSock(parts); await handler(s, msgDe(t, o)); return s.enviados.map((e) => e.text || '').join('\n') }

    secao('Permissões')
    const DONO = require(path.join(RAIZ, 'configurações/configurações.json')).numerodono[0], ID = '5566111111111'
    await cmd('#criar guerreiro Alvo', { de: ID })
    const m0 = J.pegar(ID).moedas
    teste('não-dono não usa #darmoedas', (await cmd(`#darmoedas @${ID} 500`, { de: ID, mencoes: [ID] }), J.pegar(ID).moedas === m0))
    await cmd('#criar mago Dono', { de: DONO })
    const r = await cmd(`#darmoedas @${ID} 500`, { de: DONO, mencoes: [ID] })
    teste('dono usa #darmoedas', J.pegar(ID).moedas === m0 + 500, r)
    await cmd(`#darmoedas @${ID} -999999`, { de: DONO, mencoes: [ID] })
    teste('#darmoedas negativo não deixa saldo negativo', J.pegar(ID).moedas >= 0)
    await cmd(`#darmoedas @${ID} abc`, { de: DONO, mencoes: [ID] })
    teste('#darmoedas inválido ignorado', Number.isFinite(J.pegar(ID).moedas))
    await cmd(`#daritem @${ID} pocao-vida-g 3`, { de: DONO, mencoes: [ID] })
    teste('dono usa #daritem', J.pegar(ID).inventario['pocao-vida-g'] === 3)
    await cmd(`#daritem @${ID} inexistente 3`, { de: DONO, mencoes: [ID] })
    teste('#daritem com item inexistente ignorado', !J.pegar(ID).inventario.inexistente)
    const par = admins('5566111111111')
    const antes = await cmd('#desistir', { grupo: true, de: ID }, par)
    teste('comando de admin funciona para admin do grupo', antes.length > 0)
    teste('#resetarrpg não-dono não apaga', (await cmd(`#resetarrpg @${ID}`, { de: ID, mencoes: [ID] }), !!J.pegar(ID)))

    secao('Entradas hostis')
    for (const t of ['#', '#   ', '#' + 'a'.repeat(5000), '#d20 ' + 'x'.repeat(10000), '#rolar ' + '9'.repeat(500) + 'd6', '#comprar ' + '\u0000'.repeat(10), '#transferir @ 1e999', '#criar ' + '\u202e'.repeat(30), '#sorteio ' + ','.repeat(2000), '#ppt @@@@', '#quiz\n#quiz', '#forca ñ'])
        teste(`não quebra com ${JSON.stringify(t.slice(0, 22))}`, await (async () => { try { await cmd(t, { grupo: true, de: ID }); return true } catch (e) { return false } })())
    teste('mensagem sem texto/mídia é ignorada', await (async () => { const s = criarSock(); await handler(s, { key: { remoteJid: GRUPO, participant: ID + '@s.whatsapp.net', id: 'x' }, message: {} }); return true })())
    teste('mensagem sem key.participant em grupo não derruba', await (async () => { try { const s = criarSock(); await handler(s, { key: { remoteJid: GRUPO, id: 'y' }, message: { conversation: '#ping' } }); return true } catch { return false } })())

    secao('Persistência')
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bot-persist-'))
    const roda = (codigo) => execFileSync(process.execPath, ['-e', codigo], { cwd: dir, env: { ...process.env }, encoding: 'utf8' })
    const base = `const R=${JSON.stringify(RAIZ)};const L=require(R+'/src/lib/jogador');const E=require(R+'/src/lib/rpg/economia');const P=require(R+'/src/lib/perfil');`
    roda(base + `const j=L.criar('5544123456789','Persis','mago');j.moedas=777;E.addItem(j,'pocao-vida-g',2);L.salvar();P.obter('5544123456789','Persis');P.registrarJogo&&P.registrarJogo('5544123456789','forca','v');setTimeout(()=>process.exit(0),800)`)
    teste('arquivo dados/rpg.json foi gravado', fs.existsSync(path.join(dir, 'dados', 'rpg.json')))
    teste('sem arquivos .tmp sobrando', !fs.readdirSync(path.join(dir, 'dados')).some((f) => f.endsWith('.tmp')))
    const lido = roda(base + `const j=L.pegar('5544123456789');console.log(JSON.stringify({m:j&&j.moedas,n:j&&j.nome,i:j&&j.inventario['pocao-vida-g'],v:P.obter('5544123456789').jogos}));process.exit(0)`)
    const o = JSON.parse(lido.trim().split('\n').pop())
    teste('após reiniciar: personagem, moedas e inventário preservados', o.m === 777 && o.n === 'Persis' && o.i === 2, lido)
    teste('após reiniciar: perfil/ranking de minijogos preservado', o.v && o.v.forca && o.v.forca.v === 1, lido)
    fs.writeFileSync(path.join(dir, 'dados', 'rpg.json'), '{ corrompido')
    let sobreviveu = true; try { roda(base + `L.pegar('1');process.exit(0)`) } catch { sobreviveu = false }
    teste('arquivo corrompido não impede o bot de iniciar', sobreviveu)
    fs.rmSync(dir, { recursive: true, force: true })

    secao('Pacote limpo')
    for (const f of ['dados', 'node_modules', 'sessao', 'session', 'auth', '.env'])
        teste(`projeto não contém ${f}/ com dados pessoais`, f === 'node_modules' || !fs.existsSync(path.join(RAIZ, f)) || fs.readdirSync(path.join(RAIZ, f)).every((x) => x === '.gitkeep'))
    const cfg = JSON.parse(fs.readFileSync(path.join(RAIZ, 'configurações', 'configurações.json'), 'utf8'))
    teste('numerodono é o placeholder (sem número real)', cfg.numerodono.every((n) => /^5500000000000$|^0+$/.test(n)), JSON.stringify(cfg.numerodono))
}
