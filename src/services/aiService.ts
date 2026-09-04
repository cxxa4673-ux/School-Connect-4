// Google Gemini AI Service
const API_KEY = import.meta.env.VITE_GEMINI_API_KEY || ''

export async function askAI(prompt: string) {
  if (!API_KEY) {
    return 'AI service not configured. Add VITE_GEMINI_API_KEY in Vercel environment variables.'
  }
  
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      }
    )
    
    const data = await response.json()
    return data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response from AI'
  } catch (error) {
    console.error('AI Error:', error)
    return 'Error connecting to AI service'
  }
}
