const RESPONSE_SCHEMA = {
    type: "object",
    properties: {
        status_geral: { type: "string" },
        status_resumo: { type: "string" },
        evidencias: { type: "array", items: { type: "string" } },
        conformidade_aderencia: { type: "string" },
        conformidade_justificativa: { type: "string" },
        kpis: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    nome: { type: "string" },
                    status: { type: "string" },
                    justificativa: { type: "string" }
                }
            }
        },
        riscos: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    risco: { type: "string" },
                    impacto: { type: "string" },
                    probabilidade: { type: "string" },
                    justificativa: { type: "string" }
                }
            }
        },
        pontos_atencao: { type: "array", items: { type: "string" } },
        proximas_acoes: {
            type: "object",
            properties: {
                Gestor: { type: "array", items: { type: "string" } },
                Equipe: { type: "array", items: { type: "string" } }
            }
        },
        necessidade_negociacao: { type: "string" },
        limitacoes: { type: "string" },
        confianca: { type: "string" },
        confianca_justificativa: { type: "string" }
    },
    required: ["status_geral", "status_resumo", "evidencias", "conformidade_aderencia", "conformidade_justificativa", "kpis", "riscos", "pontos_atencao", "proximas_acoes", "necessidade_negociacao", "limitacoes", "confianca", "confianca_justificativa"]
};

export async function generateExecutiveSummaryAPI(promptText) {
    const configStr = localStorage.getItem('conforma_mcp_config');
    let config = { provider: 'Gemini', model: 'gemini-1.5-pro', apiKey: '', temperature: '0.2' };
    
    if (configStr) {
        config = JSON.parse(configStr);
    }

    if (!config.apiKey || config.apiKey.trim() === '') {
        throw new Error(`Chave de API do ${config.provider} não configurada. Por favor, acesse ⚙️ MCP Config.`);
    }

    if (config.provider === 'Gemini') {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${config.model}:generateContent?key=${config.apiKey}`;
        
        const payload = {
            contents: [{ role: "user", parts: [{ text: promptText }] }],
            generationConfig: {
                temperature: parseFloat(config.temperature) || 0.2,
                responseMimeType: "application/json",
                responseSchema: RESPONSE_SCHEMA
            }
        };

        console.log("=== PAYLOAD ENVIADO PARA GEMINI ===");
        console.log(JSON.stringify(payload, null, 2));

        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorData = await response.text();
            throw new Error(`Erro na API do Gemini: ${response.status} - ${errorData}`);
        }

        const data = await response.json();
        
        if (data.candidates && data.candidates.length > 0 && data.candidates[0].content.parts.length > 0) {
            let jsonText = data.candidates[0].content.parts[0].text;
            try {
                return JSON.parse(jsonText);
            } catch (e) {
                throw new Error("O LLM não retornou um formato JSON válido.");
            }
        }
        throw new Error("Resposta vazia ou inválida da API Gemini.");

    } else if (config.provider === 'OpenAI') {
        const url = `https://api.openai.com/v1/chat/completions`;
        
        const payload = {
            model: config.model,
            temperature: parseFloat(config.temperature) || 0.2,
            messages: [{ role: "user", content: promptText }],
            response_format: {
                type: "json_schema",
                json_schema: {
                    name: "executive_summary",
                    schema: RESPONSE_SCHEMA,
                    strict: true
                }
            }
        };

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${config.apiKey}`
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorData = await response.text();
            throw new Error(`Erro na API da OpenAI: ${response.status} - ${errorData}`);
        }

        const data = await response.json();
        
        if (data.choices && data.choices.length > 0 && data.choices[0].message.content) {
            let jsonText = data.choices[0].message.content;
            try {
                return JSON.parse(jsonText);
            } catch (e) {
                throw new Error("O LLM não retornou um formato JSON válido.");
            }
        }
        throw new Error("Resposta vazia ou inválida da API OpenAI.");
    }

    throw new Error(`Provedor ${config.provider} ainda não implementado.`);
}
