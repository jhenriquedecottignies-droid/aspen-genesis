# Revisão do Regulamento do Hack Brasil 2026 e dos Termos do GitHub (Order 010)

**Natureza:** subsídio técnico-documental; **não** é parecer jurídico. Leitura feita por uma ferramenta de busca/leitura de páginas (resumo, não cópia literal); o fundador deve reler o texto oficial **no dia da submissão**.

## 1. Regulamento (fonte e data)
- **URL:** https://hackbrasil.com/regulamento (sem redirecionamentos; páginas ligadas `/privacidade` e `/termos` **não** foram lidas).
- **Consulta:** 2026-11-28, aproximadamente 17:30–17:40 BRT.
- **Cabeçalho da página:** "Última atualização: 27 de novembro de 2026" (mesma data já registrada na Order 007; **não há número de versão**). A seção 14.1 diz que alterações após 4/11/2026 se limitam a corrigir erros, cumprir a lei ou força maior, e não podem criar novas restrições para projetos já enviados.

## 2. Dispositivos relevantes
| Tema | Dispositivo (resumo) | Seção |
|---|---|---|
| Prazo | Submissão até **30/11/2026, 23h59 (Brasília)**; prorrogável, nunca antecipável. A banca online avalia cada repositório **no estado do último commit enviado ao GitHub até o prazo**; commits posteriores não contam | 2, 7.1 |
| Repositório | Um ou mais repositórios **públicos** no GitHub, **criados após o fim da sessão de abertura (4/11, 21h)**, com todos os commits a partir daí; repositório criado antes, *fork* ou com histórico importado **desclassifica**; permanecer público **pelo menos até 15/12/2026** (se privado ou excluído antes: perde avaliação e prêmios) | 6.1, 6.7 |
| Código anterior | Pode continuar ideia existente, mas código pré-evento **não público** (inclusive do próprio time) não pode ser copiado; exceção: código open source já público (kits, boilerplates, bibliotecas) pode ser instalado/copiado **em commit cuja mensagem declare a origem** | 6.2, 12.2 |
| IA | Ferramentas de IA são **permitidas e recomendadas**; não há regra específica sobre titularidade de código gerado por IA (*não encontrada*) | 6.4 |
| Terceiros | Bibliotecas/frameworks/APIs/open source permitidos respeitando as licenças; o time declara ter o direito de usar tudo o que submete; garante não violação | 6.5, 11.3 |
| Licença | Open source **não exigida**, recomendada; **licença ou restrição que impeça os jurados de ler, executar e testar o código desclassifica** | 6.6 |
| Avaliadores | Jurados **não são obrigados** a instalar/executar; podem avaliar por código, demo e vídeo | 7.4 |
| PI | A PI do projeto é **integralmente do time**; o time concede à organização/parceiros licença gratuita, não exclusiva e mundial para exibir nome, descrição, imagens, vídeo e link na divulgação do evento | 11.1, 11.2 |
| Confidencialidade | Nenhum dever de confidencialidade; organizadores/jurados/parceiros podem desenvolver produtos semelhantes de forma independente | 11.4 |
| Desclassificação | A Comissão pode desclassificar a qualquer tempo, inclusive após premiação (código pré-evento fora das exceções, "trabalho de terceiros como se fosse seu") | 12.2 |
| Vídeo | Até **3 minutos**, acessível **sem login**, mostrando o produto funcionando; português ou inglês (não afeta nota) | 7.2, 9.8 |
| Demo | Link de demo funcional na submissão; deve permanecer online durante a avaliação (senão avaliam só por vídeo e código) e durante o congelamento dos finalistas | 7.2, 7.3, 8.4 |
| Critérios | 4 critérios de mesmo peso (execução técnica, implementação técnica, impacto, comunicação); cada jurado dá 0–10 por critério (0–40); média dos jurados; **mínimo 20/40** na fase online; desempate: execução técnica, depois impacto, depois maioria do júri | 9.1–9.5 |
| Finalistas | Top 5 por trilha, anunciados em **2/12**; confirmação até **4/12, 23h59**; final em **12/12 (São Paulo)**; **congelamento do código** do fim do prazo até o início da final: **sem commits nem alterações**, sob risco de desclassificação; permitido preparar apresentação e manter a demo online | 8.1–8.5 |
| Trilhas (ordem de 5.2) | 1 Meio ambiente & economia verde · 2 Cultura & economia criativa · 3 Acesso à educação · 4 Saúde & bem-estar · 5 Pagamentos & finanças · **6 Cibersegurança** · 7 Logística & automação. Cada projeto compete em uma; o problema e o público devem estar **dentro da trilha**; a banca pode remanejar ou declarar inelegível | 5.2–5.5 |
| Dados | Demos **não podem expor dados pessoais reais de terceiros**; projetos de finanças podem usar ambiente de simulação; ferramentas de segurança só em sistemas próprios ou com autorização escrita | 6.9 |
| Elegibilidade | Pessoas físicas 18+, brasileiras ou residentes/visto válido; times de 1 a 4 membros | 3, 4.1 |
| Lei/foro do Regulamento | **Lei de Delaware e foro em Delaware** (relação participante–organização) | 14.2 |

## 3. Compatibilidade com a licença
| Ponto | v0.3 | v0.4 (minuta) | Avaliação |
|---|---|---|---|
| Jurados podem ler, executar e testar (6.6) | item 2 concede; sem cláusula expressa de não-restrição | item 2 + cláusula de interpretação a favor do Uso de Avaliação | **Compatível**; v0.4 reduz risco de leitura restritiva |
| Disponibilidade até 15/12 (6.7) | concessão irrevogável até 15/12 e enquanto 12.2 puder ser exercido; autorização geral até 15/12 | idem, sujeita à compatibilidade com o Regulamento vigente | Compatível |
| Licença de divulgação (11.2) | item 2(4) | item 2(5) | Compatível (limitada ao evento) |
| Sem confidencialidade (11.4) | item 9 | item 9 | Compatível |
| Modificações locais | item 4(3) proíbe "criar e distribuir obras derivadas" (ambíguo sobre uso local) | item 2(4) permite modificações locais não distribuídas | **Ambiguidade da v0.3 corrigida** |
| Testes na demo online | silêncio | item 4(7) proíbe carga/DoS/intrusão sem consentimento; uso normal autorizado | Pode ser lido como restrição a "testar" se mal interpretado; mitigado pelo texto. **Ponto para o advogado** |
| Foro Vila Velha/ES × Delaware (14.2) | item 12 | item 12 esclarece que rege só a licença | Sem incompatibilidade direta; **ponto de atenção jurídico** |
| Congelamento (8.4) e último commit (7.1) | — | — | **Operacional:** o texto de licença escolhido deve estar **commitado e enviado antes de 30/11 23h59**; mudanças depois (para finalistas) são commits durante o congelamento |

## 4. Termos de Serviço do GitHub
- **Fonte:** https://docs.github.com/en/site-policy/github-terms/github-terms-of-service; consulta em 2026-11-28 (~17:35 BRT); **vigência exibida: 27 de abril de 2026**; sem data de "última atualização" separada.
| Seção | Conteúdo (resumo) | Implicação |
|---|---|---|
| D.3 | O usuário é dono do seu conteúdo e deve ter direito de postar o de terceiros; concede as licenças D.4–D.8; elas terminam com a remoção do conteúdo, **exceto o que outros usuários já tenham bifurcado (fork)** | Remover depois não elimina forks |
| D.4 | GitHub e afiliadas podem armazenar, hospedar, arquivar, analisar, exibir e copiar o conteúdo para prestar, desenvolver e melhorar o serviço, **incluindo o treinamento de recursos e modelos de IA/ML** do GitHub e afiliadas | Nossa vedação a treinamento comercial **não vale contra o GitHub**; a licença precisa ressalvar (já faz) |
| D.5 | Repositório público pode ser visto e **bifurcado (fork)** por outros usuários; licença não exclusiva, mundial para usar, exibir, executar e reproduzir (por fork) **através do Serviço**; o usuário pode ampliar direitos adotando licença | Uma licença proprietária **não impede forks dentro da plataforma** |
| D.6 | Conteúdo adicionado a repositório com aviso de licença fica sob essa licença (inbound = outbound), salvo acordo diverso | Relevante só se houver contribuições externas (a licença as recusa) |
| D.8 | Ao contribuir para repositório público, o usuário instrui o GitHub a torná-lo acessível a todos na internet | Publicação é, na prática, irreversível quanto a cópias |
| D.9 (reportada) | "Reciprocidade de acesso": terceiros renunciam a restrições ao acesso do GitHub a conteúdo público para treinar sistemas de IA comerciais | **Ponto para o advogado** (alcance exato não analisado) |
| E.3, J.3 | Uso de entradas de recursos de IA para treinamento com opt-out; **o opt-out não se aplica a D.4–D.8 nem a conteúdo de repositórios públicos** | Não há como excluir o repositório público do treinamento do GitHub via configuração |
| M.2 | Encerrar a conta apaga perfil e repositórios em até 90 dias, mas **não apaga conteúdo que outros bifurcaram** | Forks persistem |
- **Não encontrado nos Termos:** disposição sobre o efeito de **tornar o repositório privado** (não afirmar que "privado elimina cópias" nem que não elimina além do que D.3/M.2 mostram para forks e conteúdo já copiado).
- **Não afirmado:** que uma licença proprietária impeça tecnicamente a cópia; que tornar privado ou excluir desfaça cópias existentes.

## 5. Conclusões e pontos a decidir
1. Nenhuma incompatibilidade **bloqueante** foi identificada entre a v0.3/v0.4 e as seções lidas do Regulamento; as ressalvas estão na tabela 3.
2. **Operacional:** definir a licença e commitá-la no repositório **antes de 30/11 23h59**.
3. **Operacional:** garantir que a branch avaliada (padrão) contenha a versão final; hoje `main` do repositório local ainda aponta para o commit de produção antigo.
4. **Fit de trilha:** o regulamento trata o enquadramento como condição de elegibilidade (5.4–5.5); a decisão de trilha é do fundador.
5. Reler o Regulamento e os Termos do GitHub no dia da submissão (a página pode mudar; 14.1 limita mudanças, mas não as elimina).
