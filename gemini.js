// api/gemini.js - Gemini API integration

// Using Gemini 1.5 Flash (free tier)
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';

// ⚠️ REPLACE THIS WITH YOUR ACTUAL GEMINI API KEY
// Get one free at: https://makersuite.google.com/app/apikey
const GEMINI_API_KEY = 'YOUR_GEMINI_API_KEY_HERE';

// Call Gemini API
async function callGemini(prompt) {
  if (!GEMINI_API_KEY || GEMINI_API_KEY === 'YOUR_GEMINI_API_KEY_HERE') {
    console.warn('Gemini API key not configured - skipping AI features');
    return null;
  }
  
  try {
    const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: prompt }]
        }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 1000
        }
      })
    });
    
    if (!response.ok) {
      const error = await response.json();
      console.error('Gemini API error:', error);
      throw new Error(error.error?.message || 'Gemini API error');
    }
    
    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  } catch (error) {
    console.error('Gemini API call failed:', error);
    throw error;
  }
}

// ============================================
// GEMINI FEATURE 1: Summarize Job Description
// ============================================
export async function summarizeJD(description) {
  if (!description || description.length < 50) return null;
  
  const prompt = `Summarize this job description into exactly 3-4 bullet points highlighting:
1. Key responsibilities
2. Must-have requirements  
3. Nice-to-have skills
4. Any notable benefits or culture points

Keep each point under 15 words. Be concise. Start each point with "•".

Job Description:
${description.slice(0, 3000)}`;

  try {
    const summary = await callGemini(prompt);
    return summary;
  } catch (error) {
    console.error('Error summarizing JD:', error);
    return null;
  }
}

// ============================================
// GEMINI FEATURE 2: Generate Connection Message
// ============================================
export async function generateConnectionMessage(jobTitle, company, recipientRole) {
  const prompt = `Write a brief, professional LinkedIn connection request message (under 200 characters) for someone who:
- Is applying for: ${jobTitle} at ${company}
- Wants to connect with: ${recipientRole || 'a team member'}

Keep it:
- Genuine and not salesy
- Specific to the role/company
- Under 200 characters (LinkedIn limit for connection notes)

Just output the message, no quotes or explanation.`;

  try {
    const message = await callGemini(prompt);
    return message?.trim() || `Hi! I'm interested in the ${jobTitle} role at ${company} and would love to connect.`;
  } catch (error) {
    console.error('Error generating message:', error);
    return `Hi! I'm interested in the ${jobTitle} role at ${company} and would love to connect.`;
  }
}

// ============================================
// GEMINI FEATURE 3: Generate Interview Questions
// ============================================
export async function generateInterviewQuestions(jobTitle, company, description) {
  const prompt = `Based on this job posting for ${jobTitle} at ${company}, generate 5 likely interview questions the candidate should prepare for.

Include:
- 2 technical/skill-based questions specific to the role
- 2 behavioral questions (STAR method)
- 1 question about the company/role fit

Format each question on a new line starting with a number.

Job Description:
${description?.slice(0, 2000) || 'General ' + jobTitle + ' role'}`;

  try {
    const questions = await callGemini(prompt);
    return questions;
  } catch (error) {
    console.error('Error generating interview questions:', error);
    return null;
  }
}

// ============================================
// BONUS: Extract Skills (used internally)
// ============================================
export async function extractSkills(description) {
  const prompt = `Extract the top 5-7 technical skills/requirements from this job description.
Return as a simple comma-separated list, nothing else.

Job Description:
${description.slice(0, 2000)}`;

  try {
    const skills = await callGemini(prompt);
    return skills?.split(',').map(s => s.trim()).filter(Boolean) || [];
  } catch (error) {
    console.error('Error extracting skills:', error);
    return [];
  }
}
