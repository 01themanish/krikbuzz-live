
export function geminiClient({ GEMINI_API_KEY: key, GEMINI_MODEL: model }, request = fetch, timeout = 8000) {
  return async function generate(instruction, data, choices, deadline = timeout) {
    if (!key || !model) throw Error('Gemini unavailable');
    const response = await request('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: {
        'x-goog-api-key': key,
        'content-type': 'application/json'
      },
      signal: AbortSignal.timeout(deadline),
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
    if (!response.ok) {
      let retrySeconds;
      if (response.status === 429) {
        const body = await response.json().catch(() => null);
        const daily = body?.error?.details?.some(d => d.violations?.some(v => /PerDay/i.test(v.quotaId)));
        retrySeconds = daily ? 900 : 60;
      }
      throw Object.assign(Error('Gemini unavailable'), {providerStatus: response.status, retrySeconds});
    }
    const result = await response.json();
    const candidate = result.candidates?.[0];
    if ((result.promptFeedback?.blockReason === 'SAFETY' || candidate?.finishReason === 'SAFETY') && choices.includes('unsafe')) return 'unsafe';
    // Never accept partial JSON, even if a truncated response happens to end with "safe".
    if (result.promptFeedback?.blockReason || candidate?.finishReason !== 'STOP') {
      throw Error('Incomplete Gemini response');
    }
    const parts = candidate.content?.parts?.filter(part => !part.thought);
    if (!parts?.length || parts.some(part => typeof part.text !== 'string')) {
      throw Error('Missing Gemini answer');
    }
    const choice = JSON.parse(parts.map(part => part.text).join(''));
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
      if (e.providerStatus === 429) {
        return {source: 'fallback', value: choices[0], retrySeconds: e.retrySeconds || 60};
      }
      if (job.attemptsMade + 1 < job.opts.attempts) throw e;
    }
  }
  return {
    value: choices[0],
    source: 'fallback'
  };
}
