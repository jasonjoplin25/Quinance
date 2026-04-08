import nodemailer from 'nodemailer';
import logger from '../utils/logger';

interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  auth: {
    user: string;
    pass: string;
  };
}

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  attachments?: Array<{
    filename: string;
    content: Buffer;
    contentType: string;
  }>;
}

interface InvoiceData {
  invoice_number: string;
  customer_name: string;
  customer_email: string;
  company_name: string;
  total_amount: number;
  due_date: string;
  line_items: Array<{
    description: string;
    quantity: number;
    unit_price: number;
    total: number;
  }>;
}

class EmailService {
  private transporter: nodemailer.Transporter | null = null;
  private isConfigured = false;

  constructor() {
    this.initializeTransporter();
  }

  private async initializeTransporter() {
    try {
      // Check if email configuration is available
      const emailConfig = this.getEmailConfig();
      
      if (!emailConfig) {
        logger.warn('Email service not configured - emails will be logged only');
        return;
      }

      this.transporter = nodemailer.createTransport(emailConfig);
      
      // Verify connection
      if (this.transporter) {
        await this.transporter.verify();
      }
      this.isConfigured = true;
      logger.info('Email service initialized successfully');
      
    } catch (error) {
      logger.error('Failed to initialize email service:', error);
      this.isConfigured = false;
    }
  }

  private getEmailConfig(): EmailConfig | null {
    const {
      EMAIL_HOST,
      EMAIL_PORT,
      EMAIL_SECURE,
      EMAIL_USER,
      EMAIL_PASS
    } = process.env;

    if (!EMAIL_HOST || !EMAIL_USER || !EMAIL_PASS) {
      return null;
    }

    return {
      host: EMAIL_HOST,
      port: parseInt(EMAIL_PORT || '587'),
      secure: EMAIL_SECURE === 'true',
      auth: {
        user: EMAIL_USER,
        pass: EMAIL_PASS
      }
    };
  }

  async sendEmail(options: EmailOptions): Promise<boolean> {
    try {
      if (!this.isConfigured || !this.transporter) {
        logger.info('Email would be sent:', {
          to: options.to,
          subject: options.subject,
          hasAttachments: !!options.attachments?.length
        });
        return true; // Return success for development/testing
      }

      const emailOptions = {
        from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
        to: options.to,
        subject: options.subject,
        html: options.html,
        attachments: options.attachments
      };

      const result = await this.transporter.sendMail(emailOptions);
      logger.info(`Email sent successfully to ${options.to}`, { messageId: result.messageId });
      
      return true;
    } catch (error) {
      logger.error('Failed to send email:', error);
      return false;
    }
  }

  async sendInvoice(invoiceData: InvoiceData): Promise<boolean> {
    const subject = `Invoice ${invoiceData.invoice_number} from ${invoiceData.company_name}`;
    const html = this.generateInvoiceEmailTemplate(invoiceData);

    return await this.sendEmail({
      to: invoiceData.customer_email,
      subject,
      html
    });
  }

  private generateInvoiceEmailTemplate(invoice: InvoiceData): string {
    const lineItemsHtml = invoice.line_items.map(item => `
      <tr>
        <td style="padding: 8px; border-bottom: 1px solid #eee;">${item.description}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">$${item.unit_price.toFixed(2)}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">$${item.total.toFixed(2)}</td>
      </tr>
    `).join('');

    return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <title>Invoice ${invoice.invoice_number}</title>
        <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; color: #333; }
            .header { text-align: center; margin-bottom: 30px; }
            .company-name { font-size: 24px; font-weight: bold; color: #2c3e50; }
            .invoice-title { font-size: 20px; margin: 20px 0; }
            .invoice-details { margin: 20px 0; }
            .customer-info { margin: 20px 0; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            th { background-color: #f8f9fa; padding: 12px; text-align: left; border-bottom: 2px solid #dee2e6; }
            td { padding: 8px; border-bottom: 1px solid #eee; }
            .total-row { font-weight: bold; background-color: #f8f9fa; }
            .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 14px; color: #666; }
        </style>
    </head>
    <body>
        <div class="header">
            <div class="company-name">${invoice.company_name}</div>
            <div class="invoice-title">Invoice #${invoice.invoice_number}</div>
        </div>

        <div class="customer-info">
            <h3>Bill To:</h3>
            <p><strong>${invoice.customer_name}</strong></p>
        </div>

        <div class="invoice-details">
            <p><strong>Due Date:</strong> ${new Date(invoice.due_date).toLocaleDateString()}</p>
        </div>

        <table>
            <thead>
                <tr>
                    <th>Description</th>
                    <th style="text-align: center;">Quantity</th>
                    <th style="text-align: right;">Unit Price</th>
                    <th style="text-align: right;">Total</th>
                </tr>
            </thead>
            <tbody>
                ${lineItemsHtml}
                <tr class="total-row">
                    <td colspan="3" style="text-align: right; padding: 12px;"><strong>Total Amount:</strong></td>
                    <td style="text-align: right; padding: 12px;"><strong>$${invoice.total_amount.toFixed(2)}</strong></td>
                </tr>
            </tbody>
        </table>

        <div class="footer">
            <p>Thank you for your business!</p>
            <p>Please remit payment by the due date shown above.</p>
            <p><em>This email was sent automatically by ${invoice.company_name}'s Financial AI system.</em></p>
        </div>
    </body>
    </html>
    `;
  }

  async sendWelcomeEmail(userEmail: string, firstName: string, companyName: string): Promise<boolean> {
    const subject = `Welcome to Financial AI - ${companyName}`;
    const html = this.generateWelcomeEmailTemplate(firstName, companyName);

    return await this.sendEmail({
      to: userEmail,
      subject,
      html
    });
  }

  private generateWelcomeEmailTemplate(firstName: string, companyName: string): string {
    return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <title>Welcome to Financial AI</title>
        <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; color: #333; }
            .header { text-align: center; margin-bottom: 30px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 10px; }
            .content { margin: 20px 0; line-height: 1.6; }
            .features { background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; }
            .feature-list { list-style: none; padding: 0; }
            .feature-list li { padding: 8px 0; }
            .feature-list li::before { content: "✅ "; color: #28a745; font-weight: bold; }
            .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 14px; color: #666; text-align: center; }
        </style>
    </head>
    <body>
        <div class="header">
            <h1>Welcome to Financial AI</h1>
            <p>AI-Powered Accounting Made Simple</p>
        </div>

        <div class="content">
            <h2>Hello ${firstName}!</h2>
            
            <p>Congratulations on setting up your Financial AI account for <strong>${companyName}</strong>! You now have access to cutting-edge AI-powered accounting automation.</p>

            <div class="features">
                <h3>🚀 What you can do now:</h3>
                <ul class="feature-list">
                    <li>AI-powered transaction analysis and categorization</li>
                    <li>Professional chart of accounts management</li>
                    <li>Automated invoice and bill processing</li>
                    <li>OCR document scanning and data extraction</li>
                    <li>Real-time financial reporting and analytics</li>
                    <li>GAAP-compliant double-entry bookkeeping</li>
                    <li>Multi-AI provider support (OpenAI, Anthropic, Ollama)</li>
                </ul>
            </div>

            <h3>🎯 Getting Started:</h3>
            <ol>
                <li><strong>Dashboard:</strong> View your financial overview and health indicators</li>
                <li><strong>Accounts:</strong> Review and customize your chart of accounts</li>
                <li><strong>Transactions:</strong> Start entering transactions with AI assistance</li>
                <li><strong>Contacts:</strong> Add your customers and vendors</li>
                <li><strong>OCR Processing:</strong> Upload receipts and invoices for automatic data extraction</li>
            </ol>

            <p>Need help? Check out our comprehensive documentation and guides within the application.</p>
        </div>

        <div class="footer">
            <p><strong>Financial AI Team</strong></p>
            <p>AI-Powered Accounting • GAAP Compliant • Enterprise Ready</p>
            <p><em>This is an automated email. Please do not reply directly to this message.</em></p>
        </div>
    </body>
    </html>
    `;
  }

  async sendPasswordResetEmail(userEmail: string, resetToken: string, firstName: string): Promise<boolean> {
    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;
    const subject = 'Password Reset Request - Financial AI';
    const html = `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <title>Password Reset</title>
        <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; color: #333; }
            .container { max-width: 600px; margin: 0 auto; }
            .header { text-align: center; margin-bottom: 30px; }
            .content { margin: 20px 0; line-height: 1.6; }
            .button { display: inline-block; background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
            .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 14px; color: #666; }
            .warning { background-color: #fff3cd; padding: 15px; border-radius: 5px; margin: 20px 0; }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h2>Password Reset Request</h2>
            </div>

            <div class="content">
                <p>Hello ${firstName},</p>
                
                <p>We received a request to reset your password for your Financial AI account. If you made this request, click the button below to reset your password:</p>

                <div style="text-align: center;">
                    <a href="${resetUrl}" class="button">Reset My Password</a>
                </div>

                <div class="warning">
                    <strong>Security Notice:</strong> This link will expire in 1 hour for your security. If you didn't request this password reset, please ignore this email or contact our support team.
                </div>

                <p>If the button above doesn't work, you can copy and paste this link into your browser:</p>
                <p style="word-break: break-all; color: #666;">${resetUrl}</p>
            </div>

            <div class="footer">
                <p><strong>Financial AI Security Team</strong></p>
                <p><em>This is an automated security email. Please do not reply directly to this message.</em></p>
            </div>
        </div>
    </body>
    </html>
    `;

    return await this.sendEmail({
      to: userEmail,
      subject,
      html
    });
  }

  // Test email configuration
  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      if (!this.isConfigured || !this.transporter) {
        return {
          success: false,
          message: 'Email service not configured. Check environment variables: EMAIL_HOST, EMAIL_USER, EMAIL_PASS'
        };
      }

      await this.transporter.verify();
      return {
        success: true,
        message: 'Email service is working correctly'
      };
    } catch (error) {
      return {
        success: false,
        message: `Email service error: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }
}

export const emailService = new EmailService();