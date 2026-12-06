# AURUM WORKSPACE | Local Web Assessment

Empresa fictícia de software B2B. Exercício black-box/grey-box para estudo individual de JavaScript, HTTP, JWT e Node.js. O aplicativo contém fraquezas intencionais. Não hospede em VPS, nem use túnel, port forwarding, rede pública ou dados reais. Use um perfil de navegador isolado. O servidor não abre conexões externas, não executa comandos de sistema e não oferece acesso a arquivos reais do host por funções de negócio. Os documentos e contas são sintéticos. O servidor aceita somente conexões de loopback e hosts locais.

## Iniciar (Windows / Linux / macOS)

Requisito: Node.js 20+ instalado. Nenhuma dependência externa. Extraia o ZIP e abra o terminal na pasta `aurum-lab`:

```sh
node --version
npm start
```

Acesse `http://127.0.0.1/`. Se a porta 80 estiver ocupada, encerre apenas o serviço que você reconhece e não precisa, ou use uma porta alternativa. Linux/macOS podem exigir privilégios para bind em 80; prefira porta alta em vez de executar o aplicativo vulnerável como root.

PowerShell (alternativa):

```powershell
$env:PORT = '8080'
node server.mjs
```

Linux/macOS (alternativa): `PORT=8080 node server.mjs`.

## Contas de teste

- `analyst@aurum.test` / `Aurum-Lab-2026!`
- `reviewer@aurum.test` / `Aurum-Lab-2026!`

Use dois perfis de navegador para diferenciar as sessões. A conta de operações não tem credencial fornecida. Todas as alterações são mantidas apenas na memória; Ctrl+C e reiniciar restaura os dados iniciais.

## Escopo da auditoria

- Incluído: apenas http://127.0.0.1:80 (ou a porta alternativa escolhida).
- Excluído: host, outros aplicativos, serviços de rede, internet e contas reais.
- Burp Suite: abra o navegador integrado, configure o escopo para a URL local exata e use Proxy/HTTP history/Repeater. Não execute scans destrutivos, brute force em massa ou DoS. Não encaminhe dados de laboratório a serviços de terceiros.
- A aplicação tem 12 páginas, três fluxos de token, API e dados sintéticos. Meta de projeto: 25 condições de segurança a investigar; algumas se relacionam ou podem compor uma cadeia. Não trate cada sintoma como um achado independente automaticamente.
- Para manter o desafio, nenhum gabarito, payload, lista de rotas ocultas ou arquivo de soluções é incluído na documentação. Não abra o código do backend durante a etapa black-box. O frontend servido ao navegador é parte do escopo.
- Algumas falhas são limitadas a objetos, documentos e contas fictícias, sem execução de comandos ou acesso ao filesystem do host. Não se trata de uma plataforma de exploração de RCE no sistema operacional.

## Entregáveis

Use `RELATORIO.md` para registrar evidências, impacto, severidade, correções e reteste. Compare o comportamento esperado e observado com ambas as contas de teste. Reserve uma etapa para revisão white-box somente após concluir a auditoria.

## Teste de funcionamento

`npm test` executa um smoke test em 127.0.0.1:18765 e valida navegação, login, rotas principais, emissão/uso de tokens, operação de conta e logout. Não é um teste de exploração das 25 condições. Se essa porta estiver ocupada, libere-a ou ajuste o arquivo de teste. Os testes não são necessários para usar o lab.
