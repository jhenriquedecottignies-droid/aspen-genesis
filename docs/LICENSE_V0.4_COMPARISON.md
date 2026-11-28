# Licença: comparação v0.3 → v0.4, justificativas, riscos e decisões (Order 010)

**Natureza:** subsídio técnico-documental para avaliação jurídica; **não** é aprovação jurídica, **não** é a licença definitiva. `LICENSE-DRAFT.md` (v0.3) permanece **intacto**; as mudanças estão **somente** em `LICENSE-DRAFT-v0.4.md`. Estratégia preservada: proprietária, *source-available* para avaliação, sem exploração comercial, sem licença aberta (MIT/Apache/GPL), foro de Vila Velha/ES.

## 1. Alterações e justificativas
| # | Onde | v0.3 | v0.4 | Justificativa |
|---|---|---|---|---|
| 1 | Cabeçalho | Titular indicado, sujeito à confirmação | Idem + **"concessões feitas na medida dos direitos que o Titular efetivamente detenha"** | Titularidade pendente e código/logo assistidos por IA: evita conceder/garantir direitos que o Titular possa não ter. Ver `docs/IP_ASSET_INVENTORY.md` |
| 2 | Preâmbulo | "não é MIT, Apache-2.0 ou licença aberta semelhante" | cita também **GPL** | Ordem 010 §5.5 |
| 3 | Item 1 | Definições básicas | Novas: **Regulamento** (versão consultada em 28/11/2026), **Demonstração Online**, **Uso de Avaliação** | Dá objeto preciso às concessões e aos limites |
| 4 | Item 2 (4) | — | **Modificações locais** permitidas para instalar, configurar, compilar, executar, testar e avaliar, **sem distribuí-las** | Pedido expresso da Ordem 010 §5.5; a v0.3 era ambígua (item 4(3) proibia "criar e distribuir obras derivadas") |
| 5 | Item 2, parágrafo final | Concessão irrevogável durante o período do Regulamento | Idem + "prevalece o mais favorável aos Avaliadores" se o Regulamento exigir prazo/direitos maiores; **cláusula de não-restrição** à leitura, execução e teste por jurados | Regulamento 6.6 (desclassifica restrição que impeça jurados de ler/executar/testar) |
| 6 | Item 3 | Autorização geral até 15/12/2026 | Idem, **"sujeito à compatibilidade com o Regulamento vigente"**; inclui modificações locais não distribuídas | Pedido da Ordem 010 §5.5 |
| 7 | Item 4 (3) | "criar e distribuir obras derivadas, ou usá-las fora da avaliação" | "**distribuir ou publicar** obras derivadas, ou usá-las fora do Uso de Avaliação" | Remove a ambiguidade do item 4 |
| 8 | Item 4 (7) | — | **Vedação de carga, DoS, varredura agressiva ou intrusão** contra a Demonstração Online sem consentimento; uso normal de avaliação autorizado; canal de relato de vulnerabilidade **[a definir]** | Protege a demo (Regulamento 6.9: testes de segurança só em sistemas próprios ou com autorização) sem restringir avaliação normal |
| 9 | Item 4, parágrafo final | Ideias não protegidas | Idem + **"não impede tecnicamente a cópia e não elimina cópias já feitas"** | Ordem 010 §5.3: não afirmar proteção técnica |
| 10 | Item 5 | Referência a D.4/D.5/D.6 | Cita vigência (27/04/2026), D.4 **inclui treinamento de IA do GitHub**, "demais disposições da seção D"; privado/excluir **não** desfaz forks | Termos consultados em 28/11/2026 |
| 11 | Item 6 | Sem concessão automática de contribuições | Idem + não se aplica a conteúdo de terceiros que o Titular não possa licenciar | Evita licenciar o que não é dele |
| 12 | Item 7 | Sinais e logotipo "elementos próprios do Titular" | "**reivindicados** pelo Titular… **titularidade sujeita à confirmação**, em especial logomarca e materiais com auxílio de IA"; sem disponibilidade de sinais | Logo gerada com IA; sem busca de anterioridade; Ordem 010 §5.1 |
| 13 | Item 8 | Bibliotecas de terceiros | + **tipografias** (Geist/Geist Mono, SIL OFL 1.1); referência a `THIRD_PARTY_NOTICES.md` e `docs/DEPENDENCY_INVENTORY.md` | Ordem 010 §5.4 |
| 14 | Item 10 | "Não use com dados pessoais reais" | + referência a `docs/PRIVACY_NOTE.md` | Ordem 010 §6 |
| 15 | Item 12 | Foro Vila Velha/ES | Idem + "**rege apenas esta licença**; não altera as relações com a organização, regidas pelo Regulamento" | Regulamento 14.2 usa lei/foro de Delaware |
| 16 | Resumo em inglês | v0.3 | Atualizado | Coerência |

**Não alterado:** modelo proprietário *source-available*; irrevogabilidade aos Avaliadores; autorização geral até 15/12/2026; vedação de uso comercial, redistribuição fora do GitHub e treinamento comercial; sem contribuições; isenção de garantia; foro de Vila Velha/ES.

## 2. Riscos jurídicos remanescentes (não resolvidos pela minuta)
1. **Titularidade**: código, logo e textos feitos com IA; proteção e autoria incertas; licença "na medida dos direitos" mitiga, não resolve.
2. **Eficácia da licença contra terceiros**: o repositório público é copiável; forks no GitHub persistem (D.3/D.5/M.2); a licença é uma pretensão contratual/autoral, não uma barreira técnica.
3. **GitHub D.4 e D.9**: treinamento de IA pelo GitHub não pode ser impedido por esta licença; alcance de D.9 não analisado.
4. **Ambiguidade residual** entre "Uso de Avaliação" e testes de segurança do item 4(7) (risco de ser lido como restrição a testar; Regulamento 6.6).
5. **Lei/foro**: Vila Velha/ES (licença) × Delaware (Regulamento); validade de cláusula de foro em relação a consumidores/competências obrigatórias.
6. **Marcas** sem busca; **nomes** comuns no setor.
7. **Dependências transitivas** não auditadas individualmente (1 LGPL opcional, MPL em build).
8. **Prazo operacional**: a licença final precisa estar no último commit antes de 30/11 23h59; mudança depois, para finalistas, cai no congelamento (8.4).
9. **Privacidade (LGPD)** da demo: hash de IP não salgado é pseudonimização; ver `docs/PRIVACY_NOTE.md`.

## 3. Decisões que dependem do fundador
1. **Qual texto adotar** (v0.3, v0.4 ou ajuste) e **quando** (antes de 30/11 23h59) — e se submeterá a revisão por advogado antes.
2. **Canal de contato** para relatos de vulnerabilidade (item 4(7)).
3. Manter ou retirar a **cláusula 4(7)** (proteção da demo × risco de leitura restritiva).
4. **Titularidade:** confirmar expressamente o titular (pessoa física hoje); confirmar ausência de contribuições humanas externas; confirmar que não há código pré-evento privado.
5. Aceitar a descrição **"reivindicados"** para marca/logo, ou obter parecer sobre titularidade da logomarca antes de afirmar mais.
6. Autorizar (ou não) a **publicação do repositório** — **continua BLOQUEADA** até aprovação expressa da licença e confirmação da titularidade.
