import { MathProblem, ExerciseConfig, BatchResult } from "../types";

export const generateProblems = async (config: ExerciseConfig): Promise<MathProblem[]> => {
  const response = await fetch("/api/generate-problems", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ config }),
  });
  
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Failed to generate problems");
  }
  
  const data = await response.json();
  return data.problems;
};

export const checkBatchAnswers = async (problems: MathProblem[]): Promise<BatchResult[]> => {
  const response = await fetch("/api/check-batch-answers", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ problems }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Failed to grade answers");
  }

  const data = await response.json();
  return data.results;
};

export const checkSingleAnswer = async (base64Image: string, expectedAnswer: string | number): Promise<boolean> => {
  const response = await fetch("/api/check-single-answer", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ base64Image, expectedAnswer }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Failed to check single answer");
  }

  const data = await response.json();
  return data.isCorrect;
};

export const textToSpeech = async (text: string): Promise<string | null> => {
  try {
    const response = await fetch("/api/text-to-speech", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || "Failed to fetch speech");
    }

    const { base64Audio } = await response.json();
    if (base64Audio) {
      // The API returns raw PCM 24000Hz 16-bit mono. 
      // We need to wrap it in a WAV header for the browser to play it.
      const pcmData = Uint8Array.from(atob(base64Audio), c => c.charCodeAt(0));
      const wavHeader = new ArrayBuffer(44);
      const view = new DataView(wavHeader);
      
      // RIFF chunk
      view.setUint32(0, 0x52494646, false); // "RIFF"
      view.setUint32(4, 36 + pcmData.length, true);
      view.setUint32(8, 0x57415645, false); // "WAVE"
      
      // fmt chunk
      view.setUint32(12, 0x666d7420, false); // "fmt "
      view.setUint32(16, 16, true); // chunk size
      view.setUint16(20, 1, true); // PCM
      view.setUint16(22, 1, true); // Mono
      view.setUint32(24, 24000, true); // Sample rate
      view.setUint32(28, 24000 * 2, true); // Byte rate
      view.setUint16(32, 2, true); // Block align
      view.setUint16(34, 16, true); // Bits per sample
      
      // data chunk
      view.setUint32(36, 0x64617461, false); // "data"
      view.setUint32(40, pcmData.length, true);
      
      const wavBlob = new Blob([wavHeader, pcmData], { type: 'audio/wav' });
      return URL.createObjectURL(wavBlob);
    }
  } catch (error) {
    console.error("Client side TTS conversion error:", error);
  }
  return null;
};
