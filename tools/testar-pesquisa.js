// Diagnóstico das fontes reais:  node tools/testar-pesquisa.js [termos]
const { FONTES } = require('../src/lib/pesquisa/fontes')
const seguranca = require('../src/lib/pesquisa/seguranca')
;(async () => {
    const termo = process.argv.slice(2).join(' ') || 'brasil'
    console.log(`Testando as fontes com "${termo}"...\n`)
    for (const [nome, fn] of Object.entries(FONTES)) {
        try {
            const r = await fn(termo)
            console.log(`${r.length ? '✅' : '⚠️'} ${nome.padEnd(16)} ${r.length} resultado(s)${r[0] ? ' — ' + r[0].titulo : ''}`)
        } catch (e) { console.log(`❌ ${nome.padEnd(16)} ${e.response?.status ? 'HTTP ' + e.response.status : e.code || e.message}`) }
    }
    const d = await seguranca.servicos.dnsFamilia('wikipedia.org')
    console.log(`\n${d === false ? '✅' : '⚠️'} filtro de links (DNS 1.1.1.3): ${d === false ? 'funcionando' : 'sem resposta (sua rede pode bloquear; a análise local continua valendo)'}`)
})()
