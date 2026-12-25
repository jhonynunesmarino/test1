// =====================================================================
// tests/run.js — npm test  (sem WhatsApp e sem internet: socket falso)
// Os bancos JSON de teste ficam numa pasta temporária, nunca em ./dados.
// =====================================================================
const fs = require('fs'), os = require('os'), path = require('path')
const { execFileSync } = require('child_process')
const RAIZ = path.resolve(__dirname, '..')
for (const d of fs.readdirSync(os.tmpdir())) if (d.startsWith('bot-test-')) fs.rmSync(path.join(os.tmpdir(), d), { recursive: true, force: true })
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bot-test-'))
process.chdir(tmp)   // ANTES de carregar as libs: o store calcula a pasta no require

const H = require('./_helpers')
const { teste, secao, placar } = H

const SUITES = (process.argv[2] ? process.argv.slice(2) : ['t_base', 't_dados', 't_brincadeiras', 't_minijogos', 't_rpg', 't_menus', 't_robustez', 't_global', 't_expansao', 't_video', 't_pesquisa', 't_play', 't_parte1', 't_grupos', 't_aluguel', 't_atalhos', 't_midia', 't_novidades', 't_v3', 't_extras'])
;(async () => {
    const logOriginal = console.log
    const quieto = (f) => { console.log = () => {}; try { return f() } finally { console.log = logOriginal } }
    const handler = quieto(() => require(path.join(RAIZ, 'handler.js')))
    for (const s of SUITES) {
        const arq = path.join(__dirname, s + '.js')
        if (!fs.existsSync(arq)) continue
        try { await require(arq)(handler, RAIZ, { tmp }) } catch (e) { teste(`${s} executou sem exceção`, false, e.stack) }
    }
    console.log(`\n${placar.falhas ? '❌' : '✅'} ${placar.ok} ok, ${placar.falhas} falhas`)
    if (placar.falhas) console.log('Falhas:\n - ' + placar.lista.join('\n - '))
    setTimeout(() => process.exit(placar.falhas ? 1 : 0), 700)
})()
