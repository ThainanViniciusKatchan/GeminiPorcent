# 

# Gemini Porcent

<img title="" src="file:///C:/Users/Thainan/Desktop/GeminiPorcent/icons/icon128.png" alt="icon128.png" data-align="left" width="189">

____

***Atualmente a extensão funciona somente na conta pro, não foi testado no plus ou ultra, na conta free os dados não aparecem***.

___

Extensão (Manifest V3) para exibição em tempo real das cotas e limites de uso do Gemini, diretamente na interface principal (`gemini.google.com`), sem a necessidade de acessar a página `/usage` manualmente.

## Estrutura de Arquivos

A extensão segue uma arquitetura modular focada em baixo acoplamento e resiliência:

```text
EXCotaGEM/
│
├── manifest.json       # Configuração da extensão Manifest V3
├── README.md           # Este arquivo com instruções e estratégias
│
├── styles/
│   └── styles.css      # Estilização do widget (Material You + Dark Mode)
│
└── scripts/
    ├── interceptor.js  # (MAIN World) Monkey patch no window.fetch e XHR
    ├── parser.js       # (Isolated) Parser resiliente do payload wrb.fr/anti-XSSI
    ├── ui.js           # (Isolated) Componente visual do widget flutuante
    ├── api.js          # (Isolated) Client para requests background autenticados
    ├── observer.js     # (Isolated) MutationObserver (persiste o widget na SPA)
    └── content.js      # (Isolated) AppController que orquestra os módulos
```

## Como Instalar

1. Clone ou baixe este repositório para o seu computador.
2. Abra o Chrome (ou baseados no Chromium) e acesse: `chrome://extensions/`
3. Ative o "Modo do desenvolvedor" (Developer mode) no canto superior direito.
4. Clique em "Carregar sem compactação" (Load unpacked) no canto superior esquerdo.
5. Selecione a pasta `EXCotaGEM`.
6. Acesse [https://gemini.google.com](https://gemini.google.com) e recarregue a página caso já estivesse aberta.
7. O widget aparecerá no canto inferior direito da tela.

## Estratégia de Manutenção Futura

O Google altera frequentemente as estruturas de payload do `batchexecute` e a interface da SPA. Para manter a extensão funcional:

1. **Evite Dependência de HTML/CSS do Google (Scraping):** 
   Nossa estratégia constrói um widget flutuante e independente, imunizado contra mudanças nas classes de ofuscação (ex: classes do Angular/Lit/React que mudam a cada build). A injeção é direta na root do `document.body` e persistida via `MutationObserver`.

2. **Parser Heurístico de Arrays (`parser.js`):**
   A extração de dados *não* usa índices fixos de array (ex: `payload[0][2][5]`), mas sim recursão para localizar assinaturas conhecidas (como a string `"Gemini Pro"` acompanhada de dois números muito próximos, como limite e uso). Quando o Google alterar a ordem dos arrays (o que acontece regularmente), a recursão heurística ainda conseguirá extrair os valores matemáticos de limite de cota sem quebrar a extensão.

3. **Dupla Abordagem de Captura (`interceptor.js` + `api.js`):**
   Para evitar requests HTTP redundantes (Rate Limits da conta), o `interceptor.js` espiona qualquer request orgânico contendo dados de quota. Se a página principal do Gemini não pedir a quota de uso em até 3 segundos, o `api.js` força um fetch imperceptível usando o token autenticado `at` (SNlM0e) da própria sessão ativa. Essa técnica sobrevive à rotação de tokens.

4. **Escopo de Isolamento (`Isolated World` vs `Main World`):**
   Apenas o mínimo necessário (`interceptor.js`) é injetado no mundo real da página, operando furtivamente. A comunicação de dados é isolada via `window.postMessage`, evitando vazamentos de segurança e conflitos de variáveis globais com o JavaScript do Google.
