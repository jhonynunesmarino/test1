// ============================================================
// 🌐 HTTP — cliente axios com tempo limite (o bot não trava se a API cair)
// ============================================================
const axios = require('axios')

const http = axios.create({
    timeout: 15000,
    headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 12) GARCOM-Bot' }
})

module.exports = http
