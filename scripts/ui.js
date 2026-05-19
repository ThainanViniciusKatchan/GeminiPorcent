// ui.js
// Responsável pela criação e renderização do widget flutuante

class GeminiUI {
  constructor() {
    this.containerId = 'excotagem-widget-container';
    this.isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  init() {
    if (document.getElementById(this.containerId)) return;
    
    const container = document.createElement('div');
    container.id = this.containerId;
    container.className = 'excotagem-widget collapsed'; // Inicia minimizado para não atrapalhar
    
    const header = document.createElement('div');
    header.className = 'excotagem-header';
    header.innerHTML = `
      <div class="excotagem-title-wrapper">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
        </svg>
        <span class="excotagem-title">Cotas Gemini</span>
      </div>
      <button id="excotagem-toggle">▲</button>
    `;
    
    header.addEventListener('click', () => {
      container.classList.toggle('collapsed');
      const toggleBtn = document.getElementById('excotagem-toggle');
      if (toggleBtn) {
        toggleBtn.innerText = container.classList.contains('collapsed') ? '▲' : '▼';
      }
    });

    const content = document.createElement('div');
    content.id = 'excotagem-content';
    content.className = 'excotagem-content';
    content.innerHTML = '<div class="excotagem-loading">Aguardando uso...</div>';

    container.appendChild(header);
    container.appendChild(content);
    document.body.appendChild(container);
  }

  renderData(quotas) {
    this.init();
    const content = document.getElementById('excotagem-content');
    if (!content) return;
    
    if (!quotas || quotas.length === 0) {
      content.innerHTML = '<div class="excotagem-loading">Nenhuma métrica localizada.</div>';
      return;
    }

    let html = '';
    quotas.forEach(q => {
      // Determina a cor da barra dependendo do uso
      let barColorClass = 'normal';
      if (q.percentage > 85) barColorClass = 'critical';
      else if (q.percentage > 70) barColorClass = 'warning';

      html += `
        <div class="excotagem-quota-item">
          <div class="excotagem-quota-header">
            <span class="excotagem-model-name">${q.model}</span>
            <span class="excotagem-quota-text">${q.used} / ${q.limit}</span>
          </div>
          <div class="excotagem-progress-bg">
            <div class="excotagem-progress-fill ${barColorClass}" style="width: ${q.percentage}%"></div>
          </div>
          <div class="excotagem-quota-footer">
            <span>${q.remaining} restantes</span>
            <span>${q.percentage}%</span>
          </div>
        </div>
      `;
    });

    content.innerHTML = html;
    
    // Se recebeu os dados, e está aguardando, expande automaticamente a primeira vez
    const container = document.getElementById(this.containerId);
    if (container && container.classList.contains('collapsed') && !this.hasAutoExpanded) {
      container.classList.remove('collapsed');
      document.getElementById('excotagem-toggle').innerText = '▼';
      this.hasAutoExpanded = true;
    }
  }
}
