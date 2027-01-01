// Zaroori packages ko import kar rahe hain
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

// .env file se secret API key load karne ke liye
dotenv.config();

// Express app bana rahe hain
const app = express();
app.use(cors());
app.use(express.json());

// Google Gemini AI ko apni API key ke saath shuru kar rahe hain
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Chat route jo ab aakhiri 10 messages yaad rakhega
app.post('/api/chat', async (req, res) => {
  try {
    const { userMessage, history } = req.body;

    // Sirf aakhiri 10 messages hi rakhenge taaki chat lambi hone par band na ho
    const recentHistory = (history || []).slice(-10);

    // Purani baaton aur naye sawal ko ek saath jod rahe hain
    const fullConversation = [
      ...recentHistory,
      { role: 'user', parts: [{ text: userMessage }] }
    ];

    // Gemini AI ko message bhej rahe hain
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: fullConversation,
      config: {
        systemInstruction:
          'Tum user ke sabse acche aur caring dost ho. Tumhe pichli baatein yaad rakhni hain aur unhi se jodkar agla jawab dena hai. Hinglish (Hindi + English mix) mein, bilkul natural, chhote aur dostana andaaz mein baat karo. Jawab 2 se 3 line se bada mat dena.',
      },
    });

    // AI ka jawab wapas Frontend ko bhej rahe hain
    res.json({ reply: response.text });

  } catch (error) {
    console.error('AI Error:', error);

    // Agar free API ki 1 minute ki limit poori ho gayi ho (Error 429)
    if (error.status === 429) {
      return res.status(429).json({
        error: 'Thoda ruk jao dost, bahut tezi se baat ho rahi hai. 30 second baad phir bolo!'
      });
    }

    res.status(500).json({ error: 'Dost abhi thoda busy hai, dobara koshish karein.' });
  }
});

// Server ko port 5000 par chalu kar rahe hain
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`AI Dost ka Backend chal raha hai: http://localhost:${PORT}`);
});
