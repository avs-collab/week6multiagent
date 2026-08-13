const API_URL = 'https://vibe-proxy-gqv4.onrender.com/v1/chat/completions';
const API_KEY = 'sk-vibe-summer-2026';
const MODEL = 'class-chat-model';
const MAX_ATTEMPTS = 3;

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function complete(messages) {
  let lastError;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ model: MODEL, messages }),
      });
      const rawBody = await response.text();
      let data = {};

      if (rawBody.trim()) {
        try {
          data = JSON.parse(rawBody);
        } catch {
          throw new Error(`The model proxy returned invalid JSON (HTTP ${response.status}).`);
        }
      }

      if (!response.ok) {
        throw new Error(data?.error?.message || `The model request failed (HTTP ${response.status}).`);
      }

      const message = data.choices?.[0]?.message?.content;
      if (!message) throw new Error(`The model proxy returned an empty response (HTTP ${response.status}).`);
      return message;
    } catch (error) {
      lastError = error;
      const retryable = /HTTP (502|503|504)|empty response|fetch failed|network/i.test(error.message);
      if (!retryable || attempt === MAX_ATTEMPTS) throw error;
      await wait(attempt * 500);
    }
  }

  throw lastError;
}
