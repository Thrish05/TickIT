import OpenAI from 'openai';

// Only create OpenAI client if API key is available
// This prevents server crashes when the key is missing
let openaiInstance = null;

function getOpenAI() {
  if (!openaiInstance) {
    const apiKey = process.env.OPENAI_API_KEY;
    
    if (!apiKey) {
      // Don't create the client if no API key
      // Services using OpenAI should check isOpenAIConfigured() first
      return null;
    }
    
    openaiInstance = new OpenAI({
      apiKey: apiKey,
    });
  }
  return openaiInstance;
}

// Export getter function - services should use this instead of direct access
export function getOpenAIClient() {
  const client = getOpenAI();
  if (!client) {
    throw new Error('OpenAI API key is not configured. Please set OPENAI_API_KEY environment variable.');
  }
  return client;
}

// Export for backward compatibility - but it will throw if key is missing
// This allows existing code to work but throws a clear error when actually used
export const openai = new Proxy({}, {
  get(target, prop) {
    const client = getOpenAI();
    if (!client) {
      // Return a mock that throws helpful errors when methods are called
      if (prop === 'chat') {
        return {
          completions: {
            create: async () => {
              throw new Error('OpenAI API key is not configured. Please set OPENAI_API_KEY environment variable.');
            }
          }
        };
      }
      // For other properties, throw immediately
      throw new Error('OpenAI API key is not configured. Please set OPENAI_API_KEY environment variable.');
    }
    return client[prop];
  }
});

// Helper function to check if OpenAI is configured
export function isOpenAIConfigured() {
  return !!process.env.OPENAI_API_KEY;
}

// Test function to verify it works
export async function testOpenAI() {
  try {
    if (!isOpenAIConfigured()) {
      console.warn('OpenAI API key not configured');
      return false;
    }
    
    const client = getOpenAIClient();
    const response = await client.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [{ role: 'user', content: 'Say hello!' }],
      max_tokens: 10,
    });
    
    console.log('OpenAI test successful:', response.choices[0].message.content);
    return true;
  } catch (error) {
    console.error('OpenAI test failed:', error);
    return false;
  }
}