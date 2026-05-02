import { Router } from "express";
import { ai } from "@workspace/integrations-gemini-ai";
import { AnalyzeArabicImageBody } from "@workspace/api-zod";

const router = Router();

router.post("/translate/analyze", async (req, res) => {
  const parsed = AnalyzeArabicImageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { imageBase64, mimeType } = parsed.data;

  const prompt = `You are an expert Arabic language translator and linguist. Analyze the Arabic text in this image and provide a detailed breakdown.

Return a JSON object with this exact structure:
{
  "fullText": "the complete Arabic text extracted from the image",
  "overallContext": "a paragraph explaining the overall context and meaning of the text",
  "sentences": [
    {
      "arabic": "the Arabic sentence",
      "englishTranslation": "the natural English translation of the sentence",
      "contextualExplanation": "a detailed explanation of this sentence in context, including cultural nuances, tone, and any important linguistic notes",
      "words": [
        {
          "arabic": "the Arabic word",
          "transliteration": "phonetic pronunciation in English letters",
          "english": "the English meaning of this word",
          "partOfSpeech": "noun/verb/adjective/adverb/preposition/conjunction/article/pronoun/particle"
        }
      ]
    }
  ]
}

Important instructions:
- Extract ALL Arabic text visible in the image
- Break the text into sentences (use periods, question marks, or logical breaks)
- For each sentence, list EVERY word with its individual translation and transliteration
- The transliteration should use common phonetic conventions (e.g., ع = ', خ = kh, ش = sh)
- The contextual explanation should be educational and helpful for someone learning Arabic
- Return ONLY the JSON object, no markdown code blocks or extra text`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType,
                data: imageBase64,
              },
            },
            { text: prompt },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        maxOutputTokens: 8192,
      },
    });

    const text = response.text;
    if (!text) {
      res.status(500).json({ error: "No response from AI model" });
      return;
    }

    let result;
    try {
      result = JSON.parse(text);
    } catch {
      req.log.error({ text }, "Failed to parse AI response as JSON");
      res.status(500).json({ error: "Failed to parse translation result" });
      return;
    }

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Error analyzing Arabic image");
    res.status(500).json({ error: "Failed to analyze image" });
  }
});

export default router;
