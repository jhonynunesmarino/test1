// ============================================================
// 🚦 LIMITADOR DE ENVIO (vindo do whatsapp-routine-bot)
// ------------------------------------------------------------
// Garante um teto de mensagens AUTOMÁTICAS (agenda/lembretes) por hora
// e um intervalo mínimo entre elas. Não afeta respostas a comandos.
// ============================================================
class RateLimiter {
    constructor({ maxPerHour = 20, minGapMs = 30000 } = {}) {
        this.maxPerHour = maxPerHour
        this.minGapMs = minGapMs
        this.sentAt = []
        this.lastSentAt = 0
    }

    prune(now = Date.now()) {
        const cutoff = now - 60 * 60 * 1000
        this.sentAt = this.sentAt.filter(t => t > cutoff)
    }

    canSend(now = Date.now()) {
        this.prune(now)
        if (this.sentAt.length >= this.maxPerHour) return false
        if (now - this.lastSentAt < this.minGapMs) return false
        return true
    }

    nextAllowedAt(now = Date.now()) {
        this.prune(now)
        const byGap = this.lastSentAt ? this.lastSentAt + this.minGapMs : now
        const byHour = this.sentAt.length ? this.sentAt[0] + 60 * 60 * 1000 : now
        return Math.max(now, byGap, this.sentAt.length >= this.maxPerHour ? byHour : now)
    }

    record(now = Date.now()) {
        this.prune(now)
        this.sentAt.push(now)
        this.lastSentAt = now
    }
}

module.exports = { RateLimiter }
