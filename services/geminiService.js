let customRuntimeKey = null;

function setCustomApiKey(key) {
  customRuntimeKey = key ? key.trim() : null;
}

function getActiveApiKey() {
  return customRuntimeKey || process.env.GEMINI_API_KEY || '';
}

/**
 * Call Google Gemini REST API using native fetch with robust model cascade & exponential backoff.
 * Cascade order:
 * 1. gemini-3.5-flash (Fast, verified available)
 * 2. gemini-3.8-flash (Latest medium flash)
 * 3. gemini-3-flash-preview
 * 4. gemini-flash-latest
 */
async function generateGeminiContent({ prompt, contents, systemInstruction, responseMimeType, responseSchema, modelName }) {
  const apiKey = getActiveApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in .env or Settings.');
  }

  const modelCascade = modelName
    ? [modelName, 'gemini-3.5-flash', 'gemini-3.8-flash', 'gemini-3-flash-preview']
    : ['gemini-3.5-flash', 'gemini-3.8-flash', 'gemini-3-flash-preview', 'gemini-flash-latest'];

  let finalContents = contents;
  if (!finalContents) {
    finalContents = [{ role: 'user', parts: [{ text: prompt }] }];
  }

  const requestBody = {
    contents: finalContents
  };

  if (systemInstruction) {
    requestBody.systemInstruction = {
      parts: [{ text: systemInstruction }]
    };
  }

  const generationConfig = {};
  if (responseMimeType) {
    generationConfig.responseMimeType = responseMimeType;
  }
  if (responseSchema) {
    generationConfig.responseSchema = responseSchema;
  }
  if (Object.keys(generationConfig).length > 0) {
    requestBody.generationConfig = generationConfig;
  }

  let lastError = null;

  for (const modelToTry of modelCascade) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelToTry}:generateContent?key=${apiKey}`;

    // Retry up to 2 times for 503 / 429 transient rate limits
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody)
        });

        if (response.ok) {
          const data = await response.json();
          const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (textResult !== undefined) {
            return textResult;
          }
        }

        const errText = await response.text();
        const status = response.status;
        console.warn(`[GeminiService] Model ${modelToTry} returned HTTP ${status}:`, errText.slice(0, 150));

        if (status === 503 || status === 429) {
          await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
          continue; // retry
        }

        lastError = new Error(`Gemini API error (${status}): ${errText.slice(0, 200)}`);
        break; // try next model
      } catch (networkErr) {
        lastError = networkErr;
        break;
      }
    }
  }

  throw lastError || new Error('All Gemini models in cascade failed to respond.');
}

module.exports = {
  setCustomApiKey,
  getActiveApiKey,
  generateGeminiContent
};
