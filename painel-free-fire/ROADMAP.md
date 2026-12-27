# Roadmap — Painel Free Fire

## 3.1 — Confiabilidade e análise
**Status: concluída**
- [x] Validação detalhada de importação e relatório de conflitos.
- [x] Filtros por intervalo de kills/dano e ordenação do histórico.
- [x] Comparação semanal e mensal.
- [x] Exportação CSV.
- [x] Autotestes básicos.

## 3.2 — Experiência de treino
**Status: concluída**
- [x] Rotinas de treino editáveis.
- [x] Histórico de sessões do cronômetro.
- [x] Lembretes por dias da semana e adiamento.
- [x] Gráficos por período.
- [x] Navegação por teclado e suporte a leitores de tela.

## 3.3 — Portabilidade e backup local
**Status: concluída**
- [x] Backup automático local versionado, últimas 5 cópias com data/hora.
- [x] Restauração assistida com confirmação e relatório do que será substituído.
- [x] Avisos de armazenamento grande ou backup JSON externo antigo/ausente.
- [x] Preparação PWA em arquivo único: metadados, ícone embutido, manifesto e instruções de instalação.
- [x] Sincronização externa mantida fora do escopo por exigir consentimento específico.

## Próximas versões

### 3.4 — PWA instalável e offline
**Status: planejada**
- [ ] Separar `manifest.webmanifest` e `service-worker.js` para instalação PWA e cache offline real.
- [ ] Definir estratégia de atualização e limpeza de cache.
- [ ] Testar instalação em Android, iOS e desktop por HTTPS.
- [ ] Incluir orientação para hospedagem estática segura.

### 3.5 — Integridade e recuperação avançada
**Status: planejada**
- [ ] Verificação de integridade dos backups com checksum.
- [ ] Exportação/importação seletiva por categoria (partidas, rotinas, sessões, configurações).
- [ ] Pré-visualização detalhada de restauração e opção de mesclar históricos sem duplicar IDs.
- [ ] Ferramenta de diagnóstico de quota e espaço disponível no navegador.

### 3.6 — Privacidade e portabilidade
**Status: planejada**
- [ ] Página de privacidade e inventário dos dados armazenados localmente.
- [ ] Exportação completa em pacote documentado e formato CSV por categoria.
- [ ] Migrações versionadas com testes de regressão para cada versão de esquema.
- [ ] Sincronização remota somente se houver decisão futura, provedor definido e consentimento explícito, granular e revogável.
