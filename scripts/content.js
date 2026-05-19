// content.js
// Ponto de entrada no Isolated World da extensão

class AppController {
  constructor() {
    this.ui = new GeminiUI();
    this.api = new GeminiAPI();
    this.observer = new SPAObserver(this.ui);
    this.lastQuotaUpdate = 0;
  }

  init() {
    this.injectInterceptor();
    this.observer.start();
    this.setupMessageListener();
  }

  injectInterceptor() {
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('scripts/interceptor.js');
    script.onload = function() {
      this.remove(); // Limpa o DOM após injetar
    };
    (document.head || document.documentElement).appendChild(script);
  }

  setupMessageListener() {
    window.addEventListener('message', async (event) => {
      // Ignora mensagens de outras origens por segurança
      if (event.source !== window) return;

      const data = event.data;
      if (!data) return;

      if (data.type === 'EXCOTAGEM_TOKEN') {
        this.api.setToken(data.payload);
        
        // Se após 3 segundos não interceptamos dados organicamente, fazemos o fetch nós mesmos
        setTimeout(() => {
          if (Date.now() - this.lastQuotaUpdate > 10000) {
            this.forceFetchQuota();
          }
        }, 3000);
      }

      if (data.type === 'EXCOTAGEM_INTERCEPTED') {
        this.processPayload(data.payload);
      }
    });
  }

  async forceFetchQuota() {
    const payload = await this.api.fetchUsageData();
    if (payload) {
      this.processPayload(payload);
    }
  }

  processPayload(payloadText) {
    const quotas = GeminiParser.parseBatchExecute(payloadText);
    
    if (quotas && quotas.length > 0) {
      this.lastQuotaUpdate = Date.now();
      this.ui.renderData(quotas);
    }
  }
}

// Inicia a aplicação
const app = new AppController();
app.init();
