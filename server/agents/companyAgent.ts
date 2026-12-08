import { groq } from '../groqClient'

export async function describeCompany(ticker: string, companyName: string) {
  const response = await groq.chat.completions.create({
    model: 'qwen/qwen3.8-27b',
    reasoning_effort: "none",
    messages: [
      {
        role: 'system',
        content: 'You are a financial analyst. Give concise, factual company descriptions.'
      },
      {
        role: 'user',
        content: `Describe ${companyName} (${ticker}) in 3-4 sentences. Cover what they do, market position, and key business segments.`
      }
    ]
  })
  const raw = response.choices[0].message.content ?? ''
  const description = raw.replace(/<think>[\s\S]*?<\/think>/g, '').trim()
  return description
}