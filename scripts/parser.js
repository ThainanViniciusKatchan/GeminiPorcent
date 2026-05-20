// parser.js
// Classe responsável por extrair e interpretar a resposta do protocolo batchexecute

class GeminiParser {
  static parseBatchExecute(rawText) {
    try {
      // Remover prefixo anti-XSSI
      const cleanText = rawText.replace(/^\)\]\}'\s*/, '');
      
      // O wrb.fr geralmente está envelopado em arrays: <numero>\n[["wrb.fr",...]]
      const firstBracketIndex = cleanText.indexOf('[');
      if (firstBracketIndex === -1) return null;
      
      // Pode haver múltiplos chunks no payload se a resposta for grande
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
        if (Array.isArray(item) && item[0] === 'wrb.fr') {
          const rpcid = item[1];
          // Capturar jSf9Qc (dados de uso do chat), otAQ7b (modelos), VxUbXb (info reset)
          if (rpcid === 'jSf9Qc' || rpcid === 'otAQ7b' || rpcid === 'VxUbXb') {
            try {
              const innerPayload = JSON.parse(item[2]);
              dataSet.push({
                rpcid: rpcid,
                data: innerPayload
              });
            } catch (e) {
              console.warn("EXCotaGEM: Falha ao fazer parse do payload interno", rpcid, e);
            }
          }
        }
      }
      
      return this.extractQuotaData(dataSet);
    } catch (e) {
      console.error("EXCotaGEM: Erro no parser principal", e);
      return null;
    }
  }

  /**
   * Extrai dados de uso do chat a partir do RPC jSf9Qc.
   * 
   * Estrutura do jSf9Qc:
   *   [tier, [[limite_semanal, pct_usado, 2, [[ts_reset,ns]]], [limite_diario, pct_usado, 1, [[ts_reset,ns]]]], bool]
   * 
   * tier: 1 = free, 2 = pro
   * tipo 2 = cota semanal, tipo 1 = cota diária
   * pct_usado: fração decimal (ex: 0.00558823 = 0.56%)
   */
  static extractQuotaData(dataSet) {
    const quotas = [];

    // Extrair nomes dos modelos do otAQ7b (se disponível)
    let modelNames = [];
    for (const ds of dataSet) {
      if (ds.rpcid === 'otAQ7b' && Array.isArray(ds.data)) {
        const modelsArray = ds.data[15];
        if (Array.isArray(modelsArray)) {
          for (const model of modelsArray) {
            if (Array.isArray(model) && model.length > 10) {
              const shortName = model[10] || model[1];
              const fullName = model[11] || model[1];
              modelNames.push({ short: shortName, full: fullName });
            }
          }
        }
      }
    }

    // Extrair info de reset do VxUbXb (se disponível)
    let resetInfo = null;
    for (const ds of dataSet) {
      if (ds.rpcid === 'VxUbXb' && Array.isArray(ds.data)) {
        // VxUbXb: [null, null, [[contagem, [ts,ns], tipo, "Limit resets {REFILL_TIME}"]], status, [ts_reset,ns]]
        // ou [null, null, null, 0] se não atingiu limite
        if (ds.data[2] && Array.isArray(ds.data[2])) {
          resetInfo = ds.data;
        }
      }
    }

    // Extrair dados de uso do jSf9Qc
    for (const ds of dataSet) {
      if (ds.rpcid !== 'jSf9Qc') continue;

      const payload = ds.data;
      if (!Array.isArray(payload) || !Array.isArray(payload[1])) continue;

      const tier = payload[0]; // 1=free, 2=pro
      const tierName = tier === 2 ? 'Pro' : (tier === 1 ? 'Free' : 'Desconhecido');
      const usageEntries = payload[1];

      console.log("=== EXCotaGEM DEBUG ===");
      console.log("Tier:", tierName, "(", tier, ")");
      console.log("Entries de uso:", usageEntries.length);
      console.log("=======================");

      for (const entry of usageEntries) {
        if (!Array.isArray(entry) || entry.length < 3) continue;

        const limit = entry[0];           // Limite total de unidades
        const usedFraction = entry[1];     // Fração usada (0.0 a 1.0)
        const quotaType = entry[2];        // 1 = diário, 2 = semanal
        const resetTimestamp = (Array.isArray(entry[3]) && Array.isArray(entry[3][0])) 
          ? entry[3][0][0] 
          : null;

        if (typeof limit !== 'number' || typeof usedFraction !== 'number') continue;
        if (limit <= 0) continue;

        const percentage = Math.min(100, Math.round(usedFraction * 100));
        const used = Math.round(limit * usedFraction);
        const remaining = Math.max(0, limit - used);

        // Formatar data de reset
        let resetText = '';
        if (resetTimestamp) {
          const resetDate = new Date(resetTimestamp * 1000);
          const now = new Date();
          const diffMs = resetDate - now;
          
          if (diffMs > 0) {
            const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
            const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
            
            if (diffHours > 24) {
              const diffDays = Math.floor(diffHours / 24);
              resetText = `Reseta em ${diffDays}d ${diffHours % 24}h`;
            } else if (diffHours > 0) {
              resetText = `Reseta em ${diffHours}h ${diffMinutes}min`;
            } else {
              resetText = `Reseta em ${diffMinutes}min`;
            }
          }
        }

        const quotaTypeName = quotaType === 2 ? 'Semanal' : (quotaType === 1 ? 'Diário' : 'Geral');

        console.log(`EXCotaGEM: ${quotaTypeName} - ${used}/${limit} (${percentage}%) - ${resetText}`);

        quotas.push({
          model: `${quotaTypeName}`,
          tier: tierName,
          limit: limit,
          remaining: remaining,
          used: used,
          percentage: percentage,
          resetText: resetText,
          quotaType: quotaType,
          models: quotaType === 2 ? modelNames : [] // Mostra modelos apenas na cota principal
        });
      }
    }

    // Se não encontrou jSf9Qc, tenta fallback pelo otAQ7b índice 16
    if (quotas.length === 0) {
      for (const ds of dataSet) {
        if (ds.rpcid !== 'otAQ7b') continue;
        const payload = ds.data;
        if (!Array.isArray(payload)) continue;

        const usageArray = payload[16];
        if (!Array.isArray(usageArray) || usageArray.length < 2) continue;

        const used = usageArray[0];
        const limit = usageArray[usageArray.length - 1];

        if (typeof used !== 'number' || typeof limit !== 'number' || limit <= 0) continue;

        const remaining = Math.max(0, limit - used);
        const percentage = Math.min(100, Math.round((used / limit) * 100));

        console.log("EXCotaGEM: Fallback otAQ7b -", used, "/", limit, "(", percentage, "%)");

        quotas.push({
          model: "Gemini (Total)",
          tier: '',
          limit: limit,
          remaining: remaining,
          used: used,
          percentage: percentage,
          resetText: '',
          quotaType: 0,
          models: modelNames
        });
      }
    }

    // Ordenar: semanal primeiro, depois diário
    quotas.sort((a, b) => (b.quotaType || 0) - (a.quotaType || 0));

    return quotas.length > 0 ? quotas : null;
  }
}
