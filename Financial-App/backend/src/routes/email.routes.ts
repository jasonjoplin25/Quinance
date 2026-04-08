import { Router, Response } from 'express';
import { AuthRequest } from '@/types';
import { emailService } from '@/services/email.service';
import { requireAuth, requireRole } from '@/middleware/auth';
import logger from '@/utils/logger';

const router = Router();

// Test email configuration
router.get('/test', requireAuth, requireRole(['admin']), async (req: AuthRequest, res: Response) => {
  try {
    const result = await emailService.testConnection();
    res.json(result);
  } catch (error) {
    logger.error('Email test error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to test email configuration' 
    });
  }
});

// Send test email
router.post('/test-send', requireAuth, requireRole(['admin']), async (req: AuthRequest, res: Response) => {
  try {
    const { to, subject = 'Test Email from Financial AI' } = req.body;
    
    if (!to) {
      return res.status(400).json({ error: 'Email recipient is required' });
    }

    const html = `
      <h2>Test Email</h2>
      <p>This is a test email from your Financial AI application.</p>
      <p>If you received this email, your email configuration is working correctly!</p>
      <p>Sent at: ${new Date().toISOString()}</p>
      <hr>
      <p><em>This is an automated test email.</em></p>
    `;

    const success = await emailService.sendEmail({ to, subject, html });
    
    if (success) {
      res.json({ 
        success: true, 
        message: `Test email sent successfully to ${to}` 
      });
    } else {
      res.status(500).json({ 
        success: false, 
        message: 'Failed to send test email' 
      });
    }
  } catch (error) {
    logger.error('Test email error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to send test email' 
    });
  }
});

export default router;