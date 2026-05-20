// api.js
// Classe para realizar requisições explícitas caso o usuário esteja na página principal
// e a página não tenha feito a requisição de quotas automaticamente.

class GeminiAPI {
  constructor() {
    this.token = null;
    this.isFetching = false;
  }
  
  setToken(token) {
    this.token = token;
  }
  
  async fetchUsageData() {
    if (!this.token || this.isFetching) return null;
    
    this.isFetching = true;
    try {
      // f.req padrão para solicitar o endpoint de usage
      // jSf9Qc retorna os dados de uso real do chat (cota semanal e diária)
      // otAQ7b retorna configurações de modelos disponíveis
      const freq = [
        [["jSf9Qc","[]",null,"generic"]],
        [["otAQ7b","[]",null,"generic"]]
      ];
      const body = new URLSearchParams();
      body.append('f.req', JSON.stringify(freq));
      body.append('at', this.token);
      
      const res = await fetch('https://gemini.google.com/_/BardChatUi/data/batchexecute?rpcids=jSf9Qc%2CotAQ7b&source-path=%2Fusage&rt=c', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        },
        body: body.toString()
      });
      
      const text = await res.text();
      this.isFetching = false;
      return text;
    } catch (e) {
      console.error("EXCotaGEM: Erro ao buscar quota ativamente", e);
      this.isFetching = false;
      return null;
    }
  }
}
