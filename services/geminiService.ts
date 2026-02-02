
import { GoogleGenAI, Type } from "@google/genai";
import { AppMode, ImageSize } from "../types";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function retryOperation<T>(
  operation: () => Promise<T>, 
  retries = 3, 
  baseDelay = 2000
): Promise<T> {
  try {
    return await operation();
  } catch (error: any) {
    const isRetryable = 
      error.status === 503 || 
      error.status === 429 || 
      error.message?.includes('overloaded') || 
      error.message?.includes('try again');

    if (retries > 0 && isRetryable) {
      console.warn(`API call failed (Status: ${error.status || 'Unknown'}). Retrying in ${baseDelay}ms...`, error.message);
      await wait(baseDelay);
      return retryOperation(operation, retries - 1, baseDelay * 2);
    }
    
    // Log detailed error before throwing
    console.error("Non-retryable or exhausted error in Gemini Service:", JSON.stringify(error, null, 2));
    throw error;
  }
}

/**
 * Generates N distinct scene descriptions based on a theme.
 */
export const generatePagePrompts = async (theme: string, mode: AppMode, count: number = 5): Promise<string[]> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = "gemini-3-flash-preview";
  
  const systemInstruction = mode === AppMode.Kids
    ? "You are a creative assistant for a children's coloring book. Create fun, simple, and imaginative scene descriptions."
    : "You are a creative director for an adult coloring book (manga/intricate style). Create detailed, complex, and artistic scene descriptions.";

  const userPrompt = `Generate ${count} distinct, visual scene descriptions for a coloring book based on the theme: "${theme}". 
  Return ONLY a JSON array of strings. Do not include markdown formatting like \`\`\`json.`;

  try {
    const response = await retryOperation(() => ai.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        }
      },
    }));

    const text = response.text;
    if (!text) return [];
    
    // Clean up potential markdown if the model ignores the instruction slightly
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    const result = JSON.parse(cleanText) as string[];
    
    // Ensure we return the requested amount if model returns fewer/more
    return result.slice(0, count);
  } catch (error) {
    console.error("Error generating prompts after retries:", error);
    // Fallback if JSON parsing fails or API errors
    return Array.from({ length: count }, (_, i) => `${theme} - Scene ${i + 1}`);
  }
};

/**
 * Generates theme suggestions based on a keyword or mode.
 */
export const generateThemeSuggestions = async (keyword: string, mode: AppMode): Promise<string[]> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = "gemini-3-flash-preview";
  
  const context = mode === AppMode.Kids ? "children's" : "adult/manga";
  const userPrompt = keyword 
    ? `Generate 5 creative, distinct ${context} coloring book themes related to or inspired by "${keyword}". Keep them concise (under 10 words). Return ONLY a JSON array of strings.`
    : `Generate 5 trending, creative, and unique ${context} coloring book themes. Keep them concise (under 10 words). Return ONLY a JSON array of strings.`;

  try {
    const response = await retryOperation(() => ai.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        }
      },
    }));

    const text = response.text;
    if (!text) return [];
    
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleanText) as string[];
  } catch (error) {
    console.error("Error generating suggestions:", error);
    return ["Space Adventure", "Underwater World", "Magical Forest", "Robot City", "Dinosaur Park"];
  }
};

/**
 * Generates an image for a specific coloring page scene.
 */
export const generateColoringPage = async (sceneDescription: string, mode: AppMode, size: ImageSize, lineWidth: number = 5): Promise<string | null> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  let model = "gemini-2.5-flash-image";
  let imageConfig: any = {
    aspectRatio: "3:4",
  };

  if (size === ImageSize.Size2K || size === ImageSize.Size4K) {
    model = "gemini-3-pro-image-preview";
    imageConfig = {
      aspectRatio: "3:4",
      imageSize: size,
    };
  }

  // Construct Line Width Adjective
  let lineAdjective = "medium weight";
  if (lineWidth <= 3) lineAdjective = "very fine, thin, delicate";
  else if (lineWidth >= 8) lineAdjective = "extremely thick, bold, heavy marker-style";
  else if (lineWidth >= 6) lineAdjective = "thick, bold";

  let stylePrompt = "";
  if (mode === AppMode.Kids) {
    stylePrompt = `style of a children's coloring book page, ${lineAdjective} clean black outlines, very simple shapes, no tiny details, white background, no shading, no grayscale, vector art style, high contrast, cute and friendly.`;
  } else {
    stylePrompt = `style of a complex adult coloring book, manga line art style, ${lineAdjective} ink lines, intricate details, cross-hatching, white background, high contrast, masterpiece.`;
  }

  const fullPrompt = `Create a black and white image. ${stylePrompt} Subject: ${sceneDescription}`;

  try {
    const response = await retryOperation(() => ai.models.generateContent({
      model,
      contents: {
        parts: [{ text: fullPrompt }],
      },
      config: {
        imageConfig,
      },
    }));

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData && part.inlineData.data) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error) {
    console.error(`Error generating image for prompt: "${sceneDescription}"`, error);
    throw error;
  }
};

/**
 * Generates a colorful cover image for the book.
 */
export const generateCoverImage = async (theme: string, mode: AppMode): Promise<string | null> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  // Covers look better with higher quality models generally, but we'll stick to flash-image for speed unless configured otherwise,
  // however, for covers, color is key.
  const model = "gemini-2.5-flash-image";
  
  const style = mode === AppMode.Kids 
    ? "vibrant, colorful children's book cover illustration, cute, fun, 3d render style or flat vector style" 
    : "sophisticated, artistic, highly detailed, vivid colors, manga or fantasy art style book cover";

  const prompt = `Create a ${style} for a coloring book with the theme: "${theme}". No text, just the artwork.`;

  try {
    const response = await retryOperation(() => ai.models.generateContent({
      model,
      contents: { parts: [{ text: prompt }] },
      config: {
        imageConfig: { aspectRatio: "3:4" } // Cover usually portrait
      }
    }));

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData && part.inlineData.data) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error) {
    console.error("Error generating cover:", error);
    return null;
  }
};

/**
 * Chat stream handler
 */
export const createChatSession = () => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  return ai.chats.create({
    model: 'gemini-3-pro-preview',
    config: {
      systemInstruction: "You are a helpful AI assistant for the DreamColor app. You help users come up with coloring book themes, explain how to use the app, or discuss art styles.",
    },
  });
};
