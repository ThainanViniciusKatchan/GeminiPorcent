// interceptor.js
// Injetado na página principal (MAIN world) para interceptar requisições.
(function() {
  const isRelevant = (url, body, text) => {
    return url.includes('batchexecute') && 
           (text.includes('jSf9Qc') || text.includes('otAQ7b') || text.includes('VxUbXb') || 
            url.includes('/usage') || (body && (body.includes('jSf9Qc') || body.includes('otAQ7b'))));
  };

  // Interceptar Fetch
  const originalFetch = window.fetch;
  window.fetch = async function(...args) {
    const response = await originalFetch.apply(this, args);
    const url = args[0] instanceof Request ? args[0].url : (typeof args[0] === 'string' ? args[0] : '');
    
    // Captura o body da requisição, se houver, para analisar rpcids
    let reqBody = '';
    if (args[1] && args[1].body && typeof args[1].body === 'string') {
      reqBody = args[1].body;
    }

    if (url.includes('batchexecute')) {
      const clone = response.clone();
      clone.text().then(text => {
        if (isRelevant(url, reqBody, text)) {
           window.postMessage({ type: 'EXCOTAGEM_INTERCEPTED', payload: text }, '*');
        }
      }).catch(e => console.error('EXCotaGEM Fetch Intercept Error:', e));
    }
    return response;
  };

  // Interceptar XHR
  const originalXHROpen = XMLHttpRequest.prototype.open;
  const originalXHRSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function(method, url, ...args) {
    this._url = url;
    return originalXHROpen.call(this, method, url, ...args);
  };
  XMLHttpRequest.prototype.send = function(body) {
    this._body = body;
    this.addEventListener('load', function() {
      if (this._url && this._url.includes('batchexecute')) {
        const text = this.responseText;
        const reqBody = typeof this._body === 'string' ? this._body : '';
        if (isRelevant(this._url, reqBody, text)) {
          window.postMessage({ type: 'EXCOTAGEM_INTERCEPTED', payload: text }, '*');
        }
      }
    });
    return originalXHRSend.call(this, body);
  };
  
  // Extrair o token 'at' (SNlM0e) para uso da extensão e enviar para o Content Script
  const sendToken = () => {
    let token = '';
    if (window.WIZ_global_data && window.WIZ_global_data.SNlM0e) {
      token = window.WIZ_global_data.SNlM0e;
    }
    if (token) {
      window.postMessage({ type: 'EXCOTAGEM_TOKEN', payload: token }, '*');
    }
  };
  
  // Tenta extrair assim que carregar
  setTimeout(sendToken, 1000);
})();
