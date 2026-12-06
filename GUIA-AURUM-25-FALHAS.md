# AURUM WORKSPACE | Guia de auditoria — 25 condições de segurança

**Pentest Black Box • JavaScript, Node.js, APIs e JWT • Escopo: localhost**

Versão 1.0 — guia baseado no código do AURUM entregue. As cinco condições adicionais estão na seção de spoilers no final. Os comandos abaixo são para os dados fictícios do laboratório. Não execute contra serviços de terceiros. Não exponha o servidor a redes, túneis ou VPS. Use um perfil de navegador separado. O laboratório não executa comandos do sistema e usa arquivos virtuais nas funções de negócio.

## 1. Preparação

No PowerShell, dentro da pasta `aurum-lab`:

```powershell
node --version
npm test
npm start
```

Em outro PowerShell:

```powershell
$base = 'http://127.0.0.1'
curl.exe -i "$base/health"
curl.exe -I "$base/"
```

Atenção: o servidor não implementa HEAD para a landing; um 401/404 no segundo comando não indica indisponibilidade. Para analisar os cabeçalhos da resposta GET, use `curl.exe -i "$base/"`. Se a porta 80 estiver ocupada, use `$env:PORT='8080'; npm start` e ajuste `$base`. Não execute o servidor como administrador ou root desnecessariamente.

### Burp Suite

1. Proxy > Intercept > Open browser; abra o endereço local pelo navegador integrado.
2. Em Target > Scope, inclua somente `http://127.0.0.1:80` (ou a porta alternativa). Filtre HTTP history pelo escopo.
3. Navegue em todas as páginas como visitante; depois faça login e repita.
4. Envie requisições relevantes para Repeater. Duplique a aba para manter um baseline intacto. Altere apenas um parâmetro por vez.
5. Use Decoder para examinar JSON/Base64URL, Comparer para diferenças e a extensão JWT Editor, se instalada, para estudar os tokens fictícios. Não envie tokens a sites externos.
6. Use dois perfis separados ou sessões distintas; preserve o cookie de cada conta. Não confunda uma sessão de cliente com uma sessão elevada durante testes encadeados.

### Sessões de referência e comandos

```powershell
$loginA = @{email='analyst@aurum.test';password='Aurum-Lab-2026!'} | ConvertTo-Json
$loginB = @{email='reviewer@aurum.test';password='Aurum-Lab-2026!'} | ConvertTo-Json
$a = Invoke-RestMethod "$base/api/login" -Method Post -ContentType 'application/json' -Body $loginA -SessionVariable sessA
$b = Invoke-RestMethod "$base/api/login" -Method Post -ContentType 'application/json' -Body $loginB -SessionVariable sessB
Invoke-RestMethod "$base/api/me" -WebSession $sessA
Invoke-RestMethod "$base/api/me" -WebSession $sessB
```

Em Windows PowerShell, `Invoke-RestMethod` gera exceção em respostas 4xx; use Burp Repeater para comparar o status e o corpo nesses casos. Não grave tokens reais. As sessões acima são somente do AURUM.

Reconhecimento manual:

```powershell
curl.exe -s "$base/" | Select-String 'href=|src='
curl.exe -s "$base/app.js" | Set-Content -Encoding utf8 app-observado.js
Select-String -Path app-observado.js -Pattern 'fetch|/api/|innerHTML|localStorage|location|postMessage'
```

DevTools: Network (XHR/fetch), Sources (breakpoints e mapas), Application (cookies/storage), Elements (DOM). Evite abrir o backend durante a fase black-box. Reinicie com Ctrl+C e `npm start` quando precisar restaurar o estado. O segredo forte e sessões mudam a cada reinício.

## 2. JavaScript e frontend (01–07)

### 01 — Reflected XSS | Documentação / pesquisa
- Baseline: pesquise `AURUM-01` em `/docs` e veja a resposta `/search`.
- Dica: compare a resposta bruta com o DOM; a entrada aparece dentro de HTML? Use marcação inofensiva para identificar o contexto.
- Comando: `curl.exe -i --get --data-urlencode 'q=<b>AURUM-01</b>' "$base/search"`
- Evidência: HTML interpretado indica injeção de markup; para confirmar XSS, prove execução de JavaScript inofensiva no navegador local, sem coletar cookies ou enviar dados.
- Correção: encoding HTML contextual e CSP restritiva.

### 02 — Stored XSS | Chamados de suporte
- Crie um ticket com marcador `AURUM-02`. Em Repeater, compare o POST de criação e o GET de listagem.
- Use `<b>AURUM-02</b>` no corpo de um ticket fictício; recarregue a página de suporte. Identifique se a marcação persiste e é interpretada pelo DOM.
- Comando de leitura: `Invoke-RestMethod "$base/api/support/tickets" -WebSession $sessA`.
- Confirme execução inofensiva separadamente. A listagem filtra por proprietário: não afirme impacto em outros usuários sem evidência.
- Correção: renderização por textContent, escaping e sanitização apropriada.

### 03 — DOM XSS | Prévia de documentação
- Abra `/docs#AURUM-03`, depois `/docs#%3Cb%3EAURUM-03%3C%2Fb%3E` no navegador local.
- Observe Network e Elements: fragmentos da URL não são enviados ao servidor. Rastreie a origem do valor até o sink no JS.
- Dica: breakpoint no código de renderização; procure `location.hash` e `innerHTML`.
- Evidência: diferença entre texto e markup, seguida de prova benigna de execução se possível. Correção: textContent ou sanitização rigorosa.

### 04 — Prototype Pollution | Preferências
- Consulte preferências com as duas contas. Identifique o objeto aninhado usado para personalização e as propriedades herdadas.
- Baseline: `Invoke-RestMethod "$base/api/account/preferences" -WebSession $sessA` e a mesma consulta com `$sessB`.
- Envie uma mudança legítima na aparência pelo formulário. Compare como ela aparece na segunda conta. Investigue o tratamento de chaves especiais e o merge profundo em um objeto de laboratório; use marcadores fictícios, não altere protótipos globais do runtime.
- Evidência: uma mudança não autorizada em preferências compartilhadas ou no comportamento de revisão de pedidos. Este cenário utiliza protótipo compartilhado específico do aplicativo, não demonstra poluição global de Object.prototype nem RCE.
- Correção: schema estrito, propriedades próprias, merge seguro e defaults independentes.

### 05 — Source Map Disclosure | Bundle público
- DevTools > Sources; habilite source maps. Procure a referência no final do bundle.

```powershell
curl.exe -s "$base/portal.bundle.js"
$map = Invoke-RestMethod "$base/portal.bundle.js.map"
$map | Select-Object version,file,sources,names
$map.sourcesContent
```

- Compare original e bundle. O mapa contém metadados e código sintético; avalie o impacto real da exposição, sem tratar automaticamente um .map como vulnerabilidade alta. O mapa é mínimo, não uma reconstrução de todo o backend.
- Correção: distribuição privada dos mapas quando necessário, remoção de dados internos do frontend e controle efetivo no servidor.

### 06 — Insecure Token Storage | Sessão frontend
- Faça login e abra Application > Local Storage no navegador isolado. Verifique que chaves surgem ao conectar cada portal.
- Console (lista nomes, sem imprimir tokens): `Object.keys(localStorage).filter(k => k.startsWith('aurum-'))`
- Evidência: tokens acessíveis ao JS no mesmo origin; avalie risco em conjunto com uma falha de script. Storage por si só não comprova roubo de sessão.
- Correção: arquitetura de sessão adequada, cookies HttpOnly/SameSite/Secure quando aplicáveis, TTL e proteção contra XSS/CSRF.

### 07 — Clickjacking | Páginas de negócio
- `curl.exe -i "$base/account"` e analise `Content-Security-Policy` e `X-Frame-Options`.
- Em arquivo HTML local de teste, use `<iframe src="http://127.0.0.1/account" width="900" height="500"></iframe>`; abra em um perfil isolado. Não sobreponha controles enganosos nem induza terceiros a clicar.
- Evidência: página embutível e, se aplicável, ação autenticada realmente disponível dentro do frame. Restrições de cookies podem reduzir impacto. Correção: CSP `frame-ancestors 'none'` (ou allowlist apropriada).

## 3. JWT — três portais, três problemas (08–10)

### Fluxo de referência

```powershell
$partner = (Invoke-RestMethod "$base/api/partners/token" -Method Post -WebSession $sessA -ContentType 'application/json' -Body '{}').token
$mobile = (Invoke-RestMethod "$base/api/mobile/token" -Method Post -WebSession $sessA -ContentType 'application/json' -Body '{}').token
$report = (Invoke-RestMethod "$base/api/reports/token" -Method Post -WebSession $sessA -ContentType 'application/json' -Body '{}').token
Invoke-RestMethod "$base/api/partners/workspace" -Headers @{Authorization="Bearer $partner"}
Invoke-RestMethod "$base/api/mobile/workspace" -Headers @{Authorization="Bearer $mobile"}
Invoke-RestMethod "$base/api/reports/workspace" -Headers @{Authorization="Bearer $report"}
```

Decodifique somente tokens do lab com Node.js, sem imprimir a assinatura:

```powershell
node -e 'const [h,p]=process.argv[1].split(".");for(const x of [h,p]) console.log(JSON.parse(Buffer.from(x,"base64url")))' $partner
```

Se a versão do PowerShell alterar as aspas, use Decoder no Burp. Observe `alg`, `sub`, `role`, `iss`, `aud`, `iat`, `exp`. Decodificar não verifica a assinatura. Em Repeater, guarde a requisição original e confirme que um token inválido recebe 401.

### 08 — JWT Algorithm None | Partner Hub
- Obtenha o token pelo portal `/partners`. Estude a política de aceitação de algoritmos com JWT Editor no Repeater.
- Dica: compare o token HS256 original com um token sem assinatura preparado exclusivamente com claims sintéticas da própria conta. Não é necessário assumir outro usuário para demonstrar que o servidor aceitou ausência de assinatura.
- Evidência esperada em um sistema seguro: 401. Se a resposta 200 ocorrer sem assinatura válida, registre falha de integridade. Avalie a autorização separadamente.
- Correção: exigir assinatura válida e fixar algoritmos/chaves aceitos no servidor.

### 09 — JWT Weak Signing Key | Mobile Gateway
- Capture o token do portal `/mobile` e identifique HS256. A força da chave não é visível na decodificação.
- Dica: a chave do cenário é deliberadamente simples e ligada à identidade fictícia do produto. Em um estudo offline, avalie apenas candidatos de demonstração; evite tentativas online e grandes listas. Valide o candidato localmente com JWT Editor sobre um token do próprio lab.
- Evidência: assinatura reproduzível com segredo de baixa entropia, não apenas presença de HS256. Correção: segredo aleatório de pelo menos 256 bits para HS256, rotação e gestão de chaves.

### 10 — JWT Claims Validation Failure | Reporting API
- Compare os três tokens genuínos, principalmente aud e exp. O endpoint Reports deve aceitar somente tokens emitidos para sua finalidade.
- Teste controlado com um token genuíno de outro portal do lab (sem alterar assinatura):

```powershell
Invoke-RestMethod "$base/api/reports/workspace" -Headers @{Authorization="Bearer $partner"}
```

- Espere o tempo de expiração original passar e repita a requisição de Reports com o token original, sem renová-lo. Não é preciso falsificar datas.
- Evidência: aceitação de audiência incorreta e/ou token expirado. Agrupe ambos sob validação de claims se a causa for a mesma. Correção: validar iss/aud/exp/nbf e claims requeridas, vinculando o tipo de token à aplicação.

## 4. Backend e APIs (11–20)

### 11 — IDOR/BOLA | Faturas
- Liste faturas com A e B, anote IDs pertencentes a cada uma.

```powershell
$invA = Invoke-RestMethod "$base/api/billing/invoices" -WebSession $sessA
$invB = Invoke-RestMethod "$base/api/billing/invoices" -WebSession $sessB
$idB = @($invB)[0].id
Invoke-RestMethod "$base/api/billing/invoices/$idB" -WebSession $sessA
```

- Compare com a resposta legítima da conta B. Evidência: acesso horizontal indevido a registro fictício; correção: autorização por objeto.

### 12 — Mass Assignment | Perfil
- Capture PATCH de alteração de nome em `/account`. Compare campos presentes no formulário com atributos devolvidos pela API.
- Dica: adicione um atributo de negócio não editável pelo formulário, como tier, em uma conta descartável. Use um valor de demonstração; consulte `/api/me` para verificar persistência.
- Evidência: campo protegido alterável. Correção: DTO/allowlist apenas de campos editáveis, autorização para alterações privilegiadas. Reinicie antes dos próximos testes.

### 13 — Broken Function Level Authorization | Operations
- Sem elevar permissões da conta A, visite `/operations` e observe a requisição do botão de consulta.
- Compare sem cookie, com A e B. `Invoke-RestMethod "$base/api/operations/summary" -WebSession $sessA`.
- Evidência: dados declarados de operações retornados a cliente comum. Correção: autorização por função no backend. Não confunda página pública com acesso à API.

### 14 — Information Disclosure | Integrações
- Envie integração válida e depois campo name vazio pela interface ou Repeater.
- Compare erros; procure caminho interno, tipo de exceção e metadados de ambiente. Os caminhos são fictícios, não arquivos do host.
- Correção: erro público genérico, detalhes em logs restritos e redigidos. Um stack trace sintético não prova acesso ao servidor.

### 15 — NoSQL Injection (simulada) | Login
- Teste login normal e senha incorreta. Compare a validação de tipos ao enviar strings versus objetos JSON usando Repeater, com a conta fictícia de teste.
- Dica: o lab simula operadores de consulta em memória; revise se campos que deveriam ser strings aceitam objetos e se isso altera a comparação. Não use banco externo.
- Evidência: mudança indevida no resultado de autenticação. Correção: tipos estritos, schema e consultas parametrizadas/construídas sem operadores externos. Não há MongoDB neste projeto.

### 16 — JWT Session Invalidation Failure | Logout
- Capture token válido de um portal e faça logout. Verifique primeiro que `/api/me` rejeita o cookie anterior.
- Reenvie em Repeater a requisição do workspace com o token antigo, antes de expirar. Faça login novamente para continuar outros testes.
- Evidência: validade residual do bearer token após logout; a gravidade depende do contrato de sessão, TTL e modelo de ameaça. Correção: revogação ou sessão vinculada quando exigido, TTL e rotação.

### 17 — Excessive Data Exposure | Diretório
- Com conta de cliente: `Invoke-RestMethod "$base/api/team/directory" -WebSession $sessA`.
- Compare campos necessários para um diretório com o que é devolvido, incluindo dados de contas diferentes. Evidência: atributos sintéticos além da necessidade. Correção: DTO e filtro de campos baseado na finalidade e permissão.

### 18 — Price Manipulation | Checkout
- Capture o POST de checkout do Workspace. Compare preço mostrado na interface e valor enviado pelo browser.
- Em Repeater, teste um valor fictício diferente do preço anunciado (por exemplo, R$ 1) mantendo o produto. Não envolve cobrança real.
- Evidência: pedido confirmado com preço escolhido pelo cliente. Correção: calcular preço no backend e validar pedido.

### 19 — Path Traversal (virtual) | Download
- Comece por `Invoke-RestMethod "$base/api/docs/download?file=overview.txt" -WebSession $sessA`.
- Dica: parâmetro file e normalização de caminhos. Investigue somente a árvore fictícia `/workspace/`, comparando diretórios público e interno; não teste arquivos do Windows/Linux.
- Evidência: acesso a documento virtual fora da pasta pública. Correção: IDs de documentos permitidos e confinamento do caminho. Não alegue leitura arbitrária do host.

### 20 — CSRF / GET altera estado | Newsletter
- Consulte `/api/me`, observe newsletter. Capture a ação de ligar/desligar na conta.
- Verifique método HTTP, ausência de token CSRF, atributos do cookie. No navegador isolado, teste navegação de primeiro nível iniciada por uma página de teste de outra origem que aponte para a URL local de newsletter. Compare o estado antes/depois.
- Evidência: alteração autenticada não intencional; a política de cookies do navegador pode influenciar. Ausência de token isoladamente não prova exploração. Correção: POST/PATCH, token CSRF, SameSite e validação de origem.

## 5. Cinco investigações-surpresa (21–25) — pistas sem gabarito

21. **Identidade:** examine o fluxo alternativo ao login, os limites de tentativas e a previsibilidade de valores emitidos para contas de demonstração.
22. **Financeiro:** verifique se repetir uma operação promocional legítima com a própria conta produz o mesmo resultado ou acumula efeitos.
23. **Relatórios:** compare a mesma rota em duas sessões distintas, fazendo a primeira chamada após um restart com A, depois B.
24. **Navegador:** inspecione outros canais de entrada além de formulários e URL; confira quais mensagens são aceitas e de qual origem.
25. **Integrações:** compare os artefatos JS públicos com as rotas visíveis, os estados autenticado e anônimo e a informação retornada por serviços auxiliares.

## 6. Checklist de evidência

Para cada condição, registre: ID, página/rota, método, identidade de teste, pré-condições, requisição baseline, alteração mínima, status/corpo, impacto confirmado, limitação, correção e reteste. Redija cookies e tokens. Use RELATORIO.md. Não reporte 25 achados só porque há 25 hipóteses: agrupe causas duplicadas quando necessário.

| ID | Status | Evidência |
|---|---|---|
| 01 | Pendente | — |
| 02 | Pendente | — |
| 03 | Pendente | — |
| 04 | Pendente | — |
| 05 | Pendente | — |
| 06 | Pendente | — |
| 07 | Pendente | — |
| 08 | Pendente | — |
| 09 | Pendente | — |
| 10 | Pendente | — |
| 11 | Pendente | — |
| 12 | Pendente | — |
| 13 | Pendente | — |
| 14 | Pendente | — |
| 15 | Pendente | — |
| 16 | Pendente | — |
| 17 | Pendente | — |
| 18 | Pendente | — |
| 19 | Pendente | — |
| 20 | Pendente | — |
| 21 | Pendente | — |
| 22 | Pendente | — |
| 23 | Pendente | — |
| 24 | Pendente | — |
| 25 | Pendente | — |

## 7. SPOILERS — abra somente depois de tentar 21–25

- **21 — recuperação de conta previsível:** o fluxo fictício de recuperação utiliza códigos determinísticos relacionados às identidades. Avalie entropia, prazo e limitação; demonstre somente com sua conta descartável. Reinicie para restaurar senhas. Correção: tokens aleatórios de uso único, expiração, vínculo à conta e rate limiting.
- **22 — reutilização de cupom:** a operação de crédito permite reutilização do mesmo cupom de boas-vindas. Compare saldo antes e após duas aplicações legítimas. Correção: idempotência, restrição de uso e transação atômica.
- **23 — cache sem isolamento por usuário:** resposta de resumo é armazenada com uma chave compartilhada. Compare a primeira consulta de A com a seguinte de B. Correção: chave de cache por usuário/tenant e autorização antes de servir dados.
- **24 — postMessage sem validação de origem:** o listener do preview aceita um tipo de mensagem sem verificar event.origin. Em página de teste isolada, confirme somente alteração visual com texto inofensivo. O handler usa textContent; não é automaticamente XSS ou execução de código. Correção: origem e fonte autorizadas, validação de schema.
- **25 — diagnóstico interno público:** metadados do bundle e do mapa apontam para serviço de diagnóstico. Verifique se a resposta é acessível sem sessão e quais detalhes são efetivamente internos. Correção: restringir a função e minimizar resposta. Pode compor a mesma causa de exposição de informações de outros achados; não conte em duplicidade automaticamente.

## 8. Publicar o projeto, não o servidor

Mantenha o repositório **privado**. Não use GitHub Pages, Actions para deployment ou hospedagem. Não publique tokens, arquivos de sessão, capturas ou credenciais reais. A aplicação é deliberadamente insegura; o bind permanece 127.0.0.1.

Abra PowerShell na pasta extraída. Instale Git e GitHub CLI se necessário:

```powershell
winget install --id Git.Git -e
winget install --id GitHub.cli -e
```

Reabra o PowerShell após instalar. Em uma pasta nova, sem remoto existente:

```powershell
gh auth login --hostname github.com --web
gh auth status
gh auth setup-git
git init -b main
git add .
git status --short
git commit -m "Initial local-only AURUM JavaScript security lab"
gh repo create aurum-js-security-lab --private --source=. --remote=origin --push
gh repo view --json nameWithOwner,visibility,url
```

Se o Git solicitar identidade, configure seu nome e e-mail no Git antes do commit. Se o repositório já existir, não execute novamente a criação e não sobrescreva outros projetos. A criação depende da conta autenticada e das permissões no GitHub. Referência: https://cli.github.com/manual/gh_repo_create

## Validação e limites

O código foi revisado para produzir este guia; `npm test` passou com Node.js 22.16.0. Esse smoke test não confirma individualmente as 25 condições, e os exemplos de navegador/Burp precisam de execução manual. O escopo é local e as vulnerabilidades em NoSQL, arquivos e protótipo são controladas/sintéticas. Não há prova de comprometimento do sistema operacional. O projeto foi publicado no repositório privado https://github.com/Deepaudit/aurum-js-security-lab. Os comandos de criação acima são apenas uma referência para futuras instalações; para este projeto, clone o repositório existente.
