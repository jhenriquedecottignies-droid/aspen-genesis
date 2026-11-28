# MINUTA v0.5 — ASPEN Genesis Source-Available Evaluation License

> **STATUS: MINUTA PARA REVISÃO JURÍDICA E APROVAÇÃO EXPRESSA DO FUNDADOR. NÃO PUBLICADA. NÃO É O ARQUIVO `LICENSE`. Não substitui a v0.3 (`LICENSE-DRAFT.md`) nem a v0.4 (`LICENSE-DRAFT-v0.4.md`), que permanecem intactas.**
> A publicação do repositório depende (i) da aprovação expressa de um texto de licença e (ii) da confirmação da titularidade.
> Este texto é subsídio técnico-documental, **não** aconselhamento nem aprovação jurídica; recomenda-se revisão por advogado antes de publicar.

**Copyright © 2026 Antonio R Decottignies Netto, titular indicado ("Titular"), sujeito à confirmação da titularidade efetiva dos direitos sobre o código e demais materiais. Todos os direitos reservados, ressalvadas as concessões abaixo. As concessões desta licença são feitas apenas na medida dos direitos que o Titular efetivamente detenha.**

Este software ("Software") é **proprietário** e distribuído em regime **source-available** (código disponível para leitura e avaliação). **Não é software de código aberto** e não é licenciado sob MIT, Apache-2.0, GPL ou licença aberta semelhante.

## 1. Definições
- **Avaliadores do Hack Brasil:** a organização (Comissão Organizadora/Realizadora), os jurados, mentores e parceiros do Hack Brasil 2026, no exercício da avaliação do projeto e da verificação de conformidade com o regulamento.
- **Regulamento:** o regulamento oficial do Hack Brasil 2026, na versão vigente (texto oficial lido diretamente em 28/11/2026, com "última atualização: 27 de novembro de 2026"; ver `docs/REGULATION_AND_TERMS_REVIEW.md`).
- **Período de Avaliação Geral:** da data de publicação do repositório até **15/12/2026**.
- **Materiais do Projeto:** nome, descrição, imagens, capturas de tela, vídeo, link e demais materiais visuais do projeto apresentados na submissão.
- **Demonstração Online:** a instância pública do Software indicada na submissão.
- **Uso de Avaliação:** ler, estudar, compilar, executar, testar, medir e verificar o Software, localmente ou na Demonstração Online, para avaliar o projeto ou verificar o cumprimento do Regulamento.

## 2. Concessão aos Avaliadores do Hack Brasil
O Titular concede aos Avaliadores do Hack Brasil licença mundial, gratuita, não exclusiva, intransferível e não sublicenciável para, **para Uso de Avaliação**:
1. **ler** o código-fonte e a documentação;
2. **copiar** o repositório para máquina própria;
3. **compilar, executar e testar** o Software (inclusive a suíte de testes e medições de desempenho) e acessar a Demonstração Online;
4. **fazer modificações locais** estritamente necessárias para instalar, configurar, compilar, executar, testar e avaliar o Software (por exemplo: variáveis de ambiente, banco de dados local, dependências, correções de compatibilidade e instrumentação de testes), **sem distribuí-las**;
5. **exibir os Materiais do Projeto** na divulgação do Evento, nos termos do item 11.2 do Regulamento.

Esta concessão **não pode ser revogada nem suspensa** durante todo o período aplicável do Regulamento: **pelo menos até 15/12/2026** (item 6.7), até a conclusão da avaliação e do Evento, e enquanto a organização puder verificar a conformidade do projeto nos termos do Regulamento (incluindo o item 12.2). Se o Regulamento vigente exigir prazo maior ou direitos adicionais de avaliação, prevalece o que for mais favorável aos Avaliadores para o Uso de Avaliação.

**Nenhuma disposição desta licença deve ser interpretada como restrição à leitura, execução ou teste do código pelos jurados** (Regulamento, item 6.6). Em caso de dúvida, esta licença será interpretada de modo a permitir o Uso de Avaliação.

## 3. Autorização geral de avaliação (qualquer pessoa), por tempo limitado
Durante o Período de Avaliação Geral (até **15/12/2026**, sujeito à compatibilidade com o Regulamento vigente), qualquer pessoa que acesse o repositório pode, **exclusivamente para Uso de Avaliação, estudo e verificação**, ler, executar e testar o Software, fazer as modificações locais descritas no item 2(4) **sem distribuí-las**, e citar trechos curtos com atribuição. Esta autorização geral **não é comercial**. Encerrado o Período de Avaliação Geral, esta autorização geral cessa; permanecem (a) a concessão do item 2 e (b) os direitos decorrentes dos Termos de Serviço do GitHub (item 5) enquanto o repositório for público.

## 4. O que não é permitido sem autorização escrita do Titular
1. uso comercial ou em produção, inclusive oferecer o Software ou derivado como serviço (SaaS, API, consultoria baseada nele);
2. redistribuir, sublicenciar, vender ou publicar o Software ou partes substanciais dele fora da plataforma GitHub;
3. distribuir ou publicar obras derivadas, ou usar obras derivadas fora do Uso de Avaliação (as modificações locais do item 2(4) são permitidas enquanto não distribuídas);
4. remover avisos de direitos autorais, de licença ou de atribuição;
5. usar os elementos próprios da ASPEN (item 7) em produtos, serviços ou nomes, ressalvados os usos autorizados pelo item 2(5);
6. usar o código-fonte para treinar modelos de aprendizado de máquina destinados a produtos comerciais, sem prejuízo dos direitos que os Termos do GitHub concedem ao GitHub (item 5).

Nada nesta licença transfere propriedade intelectual. Ideias, conceitos e métodos gerais não são protegidos por esta licença; é reservada a **expressão** (código, textos, design), na medida em que protegível pela lei aplicável. **Esta licença não impede tecnicamente a cópia do código e não elimina cópias já feitas** por qualquer pessoa enquanto o repositório for público.

## 4A. Segurança e testes (esclarecimento; não restringe a avaliação)
Este item **amplia, e não reduz,** o Uso de Avaliação. **São autorizados**, sem consentimento adicional: (a) **todos os testes de segurança sobre o código e sobre instâncias que o próprio avaliador execute** (por exemplo, análise estática, fuzzing, testes de propriedade, testes adversariais, tentativas de violar os controles do Software em ambiente local ou em infraestrutura própria, inclusive com bancos de dados e chaves de teste); (b) o **uso normal da Demonstração Online**, inclusive executar os cenários, fluxos e o conjunto de validação documentados, em sessões isoladas e com dados fictícios; e (c) a leitura e a repetição das medições publicadas.
**Não são autorizados** sem consentimento escrito do Titular, por afetarem infraestrutura e dados de terceiros e não o Software avaliado: ataques de **negação de serviço ou de carga volumétrica**, varredura ou intrusão agressivas, tentativas de acessar **sessões, dados ou contas de outras pessoas**, ou de comprometer as contas e a infraestrutura dos provedores que hospedam a Demonstração Online (por exemplo, hospedagem, banco de dados e provedor de IA). Nada neste item impede o relato de falhas encontradas em teste autorizado. Relatos de vulnerabilidade: ver `SECURITY.md` [**canal de contato a definir pelo Titular**; até lá, nenhum contato é indicado].
Em caso de dúvida, aplica-se o item 2 (interpretação a favor do Uso de Avaliação).

## 5. Termos de Serviço do GitHub
Enquanto o repositório for público no GitHub, aplicam-se os Termos de Serviço do GitHub (versão com vigência em 27/04/2026, ou a vigente), incluindo a licença que o usuário concede a outros usuários para visualizar e fazer *fork* **através do Serviço** (seção D.5), a licença concedida ao GitHub (seção D.4, que **inclui o treinamento de recursos e modelos de IA do GitHub e de suas afiliadas**) e as demais disposições da seção D (por exemplo, D.8, segundo a qual os Termos não restringem o acesso lícito a repositórios públicos). Esta licença **não limita** esses direitos, na extensão exigida pelos Termos. A seção D.9 (reciprocidade de acesso) impõe condições a quem acessa conteúdo público do GitHub por meios automatizados para treinar sistemas comerciais de IA; **esta licença não pretende alterá-la nem presume seus efeitos**. Conteúdo adicionado a repositório que contém aviso de licença é licenciado sob os termos desta licença (seção D.6). Fora da plataforma, valem as restrições do item 4. Excluir o repositório ou a conta **não apaga necessariamente forks** existentes (seções D.3 e M.2), e **cópias já feitas por terceiros não são desfeitas**; os efeitos de **tornar o repositório privado** não estão detalhados nos Termos e **não são garantidos** por esta licença.

## 6. Contribuições
O projeto **não aceita contribuições externas** neste período. Pull requests e issues com código poderão ser fechados sem análise. Esta licença **não cria concessão automática** de direitos do contribuinte ao Titular (nem se aplica a conteúdo de terceiros que o Titular não tenha direito de licenciar); qualquer incorporação futura dependerá de acordo escrito específico.

## 7. Elementos próprios da ASPEN, marcas e materiais visuais
Os nomes e sinais "ASPEN", "PASSPORT", "SANDBOX", "SENTINEL", "IMMUNE" e "BLACKBOX", o logotipo e os textos e materiais visuais do projeto são **reivindicados pelo Titular** como elementos próprios e **não são licenciados** por este instrumento, **ressalvado o uso dos Materiais do Projeto para a divulgação do Evento, autorizado pelo item 2(5)**, que se limita a esse fim. **A titularidade desses elementos permanece sujeita à confirmação**, em especial quanto à logomarca e a materiais produzidos com auxílio de inteligência artificial. **Partes do Software, da documentação e dos materiais visuais foram produzidas com auxílio de ferramentas de IA; nada nesta licença afirma que tais partes sejam protegidas por direitos autorais, nem que o Titular tenha exclusividade jurídica sobre elas.** O Titular licencia apenas os direitos que efetivamente detenha (cabeçalho). **Não é afirmado registro marcário nem disponibilidade dos sinais**, e nada aqui prejudica direitos de terceiros.

## 8. Componentes de terceiros
O Software usa bibliotecas, ferramentas e **tipografias** de terceiros (por exemplo, Geist e Geist Mono, sob a SIL Open Font License 1.1), cada uma sob a sua própria licença, listadas em `THIRD_PARTY_NOTICES.md` e `docs/DEPENDENCY_INVENTORY.md`. Esta licença não se aplica a elas nem altera seus termos; os avisos originais devem ser mantidos.

## 9. Independência
Esta licença não cria dever de confidencialidade (item 11.4 do Regulamento). Desenvolvimento independente, sem copiar o código, não é restringido por esta licença.

## 10. Isenção de garantia, responsabilidade e dados
O Software é fornecido **"no estado em que se encontra"**, sem garantias. É um **protótipo de avaliação**: o executor de pagamentos é simulado e nenhum valor real é movimentado. Na máxima extensão permitida em lei, o Titular não responde por danos decorrentes do uso. **Não use em produção nem com dados pessoais reais**; a Demonstração Online é descrita em `docs/PRIVACY_NOTE.md`.

## 11. Vigência, violação e versões futuras
Em caso de violação do item 4, os direitos do violador cessam automaticamente, **exceto** a concessão do item 2 aos Avaliadores do Hack Brasil. O Titular pode publicar versões futuras sob outros termos; versões já publicadas sob esta licença permanecem sujeitas a ela para os usos dos itens 2 e 3.

## 12. Lei aplicável e foro
Lei da República Federativa do Brasil. **Foro da Comarca de Vila Velha/ES, Brasil**, **nos limites juridicamente aplicáveis** e ressalvadas as competências legais obrigatórias. Esta cláusula rege apenas esta licença e **não altera** as relações entre os participantes e a organização do Hack Brasil, regidas pelo Regulamento.

---
### English summary (non-binding; the Portuguese text prevails)
Proprietary, **source-available**; not open source. **Hack Brasil organizers, judges, mentors and partners may read, copy, build, run, test, and make local modifications needed to install/run/evaluate** the code and demo (without distributing them), and display the Project Materials to promote the Event; this grant is **not revocable** during the Regulation's applicable period (at least until 15 Dec 2026, through evaluation and any compliance check under item 12.2), and nothing in the license is to be read as restricting jurors from reading, running or testing the code (Regulation 6.6). **Anyone** may read/run/test and modify locally (no distribution) for **evaluation only** until **15 Dec 2026**. **No commercial use, redistribution, distribution of derivatives or commercial model training** without written consent. **Security testing of the code and of your own instances is expressly authorized**, as is normal use of the online demo; load/DoS, intrusion, access to other people's sessions or attacks on the hosting providers are not (item 4A), without prejudice to GitHub's own ToS rights (including D.4 AI training). The license cannot technically stop copying and does not undo existing copies. No outside contributions. Names, logo and visual materials are **claimed** by the Titular, **ownership subject to confirmation**; parts were made with AI tools and **no exclusive legal ownership of AI-generated content is asserted**; **no trademark availability or registration is claimed**. Third-party components keep their licenses (e.g. Geist under SIL OFL 1.1). No warranty; prototype with simulated payments. Venue: Vila Velha/ES, Brazil (this license only; Regulation relations are governed by the Regulation).
