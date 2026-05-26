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
    
    // Limpa o conteúdo
    while (content.firstChild) {
      content.removeChild(content.firstChild);
    }
    
    if (!quotas || quotas.length === 0) {
      const loading = document.createElement('div');
      loading.className = 'excotagem-loading';
      loading.textContent = 'Nenhuma métrica localizada.';
      content.appendChild(loading);
      return;
    }

    // Mostra o tier da conta se disponível
    const tierInfo = quotas[0]?.tier;
    if (tierInfo) {
      const tierBadge = document.createElement('div');
      tierBadge.className = 'excotagem-tier-badge';
      tierBadge.textContent = tierInfo;
      content.appendChild(tierBadge);
    }

    quotas.forEach(q => {
      let barColorClass = 'normal';
      if (q.percentage > 85) barColorClass = 'critical';
      else if (q.percentage > 70) barColorClass = 'warning';

      const item = document.createElement('div');
      item.className = 'excotagem-quota-item';

      const header = document.createElement('div');
      header.className = 'excotagem-quota-header';
      
      const modelName = document.createElement('span');
      modelName.className = 'excotagem-model-name';
      modelName.textContent = q.model;
      
      const quotaText = document.createElement('span');
      quotaText.className = 'excotagem-quota-text';
      quotaText.textContent = `${q.percentage}%`;
      
      header.appendChild(modelName);
      header.appendChild(quotaText);
      item.appendChild(header);

      const progressBg = document.createElement('div');
      progressBg.className = 'excotagem-progress-bg';
      
      const progressFill = document.createElement('div');
      progressFill.className = `excotagem-progress-fill ${barColorClass}`;
      progressFill.style.width = `${q.percentage}%`;
      
      progressBg.appendChild(progressFill);
      item.appendChild(progressBg);

      const footer = document.createElement('div');
      footer.className = 'excotagem-quota-footer';
      
      const usedSpan = document.createElement('span');
      usedSpan.textContent = `${q.used} / ${q.limit} usados`;
      
      const remainingSpan = document.createElement('span');
      remainingSpan.textContent = `${q.remaining} restantes`;
      
      footer.appendChild(usedSpan);
      footer.appendChild(remainingSpan);
      item.appendChild(footer);

      if (q.resetText) {
        const resetInfo = document.createElement('div');
        resetInfo.className = 'excotagem-reset-info';
        resetInfo.textContent = `⏱ ${q.resetText}`;
        item.appendChild(resetInfo);
      }

      if (q.models && q.models.length > 0) {
        const modelsList = document.createElement('div');
        modelsList.className = 'excotagem-models-list';
        q.models.forEach(m => {
          const modelTag = document.createElement('span');
          modelTag.className = 'excotagem-model-tag';
          modelTag.textContent = m.full;
          modelsList.appendChild(modelTag);
        });
        item.appendChild(modelsList);
      }

      content.appendChild(item);
    });

    // Se recebeu os dados, e está aguardando, expande automaticamente a primeira vez
    const container = document.getElementById(this.containerId);
    if (container && container.classList.contains('collapsed') && !this.hasAutoExpanded) {
      container.classList.remove('collapsed');
      const toggleBtn = document.getElementById('excotagem-toggle');
      if (toggleBtn) {
        toggleBtn.innerText = '▼';
      }
      this.hasAutoExpanded = true;
    }
  }
}
