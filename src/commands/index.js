// ============================================================
// 📦 CARREGADOR DE COMANDOS
// ------------------------------------------------------------
// Lê TODOS os .js dentro de src/commands (inclusive subpastas).
// A subpasta vira a "categoria" do comando (aparece em #comandos).
//
// Formato de um comando:
//   module.exports = {
//     name: 'exemplo',
//     aliases: ['ex'],
//     description: 'O que faz',
//     // Travas opcionais (o carregador confere ANTES de executar):
//     ownerOnly: true,   // só dono
//     adminOnly: true,   // só admin do grupo (dono também passa)
//     groupOnly: true,   // só em grupo
//     botAdmin:  true,   // o bot precisa ser admin do grupo
//     run: async (sock, msg, ctx) => { ... }   // ctx = { reply, args, text, from, ... }
//   }
// Um arquivo também pode exportar uma LISTA: module.exports = [cmdA, cmdB]
//
// Comandos antigos (sem travas) continuam funcionando exatamente como antes.
// ============================================================
const fs = require('fs')
const path = require('path')

const commands = {}
const lista = [] // comandos únicos (sem repetir por alias) → usado por #comandos

// Chave Symbol: não dá para ser digitada no WhatsApp (não vira "comando")
const CHAVE_LISTA = Symbol.for('garcom.lista')
Object.defineProperty(commands, CHAVE_LISTA, { value: lista, enumerable: false })

// Envolve o comando com as travas de permissão (se ele declarou alguma)
function comTravas(cmd) {
    const travas = cmd.ownerOnly || cmd.adminOnly || cmd.groupOnly || cmd.botAdmin
    if (!travas) return cmd

    return {
        ...cmd,
        run: async (sock, msg, ctx) => {
            const { reply, isGroup, isAdmin, isDono, isBotAdmin } = ctx
            if (cmd.ownerOnly && !isDono) return reply('⛔ Comando exclusivo do dono.')
            if (cmd.groupOnly && !isGroup) return reply('⛔ Use este comando em grupo.')
            if (cmd.adminOnly && !(isAdmin || isDono)) return reply('⛔ Apenas administradores.')
            if (cmd.botAdmin && !isBotAdmin) return reply('⚠️ Preciso ser administrador do grupo para isso.')
            return cmd.run(sock, msg, ctx)
        }
    }
}

function registrar(cmd, origem, categoria) {
    if (!cmd || typeof cmd.name !== 'string' || typeof cmd.run !== 'function') {
        console.log(`⚠️ Ignorado: ${origem} (precisa de "name" e "run")`)
        return
    }

    const pronto = comTravas({ ...cmd, categoria: cmd.categoria || categoria })
    const nomes = [cmd.name, ...(Array.isArray(cmd.aliases) ? cmd.aliases : [])]
        .map(n => String(n).toLowerCase())

    for (const nome of nomes) {
        if (commands[nome] && commands[nome].name !== cmd.name) {
            console.log(`⚠️ Conflito: "${nome}" (${origem}) já pertence a "${commands[nome].name}" e foi sobrescrito.`)
        }
        commands[nome] = pronto
    }
    lista.push(pronto)
}

function carregarComandos(pasta, categoria = 'geral', raiz = true) {
    if (!fs.existsSync(pasta)) {
        console.log(`⚠️ Pasta não encontrada: ${pasta}`)
        return
    }

    for (const entrada of fs.readdirSync(pasta, { withFileTypes: true })) {
        if (entrada.name.startsWith('_') || entrada.name.startsWith('.')) continue
        const caminho = path.join(pasta, entrada.name)

        if (entrada.isDirectory()) {
            carregarComandos(caminho, entrada.name, false)
            continue
        }
        if (!entrada.name.endsWith('.js')) continue
        if (raiz && entrada.name === 'index.js') continue // este arquivo

        try {
            const modulo = require(caminho)
            const itens = Array.isArray(modulo) ? modulo : [modulo]
            for (const cmd of itens) registrar(cmd, entrada.name, categoria)
        } catch (erro) {
            console.error(`❌ Erro carregando ${entrada.name}:`, erro.message)
        }
    }
}

carregarComandos(__dirname)

// abreviações (src/lib/atalhos.js): nunca sobrescrevem um nome já usado
for (const [nome, curtos] of Object.entries(require('../lib/atalhos'))) {
    for (const curto of curtos) {
        if (!commands[nome] || (commands[curto] && commands[curto].name !== commands[nome].name)) console.log(`⚠️ Atalho ignorado: "${curto}" → "${nome}"`)
        else commands[curto] = commands[nome]
    }
}
console.log(`✅ ${lista.length} comandos modulares carregados`)

module.exports = commands
