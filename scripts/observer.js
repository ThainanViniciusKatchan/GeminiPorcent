// observer.js
// Garante que o widget persista durante navegações na SPA

class SPAObserver {
  constructor(uiInstance) {
    this.ui = uiInstance;
    this.observer = null;
  }

  start() {
    this.ui.init();
    
    // Configura MutationObserver para garantir que o widget persista
    this.observer = new MutationObserver(() => {
      // Se o nosso container for removido do DOM por algum rerender do React/Angular da página
      if (!document.getElementById(this.ui.containerId)) {
        console.log("EXCotaGEM: Widget removido. Reinjetando...");
        this.ui.init();
      }
    });

    // Observa o body para alterações estruturais diretas
    this.observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }
}
