// parser.js
// Classe responsável por extrair e interpretar a resposta do protocolo batchexecute

class GeminiParser {
  static parseBatchExecute(rawText) {
    try {
      // Remover prefixo anti-XSSI
      const cleanText = rawText.replace(/^\)]\}'\s*/, '');
      
      // O wrb.fr geralmente está envelopado em arrays: <numero>\n[["wrb.fr",...]]
      const firstBracketIndex = cleanText.indexOf('[');
      if (firstBracketIndex === -1) return null;
      
      // Pode haver múltiplos chunks no payload se a resposta for grande
      // Vamos tentar um Regex match cuidadoso ou parse da substring
      let parsedArrays = [];
      const lines = cleanText.split('\n');
      
      for (const line of lines) {
        if (line.startsWith('[[')) {
          try {
            const arr = JSON.parse(line);
            parsedArrays = parsedArrays.concat(arr);
          } catch (e) {
            // skip unparseable lines
          }
        }
      }

      // Se falhar o split por linha, tenta o texto inteiro a partir do colchete
      if (parsedArrays.length === 0) {
        try {
          parsedArrays = JSON.parse(cleanText.substring(firstBracketIndex));
        } catch (e) {
          // Em payloads grandes, tenta extrair com regex
          const match = cleanText.match(/\[\["wrb\.fr".*?\]\]\]/);
          if (match) {
             try { parsedArrays = JSON.parse(match[0]); } catch(e) {}
          }
        }
      }

      if (!parsedArrays || parsedArrays.length === 0) return null;

      const dataSet = [];
      for (const item of parsedArrays) {
        if (Array.isArray(item) && item[0] === 'wrb.fr' && (item[1] === 'otAQ7b' || item[1] === 'sJBwce')) {
          try {
            const innerPayload = JSON.parse(item[2]);
            dataSet.push({
              rpcid: item[1],
              data: innerPayload
            });
          } catch (e) {
            console.warn("EXCotaGEM: Falha ao fazer parse do payload interno", e);
          }
        }
      }
      
      return this.extractQuotaData(dataSet);
    } catch (e) {
      console.error("EXCotaGEM: Erro no parser principal", e);
      return null;
    }
  }

  static extractQuotaData(dataSet) {
    const quotas = [];
    const modelsFound = new Set();
    
    const searchForModels = (arr) => {
      if (!Array.isArray(arr)) return;
      
      let isModelRow = false;
      let modelString = null;
      let numbers = [];

      for (let i = 0; i < arr.length; i++) {
        const item = arr[i];
        
        if (typeof item === 'string') {
          const lower = item.toLowerCase();
          // Identifica o nome de modelos do Gemini
          if ((lower.includes('gemini') || lower.includes('flash') || lower.includes('pro') || lower.includes('advanced')) && item.length < 50) {
            modelString = item;
            isModelRow = true;
          }
        }
        
        if (typeof item === 'number') {
          numbers.push(item);
        }

        if (Array.isArray(item)) {
          searchForModels(item);
        }
      }
      
      if (isModelRow && modelString) {
        console.log("=== EXCotaGEM DEBUG ===");
        console.log("Modelo:", modelString);
        console.log("Array bruto:", JSON.stringify(arr));
        console.log("=======================");
        
        if (numbers.length >= 2 && !modelsFound.has(modelString)) {
          // Remove IDs muito grandes (como timestamps) para evitar falsos positivos
          const validNumbers = numbers.filter(n => n < 1000000000);
          
          if (validNumbers.length >= 2) {
            validNumbers.sort((a, b) => b - a); // Decrescente
            const limit = validNumbers[0];
            const val2 = validNumbers[1];
            
            // Assumindo que val2 pode ser Remaining ou Used
            // Vamos assumir que é Remaining (muito comum em quotas)
            const remaining = val2;
            const used = limit - remaining;
            
            if (limit > 0) {
              quotas.push({
                model: modelString,
                limit: limit,
                remaining: Math.max(0, remaining),
                used: Math.max(0, used),
                percentage: Math.min(100, Math.round((used / limit) * 100))
              });
              modelsFound.add(modelString);
            }
          }
        }
      }
    };

    dataSet.forEach(ds => searchForModels(ds.data));
    
    // Limpar nomes e remover itens muito parecidos (ex: "Gemini Pro" vs "Gemini Pro 1.5") se necessário.
    return quotas.length > 0 ? quotas : null;
  }
}
