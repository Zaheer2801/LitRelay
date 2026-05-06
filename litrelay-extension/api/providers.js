// --- Shared helpers -----------------------------------------------------------

/**
 * Builds a single prompt string from the system context, recent history, and
 * the current user message. Used by providers that accept a flat text input
 * rather than an OpenAI-style messages array.
 * @param {string} prompt - Current user message.
 * @param {Object} memory - Memory instance with getSystemPrompt() and conversationHistory.
 * @returns {string}
 */
function buildFullPrompt(prompt, memory) {
  const systemPrompt = memory.getSystemPrompt();
  // Include last 3 exchanges (6 messages: 3 user + 3 assistant)
  const recentHistory = memory.conversationHistory.slice(-6);
  const historyText = recentHistory
    .map(msg => `${msg.role === 'user' ? 'Human' : 'Assistant'}: ${msg.content}`)
    .join('\n');
  const context = historyText ? `${historyText}\n\n` : '';
  return `${systemPrompt}\n\n${context}Human: ${prompt}`;
}

/**
 * Shared fetch logic for all OpenAI-compatible /chat/completions endpoints.
 * @param {string} baseURL
 * @param {string} model
 * @param {string} prompt
 * @param {Object} memory
 * @param {string} apiKey
 * @param {Record<string,string>} [extraHeaders={}]
 * @returns {Promise<string>}
 */
async function callOpenAI(baseURL, model, prompt, memory, apiKey, extraHeaders = {}) {
  const messages = [
    ...memory.getFormattedMessages(),
    { role: 'user', content: prompt }
  ];

  const response = await fetch(`${baseURL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders
    },
    body: JSON.stringify({ model, messages, max_tokens: 1000 })
  });

  if (!response.ok) {
    let message = response.statusText;
    try {
      const errData = await response.json();
      message = errData.error?.message || message;
    } catch { /* JSON parse failed — keep statusText */ }
    throw { status: response.status, message };
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

// --- Provider definitions -----------------------------------------------------

/**
 * Ordered list of AI providers. The first provider whose key is present and
 * whose circuit is closed will handle each request.
 *
 * @type {Array<{
 *   name: string,
 *   baseURL: string,
 *   model: string,
 *   dailyLimit: number,
 *   callFn: (prompt:string, memory:Object, apiKey:string) => Promise<string>
 * }>}
 */
export const PROVIDERS = [
  // 1 — Gemini (Google) -------------------------------------------------------
  {
    name: 'gemini',
    baseURL: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-2.5-flash',
    dailyLimit: 1500,

    async callFn(prompt, memory, apiKey) {
      const url =
        `${this.baseURL}/models/${this.model}:generateContent?key=${apiKey}`;

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: buildFullPrompt(prompt, memory) }] }]
        })
      });

      if (!response.ok) {
        let message = response.statusText;
        try { message = await response.text(); } catch { /* ignore */ }
        throw { status: response.status, message };
      }

      const data = await response.json();
      return data.candidates[0].content.parts[0].text;
    }
  },

  // 2 — Groq ------------------------------------------------------------------
  {
    name: 'groq',
    baseURL: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile',
    dailyLimit: 500,

    async callFn(prompt, memory, apiKey) {
      return callOpenAI(this.baseURL, this.model, prompt, memory, apiKey);
    }
  },

  // 3 — Cerebras --------------------------------------------------------------
  {
    name: 'cerebras',
    baseURL: 'https://api.cerebras.ai/v1',
    model: 'llama3.1-8b',
    dailyLimit: 1700,

    async callFn(prompt, memory, apiKey) {
      return callOpenAI(this.baseURL, this.model, prompt, memory, apiKey);
    }
  },

  // 4 — OpenRouter ------------------------------------------------------------
  {
    name: 'openrouter',
    baseURL: 'https://openrouter.ai/api/v1',
    model: 'meta-llama/llama-3.3-70b-instruct:free',
    dailyLimit: 200,

    async callFn(prompt, memory, apiKey) {
      return callOpenAI(this.baseURL, this.model, prompt, memory, apiKey, {
        'HTTP-Referer': 'https://litrelay.com',
        'X-Title': 'LitRelay'
      });
    }
  },

  // 5 — GitHub Models (Azure inference) --------------------------------------
  {
    name: 'github',
    baseURL: 'https://models.inference.ai.azure.com',
    model: 'Meta-Llama-3.3-70B-Instruct',
    dailyLimit: 150,

    async callFn(prompt, memory, apiKey) {
      return callOpenAI(this.baseURL, this.model, prompt, memory, apiKey);
    }
  },

  // 6 — HuggingFace (Zephyr) --------------------------------------------------
  {
    name: 'huggingface',
    baseURL: 'https://api-inference.huggingface.co/models/HuggingFaceH4/zephyr-7b-beta',
    model: 'HuggingFaceH4/zephyr-7b-beta',
    dailyLimit: 2000,

    async callFn(prompt, memory, apiKey) {
      const inputText = buildFullPrompt(prompt, memory);

      const response = await fetch(this.baseURL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          inputs: inputText,
          parameters: { max_new_tokens: 800 }
        })
      });

      if (!response.ok) {
        let message = response.statusText;
        try { message = await response.text(); } catch { /* ignore */ }
        throw { status: response.status, message };
      }

      const data = await response.json();
      const fullText = data[0].generated_text;
      // HuggingFace echoes the input — strip it to return only the new text
      return fullText.startsWith(inputText)
        ? fullText.slice(inputText.length).trim()
        : fullText.trim();
    }
  }
];
