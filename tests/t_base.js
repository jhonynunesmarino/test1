const { teste, secao } = require('./_helpers')
const fs = require('fs'), path = require('path')
const { execFileSync } = require('child_process')
module.exports = async (handler, RAIZ) => {
    secao('Sintaxe')
    const js = (d, o = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name === 'node_modules' || e.name.startsWith('.')) continue; const p = path.join(d, e.name); e.isDirectory() ? js(p, o) : e.name.endsWith('.js') && o.push(p) } return o }
    const arq = js(RAIZ); let bad = 0
    for (const f of arq) { try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }) } catch (e) { bad++; teste(path.relative(RAIZ, f), false, String(e.stderr).slice(0, 200)) } }
    teste(`${arq.length} arquivos com sintaxe válida`, bad === 0)
    secao('Segurança estática')
    const fonte = arq.filter((f) => !f.includes(path.sep + 'tests' + path.sep)).map((f) => fs.readFileSync(f, 'utf8')).join('\n')
    teste('nenhum eval()', !/\beval\s*\(/.test(fonte))
    teste('nenhum new Function()', !/new\s+Function\s*\(/.test(fonte))
    secao('Carregador')
    const commands = require(path.join(RAIZ, 'src/commands'))
    const lista = commands[Symbol.for('garcom.lista')]
    teste(`${lista.length} comandos carregados (≥80)`, lista.length >= 80)
    const nomes = new Set(); let dup = 0
    for (const c of lista) for (const n of [c.name || c.nome, ...(c.aliases || [])].filter(Boolean)) { if (nomes.has(n)) dup++; nomes.add(n) }
    teste('sem nomes/aliases duplicados', dup === 0, String(dup))
    for (const n of ['menu', 'criar', 'ficha', 'cacar', 'd20', 'rolar', 'forca', 'ligue4', 'batalha', '21', 'ppt', 'adivinha', 'quiz', 'verdade', 'duelo', 'guilda', 'rank', 'comandos'])
        teste(`existe #${n}`, !!commands[n])
}
