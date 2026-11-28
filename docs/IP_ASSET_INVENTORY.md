# Inventário de origem dos ativos e questões de titularidade (Order 010)

**Natureza:** subsídio técnico-documental para o fundador e seu advogado. **Não é parecer jurídico.** Elaborado em 2026-11-28 a partir do repositório e do histórico de trabalho desta sessão. Nada aqui declara Antonio R Decottignies Netto como **titular definitivo**: ele é o *titular indicado*, **sem confirmação expressa**. Não se presume que conteúdo produzido com auxílio de IA tenha proteção autoral exclusiva.

**Legenda:** **P** = produzido para a ASPEN (autoria humana + direção do fundador) · **IA** = produzido com auxílio substancial de IA (proteção e titularidade incertas) · **T** = terceiros, licenciado · **?** = incerteza a resolver.

## 1. Quadro geral
| # | Ativo | Origem (fato) | Classe | Titularidade / observação |
|---|---|---|---|---|
| 1 | Código-fonte da aplicação (`src/`, 42 arquivos TS/TSX; ≈ 3.200 linhas com scripts) | Escrito neste repositório pelo assistente de IA **Claude Code** sob instruções, revisão e decisões do fundador (sem desenvolvedor humano externo conhecido) | **IA** | **Incerta.** A parcela de autoria humana (especificação, escolhas de arquitetura, seleção e revisão) não está registrada de forma separável. Recomenda-se parecer sobre proteção de obra gerada com IA e documentar a contribuição humana. |
| 2 | Testes (`src/**/*.test.ts`, 76 testes) e scripts (`scripts/`) | Idem 1 | **IA** | Idem 1. |
| 3 | Migrations SQL (`db/migrations/`) | Idem 1 | **IA** | Idem 1. |
| 4 | Documentação técnica (`docs/`, `README.md`, relatório de engenharia) | Idem 1, com base em decisões do fundador | **IA** | Idem 1. |
| 5 | Scaffold inicial | `create-next-app` (commit inicial "Initial commit from Create Next App", 27/11/2026) | **T** (boilerplate público, MIT) | Origem declarada no commit, conforme a exceção do Regulamento 6.2. Arquivos de exemplo remanescentes em `public/`: `file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg` (não usados). |
| 6 | Dependências diretas e transitivas | npm; 381 pacotes na árvore completa, 73 no runtime | **T** | Ver `docs/DEPENDENCY_INVENTORY.md` e `THIRD_PARTY_NOTICES.md`. Licenças permissivas predominam; 1 LGPL (libvips, opcional), MPL-2.0 só em build/dev, CC-BY-4.0 (`caniuse-lite`). Licenças transitivas **não** auditadas individualmente. |
| 7 | Tipografia Geist / Geist Mono | Google Fonts via `next/font` (fontes autohospedadas no build) | **T** | SIL OFL 1.1, "Copyright 2024 The Geist Project Authors". Aviso e licença em `THIRD_PARTY_NOTICES.md` e `licenses/Geist-OFL-1.1.txt`. A OFL proíbe vender a fonte isoladamente e exige manter o aviso ao redistribuí-la. Nenhum *Reserved Font Name* declarado no cabeçalho verificado. |
| 8 | Ícones de interface (`src/ui/kit.tsx`, caminhos SVG inline) | Desenhados no repositório pelo assistente de IA (formas simples) | **IA / ?** | Não copiados de biblioteca conhecida até onde foi verificado, mas **a verificação de semelhança não foi feita**; risco baixo, não zero. |
| 9 | **Logomarca ASPEN — Concept 04 "ALPHA"** (símbolo + wordmark) | Conceito criado pelo fundador **com o ChatGPT** (identidade "desenvolvida pelo fundador + ChatGPT", Ordem 008) e entregue como imagem raster 820 × 506 px; a vetorização (SVG) foi feita por Claude Code a partir dessa imagem, sem redesenho | **IA / ?** | **Titularidade incerta**: depende dos termos da ferramenta que gerou a imagem, de eventual contribuição criativa humana e de eventual semelhança com sinais de terceiros. **Nenhuma busca de anterioridade foi feita; nenhuma disponibilidade ou registro marcário é afirmado.** O wordmark não é uma fonte comercial identificada; não foi verificado se imita uma fonte licenciada. |
| 10 | Ícone de app, favicon, imagem Open Graph (`public/brand`, `src/app/*icon*`, `opengraph-image.png`) | Derivados do item 9, gerados por script (Claude Code) | **IA / ?** | Seguem o item 9. O texto da imagem OG usa fonte do sistema do ambiente de geração. |
| 11 | Nomes ASPEN, PASSPORT, SANDBOX, SENTINEL, IMMUNE, BLACKBOX | Escolhidos pelo fundador | **?** | **Sem busca de anterioridade, sem registro.** Os nomes de produto são termos comuns no mercado de segurança; risco de conflito não avaliado. |
| 12 | Textos institucionais ("The Trust Infrastructure for Autonomous Intelligence", "AUTONOMY · GOVERNANCE" (antes "AUTONOMY · GOVERNANCE · TRUST", alterado pelo fundador na Ordem 011-A.1), "Build autonomy. Preserve control.") | Fornecidos pelo fundador (ordens 008–009) | **P/IA ?** | Frases curtas; protegibilidade autoral improvável; possível uso por terceiros não verificado. |
| 13 | Materiais de estratégia (Blueprint V1–V3, Product Innovation Blueprint) | Fora do repositório (cofre Obsidian do fundador); produzidos por fundador/ChatGPT | **IA / ?** | Não fazem parte do repositório; **não** serão publicados com ele. |
| 14 | Evidências visuais (PDFs, capturas) | Geradas pelo assistente a partir da aplicação | **IA** | Material de apoio; não parte do repositório. |
| 15 | Vídeo da demonstração | **Ainda não gravado** | — | Gravação do fundador; direitos de imagem/voz regidos pelo Regulamento 13.3. |
| 16 | Contribuições humanas externas | **Nenhuma conhecida** (um fundador solo + assistentes de IA). *O fundador deve confirmar expressamente.* | — | Qualquer terceiro humano que tenha criado texto, imagem ou código deve ser listado antes da publicação. |
| 17 | Código ou texto pré-existente (anterior a 04/11/2026) | Nenhum conhecido neste repositório (repositório novo, sem *fork*, sem histórico importado; primeiro commit em 27/11/2026) | — | Regulamento 6.1/6.2/12.2: o fundador deve confirmar que não copiou código privado anterior ao evento. |

## 2. Pontos de incerteza que dependem de decisão ou parecer
1. **Autoria e proteção do código gerado por IA** (itens 1–4): a lei autoral brasileira atribui autoria a pessoa natural; o tratamento de obras geradas com IA é matéria em evolução e a posição de alguns órgãos estrangeiros (por exemplo, o U.S. Copyright Office em 2025) é de que o resultado gerado pela máquina não é protegido sem autoria humana suficiente. **Não foi verificado nesta ordem**; requer parecer.
2. **Titularidade da logomarca** (item 9): confirmar os termos da ferramenta de geração e documentar a contribuição criativa humana (seleção, direção, refinamentos).
3. **Pessoa física × empresa:** a inscrição no Hack Brasil é de pessoa física; se a ASPEN vier a ter pessoa jurídica, pode ser necessária cessão formal dos direitos do fundador.
4. **Declaração do Regulamento 6.5:** o time "declara ter o direito de usar tudo o que submete" e 11.3 (garantia de não violação). O fundador assume essa declaração; este inventário mostra onde há incerteza.
5. **Marcas:** não há busca nem registro (itens 9–11).
6. **Dados de treinamento / semelhança:** não há como verificar nesta ordem se saídas de IA reproduzem material protegido de terceiros.

## 3. O que a licença deve (e não deve) dizer
A minuta v0.4 licencia "na medida dos direitos do Titular", identifica o Titular como *indicado, sujeito à confirmação* e declara os elementos de marca como *reivindicados*, não como titularidade confirmada. Ver `LICENSE-DRAFT-v0.4.md` e `docs/LICENSE_V0.4_COMPARISON.md`.


---
# Atualização Order 011-A (2026-11-28): fontes jurídicas e consolidação
**Origem do código: CONFIRMADA pelo fundador** (28/11/2026): não houve contribuição humana externa nem reutilização de código privado anterior ao evento. **Isso confirma a origem; NÃO confirma a titularidade jurídica.** Titularidade continua **PENDING**; Antonio R Decottignies Netto continua *titular indicado*.

## 1. Fontes oficiais brasileiras lidas (texto no Planalto, 2026-11-28; páginas marcadas "não substitui o DOU")
**Lei 9.610/1998 (direitos autorais)** (https://www.planalto.gov.br/ccivil_03/leis/l9610.htm; texto consolidado com alterações da Lei 12.853/2013)
- **Art. 7º:** protegem-se "as criações do espírito" expressas em qualquer suporte; a lista inclui os "programas de computador" (inc. XII).
- **Art. 11:** "Autor é a pessoa física criadora de obra literária, artística ou científica." Parágrafo único: a proteção ao autor "poderá aplicar-se às pessoas jurídicas nos casos previstos nesta Lei".
- **Art. 13:** presume-se autor, "não havendo prova em contrário", quem tem seu nome indicado ou anunciado na utilização da obra.
- **Art. 22:** "Pertencem ao autor os direitos morais e patrimoniais sobre a obra que criou." **Art. 29:** depende de autorização prévia e expressa do autor a utilização da obra por quaisquer modalidades.
**Lei 9.609/1998 (programas de computador)** (https://www.planalto.gov.br/ccivil_03/leis/l9609.htm)
- **Art. 2º:** o regime é o das **obras literárias** da legislação de direitos autorais; **§1º** direitos morais só quanto à paternidade e a alterações que prejudiquem honra/reputação; **§2º** tutela por **50 anos** a partir de 1º de janeiro do ano seguinte à publicação ou, sem publicação, à criação.
- **Art. 4º:** salvo estipulação em contrário, pertencem ao empregador/contratante os direitos sobre programa desenvolvido no vínculo; **§2º** ao empregado os programas sem relação com o vínculo. (**Não se aplica** ao caso: não há vínculo identificado; o fundador é pessoa física solo.)
**O que as fontes oficiais lidas dizem e não dizem:** a lei exige **autor pessoa física** e protege "criações do espírito"; **não trata expressamente de obras geradas por IA** nos artigos lidos. Pesquisa de apoio (resultados de busca, **não** fontes oficiais): análises acadêmicas e matérias da imprensa jurídica apontam **lacuna normativa** e **ausência de jurisprudência brasileira consolidada** encontrada nessa pesquisa; o **PL 2.338/2023** (marco de IA), aprovado no Senado, estava, segundo a Agência Brasil de 3/8/2026 (busca), **em comissão especial da Câmara**, sem decisão sobre a titularidade de obras geradas por IA que tenha sido confirmada aqui. **Nada disso foi verificado em fonte oficial; requer parecer.** Há também orientações do INPI sobre IA e registro de software no gov.br (**não lidas**).

## 2. Termos das ferramentas usadas (contrato ≠ proteção autoral)
- **OpenAI** (ChatGPT, usado pelo fundador para a identidade visual e estratégia): nos termos de uso públicos (versões EEA/UK em resultados de busca), "to the extent permitted by applicable law", o usuário é dono do *output* e a OpenAI **cede** seus direitos "**if any**"; o texto adverte que o *output* **pode não ser único** e que a cessão não alcança *output* de outros usuários nem conteúdo de terceiros. **Não verificado:** a versão do contrato aplicável à conta do fundador (plano) e o texto vigente (a busca não retornou a cláusula completa).
- **Anthropic** (Claude Code, que escreveu a maior parte do código): nos Commercial Terms (efetivos em 17/6/2025, via busca) o cliente "retains all rights to its Inputs and owns its Outputs, subject to applicable law", com cessão condicionada ao cumprimento dos termos; os Consumer Terms (anthropic.com/terms) também cedem *outputs* ao usuário, condicionado. **Não verificado:** **qual conjunto de termos se aplica à conta usada no Claude Code**, e o texto atualizado.
- **Distinção essencial:** esses termos são **direitos contratuais** entre o usuário e o fornecedor ("o que o fornecedor cede ou promete não reivindicar"). **Não criam, por si, proteção autoral** que a lei não reconheça, nem impedem que terceiros produzam saídas semelhantes. **Não declarar exclusividade jurídica sobre conteúdo gerado por IA.**

## 3. Matriz consolidada por categoria (sem afirmar titularidade)
| Categoria | Itens | Contribuição humana identificável | Direito contratual (ferramentas) | Potencial proteção autoral | Estado |
|---|---|---|---|---|---|
| **Contribuição humana** | direção, especificação, decisões de arquitetura e de produto, seleção e revisão do código, textos institucionais curtos, concepção da identidade (escolha do Concept 04), nomes | **sim**, mas **não registrada de forma separável** | n/a | **possível** quanto à parcela criativa humana, **sem delimitação** | **PENDING** (documentar) |
| **Conteúdo assistido por IA** | código, testes, migrations, docs, README, scripts de build (escritos pelo assistente sob instruções e revisão humanas) | direção e revisão | termos da Anthropic (a confirmar) | **incerta** | **PENDING** (parecer) |
| **Conteúdo gerado por IA** | imagem-conceito da logomarca (ChatGPT, raster), ícones SVG de interface, imagem OG/ícones derivados por script | seleção/aprovação do conceito; vetorização por assistente | termos da OpenAI e da Anthropic (a confirmar) | **incerta/baixa** quanto à imagem gerada; marca depende de uso, não de autoria | **PENDING** |
| **Dependências de terceiros** | 381 pacotes (73 runtime), scaffold create-next-app, fonte Geist (SIL OFL 1.1) | n/a | licenças próprias (ver `DEPENDENCY_INVENTORY.md`) | pertencem a terceiros | licenciados |
| **Logomarca e materiais visuais** | símbolo, wordmark, ícones, OG, capturas | conceito/seleção humana + geração por IA | termos das ferramentas | incerta; **sem busca de anterioridade** | **PENDING** |
| **Documentação** | `docs/`, README, relatórios | direção humana | idem | incerta | **PENDING** |
| **Direitos contratuais (evento)** | Regulamento 11.1: PI dos projetos é do time; 11.2: licença à organização para divulgação | n/a | **sim** (Regulamento/Termos do evento) | n/a | vigente |
| **Direitos autorais potencialmente protegíveis** | a parcela criativa humana (acima) e eventuais compilação/seleção | a determinar | n/a | **sem delimitação** | **PENDING** |

## 4. Consequência para a licença
`LICENSE-DRAFT-v0.5.md` licencia "na medida dos direitos do Titular", chama marcas/logo de "reivindicados" e **declara expressamente** que partes foram feitas com IA e que **não se afirma exclusividade jurídica** sobre elas. A confirmação da origem do código pelo fundador reduz o risco de violação do Regulamento 6.1/6.2/12.2, mas **não encerra** a questão da titularidade.
