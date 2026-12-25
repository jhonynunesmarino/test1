const fs = require('fs')
const path = require('path')

const pastaDados = path.join(process.cwd(), 'dados')
const arquivo = path.join(pastaDados, 'antilink.json')

if (!fs.existsSync(pastaDados)) {
    fs.mkdirSync(pastaDados, { recursive: true })
}

function carregar() {
    try {
        if (!fs.existsSync(arquivo)) {
            fs.writeFileSync(arquivo, '{}', 'utf8')
        }

        return JSON.parse(fs.readFileSync(arquivo, 'utf8'))
    } catch {
        return {}
    }
}

function salvar(dados) {
    // grava em .tmp e renomeia: uma queda no meio não corrompe o arquivo
    fs.writeFileSync(`${arquivo}.tmp`, JSON.stringify(dados, null, 2), 'utf8')
    fs.renameSync(`${arquivo}.tmp`, arquivo)
}

module.exports = {
    name: 'antilink',
    aliases: ['anti-link'],
    ownerOnly: true,

    run: async (sock, msg, {
        from,
        args,
        reply,
        isGroup
    }) => {

        if (!isGroup) {
            return reply('❌ *Esse comando só pode ser usado em grupos!*')
        }

        const opcao = String(args[0] || '').toLowerCase()

        const dados = carregar()

        if (!opcao) {
            const status = dados[from] === true ? '🟢 ATIVADO' : '🔴 DESATIVADO'

            return reply(
                `╭━━━〔 🔗 ANTILINK 〕━━━╮
┃
┃ 📊 *Status:* ${status}
┃
┣━━━〔 COMANDOS 〕━━━┫
┃
┃ ✅ #antilink on
┃ ❌ #antilink off
┃
╰━━━━━━━━━━━━━━━━━━━━╯`
            )
        }

        if (opcao === 'on' || opcao === 'ativar' || opcao === 'ativa') {

            if (dados[from] === true) {
                return reply('⚠️ *O AntiLink já está ativado neste grupo!*')
            }

            dados[from] = true
            salvar(dados)

            return reply(
                `╭━━━〔 🔗 ANTILINK 〕━━━╮
┃
┃ 🟢 *ANTILINK ATIVADO!*
┃
┃ 🚫 Links enviados no grupo
┃ serão removidos.
┃
┃ 👮 Administradores ficam
┃ protegidos.
┃
╰━━━━━━━━━━━━━━━━━━━━╯`
            )
        }

        if (opcao === 'off' || opcao === 'desativar' || opcao === 'desativa') {

            if (dados[from] !== true) {
                return reply('⚠️ *O AntiLink já está desativado neste grupo!*')
            }

            dados[from] = false
            salvar(dados)

            return reply(
                `╭━━━〔 🔗 ANTILINK 〕━━━╮
┃
┃ 🔴 *ANTILINK DESATIVADO!*
┃
┃ 🔓 Links podem ser enviados
┃ normalmente.
┃
╰━━━━━━━━━━━━━━━━━━━━╯`
            )
        }

        return reply(
            `❌ *Opção inválida!*

Use:
#antilink on
#antilink off`
        )
    }
}