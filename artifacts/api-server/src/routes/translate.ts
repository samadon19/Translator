import { Router } from "express";
import { ai } from "@workspace/integrations-gemini-ai";
import { AnalyzeArabicImageBody, AnalyzeArabicWordsBody } from "@workspace/api-zod";

const router = Router();

// Stage 1: Extract full text + sentences with English & Urdu translations
router.post("/translate/analyze", async (req, res) => {
  const parsed = AnalyzeArabicImageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { imageBase64, mimeType } = parsed.data;

  const prompt = `You are an expert in Arabic, English, and Urdu. Analyze the Arabic text in this image.

Return ONLY this JSON object — no markdown, no extra text:

{
  "fullText": "the complete Arabic text extracted from the image",
  "overallContextEnglish": "2-3 sentence summary in English: what this text is about, its tone and context",
  "overallContextUrdu": "2-3 جملوں میں اردو میں خلاصہ: یہ متن کس بارے میں ہے، اس کا لہجہ اور سیاق و سباق",
  "sentences": [
    {
      "arabic": "one Arabic sentence",
      "englishTranslation": "natural English translation",
      "urduTranslation": "قدرتی اردو ترجمہ",
      "englishExplanation": "1-2 sentences in English: key meaning, cultural or linguistic note",
      "urduExplanation": "1-2 جملے اردو میں: اہم معنی، ثقافتی یا لسانی نکتہ"
    }
  ]
}

Rules:
- Extract ALL visible Arabic text
- Split into logical sentences by punctuation or natural breaks
- Keep explanations to 1-2 sentences each
- Urdu must be written in Nastaliq script (standard Urdu)
- Do NOT include word arrays
- Return ONLY the JSON`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { mimeType, data: imageBase64 } },
            { text: prompt },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        maxOutputTokens: 8192,
      },
    });

    const finishReason = response.candidates?.[0]?.finishReason;
    req.log.info({ finishReason }, "Gemini analyze response");

    const text = response.text;
    if (!text) {
      res.status(500).json({ error: "No response from AI model" });
      return;
    }

    let result;
    try {
      const cleaned = text.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/i, "");
      result = JSON.parse(cleaned);
    } catch (parseErr) {
      req.log.error({ parseErr, finishReason, textLength: text.length }, "JSON parse failed");
      res.status(500).json({ error: "Failed to parse AI response. Please try again." });
      return;
    }

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Error analyzing Arabic image");
    res.status(500).json({ error: "Failed to analyze image. Please try again." });
  }
});

// Stage 2: Word-by-word breakdown with English + Urdu per word (lazy, per sentence)
router.post("/translate/words", async (req, res) => {
  const parsed = AnalyzeArabicWordsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { sentence, context } = parsed.data;

  const prompt = `You are an expert in Arabic, English, and Urdu. Break down this Arabic sentence word by word.

Sentence: ${sentence}
Context: ${context}

Return ONLY this JSON — no markdown, no extra text:

{
  "words": [
    {
      "arabic": "the word as it appears",
      "transliteration": "phonetic English (e.g. Bismi, Allahi, Ar-Rahmani)",
      "english": "English meaning",
      "urdu": "اردو معنی",
      "partOfSpeech": "noun|verb|adjective|adverb|preposition|conjunction|pronoun|particle|article"
    }
  ]
}

Rules:
- Include every word in order
- Urdu meanings must be in Nastaliq script
- Keep fields brief and precise
- Return ONLY the JSON`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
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
      const cleaned = text.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/i, "");
      result = JSON.parse(cleaned);
    } catch (parseErr) {
      req.log.error({ parseErr }, "JSON parse failed for words");
      res.status(500).json({ error: "Failed to parse word analysis." });
      return;
    }

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Error analyzing sentence words");
    res.status(500).json({ error: "Failed to analyze words. Please try again." });
  }
});

export default router;
