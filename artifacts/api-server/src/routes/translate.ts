import { Router } from "express";
import { ai } from "@workspace/integrations-gemini-ai";
import { AnalyzeArabicImageBody, AnalyzeSentenceDetailBody } from "@workspace/api-zod";

const router = Router();

/**
 * Stage 1 — Fast extraction.
 * Returns: fullText, overallContext (EN+UR), sentences[].arabic + englishTranslation only.
 * Intentionally compact so it never hits the token limit regardless of image length.
 */
router.post("/translate/analyze", async (req, res) => {
  const parsed = AnalyzeArabicImageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { imageBase64, mimeType } = parsed.data;

  const prompt = `You are an Arabic-English-Urdu expert. Extract and translate Arabic text from this image.

Return ONLY this compact JSON — no markdown, no extra text:

{
  "fullText": "complete Arabic text from image",
  "overallContextEnglish": "2-3 sentences in English summarising the text's meaning and context",
  "overallContextUrdu": "2-3 جملے اردو میں متن کا خلاصہ",
  "sentences": [
    { "arabic": "Arabic sentence", "englishTranslation": "English translation" }
  ]
}

STRICT rules:
- Extract ALL Arabic text visible in the image
- Split into logical sentences by punctuation or natural breaks
- Each entry has ONLY "arabic" and "englishTranslation" — nothing else
- Urdu only in overallContextUrdu — nowhere else in this response
- No explanations, no word breakdowns, no extra fields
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
      config: { responseMimeType: "application/json", maxOutputTokens: 8192 },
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
      req.log.error({ parseErr, finishReason, textLength: text.length }, "JSON parse failed on analyze");
      if (finishReason === "MAX_TOKENS") {
        res.status(500).json({ error: "This image contains a very large amount of text. Please crop it to a smaller section and try again." });
      } else {
        res.status(500).json({ error: "Failed to parse AI response. Please try again." });
      }
      return;
    }

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Error in analyze route");
    res.status(500).json({ error: "Failed to analyze image. Please try again." });
  }
});

/**
 * Stage 2 — Deep analysis for ONE sentence, loaded lazily on expand.
 * Returns: urduTranslation, englishExplanation, urduExplanation, words[].
 * One sentence at a time — always fits comfortably in the token limit.
 */
router.post("/translate/sentence", async (req, res) => {
  const parsed = AnalyzeSentenceDetailBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { sentence, context } = parsed.data;

  const prompt = `You are an Arabic-English-Urdu expert. Analyze this single Arabic sentence in detail.

Sentence: ${sentence}
Context: ${context}

Return ONLY this JSON — no markdown, no extra text:

{
  "urduTranslation": "قدرتی اردو ترجمہ",
  "englishExplanation": "1-2 sentences: key meaning, cultural or linguistic note in English",
  "urduExplanation": "1-2 جملے اردو میں: اہم معنی، ثقافتی یا لسانی نکتہ",
  "words": [
    {
      "arabic": "word as it appears",
      "root": "Arabic root letters separated by hyphens e.g. ك-ت-ب, or empty string for particles/pronouns/prepositions with no derivational root",
      "rootForm": "for VERBS: past/present pattern with full diacritics e.g. كَتَبَ / يَكْتُبُ. For NOUNS: singular/plural when useful e.g. كِتَابٌ / كُتُبٌ, otherwise singular base form. For other non-verbs: singular base/dictionary form with full diacritics. Empty string if no root.",
      "transliteration": "phonetic English",
      "english": "English meaning",
      "urdu": "اردو معنی",
      "partOfSpeech": "noun|verb|adjective|adverb|preposition|conjunction|pronoun|particle|article"
    }
  ]
}

Rules:
- Include every word of the sentence in order
- For "root": use Arabic letters separated by "-" (e.g. ك-ت-ب for كتب). Use "" for words with no true trilateral/quadrilateral root (conjunctions, prepositions, pronouns, particles)
- For "rootForm": if partOfSpeech is "verb", provide BOTH past and present forms separated by " / " with full diacritics (e.g. كَتَبَ / يَكْتُبُ, رَحِمَ / يَرْحَمُ, نَصَرَ / يَنْصُرُ). If partOfSpeech is "noun", provide singular/plural when useful (e.g. كِتَابٌ / كُتُبٌ) or just the singular base form if no clear plural. For adjectives and other non-verbs with a root, provide the singular base/dictionary form with full diacritics (e.g. رَحْمَةٌ, كِتَابٌ). Use "" when root is ""
- Urdu in Nastaliq script
- Return ONLY the JSON`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: { responseMimeType: "application/json", maxOutputTokens: 8192 },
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
      req.log.error({ parseErr }, "JSON parse failed on sentence detail");
      res.status(500).json({ error: "Failed to parse sentence analysis." });
      return;
    }

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Error in sentence detail route");
    res.status(500).json({ error: "Failed to analyze sentence. Please try again." });
  }
});

export default router;
