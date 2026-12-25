// ETAPA 4 — 100 comandos de datas, finanças, cotidiano e verificadores
const { criar, falha, fmt, dinheiro, num, nums, inteiro, itens, rnd } = require('./_base')

const DIA = 86400000
const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']
const MESES = 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ')
// datas são tratadas como UTC ao meio-dia (evita erro de fuso)
const D = (a, m, d) => new Date(Date.UTC(a, m - 1, d, 12))
const hoje = () => { const [a, m, d] = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).split('-').map(Number); return D(a, m, d) }
const data = (t) => {
    const s = String(t).trim().toLowerCase()
    if (s === 'hoje') return hoje()
    const x = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/) || falha('Use a data assim: 25/12/2026')
    const r = D(+x[3], +x[2], +x[1])
    return r.getUTCDate() === +x[1] && r.getUTCMonth() === +x[2] - 1 && +x[3] >= 1583 ? r : falha('Essa data não existe.')
}
const br = (d) => `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`
const dias = (a, b) => Math.round((b - a) / DIA)
const mais = (d, n) => new Date(d.getTime() + n * DIA)
const maisMeses = (d, n) => { const a = d.getUTCFullYear(), m = d.getUTCMonth() + n; const ult = new Date(Date.UTC(a, m + 1, 0, 12)).getUTCDate(); return new Date(Date.UTC(a, m, Math.min(d.getUTCDate(), ult), 12)) }
const completa = (d) => `${SEMANA[d.getUTCDay()]}, ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}`
const bissexto = (a) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0
const ano = (s) => s ? inteiro(num(s), 1583, 4000) : hoje().getUTCFullYear()
// Páscoa (algoritmo gregoriano anônimo)
const pascoa = (y) => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mes = Math.floor((h + l - 7 * m + 114) / 31); return D(y, mes, ((h + l - 7 * m + 114) % 31) + 1) }
const nesimo = (a, m, semana, n) => { const p = D(a, m, 1); return D(a, m, 1 + (semana - p.getUTCDay() + 7) % 7 + (n - 1) * 7) }
const idade = (n, ref = hoje()) => { if (n > ref) falha('A data precisa ser no passado.'); let a = ref.getUTCFullYear() - n.getUTCFullYear(); if (maisMeses(n, a * 12) > ref) a--; return a }
const proximo = (dd, mm) => { const h = hoje(); let r = D(h.getUTCFullYear(), mm, dd); if (r < h) r = D(h.getUTCFullYear() + 1, mm, dd); return r }
const minutos = (t) => { const x = String(t).trim().match(/^(\d{1,3}):([0-5]\d)$/) || falha('Use hora assim: 08:30'); return +x[1] * 60 + +x[2] }
const hm = (m) => `${m < 0 ? '-' : ''}${String(Math.floor(Math.abs(m) / 60)).padStart(2, '0')}:${String(Math.abs(m) % 60).padStart(2, '0')}`
const n = (s, k) => { const l = nums(s, k); return l.every((x) => x >= 0) ? l : falha('Use valores positivos.') }
const pos = (x) => x > 0 ? x : falha('O valor precisa ser maior que zero.')
const prazo = (x) => inteiro(x, 1, 1200)
const dig = (s) => s.replace(/[.\-/\s()+]/g, '')
// dígito verificador módulo 11
const dv = (base, pesos) => { const r = [...base].reduce((a, c, i) => a + Number(c) * pesos[i], 0) % 11; return r < 2 ? 0 : 11 - r }
const seq = (ini, len) => Array.from({ length: len }, (_, i) => ini - i)

const festa = (nome, rotulo, dd, mm) => [nome, `Quantos dias faltam para ${rotulo}`, '', () => { const p = proximo(dd, mm), f = dias(hoje(), p); return f === 0 ? `🎉 Hoje é ${rotulo}!` : `📅 Faltam *${f}* dia(s) para ${rotulo} (${br(p)}).` }]
const movel = (nome, rotulo, f) => [nome, `Data de ${rotulo} (opcional: ano)`, '', (s) => `📅 ${rotulo} ${ano(s)}: *${br(f(ano(s)))}* (${SEMANA[f(ano(s)).getUTCDay()]})`, { opcional: true }]

module.exports = criar('etapa4', [
    ['hojee', 'Data de hoje por extenso', '', () => `📅 ${completa(hoje())}`],
    ['agorahora', 'Hora atual de Brasília', '', () => `🕒 ${new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo' })} (Brasília)`],
    ['fuso', 'Hora em uma cidade: tóquio, londres...', 'tóquio', (s) => { const z = { toquio: 'Asia/Tokyo', londres: 'Europe/London', lisboa: 'Europe/Lisbon', 'nova york': 'America/New_York', paris: 'Europe/Paris', manaus: 'America/Manaus', dubai: 'Asia/Dubai', sydney: 'Australia/Sydney', 'los angeles': 'America/Los_Angeles', 'buenos aires': 'America/Argentina/Buenos_Aires', luanda: 'Africa/Luanda', brasilia: 'America/Sao_Paulo' }, k = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); if (!z[k]) falha(`Cidades: ${Object.keys(z).join(', ')}`); return `🌍 ${s}: ${new Date().toLocaleString('pt-BR', { timeZone: z[k] })}` }],
    ['diasemana', 'Dia da semana de uma data', '07/09/1822', (s) => `${br(data(s))} é *${SEMANA[data(s).getUTCDay()]}*`],
    ['extenso', 'Data por extenso', '25/12/2026', (s) => completa(data(s))],
    ['idade', 'Calcula a idade', '10/05/2000', (s) => `🎂 ${idade(data(s))} anos`],
    ['idadedias', 'Quantos dias você já viveu', '10/05/2000', (s) => { idade(data(s)); return `${fmt(dias(data(s), hoje()))} dias vividos.` }],
    ['proximoaniversario', 'Dias até o próximo aniversário', '10/05/2000', (s) => { const d = data(s); return `🎂 Faltam ${dias(hoje(), proximo(d.getUTCDate(), d.getUTCMonth() + 1))} dia(s).` }],
    ['signo', 'Signo pela data de nascimento', '10/05/2000', (s) => { const d = data(s), v = (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); const t = [[120, 'Capricórnio'], [219, 'Aquário'], [321, 'Peixes'], [420, 'Áries'], [521, 'Touro'], [621, 'Gêmeos'], [723, 'Câncer'], [823, 'Leão'], [923, 'Virgem'], [1023, 'Libra'], [1122, 'Escorpião'], [1222, 'Sagitário'], [1232, 'Capricórnio']]; return `♈ Signo: *${t.find(([l]) => v < l)[1]}*` }],
    ['signochines', 'Animal do horóscopo chinês pelo ano', '2000', (s) => `🐉 ${['Rato', 'Boi', 'Tigre', 'Coelho', 'Dragão', 'Serpente', 'Cavalo', 'Cabra', 'Macaco', 'Galo', 'Cão', 'Porco'][(inteiro(num(s), 1900, 2100) - 1900) % 12]}\n_Aproximado: o ano chinês começa entre janeiro e fevereiro._`],
    ['geracao', 'Geração pelo ano de nascimento', '2000', (s) => { const a = inteiro(num(s), 1900, 2035); return a < 1946 ? 'Geração Silenciosa' : a < 1965 ? 'Baby boomer' : a < 1981 ? 'Geração X' : a < 1997 ? 'Millennial' : a < 2013 ? 'Geração Z' : 'Geração Alpha' }],
    ['diferencadatas', 'Dias entre duas datas', '01/01/2026 25/12/2026', (s) => { const [a, b] = s.split(/\s+/); return `${fmt(Math.abs(dias(data(a), data(b || '?'))))} dia(s).` }],
    ['somardias', 'Soma dias a uma data', '01/01/2026 90', (s) => { const [a, q] = s.split(/\s+/); return completa(mais(data(a), inteiro(num(q), 0, 100000))) }],
    ['subtrairdias', 'Subtrai dias de uma data', '25/12/2026 30', (s) => { const [a, q] = s.split(/\s+/); return completa(mais(data(a), -inteiro(num(q), 0, 100000))) }],
    ['somarmeses', 'Soma meses a uma data', '31/01/2026 1', (s) => { const [a, q] = s.split(/\s+/); return br(maisMeses(data(a), inteiro(num(q), 0, 1200))) }],
    ['diasuteis', 'Dias de semana entre datas (sem feriados)', '01/12/2026 31/12/2026', (s) => { const [a, b] = s.split(/\s+/); let i = data(a); const f = data(b || '?'); if (f < i || dias(i, f) > 36600) falha('Intervalo inválido.'); let q = 0; for (; i <= f; i = mais(i, 1)) if (i.getUTCDay() % 6) q++; return `${q} dia(s) de segunda a sexta.` }],
    ['diadoano', 'Que dia do ano é a data', '25/12/2026', (s) => { const d = data(s); return `Dia ${dias(D(d.getUTCFullYear(), 1, 1), d) + 1} de ${bissexto(d.getUTCFullYear()) ? 366 : 365}.` }],
    ['semanaano', 'Número da semana (ISO)', '25/12/2026', (s) => { const d = data(s), q = mais(d, 3 - (d.getUTCDay() + 6) % 7); return `Semana ${Math.floor(dias(D(q.getUTCFullYear(), 1, 1), q) / 7) + 1} de ${q.getUTCFullYear()}.` }],
    ['bissexto', 'O ano é bissexto?', '2028', (s) => bissexto(ano(s)) ? '✅ É bissexto.' : '❌ Não é bissexto.'],
    ['calendario', 'Calendário do mês: mm/aaaa', '12/2026', (s) => { const [m, a] = s.split('/').map(num); inteiro(m, 1, 12); inteiro(a, 1583, 4000); const ini = D(a, m, 1).getUTCDay(), t = new Date(Date.UTC(a, m, 0)).getUTCDate(); const c = [...Array(ini).fill('  '), ...Array.from({ length: t }, (_, i) => String(i + 1).padStart(2))]; let r = 'Do Se Te Qu Qu Se Sa\n'; for (let i = 0; i < c.length; i += 7) r += c.slice(i, i + 7).join(' ') + '\n'; return `📅 ${MESES[m - 1]} ${a}\n\`\`\`${r}\`\`\`` }],
    ['progressoano', 'Quanto do ano já passou', '', () => { const h = hoje(), a = h.getUTCFullYear(), p = (dias(D(a, 1, 1), h) + 1) / (bissexto(a) ? 366 : 365) * 100; return `⏳ ${a}: ${fmt(p, 1)}% concluído.` }],
    ['fimdesemana', 'Quanto falta para o fim de semana', '', () => { const d = hoje().getUTCDay(); return d % 6 ? `⏳ Faltam ${6 - d} dia(s) para sábado.` : '🎉 Já é fim de semana!' }],
    festa('natal', 'o Natal', 25, 12), festa('anonovo', 'o Ano-Novo', 1, 1), festa('saojoao', 'o São João', 24, 6), festa('independencia', 'a Independência', 7, 9), festa('criancas', 'o Dia das Crianças', 12, 10), festa('namorados', 'o Dia dos Namorados', 12, 6), festa('tiradentes', 'Tiradentes', 21, 4), festa('trabalhador', 'o Dia do Trabalho', 1, 5), festa('consciencia', 'o Dia da Consciência Negra', 20, 11), festa('finados', 'Finados', 2, 11), festa('republica', 'a Proclamação da República', 15, 11),
    movel('pascoa', 'Páscoa', pascoa), movel('carnaval', 'Carnaval (terça)', (a) => mais(pascoa(a), -47)), movel('sextasanta', 'Sexta-feira Santa', (a) => mais(pascoa(a), -2)), movel('corpuschristi', 'Corpus Christi', (a) => mais(pascoa(a), 60)), movel('diadasmaes', 'Dia das Mães', (a) => nesimo(a, 5, 0, 2)), movel('diadospais', 'Dia dos Pais', (a) => nesimo(a, 8, 0, 2)),

    ['somarhoras', 'Soma horários', '08:30 01:45', (s) => `Total: ${hm(s.split(/\s+/).map(minutos).reduce((a, b) => a + b))}`],
    ['duracaohoras', 'Tempo entre dois horários', '22:00 06:30', (s) => { const [a, b] = s.split(/\s+/).map(minutos); if (b === undefined) falha('Informe início e fim.'); return `Duração: ${hm((b - a + 1440) % 1440)}` }],
    ['jornada', 'Horas trabalhadas: entrada saída-almoço volta saída', '08:00 12:00 13:00 17:00', (s) => { const l = s.split(/\s+/).map(minutos); if (l.length !== 4 || l.some((x, i) => i && x < l[i - 1])) falha('Informe 4 horários em ordem.'); const t = l[1] - l[0] + l[3] - l[2]; return `Trabalhado: ${hm(t)}\nSaldo sobre 8h: ${hm(t - 480)}` }],
    ['minutosemhoras', 'Minutos para horas', '135', (s) => hm(inteiro(num(s), 0, 1e7))],
    ['segundos', 'Segundos em dias, horas e minutos', '100000', (s) => { const t = inteiro(num(s), 0, 1e12); return `${Math.floor(t / 86400)}d ${Math.floor(t % 86400 / 3600)}h ${Math.floor(t % 3600 / 60)}min ${t % 60}s` }],
    ['horaacordar', 'Horários para acordar: hora de deitar', '23:00', (s) => { const m = minutos(s) + 15; return `😴 Ciclos de 90 min, acorde às: ${[4, 5, 6].map((c) => hm((m + c * 90) % 1440)).join(', ')}` }],

    ['juros', 'Juros simples: capital taxa% meses', '1000 2 12', (s) => { const [c, i, t] = n(s, 3); return `Juros: ${dinheiro(c * i / 100 * t)}\nTotal: ${dinheiro(c * (1 + i / 100 * t))}` }],
    ['compostos', 'Juros compostos: capital taxa% meses', '1000 2 12', (s) => { const [c, i, t] = n(s, 3), r = c * (1 + i / 100) ** prazo(t); return `Juros: ${dinheiro(r - c)}\nTotal: ${dinheiro(r)}` }],
    ['aporte', 'Guardando por mês: valor taxa% meses', '200 0,8 24', (s) => { const [a, i, t] = n(s, 3), r = i / 100, f = r ? a * ((1 + r) ** prazo(t) - 1) / r : a * t; return `Acumulado: ${dinheiro(f)}\nInvestido: ${dinheiro(a * t)}` }],
    ['parcela', 'Prestação (Price): valor taxa% meses', '5000 2 12', (s) => { const [v, i, t] = n(s, 3), r = i / 100, p = r ? v * r / (1 - (1 + r) ** -prazo(t)) : v / prazo(t); return `Parcela: ${dinheiro(p)}\nTotal pago: ${dinheiro(p * t)}` }],
    ['sac', 'Primeira e última parcela SAC: valor taxa% meses', '12000 1 12', (s) => { const [v, i, t] = n(s, 3), a = v / prazo(t), r = i / 100; return `1ª: ${dinheiro(a + v * r)}\nÚltima: ${dinheiro(a + a * r)}\nAmortização: ${dinheiro(a)}` }],
    ['avista', 'Vale pagar à vista? preço desconto% parcelas rendimento%', '1200 10 10 1', (s) => { const [p, d, q, i] = n(s, 4), r = i / 100, v = p / prazo(q), vp = r ? v * (1 - (1 + r) ** -q) / r : p, av = p * (1 - d / 100); return `À vista: ${dinheiro(av)}\nParcelado (valor de hoje): ${dinheiro(vp)}\n${av < vp ? '✅ À vista compensa.' : '✅ Parcelar compensa.'}` }],
    ['desconto', 'Preço com desconto: preço %', '150 20', (s) => { const [p, d] = n(s, 2); return `Final: ${dinheiro(p * (1 - d / 100))}\nEconomia: ${dinheiro(p * d / 100)}` }],
    ['descontoduplo', 'Dois descontos seguidos: preço % %', '100 20 10', (s) => { const [p, a, b] = n(s, 3), f = p * (1 - a / 100) * (1 - b / 100); return `Final: ${dinheiro(f)} (desconto real ${fmt((1 - f / p) * 100, 2)}%)` }],
    ['lucro', 'Lucro: custo venda', '50 80', (s) => { const [c, v] = n(s, 2); return `Lucro: ${dinheiro(v - c)}\nSobre o custo: ${fmt((v - c) / pos(c) * 100, 1)}%\nMargem: ${fmt((v - c) / pos(v) * 100, 1)}%` }],
    ['precovenda', 'Preço para margem desejada: custo margem%', '50 40', (s) => { const [c, m] = n(s, 2); if (m >= 100) falha('A margem deve ser menor que 100%.'); return `Venda por: ${dinheiro(c / (1 - m / 100))}` }],
    ['markup', 'Preço com markup: custo %', '50 60', (s) => { const [c, m] = n(s, 2); return `Venda por: ${dinheiro(c * (1 + m / 100))}` }],
    ['gorjeta', 'Conta com gorjeta: valor %', '120 10', (s) => { const [v, p] = n(s, 2); return `Gorjeta: ${dinheiro(v * p / 100)}\nTotal: ${dinheiro(v * (1 + p / 100))}` }],
    ['rachar', 'Divide a conta: valor pessoas', '250 4', (s) => { const [v, p] = n(s, 2); return `Cada um paga ${dinheiro(v / inteiro(p, 1, 1000))}` }],
    ['racharcom', 'Acerto de quem pagou: Ana 50, Bia 0', 'Ana 90, Bia 30, Caio 0', (s) => { const l = s.split(/,\s+|\n|;/).map((x) => { const m = x.trim().match(/^(.+?)\s+([\d.,]+)$/) || falha('Use: Nome valor, Nome valor'); return [m[1], num(m[2])] }); const med = l.reduce((a, [, v]) => a + v, 0) / l.length; return `Cada um: ${dinheiro(med)}\n` + l.map(([nm, v]) => `${nm}: ${Math.abs(v - med) < 0.005 ? 'quite' : v > med ? `recebe ${dinheiro(v - med)}` : `paga ${dinheiro(med - v)}`}`).join('\n') }],
    ['troco', 'Troco em notas e moedas: conta pago', '37,50 100', (s) => { const [c, p] = n(s, 2); let r = Math.round((p - c) * 100); if (r < 0) falha('Valor pago é menor que a conta.'); const out = [`Troco: ${dinheiro(r / 100)}`]; for (const v of [20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50, 25, 10, 5, 1]) { const q = Math.floor(r / v); if (q) { out.push(`${q} × ${dinheiro(v / 100)}`); r -= q * v } } return out.join('\n') }],
    ['orcamento', 'Regra 50-30-20 da renda', '3000', (s) => { const [r] = n(s, 1); return `Necessidades: ${dinheiro(r * 0.5)}\nDesejos: ${dinheiro(r * 0.3)}\nPoupança/dívidas: ${dinheiro(r * 0.2)}` }],
    ['meta', 'Meses para juntar: meta valor-por-mês', '5000 400', (s) => { const [m, a] = n(s, 2); return `${Math.ceil(m / pos(a))} mês(es) guardando ${dinheiro(a)}.` }],
    ['reserva', 'Reserva de emergência: gasto mensal', '2000', (s) => { const [g] = n(s, 1); return `3 meses: ${dinheiro(g * 3)}\n6 meses: ${dinheiro(g * 6)}\n12 meses: ${dinheiro(g * 12)}` }],
    ['salariohora', 'Valor da hora: salário horas-mês', '2200 220', (s) => { const [v, h] = n(s, 2), x = v / pos(h); return `Hora: ${dinheiro(x)}\nExtra 50%: ${dinheiro(x * 1.5)}\nExtra 100%: ${dinheiro(x * 2)}` }],
    ['inflacao', 'Valor corrigido: valor inflação%/ano anos', '1000 5 10', (s) => { const [v, i, a] = n(s, 3); return `Em ${fmt(a)} ano(s) custará ${dinheiro(v * (1 + i / 100) ** a)}` }],
    ['dobrar', 'Tempo para dobrar o dinheiro: taxa%', '1', (s) => { const [i] = n(s, 1); return `≈ ${fmt(Math.log(2) / Math.log(1 + pos(i) / 100), 1)} períodos.` }],
    ['consumo', 'km por litro: km litros', '420 35', (s) => { const [k, l] = n(s, 2); return `${fmt(k / pos(l), 2)} km/L` }],
    ['viagem', 'Custo de combustível: km km/L preço', '300 12 6,10', (s) => { const [k, c, p] = n(s, 3), l = k / pos(c); return `Litros: ${fmt(l, 1)}\nCusto: ${dinheiro(l * p)}` }],
    ['flex', 'Álcool ou gasolina: preçoÁlcool preçoGasolina', '4,20 6,10', (s) => { const [a, g] = n(s, 2); return `Razão: ${fmt(a / pos(g) * 100, 1)}%\n⛽ Abasteça com *${a / g <= 0.7 ? 'álcool' : 'gasolina'}* (regra dos 70%).` }],
    ['tempoviagem', 'Duração: km velocidade', '300 80', (s) => { const [k, v] = n(s, 2); return `Tempo: ${hm(Math.round(k / pos(v) * 60))}` }],
    ['velocidade', 'Velocidade média: km hh:mm', '150 01:30', (s) => { const [k, t] = s.split(/\s+/); return `${fmt(num(k) / pos(minutos(t)) * 60, 1)} km/h` }],
    ['energia', 'Custo na conta: watts horas/dia preço-kWh', '5500 0,5 0,95', (s) => { const [w, h, p] = n(s, 3), k = w * h * 30 / 1000; return `${fmt(k, 1)} kWh/mês ≈ ${dinheiro(k * p)}` }],
    ['precounidade', 'Qual compensa: preço qtd preço qtd', '10 500 18 1000', (s) => { const [a, b, c, d] = n(s, 4), x = a / pos(b), y = c / pos(d); return x === y ? 'Empatam.' : `A ${x < y ? '1ª' : '2ª'} opção é ${fmt(Math.abs(1 - Math.min(x, y) / Math.max(x, y)) * 100, 1)}% mais barata por unidade.` }],
    ['tinta', 'Litros de tinta: largura altura demãos', '4 2,8 2', (s) => { const [l, a, d] = n(s, 3); return `≈ ${fmt(l * a * d / 10, 1)} L (rendimento de 10 m²/L)` }],
    ['piso2', 'Caixas de piso: área m²-por-caixa', '20 2,3', (s) => { const [a, c] = n(s, 2); return `${Math.ceil(a * 1.1 / pos(c))} caixa(s), com 10% de sobra.` }],
    ['churrasco', 'Quantidades para churrasco: pessoas', '10', (s) => { const p = inteiro(num(s), 1, 2000); return `🍖 Carne: ${fmt(p * 0.4, 1)} kg\n🥤 Bebida: ${fmt(p * 1.2, 1)} L\n🧊 Gelo: ${fmt(p * 0.5, 1)} kg\n🔥 Carvão: ${fmt(p * 0.3, 1)} kg` }],
    ['festinha', 'Salgados e bolo para festa: pessoas', '30', (s) => { const p = inteiro(num(s), 1, 5000); return `🥟 Salgados: ${p * 10}\n🍬 Docinhos: ${p * 5}\n🎂 Bolo: ${fmt(p * 0.1, 1)} kg\n🥤 Bebida: ${fmt(p * 0.6, 1)} L` }],
    ['receitaescala', 'Ajusta receita: porções-originais novas quantidade', '4 10 200', (s) => { const [a, b, q] = n(s, 3); return `Use ${fmt(q * b / pos(a), 2)}` }],
    ['arroz', 'Arroz cru por pessoas', '6', (s) => { const p = inteiro(num(s), 1, 1000); return `🍚 ${p * 75} g de arroz cru e ≈ ${p * 150} ml de água.` }],
    ['xicaras', 'Xícaras para ml', '2', (s) => `${fmt(n(s, 1)[0] * 240)} ml`],
    ['colheres', 'Colheres de sopa para ml', '3', (s) => `${fmt(n(s, 1)[0] * 15)} ml`],

    ['validarcpf', 'Confere os dígitos de um CPF', '529.982.247-25', (s) => { const c = dig(s); const ok = /^\d{11}$/.test(c) && !/^(\d)\1+$/.test(c) && dv(c.slice(0, 9), seq(10, 9)) === +c[9] && dv(c.slice(0, 10), seq(11, 10)) === +c[10]; return ok ? '✅ Dígitos corretos (não prova que o CPF existe).' : '❌ CPF inválido.' }],
    ['validarcnpj', 'Confere os dígitos de um CNPJ', '11.222.333/0001-81', (s) => { const c = dig(s), p = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const ok = /^\d{14}$/.test(c) && !/^(\d)\1+$/.test(c) && dv(c.slice(0, 12), p.slice(1)) === +c[12] && dv(c.slice(0, 13), p) === +c[13]; return ok ? '✅ Dígitos corretos.' : '❌ CNPJ inválido.' }],
    ['validarcartao', 'Confere número pelo algoritmo de Luhn (use teste)', '4111 1111 1111 1111', (s) => { const c = dig(s); if (!/^\d{12,19}$/.test(c)) falha('Número inválido.'); const t = [...c].reverse().reduce((a, x, i) => { let v = +x * (i % 2 ? 2 : 1); return a + (v > 9 ? v - 9 : v) }, 0); return `${t % 10 ? '❌ Não passa' : '✅ Passa'} no teste de Luhn.\n_Nunca envie o número do seu cartão real em conversas._` }],
    ['validaremail', 'Confere o formato de um e-mail', 'ana@exemplo.com', (s) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(s) ? '✅ Formato válido.' : '❌ Formato inválido.'],
    ['validarisbn', 'Confere um ISBN-13', '978-3-16-148410-0', (s) => { const c = dig(s); if (!/^\d{13}$/.test(c)) falha('Informe 13 dígitos.'); return [...c].reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0) % 10 ? '❌ ISBN inválido.' : '✅ ISBN válido.' }],
    ['validarean', 'Confere código de barras EAN-13', '7891000315507', (s) => { const c = dig(s); if (!/^\d{13}$/.test(c)) falha('Informe 13 dígitos.'); return [...c].reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0) % 10 ? '❌ Código inválido.' : `✅ Código válido.${/^(789|790)/.test(c) ? ' Prefixo do Brasil.' : ''}` }],
    ['ddd', 'Estado de um DDD', '44', (s) => { const t = { SP: '11 12 13 14 15 16 17 18 19', RJ: '21 22 24', ES: '27 28', MG: '31 32 33 34 35 37 38', PR: '41 42 43 44 45 46', SC: '47 48 49', RS: '51 53 54 55', DF: '61', GO: '62 64', TO: '63', MT: '65 66', MS: '67', AC: '68', RO: '69', BA: '71 73 74 75 77', SE: '79', PE: '81 87', AL: '82', PB: '83', RN: '84', CE: '85 88', PI: '86 89', PA: '91 93 94', AM: '92 97', RR: '95', AP: '96', MA: '98 99' }; const e = Object.keys(t).find((k) => t[k].split(' ').includes(s.trim())); return e ? `📞 DDD ${s.trim()}: *${e}*` : falha('DDD não encontrado.') }],
    ['uf', 'Capital de um estado', 'PR', (s) => { const t = { AC: 'Rio Branco', AL: 'Maceió', AP: 'Macapá', AM: 'Manaus', BA: 'Salvador', CE: 'Fortaleza', DF: 'Brasília', ES: 'Vitória', GO: 'Goiânia', MA: 'São Luís', MT: 'Cuiabá', MS: 'Campo Grande', MG: 'Belo Horizonte', PA: 'Belém', PB: 'João Pessoa', PR: 'Curitiba', PE: 'Recife', PI: 'Teresina', RJ: 'Rio de Janeiro', RN: 'Natal', RS: 'Porto Alegre', RO: 'Porto Velho', RR: 'Boa Vista', SC: 'Florianópolis', SP: 'São Paulo', SE: 'Aracaju', TO: 'Palmas' }; return t[s.toUpperCase()] || falha('Sigla desconhecida.') }],
    ['linkzap', 'Cria link wa.me: número | mensagem', '5544999999999 | Olá', (s) => { const [t, ...m] = s.split('|'); const d = dig(t); if (!/^\d{10,15}$/.test(d)) falha('Use DDI + DDD + número.'); return `https://wa.me/${d}${m.length ? `?text=${encodeURIComponent(m.join('|').trim())}` : ''}` }],
    ['telefonebr', 'Formata um telefone brasileiro', '44999999999', (s) => { const d = dig(s); if (!/^\d{10,11}$/.test(d)) falha('Informe DDD + número.'); return `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}` }],
    ['forcasenha', 'Avalia uma senha de exemplo', 'Abc123!x', (s) => { const p = [s.length >= 12, /[a-z]/.test(s), /[A-Z]/.test(s), /\d/.test(s), /[^\w\s]/.test(s)].filter(Boolean).length; return `🔐 Força: ${['muito fraca', 'muito fraca', 'fraca', 'média', 'boa', 'forte'][p]}\n_Não envie senhas verdadeiras._` }],
    ['notafinal', 'Quanto preciso tirar: média n1 n2 ... (falta 1 prova)', '7 6 8 5', (s) => { const [m, ...l] = n(s, 2); const x = m * (l.length + 1) - l.reduce((a, b) => a + b, 0); return x > 10 ? `Precisaria de ${fmt(x, 2)} (acima de 10).` : `Precisa tirar *${fmt(Math.max(0, x), 2)}*.` }],
    ['mediaescolar', 'Média e situação (mínimo 6)', '7 5 8', (s) => { const l = n(s, 1), m = l.reduce((a, b) => a + b, 0) / l.length; return `Média: ${fmt(m, 2)} — ${m >= 6 ? '✅ aprovado' : m >= 4 ? '🟡 recuperação' : '❌ reprovado'}` }],
    ['frequenciaescolar', 'Presença: faltas total-de-aulas', '10 80', (s) => { const [f, t] = n(s, 2); if (f > t) falha('Faltas maiores que o total.'); const p = (t - f) / pos(t) * 100; return `Presença ${fmt(p, 1)}% — ${p >= 75 ? '✅ dentro' : '❌ abaixo'} do mínimo de 75%.\nPode faltar: ${Math.max(0, Math.floor(t * 0.25) - f)}` }],
    ['pomodoro', 'Plano de estudo em blocos: minutos', '120', (s) => { let t = inteiro(num(s), 25, 600), i = 1; const r = []; while (t >= 25) { r.push(`🍅 Bloco ${i}: 25 min foco`); t -= 25; if (t < 25) break; const p = i % 4 ? 5 : 15; r.push(`☕ Pausa ${p} min`); t -= p; i++ } return r.join('\n') }],
    ['proximosdias', 'Próximos 7 dias com as datas', '', () => Array.from({ length: 7 }, (_, i) => mais(hoje(), i + 1)).map((d) => `${SEMANA[d.getUTCDay()]}: ${br(d)}`).join('\n')],
    ['sextatreze', 'Próximas sextas-feiras 13', '', () => { const h = hoje(), r = []; for (let i = 0; r.length < 3; i++) { const d = D(h.getUTCFullYear(), h.getUTCMonth() + 1 + i, 13); if (d >= h && d.getUTCDay() === 5) r.push(br(d)) } return `🐈‍⬛ Sextas 13: ${r.join(', ')}` }],
    ['feriados', 'Feriados nacionais do ano', '', (s) => { const a = ano(s), l = [D(a, 1, 1), mais(pascoa(a), -2), D(a, 4, 21), D(a, 5, 1), D(a, 9, 7), D(a, 10, 12), D(a, 11, 2), D(a, 11, 15), D(a, 11, 20), D(a, 12, 25)]; const nm = ['Ano-Novo', 'Sexta-feira Santa', 'Tiradentes', 'Trabalho', 'Independência', 'N. Sra. Aparecida', 'Finados', 'República', 'Consciência Negra', 'Natal']; return `🇧🇷 *Feriados ${a}*\n` + l.map((d, i) => `${br(d)} — ${nm[i]} (${SEMANA[d.getUTCDay()].slice(0, 3)})`).join('\n') }, { opcional: true }],
    ['aniversariocasamento', 'Nome das bodas por anos', '25', (s) => { const t = { 1: 'Papel', 2: 'Algodão', 3: 'Couro', 4: 'Flores', 5: 'Madeira', 10: 'Estanho', 15: 'Cristal', 20: 'Porcelana', 25: 'Prata', 30: 'Pérola', 35: 'Coral', 40: 'Rubi', 45: 'Safira', 50: 'Ouro', 60: 'Diamante' }; const a = inteiro(num(s), 1, 100); return t[a] ? `💍 ${a} anos: Bodas de *${t[a]}*` : `Tenho: ${Object.keys(t).join(', ')} anos.` }],
])
