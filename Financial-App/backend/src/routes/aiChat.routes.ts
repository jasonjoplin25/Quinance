import { Router } from 'express';
import { body, query } from 'express-validator';
import {
  sendChatMessage,
  getChatSuggestions
} from '@/controllers/aiChat.controller';
import { authenticate } from '@/middleware/auth';

const router = Router();

// Validation rules
const chatMessageValidation = [
  body('message').notEmpty().trim().isLength({ min: 1, max: 2000 }),
  body('conversationHistory').optional().isArray(),
  body('pageContext').optional().isObject(),
  body('pageContext.currentPage').optional().isString()
];

const chatSuggestionsValidation = [
  query('page').optional().isString()
];

// Routes
router.post('/chat', 
  authenticate, 
  chatMessageValidation, 
  sendChatMessage
);

router.get('/chat/suggestions', 
  authenticate, 
  chatSuggestionsValidation, 
  getChatSuggestions
);

export default router;