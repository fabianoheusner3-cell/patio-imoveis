# Roteiro do vídeo: Pátio Imóveis (React + Vite)

O roteiro tem oito cenas e mostra todos os itens das Aulas 1, 2 e 3 do cronograma. A duração prevista é de 13 a 15 minutos. Se o professor limitar o tempo, veja [Se precisar encurtar](#se-precisar-encurtar).

As falas são sugestões. Fale com suas palavras.

## Antes de gravar

1. **Suba o ambiente do vídeo.** Feche o backend e o site que estiverem abertos e dê dois cliques em `video\preparar-ambiente.cmd`.
   - Ele sobe a caixa de email, o backend com banco em memória e os dados de demonstração, e o site React.
   - Em cerca de 1 minuto, ele abre o site e a caixa de email no navegador.
   - O banco real (`data/`) e as fotos reais (`uploads/`) não são usados.
   - Deixe essa janela aberta. Para encerrar, pressione Enter nela. Para recomeçar do zero, por exemplo se errar no meio, pressione Enter e rode de novo.
2. **Prepare o navegador.** Use o Chrome com zoom entre 110 % e 125 % (Ctrl +) e feche as abas que não entram no vídeo.
3. **Prepare o VS Code.** Abra a pasta do projeto, com `frontend/package.json` e `frontend/vite.config.js` em abas.
4. **Prepare o terminal.** Abra o PowerShell na pasta do projeto, para as checagens da Aula 1.
5. **Prepare o GitHub.** Abra https://github.com/fabianoheusner3-cell/patio-imoveis.
6. **Escolha o gravador.** O Xbox Game Bar (Win+Alt+R) grava só uma janela, mas o vídeo alterna entre terminal, VS Code e navegador. Use uma destas opções:
   - o **OBS Studio**, com a fonte "Captura de tela" e o microfone;
   - o **PowerPoint**: Inserir → Gravação de Tela, e depois clique com o botão direito no vídeo → "Salvar mídia como";
   - grave uma cena por vez e junte as partes no Clipchamp.
7. **Ensaie uma vez sem gravar.** Depois reinicie o ambiente, para gravar com os dados limpos.

**Contas de demonstração**

| Perfil | Email | Senha |
| --- | --- | --- |
| Administrador | admin@example.com | AdminTeste123! |
| Corretor | corretor@example.com | Corretor123! |
| Cliente | cliente@example.com | Cliente123! (nome no cadastro: **Cliente Demonstração**) |

**Uma aba para cada perfil:** cada aba aberta com **Ctrl+T**, digitando o endereço `127.0.0.1:5173`, guarda o próprio login. Na cena 5, deixe uma aba para o cliente, outra para o corretor e outra para o administrador. Não use "Duplicar guia", porque ela copia o login da aba original.

---

## Cena 1: Abertura (≈ 0:30)

**Tela:** a página do projeto no GitHub.

> "Olá! Este é o Pátio Imóveis, o projeto da imobiliária de Programação Web IV. Na fase de front-end, a tecnologia sorteada para mim foi **React com Vite**. O back-end é o Spring Boot com JWT das aulas anteriores. Vou mostrar as três aulas do cronograma e terminar com o fluxo completo da negociação."

## Cena 2: Aula 1, setup e testes do back-end (≈ 3:00)

**2.1 O projeto front-end** (VS Code)
- Em `frontend/package.json`, mostre as dependências `react`, `react-dom` e `react-router-dom` e as dependências de desenvolvimento `vite` e `@vitejs/plugin-react`.
- Em `frontend/vite.config.js`, mostre o proxy: o que começa com `/api` vai para o back-end na porta 8080.

> "O front-end foi criado com Vite e React. O proxy do Vite repassa as chamadas `/api` para o Spring Boot, e assim o navegador não esbarra em CORS."

**2.2 O back-end no ar e as regras de segurança** (terminal)

Rode `video\checagens-aula1.cmd`. A cada Enter, o script envia uma linha da tabela do professor e mostra o status recebido.

| Linha | O que fazer e dizer |
| --- | --- |
| #1 | `GET /imoveis` sem token responde 200: a vitrine é pública. |
| #2 | Login do admin em `/public/login`: mostre o `token` e o `"tipo": "ADMIN"`. |
| #3 | O script copia o token e abre o jwt.io. Cole o token (Ctrl+V) e mostre `sub` (o id do usuário), `tipo` e `exp`. *"O token é só codificado: qualquer um lê o conteúdo, mas a assinatura impede alterá-lo."* |
| #4 e #5 | `POST /bairros` sem token responde 401; com o token do admin, 201. |
| #6 e #7 | O admin cria um cliente em `/users` com `"tipo":"USER"` (201), e esse cliente faz login (200, `"tipo":"USER"`). |
| #8 | O cliente tenta criar um bairro e recebe 403: está logado, mas não tem permissão. |
| #9 | O script copia o token do cliente. No jwt.io, cole o token, troque `tipo` e `role` de `USER` para `ADMIN`, copie o token novo e cole no terminal. A resposta é 401: a assinatura não confere. |

No final aparece a tabela-resumo com as 9 checagens certas.

**2.3 A primeira chamada à API** (navegador)
- Abra a vitrine e pressione F12 → aba **Rede** (Network). Recarregue a página (F5).
- Clique na requisição `imoveis-page?...` e mostre o status 200 e o JSON da resposta.

> "Esta foi a primeira integração: a vitrine lista os imóveis da API, agora paginados pelo servidor."

**2.4 O GitHub**
- Mostre a lista de commits, do primeiro ao mais recente.

## Cena 3: Aula 2, área pública (≈ 2:00)

Use uma aba **sem login**, em http://127.0.0.1:5173.

- **Vitrine** ("Explore os imóveis"): mostre os cartões com foto, preço e bairro.
- **Filtros:** "Todos os bairros", "Comprar ou alugar", "Mínimo R$" e "Máximo R$", a busca "Buscar imóvel" e o botão "Limpar filtros".
- **Ordenação:** "Mais recentes", "Menor preço" e "Maior preço".
- **Paginação:** clique na página **2**.
- **Busca sem resultado:** digite `xyz` e mostre a mensagem "Sem resultados por aqui". Depois limpe a busca.
- **Detalhe:** clique num imóvel e mostre as fotos, as características e o preço.
- **Contato:** clique em **Tenho interesse**. O formulário já vem com o assunto e a mensagem. Preencha nome e email, envie e mostre "Interesse enviado à imobiliária.".
- **Caixa de email** (aba http://127.0.0.1:8025): a mensagem chegou para a imobiliária.

> "Para o vídeo, os emails caem numa caixa de teste local, e nada é enviado para fora."

## Cena 4: Aula 2, login, JWT, rotas por perfil e logout (≈ 2:30)

1. **Sem token, volta para o login:** digite `127.0.0.1:5173/cliente` na barra de endereço. O site leva para o login.
2. **Validação do login:**
   - clique em **Entrar na minha conta** com os campos vazios: aparece o aviso de campos obrigatórios;
   - digite o email `nome@dominio`: aparece o aviso de formato inválido;
   - digite um email válido com a senha errada: aparece "Email ou senha inválidos.".

   > "Erro de credencial e erro de servidor têm mensagens diferentes. O de servidor eu mostro na cena 7."
3. **Cliente vai para a área do cliente:** entre como `cliente@example.com`. O site abre o **Resumo**.
   - O cabeçalho muda e mostra o nome, o perfil e o botão Sair.
   - O menu lateral mostra Resumo, Minhas ofertas, Favoritos e Contratos.
4. **Requisições com JWT:**
   - F12 → aba **Aplicativo** (Application) → Armazenamento de sessão: mostre o `patio-token`.
   - Na aba **Rede**, clique numa requisição `/api/...` e mostre o cabeçalho `Authorization: Bearer ...`.
5. **Rota de outro perfil:** digite `127.0.0.1:5173/admin`. Aparece "Acesso negado".
6. **Token expirado ou inválido (401) desloga:**
   - Em Aplicativo, edite o valor do `patio-token` (apague alguns caracteres).
   - Clique em **Minhas ofertas**. Aparece "Sua sessão expirou. Entre novamente." e o site volta ao login.

   > "Acontece o mesmo quando o token vence, depois de uma hora."
7. **Logout:**
   - Entre de novo como cliente e clique no ícone **Sair**, ao lado do nome.
   - O `patio-token` some do armazenamento e o site volta ao login.
8. **Admin vai para o painel:**
   - Entre como `admin@example.com`. O site abre o painel "Bem-vindo à sua gestão".
   - O menu agora é outro: Imóveis, Bairros, Tipos de imóveis, Fotos, Usuários, Ofertas e Contratos.
   - *Opcional:* em Bairros, mostre **Novo cadastro** → Salvar → Editar → Excluir (o site pede confirmação).

## Cena 5: Aula 3, favoritos, oferta e o checkpoint (≈ 4:00)

Use três abas com **Ctrl+T**, cada uma com um login: Cliente, Corretor e Admin.

**5.1 Cliente: favoritos**
- Na vitrine, clique no coração "Adicionar aos favoritos".
- Abra **Favoritos** no menu e remova o imóvel.

**5.2 Cliente: envia a oferta**
- Busque **Casa térrea com amplo pátio**, abra o detalhe e clique em **Fazer oferta**.
- Preencha "Valor proposto (R$)" com `550000` e escreva uma mensagem. Clique em **Enviar oferta**. Aparece "Oferta enviada".
- **Regra de negócio:** clique de novo em Fazer oferta e envie. Aparece o aviso "já tem uma oferta em aberto". Clique em **Fechar**.
- Em **Minhas ofertas**, a oferta aparece como *Pendente*.

**5.3 Admin: vê a oferta, mas não aceita**
- Em **Ofertas**, a proposta aparece sem botão de aceitar.

  > "O aceite é exclusivo do corretor. E quem prepara o contrato não é quem aprova."

**5.4 Corretor: aceita e prepara o contrato**
- O painel mostra "Ofertas esperando um corretor".
- Em **Ofertas**, clique em **Aceitar** e confirme (OK). O imóvel fica reservado, e o site abre **Contratos** com o contrato *Em preparação*.
- Clique em **Preparar contrato**. Ajuste o "Valor final acordado (R$)", por exemplo `555000`, a data de início e as condições.
- Clique em **Enviar para aprovação**. O contrato aparece como *Aguardando aprovação · Vez da administração*.

**5.5 Admin: aprova**
- O painel mostra "Contratos esperando sua aprovação". Clique em **Revisar contratos**.
- Confira o valor e clique em **Aprovar**. Aparece "Contrato aprovado".
- Na caixa de email, aparece o aviso enviado a `cliente@example.com`.
- *Opcional, antes de aprovar:* clique em **Devolver ao corretor** e escreva um motivo. O corretor corrige e envia de novo.

**5.6 Cliente: assina**
- O **Resumo** mostra "Pronto para você assinar". Clique em **Assinar**.
- Baixe o **PDF** do contrato e clique em **Assinar contrato**.
- **Regra de negócio:** digite `Outra Pessoa`, marque "Li e concordo com o contrato." e clique em **Confirmar assinatura**. O site recusa, porque o nome não é o do cadastro.
- Corrija para **Cliente Demonstração** e confirme. Aparece "Contrato assinado".
- Em **Contratos**, o contrato aparece como *Assinado*. A linha do tempo mostra quem fez cada etapa.

**5.7 O imóvel sai da vitrine**
- Busque o imóvel na vitrine. Aparece "Sem resultados por aqui", porque ele foi vendido.

> "Esse é o checkpoint: o usuário envia a oferta, o corretor aceita e prepara o contrato, o administrador aprova e o usuário assina. Nenhuma etapa pode ser pulada."

## Cena 6: Painéis com gráficos e listas (≈ 1:30)

- **Admin → Painel:** mostre os gráficos Contratos por etapa, Ofertas por situação, Últimos seis meses, Negócios por corretor, Imóveis por bairro e Imóveis por finalidade. Clique em **Ver tabela** num deles: a tabela traz os mesmos números.
- **Corretor → Painel:** Suas negociações por etapa, Fila de ofertas por bairro e Seus últimos seis meses.
- **Cliente → Resumo:** Próximos passos e Suas ofertas por situação.
- **Listas:** em Admin → Contratos ou Ofertas, mostre a busca, o filtro de situação e a paginação feita no servidor.

## Cena 7: Estados de carregamento e erro; testes (≈ 1:30)

**Estados na tela** (aba do cliente, F12 → Rede)
- **Sem conexão:**
  - Troque "Sem limitação" por **Off-line** e clique em **Minhas ofertas**.
  - Aparece "Não foi possível conectar ao servidor…" com o botão **Tentar novamente**.
  - Volte para "Sem limitação" e clique em Tentar novamente: a lista carrega.
  - Se o Vite recarregar a página sozinho ao voltar a conexão, é normal.
- **Carregando:** escolha **3G lento** e navegue. Aparece "Carregando…". Depois volte para "Sem limitação".

**Testes automatizados.** Rode os testes antes de gravar e mostre o resultado na tela.
- `mvn "-Dmaven.repo.local=../.m2/repository" test`, na pasta do projeto: **27 testes, 0 falhas**. Eles cobrem segurança, as 9 checagens do cronograma, as regras da negociação, os painéis e as listas. Levam cerca de 1 minuto e não mexem no ambiente do vídeo.
- *Opcional:* `npm.cmd test`, na pasta `frontend`, com o ambiente do vídeo ligado: **9 testes de navegador**, incluindo o checkpoint completo. Eles gravam dados, então rode **antes** de gravar as outras cenas e reinicie o ambiente em seguida.

> "As regras de negócio e os estados de carregamento e erro também estão cobertos por testes automatizados."

## Cena 8: Encerramento (≈ 0:20)

**Tela:** o README no GitHub.

> "O código, as instruções para rodar e os testes estão no GitHub. Obrigado!"

---

## Checklist do cronograma

| Aula | Item | Cena |
| --- | --- | --- |
| 1 | Sorteio da tecnologia (React + Vite) | 1 |
| 1 | Back-end no ar e regras de segurança testadas | 2.2 |
| 1 | Projeto front-end criado | 2.1 |
| 1 | Primeira chamada à API (listar imóveis) | 2.3 |
| 1 | Repositório no GitHub e commits | 2.4 |
| 2 | Área pública: vitrine, detalhe, paginação, filtros, ordenação e contato | 3 |
| 2 | Login com validação e mensagens de erro | 4 e 7 |
| 2 | Requisições com JWT | 4 |
| 2 | Rotas por perfil: sem token vai ao login, e 401 desloga | 4 |
| 2 | Logout que apaga o token | 4 |
| 2 | Menu e cabeçalho conforme o login e o perfil | 4 |
| 2 | Tabela de 9 checagens da API | 2.2 |
| 3 | Funcionalidades dos três perfis | 4, 5 e 6 |
| 3 | Filtros, paginação, favoritos e ofertas | 3, 5 e 6 |
| 3 | Envio, aprovação e assinatura dos contratos | 5 |
| 3 | Painéis com gráficos | 6 |
| 3 | Regras de negócio e estados de carregamento e erro | 5 e 7 |
| 3 | **Checkpoint:** oferta → aceite e preparo → aprovação → assinatura | 5 |

## Se precisar encurtar

- Na cena 2.1, mostre só o `package.json`.
- Na cena 4, mostre só um erro de validação, além da senha errada.
- Pule os opcionais: o CRUD de bairros e o "Devolver ao corretor".
- Na cena 6, mostre só o painel do admin.
- Na cena 7, mostre só o modo off-line e o resultado do `mvn test`.

## Se algo der errado na gravação

- **Para recomeçar do zero:** pressione Enter na janela do `preparar-ambiente` e rode de novo. O banco volta ao estado inicial.
- **"Sua sessão expirou" fora de hora:** o backend foi reiniciado. Entre de novo.
- **"Estas portas já estão em uso":** há outro backend ou site aberto. O script mostra qual processo é. Feche-o, ou rode `video\preparar-ambiente.cmd -Encerrar` se o ambiente ficou ligado de antes.
- Os registros de cada programa ficam em `%TEMP%\patio-video\` (`backend.log`, `site.log`, `caixa.log`).
