import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type, Modality } from "@google/genai";

const app = express();
const PORT = 3000;

// Parse JSON with larger limit for base64 canvas images
app.use(express.json({ limit: '10mb' }));

// Helper to retry API requests if standard rate limits apply
const withRetry = async <T>(fn: () => Promise<T>, retries = 3, delay = 3000): Promise<T> => {
  try {
    return await fn();
  } catch (error: any) {
    const errorStr = JSON.stringify(error).toLowerCase();
    const isRateLimit = errorStr.includes('429') || errorStr.includes('exhausted') || errorStr.includes('quota');
    
    if (retries > 0 && isRateLimit) {
      console.warn(`[API Rate Limit] Retrying in ${delay}ms... Retries left: ${retries}`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return withRetry(fn, retries - 1, delay * 2);
    }
    throw error;
  }
};

const extractJson = (text: string) => {
  try {
    const cleanText = text.replace(/```json/g, "").replace(/```/g, "").trim();
    return JSON.parse(cleanText);
  } catch (e) {
    console.error("JSON parsing failed, raw text:", text);
    throw new Error("Model response format error");
  }
};

// API Routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.post("/api/generate-problems", async (req, res) => {
  const { config } = req.body;
  if (!config || !config.subject) {
    return res.status(400).json({ error: "Missing config context" });
  }

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  const subjectPrompts = {
    math: "數數（例：🍎🍎+🍎=?）或比大小",
    chinese: "文字描述（例：像 🏔️ 的字是什麼？）",
    english: "單字視覺（例：What is this 🐶?）",
    logic: "序列規律（例：🍎🍊🍎... 下一個是什麼？）",
    mixed: "隨機混合上述所有類型（數學、國語、英文、邏輯），每一題都必須是不同的學科類型，讓練習充滿驚喜感"
  };

  const subjectStr = config.subject === 'mixed' ? '綜合魔法' : config.subject;
  const prompt = `你是魔法老師露娜。為7歲女孩雨晨生成 ${config.count} 題「${subjectStr}」練習題。
  內容要求：${subjectPrompts[config.subject as keyof typeof subjectPrompts]}。
  
  重要規則：
  1. 題型可以是 "handwriting" (手寫，答案通常是數字或單字) 或 "choice" (選擇題)。
  2. 如果是 "choice"，必須提供 4 個選項在 options 欄位中。
  3. 大量使用 Emoji，輸出 JSON 陣列，語言繁體中文。`;

  try {
    const data = await withRetry(async () => {
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.NUMBER },
                question: { type: Type.STRING },
                answer: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                type: { type: Type.STRING, enum: ["handwriting", "choice"] }
              },
              required: ['id', 'question', 'answer', 'type'],
            },
          },
        },
      });
      return extractJson(response.text || "[]");
    });
    
    const formatted = data.map((p: any) => ({ ...p, subject: config.subject, status: 'pending' }));
    res.json({ problems: formatted });
  } catch (error: any) {
    console.error("Generate problems error:", error);
    res.status(500).json({ error: error.message || "Failed to generate problems" });
  }
});

app.post("/api/check-batch-answers", async (req, res) => {
  const { problems } = req.body;
  if (!problems || !Array.isArray(problems)) {
    return res.status(400).json({ error: "Missing problems data" });
  }

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  const parts: any[] = [];
  problems.forEach((p, idx) => {
    if (p.userImage) {
      const base64Data = p.userImage.split(',')[1];
      parts.push({ inlineData: { mimeType: "image/png", data: base64Data } });
    }
    parts.push({ text: `Q${idx}: ${p.question} (Ans: ${p.answer})` });
  });

  parts.push({ text: "你是魔法老師。批改這 5 張圖，給予 20 字內鼓勵評語。輸出 JSON: [{qIndex, isCorrect, feedback}]" });

  try {
    const result = await withRetry(async () => {
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: { parts },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                qIndex: { type: Type.NUMBER },
                isCorrect: { type: Type.BOOLEAN },
                feedback: { type: Type.STRING }
              },
              required: ['qIndex', 'isCorrect', 'feedback'],
            }
          }
        }
      });
      return extractJson(response.text || "[]");
    });
    res.json({ results: result });
  } catch (error: any) {
    console.error("Check batch answers error:", error);
    res.status(500).json({ error: error.message || "Failed to score answers" });
  }
});

app.post("/api/check-single-answer", async (req, res) => {
  const { base64Image, expectedAnswer } = req.body;
  if (!base64Image) {
    return res.status(400).json({ error: "Missing base64Image" });
  }

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  const imageData = base64Image.split(',')[1];

  try {
    const isCorrect = await withRetry(async () => {
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: {
          parts: [
            { inlineData: { mimeType: "image/png", data: imageData } },
            { text: `Ans: ${expectedAnswer}. Correct? (CORRECT/INCORRECT)` }
          ]
        }
      });
      return response.text?.toUpperCase().includes("CORRECT") ?? false;
    });
    res.json({ isCorrect });
  } catch (error: any) {
    console.error("Check single answer error:", error);
    res.status(500).json({ error: error.message || "Failed to check answer" });
  }
});

app.post("/api/text-to-speech", async (req, res) => {
  const { text } = req.body;
  if (!text) {
    return res.status(400).json({ error: "Missing text" });
  }

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  try {
    const base64Audio = await withRetry(async () => {
      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-tts-preview",
        contents: [{ parts: [{ text: `用親切大姐姐的語氣朗讀：${text}` }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });
      return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    });

    if (base64Audio) {
      res.json({ base64Audio });
    } else {
      res.status(500).json({ error: "No audio generated" });
    }
  } catch (error: any) {
    console.error("Text to speech error:", error);
    res.status(500).json({ error: error.message || "Failed to generate speech" });
  }
});

// Start integration with Vite in dev, static files in production
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
