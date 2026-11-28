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
| 12 | Textos institucionais ("The Trust Infrastructure for Autonomous Intelligence", "AUTONOMY · GOVERNANCE · TRUST", "Build autonomy. Preserve control.") | Fornecidos pelo fundador (ordens 008–009) | **P/IA ?** | Frases curtas; protegibilidade autoral improvável; possível uso por terceiros não verificado. |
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
