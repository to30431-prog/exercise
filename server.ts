import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type, Modality } from "@google/genai";

const app = express();
const PORT = 3000;

// Parse JSON with larger limit for base64 canvas images and batch photo uploads
app.use(express.json({ limit: '15mb' }));

// Helper to retry API requests if standard rate limits apply
const withRetry = async <T>(fn: () => Promise<T>, retries = 2, delay = 1500): Promise<T> => {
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

  const subjectPrompts: Record<string, string> = {
    math: "台灣 108 課綱國小二年級數學：九九乘法表應用與逆向填空、三位數加減法（含進位與退位）、看時鐘讀出幾點幾分、長度單位（公分與公尺換算與比較）、基礎分數概念（平分成幾份）",
    chinese: "台灣 108 課綱國小二年級國語：多音字辨析（如行、長、樂、重）、部首與形近字辨識、照樣造句與詞語搭配、標點符號（逗號、句號、問號、驚嘆號、頓號）、短文閱讀理解",
    english: "台灣 108 課綱國小二年級英文：自然發音（Phonics）字首與短母音辨識、日常動作與學校生活單字、基礎問答句型（What is it? / How many...? / Where is...?）",
    logic: "台灣 108 課綱國小二年級邏輯推理：數字序列找規律、圖形對稱與旋轉推理、時間先後順序與生活常識",
    life: "台灣 108 課綱國小二年級生活探索：種子與植物、動物、季節與天氣、社區場所、顏色形狀與藝術、生活用品與工具、身體健康與安全、水與環境",
    minnan: "台灣國小二年級本土語文閩南話：家人稱呼、問候禮貌、身體、學校、食物、動物、自然等生活詞彙，題幹附台羅拼音，選項為華語意思或正確說法",
    mixed: "隨機混合台灣 108 課綱國小二年級六大領域（國語文、數學、生活探索、英文體驗、邏輯思考、閩南話），每一題都必須標註對應的真實科目（chinese / math / life / english / logic / minnan）與單元標籤"
  };

  const count = config.count || 5;
  const prompt = `你是台灣國小二年級的魔法家教老師露娜。請為國小二年級（7~8歲）的雨晨生成 ${count} 題全新的「台灣 108 課綱小學二年級（上/下學期）」程度選擇題。
出題範圍要求：${subjectPrompts[config.subject] || subjectPrompts.mixed}。

請嚴格遵守以下規則：
1. 每題必須包含：
   - id: 唯一字串編號（如 "ai_math_001"）
   - subject: 必須是 "chinese", "math", "life", "english", "logic", "minnan" 其中之一
   - topic: 具體單元小標籤（如 "九九乘法應用"、"多音字辨析"、"Phonics 自然發音"、"數字序列找規律"）
   - question: 題幹（多用可愛 Emoji，絕對不可在題幹中提前暴雷或暗示正確答案）
   - options: 剛好 4 個選項的字串陣列（其中 1 個正確，3 個為合理誘答選項，順序請隨機打亂）
   - answer: 正確答案的字串（必須與 options 中的正確選項完全一致）
   - explanation: 給小二生看得懂的溫柔解析（30~50字，親切講解為什麼選這個答案）
2. 全程使用台灣繁體中文與台灣國小課綱用語（例如：公尺、公分、平分）。`;

  try {
    const data = await withRetry(async () => {
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                subject: { type: Type.STRING, enum: ["chinese", "math", "life", "english", "logic", "minnan"] },
                topic: { type: Type.STRING },
                question: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                answer: { type: Type.STRING },
                explanation: { type: Type.STRING }
              },
              required: ['id', 'subject', 'topic', 'question', 'options', 'answer', 'explanation'],
            },
          },
        },
      });
      return extractJson(response.text || "[]");
    });

    const formatted = data.map((p: any, idx: number) => ({
      id: p.id || `ai_${Date.now()}_${idx}`,
      subject: p.subject || (config.subject === 'mixed' ? 'math' : config.subject),
      topic: p.topic || 'AI 魔法特訓',
      question: p.question,
      options: Array.isArray(p.options) && p.options.length >= 4 ? p.options.slice(0, 4) : [p.answer, '選項 B', '選項 C', '選項 D'],
      answer: p.answer,
      explanation: p.explanation || '妳真棒！繼續保持魔法好奇心喔 ✨',
      type: 'choice',
      status: 'pending',
      isAiGenerated: true
    }));

    res.json({ problems: formatted });
  } catch (error: any) {
    console.error("Generate problems error:", error);
    res.status(500).json({ error: error.message || "Failed to generate problems" });
  }
});

// 魔法鑑定師 API：鑑定雨晨的畫作、手寫字、卡片或照片並給予星星評級與鼓勵魔法點數
app.post("/api/appraise-item", async (req, res) => {
  const { base64Image, title, category } = req.body;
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

  const imageData = base64Image.includes(',') ? base64Image.split(',')[1] : base64Image;

  try {
    const appraisal = await withRetry(async () => {
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: {
          parts: [
            { inlineData: { mimeType: "image/png", data: imageData } },
            {
              text: `你是「雨晨魔法教室」的皇家魔法鑑定師露娜！7歲小二女孩雨晨拿了一件寶物來鑑定（類別：${category || '魔法創作'}，名稱：${title || '神秘作品'}）。
請仔細觀察圖片，給予超有儀式感、溫暖且充滿稱讚的魔法鑑定報告（繁體中文）：
1. itemTitle: 為這個作品取一個閃亮的魔法稱號（例如：「星光彩虹獨角獸之畫」、「傳說級庫洛米闇黑徽章」）
2. rarity: 鑑定等級，必須為 "SSR 傳說神話級"、"SR 璀璨星光級" 或 "R 皇家魔法級"
3. score: 90 到 100 之間的魔法分數
4. bonusPoints: 獎勵的魔法能量點數（20 到 50 之間）
5. comment: 50字以內，具體誇獎圖片裡的顏色、線條、可愛細節或創意，讓雨晨超有成就感！`
            }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              itemTitle: { type: Type.STRING },
              rarity: { type: Type.STRING },
              score: { type: Type.NUMBER },
              bonusPoints: { type: Type.NUMBER },
              comment: { type: Type.STRING }
            },
            required: ['itemTitle', 'rarity', 'score', 'bonusPoints', 'comment']
          }
        }
      });
      return extractJson(response.text || "{}");
    });

    res.json({ appraisal });
  } catch (error: any) {
    console.warn("Appraise item API fallback used:", error);
    res.json({
      appraisal: {
        itemTitle: title ? `✨ 皇家璀璨・${title}` : "✨ 星光奇蹟魔法秘寶",
        rarity: "SSR 傳說神話級",
        score: 98,
        bonusPoints: 30,
        comment: "哇！露娜老師感受到滿滿的魔法能量！色彩和線條都超級有創意，真是一件獨一無二的傳說級寶物！💖"
      }
    });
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
        model: "gemini-4-hydrogen",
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
        model: "gemini-4-hydrogen",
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

// 簡易伺服器端 TTS 文字快取，避免相同文字重複消耗 AI 語音配額
const serverTtsCache = new Map<string, string>();
const SERVER_TTS_CACHE_LIMIT = 40;

const sanitizeServerTtsText = (raw: string): string => {
  return raw
    .replace(
      /^\s*(?:請)?(?:用)?親切溫柔大[姊姐]{2}(?:的)?(?:語氣)?(?:來)?(?:朗讀|唸出|說)?[：:\s]*/u,
      ''
    )
    .replace(/[\u{1F000}-\u{1FAFF}]/gu, ' ')
    .replace(/[\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/[\u{FE00}-\u{FE0F}\u{200D}\u{20E3}]/gu, '')
    .replace(/\p{Extended_Pictographic}/gu, ' ')
    .replace(/[★☆●○◆◇■□▲△▼▽♪♫♬•·・※→←↑↓【】〔〕《》〈〉「」『』~～#|^`*_\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

app.post("/api/text-to-speech", async (req, res) => {
  const { text } = req.body;
  if (!text || typeof text !== 'string') {
    return res.status(400).json({ error: "Missing text" });
  }

  const cleanedText = sanitizeServerTtsText(text).slice(0, 300);
  if (!cleanedText) {
    return res.status(400).json({ error: "Empty text after sanitization" });
  }

  const cachedAudio = serverTtsCache.get(cleanedText);
  if (cachedAudio) {
    return res.json({ base64Audio: cachedAudio, cached: true });
  }

  const ttsAi = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  try {
    // 語音不重試 429，超額時快速回傳讓前端立刻降級至瀏覽器內建語音
    const response = await ttsAi.models.generateContent({
      model: "gemini-3.8-flash-lite-tts",
      contents: [{ parts: [{ text: cleanedText }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (base64Audio) {
      serverTtsCache.set(cleanedText, base64Audio);
      if (serverTtsCache.size > SERVER_TTS_CACHE_LIMIT) {
        const oldestKey = serverTtsCache.keys().next().value;
        if (oldestKey) serverTtsCache.delete(oldestKey);
      }
      res.json({ base64Audio });
    } else {
      res.status(500).json({ error: "No audio generated" });
    }
  } catch (error: any) {
    const errorStr = JSON.stringify(error || '').toLowerCase();
    const isQuota = errorStr.includes('429') || errorStr.includes('quota') || errorStr.includes('exhausted');
    console.warn("Text to speech unavailable, client should fallback to browser speech:", error?.message || error);
    res.status(isQuota ? 429 : 500).json({ error: isQuota ? "TTS quota exceeded" : (error?.message || "Failed to generate speech") });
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
