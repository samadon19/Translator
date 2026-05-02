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

  const prompt = `You are an Arabic language expert. Analyze the Arabic text in this image.

Return ONLY a compact JSON object. Be concise — short explanations, essential words only.

{
  "fullText": "complete Arabic text from image",
  "overallContext": "2-3 sentence summary of meaning and context",
  "sentences": [
    {
      "arabic": "Arabic sentence",
      "englishTranslation": "English translation",
      "contextualExplanation": "1-2 sentences: key meaning, tone, important nuance",
      "words": [
        {
          "arabic": "word",
          "transliteration": "phonetic",
          "english": "meaning",
          "partOfSpeech": "noun|verb|adj|adv|prep|conj|pronoun|particle"
        }
      ]
    }
  ]
}

Rules:
- Keep contextualExplanation to 1-2 sentences maximum
- Include all words per sentence but keep their fields brief
- If text is very long (more than 5 sentences), analyze the first 5 sentences only and note this in overallContext
- Return ONLY the JSON, no markdown, no extra text`;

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

    const finishReason = response.candidates?.[0]?.finishReason;
    req.log.info({ finishReason }, "Gemini response received");

    if (finishReason === "MAX_TOKENS") {
      req.log.warn("Gemini response was truncated due to MAX_TOKENS");
      res.status(500).json({
        error:
          "The image contains too much text to analyze at once. Try cropping to a smaller section and analyzing it again.",
      });
      return;
    }

    const text = response.text;
    if (!text) {
      res.status(500).json({ error: "No response from AI model" });
      return;
    }

    let result;
    try {
      const cleaned = text
        .trim()
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```\s*$/i, "");
      result = JSON.parse(cleaned);
    } catch (parseErr) {
      req.log.error({ parseErr, textLength: text.length, finishReason }, "Failed to parse AI response as JSON");
      res.status(500).json({
        error:
          "The AI response could not be parsed. The image may contain too much text — try a smaller crop.",
      });
      return;
    }

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Error analyzing Arabic image");
    res.status(500).json({ error: "Failed to analyze image. Please try again." });
  }
});

export default router;
