# ROADMAP — FF TIGER PANEL

## Estado atual

- [x] **4.0 — Redesign FF TIGER PANEL**: identidade visual, módulos de treino, telemetria honesta e manutenção de compatibilidade.
- [x] **3.3 — Portabilidade e backup local**.
- [x] **3.2 — Rotinas, sessões, lembretes e gráficos**.
- [x] **3.1 — Importação robusta, filtros e CSV**.

## Próximas versões

### 4.1 — Refinamento de treino e HUD
- [ ] Presets de layout HUD editáveis por perfil, com comparação lado a lado.
- [ ] Mais exercícios configuráveis e histórico de resultados de treino.
- [ ] Ajustes de acessibilidade, foco e navegação por teclado nos novos módulos.
- [ ] Testes automatizados de interação em navegador móvel e desktop.

### 4.2 — Diagnóstico e desempenho
- [ ] Histórico opcional de FPS da interface (somente após consentimento).
- [ ] Diagnóstico de compatibilidade de APIs por navegador.
- [ ] Otimização de renderização e teste em dispositivos de baixo desempenho.
- [ ] Não inferir temperatura, RAM livre ou FPS do jogo sem API legítima e disponível.

### 4.3 — PWA e portabilidade
- [ ] Manifesto e service worker externos para instalação/offline confiável via HTTPS.
- [ ] Política de cache e atualização com recuperação em caso de falha.
- [ ] Ícones PNG adicionais para compatibilidade ampliada.
- [ ] Sincronização remota somente se for decidida explicitamente, com consentimento granular e revogável.

## Princípios permanentes
- Preservar `painelFreeFire_v2` e oferecer migração compatível antes de qualquer alteração estrutural.
- Não modificar arquivos ou processos do Free Fire.
- Não incluir trapaças, injeção, bypass de anti-cheat, aimbot, wallhack ou manipulação de partidas.
- Não inventar telemetria nem prometer ganhos de FPS.
- Manter backup/exportação local e transparência sobre limites do navegador.


## 4.1 — entregue
- [x] Editor HUD com grade, alinhamento, bloqueio, restauração e layouts nomeados.
- [x] Dificuldades e histórico local para mira/reflexo.
- [x] Interação por toque e responsividade Android.
- [x] Diagnóstico real, estimado e indisponível.

## Próximas versões
- 4.2: testes automatizados de interface e validação em aparelhos Android de diferentes dimensões.
- 4.3: acessibilidade, navegação por teclado e exportação seletiva do histórico.
- 5.0: avaliar PWA completa com manifesto e service worker externos, preservando o modo de arquivo único.

## Validação recomendada
- Testar navegação em Chrome Android e desktop.
- Testar arraste, bloqueio, snap, salvar/carregar/excluir layout e restaurar padrão.
- Executar os quatro níveis de mira e reflexo; recarregar a página e confirmar persistência.
- Confirmar que recursos não expostos permaneçam indisponíveis, sem valores inventados.


## 5.0 — Premium coach & PWA (implementado)
- [x] Onboarding e recomendação por aparelho, dedos, estilo e nível.
- [x] Gerador de sensibilidade com explicações, aplicação e cópia.
- [x] Coach semanal adaptativo com recomendações e progresso.
- [x] Insights de partidas e treinos sem inventar dados.
- [x] Presets HUD 2–5 dedos e editor existente.
- [x] Programas guiados integrados às rotinas.
- [x] Área Premium e benchmark informado pelo proprietário.
- [x] Manifesto, service worker e ícones externos.

## Próximos passos
- Validar instalação, atualização e modo offline no GitHub Pages HTTPS e Android real.
- Adicionar testes automatizados de navegação, importação/exportação e persistência móvel.
- Calibrar heurísticas com testes consentidos; recomendações não são valores oficiais.
- Medir qualidade por conclusão de treinos e utilidade percebida, sem alegar resultados de jogo não medidos.

## Limites permanentes
- Não prometer capa, FPS, anti-ban ou vantagens garantidas.
- Não inferir métricas ausentes nem inventar amostras.
- Não modificar, automatizar ou interferir no Free Fire.
