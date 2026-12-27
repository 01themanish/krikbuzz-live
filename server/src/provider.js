
export function geminiClient({ GEMINI_API_KEY: key, GEMINI_MODEL: model }, request = fetch, timeout = 8000) {
  return async function generate(instruction, data, choices) {
    if (!key || !model) throw Error('Gemini unavailable');
    const response = await request('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: {
        'x-goog-api-key': key,
        'content-type': 'application/json'
      },
      signal: AbortSignal.timeout(timeout),
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text: instruction + ' Respond with exactly one allowed JSON string.'
            }
          ]
        },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: JSON.stringify(data)
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'STRING',
            enum: choices
          }
        }
      })
    });
    if (!response.ok) throw Error('Gemini unavailable');
    const result = await response.json();
    const candidate = result.candidates?.[0];
    if ((result.promptFeedback?.blockReason === 'SAFETY' || candidate?.finishReason === 'SAFETY') && choices.includes('unsafe')) return 'unsafe';
    const choice = JSON.parse(candidate?.content?.parts?.at(-1)?.text);
    if (!choices.includes(choice)) throw Error('Invalid response');
    return choice;
  };
}

export async function chooseLine(compose, choices, enabled, job) {
  if (enabled) {
    try {
      return {
        value: await compose(choices),
        source: 'gemini'
      };
    } catch (e) {
      if (job.attemptsMade + 1 < job.opts.attempts) throw e;
    }
  }
  return {
    value: choices[0],
    source: 'fallback'
  };
}
