// ============================================================
// 🕒 TEMPO — horário local (fuso do bot) e "horário de silêncio"
// ============================================================

// "08:30" → { hour: 8, minute: 30 } | null se inválido
function lerHorario(valor) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(valor || '').trim())
    if (!m) return null
    const hour = Number(m[1])
    const minute = Number(m[2])
    if (hour > 23 || minute > 59) return null
    return { hour, minute }
}

// "8:5" não é aceito; "8:05" vira "08:05"
function formatarHorario(valor) {
    const h = lerHorario(valor)
    return h ? `${String(h.hour).padStart(2, '0')}:${String(h.minute).padStart(2, '0')}` : null
}

// Data/hora no fuso informado (independe do fuso do celular)
function partesLocais(data, timeZone) {
    const partes = new Intl.DateTimeFormat('en-GB', {
        timeZone,
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(data)
    const get = (tipo) => Number(partes.find(p => p.type === tipo)?.value)
    // algumas versões do Node devolvem "24" à meia-noite
    return { year: get('year'), month: get('month'), day: get('day'), hour: get('hour') % 24, minute: get('minute') }
}

// true se "agora" está dentro da janela de silêncio (aceita virar a meia-noite)
function ehSilencio(data, inicio, fim, timeZone) {
    const s = lerHorario(inicio)
    const e = lerHorario(fim)
    if (!s || !e) return false
    const p = partesLocais(data, timeZone)
    const min = p.hour * 60 + p.minute
    const sm = s.hour * 60 + s.minute
    const em = e.hour * 60 + e.minute
    if (sm === em) return false
    return sm < em ? (min >= sm && min < em) : (min >= sm || min < em)
}

// Converte "dia/hora no fuso X" em timestamp (ms). Ex: 25/12 08:30 em São Paulo.
// Faz 2 ajustes: parte de um palpite em UTC e corrige pela diferença do fuso.
function paraTimestamp(ano, mes, dia, hora, minuto, timeZone) {
    let palpite = Date.UTC(ano, mes - 1, dia, hora, minuto)
    for (let i = 0; i < 2; i++) {
        const p = partesLocais(new Date(palpite), timeZone)
        const visto = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute)
        palpite -= (visto - Date.UTC(ano, mes - 1, dia, hora, minuto))
    }
    return palpite
}

module.exports = { lerHorario, formatarHorario, partesLocais, ehSilencio, paraTimestamp }
