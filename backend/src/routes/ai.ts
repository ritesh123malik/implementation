import { Router, Response } from 'express';
import * as Sentry from '@sentry/node';
import { AuthenticatedRequest } from '../types';
import { config } from '../config';
import { validate, aiChatSchema, AiChatBody } from '../middleware/validate';
import { sanitizeHtml } from '../utils/sanitizer';

const router = Router();

// GROQ URL
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

/**
 * POST /api/ai/chat
 * Securely proxy requests to Groq AI
 */
router.post('/chat', validate(aiChatSchema), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { messages, response_format } = req.body as AiChatBody;

    const response = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages,
        response_format
      })
    });

    const data = (await response.json()) as { error?: { message: string }; choices?: { message: { content: string } }[] };

    if (data.error) {
      console.error('[AI Router] Groq Error:', data.error);
      res.status(400).json(data);
      return;
    }

    if (data.choices && data.choices.length > 0) {
      data.choices.forEach(choice => {
        if (choice.message?.content) {
          choice.message.content = sanitizeHtml(choice.message.content);
        }
      });
    }

    if (!data.choices || data.choices.length === 0) {
      res.status(500).json({ error: 'AI provider returned no choices' });
      return;
    }

    res.json({
      status: 'success',
      data: data.choices[0].message.content
    });
  } catch (err) {
    console.error('[AI Router] Proxy Error:', err);
    Sentry.captureException(err);
    res.status(500).json({ error: 'Failed to communicate with AI provider' });
  }
});

export default router;
