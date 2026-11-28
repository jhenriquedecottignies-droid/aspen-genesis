# Licença: comparação v0.4 → v0.5, justificativas, riscos e decisões (Order 011-A)

**Natureza:** subsídio técnico-documental; **não** é parecer jurídico nem aprovação. `LICENSE-DRAFT.md` (v0.3) e `LICENSE-DRAFT-v0.4.md` permanecem **intactos**; `LICENSE-DRAFT-v0.5.md` é uma **minuta**, não o `LICENSE`, **não publicada**. Estratégia preservada: proprietária, *source-available* para avaliação, sem exploração comercial geral, sem licença aberta, foro de Vila Velha/ES "nos limites juridicamente aplicáveis".

## 1. Alterações e justificativas
| # | Item | v0.4 | v0.5 | Justificativa |
|---|---|---|---|---|
| 1 | Cláusula de testes (antigo 4(7)) | Proibição de "testes de carga, negação de serviço, varredura agressiva ou intrusão" contra a demo, dentro da lista de vedações | **Removida da lista de vedações** e substituída pelo **item 4A "Segurança e testes"**, que **primeiro autoriza**: todos os testes de segurança sobre o código e instâncias do próprio avaliador (análise estática, fuzzing, testes adversariais, tentativas de violar os controles em ambiente local/próprio), o uso normal da demo e a repetição das medições; **depois** exclui apenas ataques à infraestrutura e a dados de terceiros (DoS/volumétrico, intrusão agressiva, acesso a sessões/contas de outras pessoas, comprometer contas dos provedores) | Ordem 011-A §3.3: preservar integralmente a avaliação legítima, inclusive testes locais; distinguir teste autorizado do código de ataque à infraestrutura pública; Regulamento 6.6 (restrição que impeça jurados de **testar** desclassifica) e 6.9 (ferramentas de segurança só em sistemas próprios ou com autorização) |
| 2 | Interpretação | Cláusula de não-restrição no item 2 | Mantida; o item 4A remete a ela em caso de dúvida | Evita leitura restritiva |
| 3 | Canal de vulnerabilidades | "contato a definir" | Remete a `SECURITY.md` (minuta em `docs/SECURITY-DRAFT.md`); **nenhum contato é indicado até decisão do fundador** | Ordem 011-A §4: não inventar e-mail |
| 4 | GitHub (item 5) — forks | Afirmava que tornar privado ou excluir "não desfaz forks nem cópias" | "Excluir o repositório ou a conta **não apaga necessariamente forks** (D.3 e M.2); cópias de terceiros não são desfeitas; efeitos de **tornar privado** **não estão detalhados nos Termos e não são garantidos**" | Leitura direta do texto dos Termos (vigência 27/04/2026): D.3 e M.2 tratam de forks e exclusão; **não há disposição sobre tornar privado** |
| 5 | GitHub — D.5 e D.8 | Mencionava D.5 | Precisa que a licença D.5 é "**através do Serviço**" e cita D.8 (os Termos não restringem o acesso lícito a repositórios públicos) | Fidelidade ao texto |
| 6 | GitHub — D.9 | Não tratada | Nova frase: D.9 impõe condições a **quem acessa conteúdo público por meios automatizados para treinar sistemas comerciais de IA**; a licença não pretende alterá-la nem presume seus efeitos | A leitura direta mostrou que D.9 é uma **renúncia de quem acessa** (reciprocidade), **não** uma licença concedida pelo dono do repositório; a descrição anterior (Order 010, "terceiros renunciam...") era imprecisa e foi **corrigida** |
| 7 | Itens 4(6) e D.4 | Ressalva do GitHub | Mantida | D.4 inclui treinamento de IA do GitHub e afiliadas; sem opt-out para repositórios públicos |
| 8 | IA e titularidade (item 7) | "Reivindicados… titularidade sujeita à confirmação" | + declaração expressa de que **partes foram produzidas com auxílio de IA** e que **nada afirma proteção autoral ou exclusividade jurídica** sobre elas; licencia só o que o Titular detenha | Ordem 011-A §3.4: não declarar exclusividade sobre conteúdo gerado por IA; honestidade para terceiros |
| 9 | Regulamento (item 1) | "consultada em 28/11/2026" | "texto oficial **lido diretamente**" em 28/11/2026 | Ordem 011-A §3.1 |
| 10 | Foro (item 12) | Vila Velha/ES | + "nos limites juridicamente aplicáveis" | Ordem 011-A §3.5 |
| 11 | Resumo em inglês | v0.4 | Atualizado | Coerência |
**Não alterado:** modelo proprietário; irrevogabilidade aos Avaliadores; autorização geral até 15/12/2026; sem uso comercial; sem contribuições; isenção de garantia; Geist/OFL como componente de terceiros.

## 2. Riscos jurídicos remanescentes
1. **Titularidade** (código, logo e textos feitos com IA): ver `docs/IP_ASSET_INVENTORY.md`; a minuta licencia "na medida dos direitos" e não afirma exclusividade, o que **não resolve** a incerteza.
2. **Eficácia contra terceiros**: repositório público é copiável; forks no GitHub persistem; a licença é uma pretensão contratual/autoral, não barreira técnica.
3. **Item 4A**: texto novo; pode exigir ajuste por advogado (por exemplo, fronteira entre "uso normal" e "carga").
4. **GitHub D.4/D.9**: treinamento de IA pelo GitHub não é impedido por esta licença; alcance de D.9 para terceiros não foi analisado juridicamente.
5. **Lei/foro**: Vila Velha/ES (licença) × Delaware (Regulamento 14.2 e Termos de Uso do evento): sem conflito direto (objetos diferentes), mas a eficácia da cláusula de foro depende de normas imperativas.
6. **Marcas** sem busca; **dependências transitivas** não auditadas individualmente.
7. **Prazo operacional**: o texto final precisa estar no último commit antes de 30/11 23h59 (7.1) e mudanças posteriores, para finalistas, caem no congelamento (8.4).
8. **Privacidade (LGPD)** da demo: ver `docs/PRIVACY_NOTE.md`.

## 3. Decisões que dependem do fundador
1. Qual texto adotar (v0.3, v0.4, v0.5 ou ajuste) e **antes de 30/11 23h59**; se submeterá a **advogado** antes.
2. Canal de contato para `SECURITY.md` (pendente; nada foi inventado).
3. Aceitar a redação do **item 4A** ou pedir ajuste.
4. **Titularidade:** continua PENDING; a "confirmação da origem do código" (fundador, 28/11) **não equivale** à titularidade jurídica.
5. Autorizar (ou não) a publicação do repositório: **continua BLOCKED**.
