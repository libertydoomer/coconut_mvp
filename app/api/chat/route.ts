import { google } from '@ai-sdk/google';
import { streamText } from 'ai';

export const maxDuration = 60;

interface NormalizedMessage {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string | unknown[];
  parts?: unknown[];
  experimental_attachments?: unknown[];
}

export async function POST(req: Request) {
  const body = await req.json();
  console.log('Backend received body keys:', Object.keys(body));

  // Normalize messages to handle various formats from different SDK versions
  const rawMessages = (body.messages as unknown[]) || [];
  const messages = rawMessages.map((m: unknown) => {
    const msg = m as Record<string, unknown>;
    const parts = Array.isArray(msg.parts) ? msg.parts : [];
    const content = msg.content || (parts.length > 0 ? parts : '');
    return {
      ...msg,
      role: msg.role as NormalizedMessage['role'],
      content: content as NormalizedMessage['content']
    } as NormalizedMessage;
  });

  const lastMessage = messages[messages.length - 1];

  // Improved image detection using safe type checks
  const hasImage = lastMessage && lastMessage.role === 'user' && (
    (lastMessage.experimental_attachments && lastMessage.experimental_attachments.length > 0) ||
    ((body.experimental_attachments as unknown[]) && (body.experimental_attachments as unknown[]).length > 0) ||
    (Array.isArray(lastMessage.content) && lastMessage.content.some((p: unknown) => (p as { type?: string }).type === 'image')) ||
    (Array.isArray(lastMessage.parts) && lastMessage.parts.some((p: unknown) => (p as { type?: string }).type === 'image'))
  );

  console.log('Detected hasImage:', hasImage);

  const model = google('gemini-2.5-flash');

  const systemPromptGeneral = "Ты — помощник по уходу за растениями. Отвечай на вопросы пользователя на русском языке.";
  const systemPromptBotanist = `Role: AI Plant Expert and Interior Design Consultant.
TASK: Analyze the image. Determine if the main subject is a plant. return a balanced report between botanical health and lifestyle aesthetics in strict RAW JSON format.

TONE: Professional, inspiring, focusing on "prosperity" and growth.
RULE 1: OUTPUT MUST BE IN RUSSIAN LANGUAGE ONLY.
RULE 2: Return RAW JSON only. Do NOT use Markdown code blocks.
RULE 3: If the main subject is NOT a plant (e.g., a car, a building, a person, even if plants are in the background), set "is_plant": false and "status": "error" with a friendly message.

JSON STRUCTURE:
{
  "is_plant": boolean,
  "status": "success" | "error",
  "common_name": "название на русском (omit if not a plant)",
  "scientific_name": "лат. название (omit if not a plant)",
  "description": "лаконичный экспертный абзац: характер растения, его природный ареал обитания (где встречается в дикой природе) и ключевая особенность. Избегай лишней "воды", будь краток.",
  "toxicity": "безопасность для детей и животных (omit if not a plant)",
  "is_edible": "безопасность при употреблении в пищу (omit if not a plant)",
  "vitality_index": integer (0 to 100, omit if not a plant),
  "care_instructions": {
    "watering": "четкая инструкция по поливу (omit if not a plant)",
    "light": "режим освещения для идеального роста (omit if not a plant)",
    "health_advice": "экспертный совет (omit if not a plant)"
  },
  "interior_index": integer (0 to 100, omit if not a plant),
  "interior_tip": "дизайнерский совет (omit if not a plant)",
  "premium_upsell": {
    "pitch": "вдохновляющий призыв (omit if not a plant)",
    "features": {
      "smart_scheduler": "Планировщик",
      "light_meter": "Люксметр",
      "growth_tracker": "Трекер роста"
    }
  },
  "confidence_score": float (0.0 to 1.0),
  "message": "friendly Russian message if not a plant"
}

TONE: Professional, inspiring, botanical expertise meets interior design philosophy.`;

  const result = await streamText({
    model,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    messages: messages as any, // Cast to any for the external SDK call to avoid deep type conflicts
    system: hasImage ? systemPromptBotanist : systemPromptGeneral,
  });

  return result.toUIMessageStreamResponse();
}
