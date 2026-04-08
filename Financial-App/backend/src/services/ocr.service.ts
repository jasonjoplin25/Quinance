import OpenAI from 'openai';
import logger from '@/utils/logger';

export interface LineItem {
  description: string;
  amount: number;
  quantity?: number;
  unit_price?: number;
  tax_amount?: number;
  category?: string;
}

export interface TableData {
  headers: string[];
  rows: string[][];
  total_rows: number;
  detected_structure: 'invoice' | 'expense_report' | 'purchase_order' | 'statement' | 'general';
}

export interface OCRResult {
  text: string;
  structured_data: {
    vendor?: string;
    amount?: number;
    date?: string;
    description?: string;
    invoice_number?: string;
    tax_amount?: number;
    subtotal?: number;
    discount_amount?: number;
    shipping_amount?: number;
    due_date?: string;
    payment_terms?: string;
    customer_info?: {
      name?: string;
      address?: string;
      phone?: string;
      email?: string;
    };
    vendor_info?: {
      name?: string;
      address?: string;
      phone?: string;
      email?: string;
      tax_id?: string;
    };
    line_items?: LineItem[];
    tables?: TableData[];
    categories_detected?: string[];
    document_type?: 'receipt' | 'invoice' | 'bill' | 'statement' | 'expense_report';
  };
  confidence: number;
  processing_metadata: {
    model_used: string;
    processing_time_ms: number;
    image_quality: 'high' | 'medium' | 'low';
    text_regions_detected: number;
    tables_detected: number;
  };
}

export class OCRService {
  private openai: OpenAI;

  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });
  }

  // Process image and extract text + structured data with advanced table extraction
  async processDocument(imageBase64: string, documentType: 'receipt' | 'invoice' | 'bill' = 'receipt'): Promise<{ success: boolean; result?: OCRResult; error?: string }> {
    const startTime = Date.now();
    
    try {
      // Use OpenAI Vision for primary OCR processing
      const basicResult = await this.performBasicOCR(imageBase64, documentType);
      if (!basicResult.success) {
        return basicResult;
      }

      // Second pass: Enhanced table extraction if tables detected
      let enhancedResult = basicResult.result!;
      if (this.shouldPerformTableExtraction(enhancedResult)) {
        const tableResult = await this.performAdvancedTableExtraction(imageBase64, enhancedResult);
        if (tableResult.success) {
          enhancedResult = tableResult.result!;
        }
      }

      // Third pass: Intelligent categorization and validation
      enhancedResult = await this.performIntelligentCategorization(enhancedResult);

      // Add processing metadata
      enhancedResult.processing_metadata = {
        model_used: 'gpt-4-vision-preview',
        processing_time_ms: Date.now() - startTime,
        image_quality: this.assessImageQuality(enhancedResult),
        text_regions_detected: this.countTextRegions(enhancedResult),
        tables_detected: enhancedResult.structured_data.tables?.length || 0
      };

      // Final validation and cleaning
      this.validateOCRResult(enhancedResult);
      
      return { success: true, result: enhancedResult };
    } catch (error) {
      logger.error('OCR processing failed:', error);
      return { success: false, error: 'OCR processing failed' };
    }
  }

  // Fallback method for client-side processing instructions
  getClientSideOCRInstructions(): { 
    useClientOCR: boolean; 
    tesseractConfig: any;
    fallbackMessage: string;
  } {
    return {
      useClientOCR: true,
      tesseractConfig: {
        language: 'eng',
        options: {
          logger: true,
          workerBlobURL: false,
          tessjs_create_pdf: '1',
          tessjs_create_hocr: '1',
          tessjs_create_tsv: '1',
          preserve_interword_spaces: '1'
        }
      },
      fallbackMessage: 'Processing document with client-side OCR for enhanced privacy and speed...'
    };
  }

  private async performBasicOCR(imageBase64: string, documentType: string): Promise<{ success: boolean; result?: OCRResult; error?: string }> {
    try {
      const response = await this.openai.chat.completions.create({
        model: "gpt-4-vision-preview",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: this.getEnhancedOCRPrompt(documentType)
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:image/jpeg;base64,${imageBase64}`
                }
              }
            ]
          }
        ],
        max_tokens: 2000,
        temperature: 0.1,
        response_format: { type: "json_object" }
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        return { success: false, error: 'No response from OCR service' };
      }

      const ocrResult = JSON.parse(content) as OCRResult;
      return { success: true, result: ocrResult };
    } catch (error) {
      logger.error('Basic OCR failed:', error);
      return { success: false, error: 'Basic OCR processing failed' };
    }
  }

  private shouldPerformTableExtraction(result: OCRResult): boolean {
    const text = result.text.toLowerCase();
    
    // Look for table indicators
    const tableIndicators = [
      'qty', 'quantity', 'unit price', 'total', 'amount',
      'description', 'item', 'service', 'rate',
      '|', '\t', 'subtotal', 'tax', 'discount'
    ];

    const indicatorCount = tableIndicators.filter(indicator => 
      text.includes(indicator)
    ).length;

    // If we have multiple line items or table indicators, perform advanced extraction
    return indicatorCount >= 3 || 
           (result.structured_data.line_items && result.structured_data.line_items.length > 2) ||
           text.includes('invoice') || 
           text.includes('statement');
  }

  private async performAdvancedTableExtraction(imageBase64: string, basicResult: OCRResult): Promise<{ success: boolean; result?: OCRResult; error?: string }> {
    try {
      const response = await this.openai.chat.completions.create({
        model: "gpt-4-vision-preview",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: this.getTableExtractionPrompt()
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:image/jpeg;base64,${imageBase64}`
                }
              }
            ]
          }
        ],
        max_tokens: 2500,
        temperature: 0.05,
        response_format: { type: "json_object" }
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        return { success: true, result: basicResult }; // Fallback to basic result
      }

      const tableData = JSON.parse(content);
      
      // Merge table data with basic result
      basicResult.structured_data.tables = tableData.tables || [];
      if (tableData.enhanced_line_items && tableData.enhanced_line_items.length > 0) {
        basicResult.structured_data.line_items = tableData.enhanced_line_items;
      }

      return { success: true, result: basicResult };
    } catch (error) {
      logger.error('Advanced table extraction failed:', error);
      return { success: true, result: basicResult }; // Return basic result as fallback
    }
  }

  private async performIntelligentCategorization(result: OCRResult): Promise<OCRResult> {
    try {
      // Auto-categorize line items based on description
      if (result.structured_data.line_items) {
        result.structured_data.line_items = result.structured_data.line_items.map(item => ({
          ...item,
          category: this.categorizeLineItem(item.description)
        }));

        // Extract unique categories
        result.structured_data.categories_detected = [
          ...new Set(result.structured_data.line_items.map(item => item.category).filter(Boolean))
        ] as string[];
      }

      // Improve document type detection
      result.structured_data.document_type = this.detectDocumentType(result);

      return result;
    } catch (error) {
      logger.error('Intelligent categorization failed:', error);
      return result; // Return as-is if categorization fails
    }
  }

  private categorizeLineItem(description: string): string {
    const desc = description.toLowerCase();
    
    const categories = {
      'Office Supplies': ['paper', 'pen', 'staple', 'folder', 'envelope', 'toner', 'ink'],
      'Software': ['software', 'license', 'subscription', 'app', 'saas', 'cloud'],
      'Travel': ['flight', 'hotel', 'taxi', 'uber', 'lyft', 'airbnb', 'rental car'],
      'Meals': ['restaurant', 'food', 'coffee', 'lunch', 'dinner', 'catering'],
      'Utilities': ['electric', 'gas', 'water', 'internet', 'phone', 'telecom'],
      'Equipment': ['computer', 'laptop', 'monitor', 'printer', 'furniture', 'machinery'],
      'Marketing': ['advertising', 'marketing', 'promotion', 'banner', 'flyer'],
      'Professional Services': ['consulting', 'legal', 'accounting', 'audit', 'advisory'],
      'Shipping': ['shipping', 'freight', 'delivery', 'postage', 'fedex', 'ups', 'dhl'],
      'Maintenance': ['repair', 'maintenance', 'cleaning', 'service', 'fix']
    };

    for (const [category, keywords] of Object.entries(categories)) {
      if (keywords.some(keyword => desc.includes(keyword))) {
        return category;
      }
    }

    return 'General Expense';
  }

  private detectDocumentType(result: OCRResult): 'receipt' | 'invoice' | 'bill' | 'statement' | 'expense_report' {
    const text = result.text.toLowerCase();
    
    if (text.includes('invoice') || text.includes('bill to:') || text.includes('invoice number')) {
      return 'invoice';
    }
    if (text.includes('statement') || text.includes('account statement')) {
      return 'statement';
    }
    if (text.includes('expense report') || text.includes('reimbursement')) {
      return 'expense_report';
    }
    if (text.includes('bill') || text.includes('due date') || text.includes('amount due')) {
      return 'bill';
    }
    
    return 'receipt';
  }

  private assessImageQuality(result: OCRResult): 'high' | 'medium' | 'low' {
    const confidence = result.confidence;
    const textLength = result.text.length;
    
    if (confidence >= 0.9 && textLength > 100) return 'high';
    if (confidence >= 0.7 && textLength > 50) return 'medium';
    return 'low';
  }

  private countTextRegions(result: OCRResult): number {
    // Estimate text regions based on line breaks and structured data
    const lineBreaks = (result.text.match(/\n/g) || []).length;
    const structuredFields = Object.keys(result.structured_data).length;
    return Math.max(lineBreaks, structuredFields);
  }

  // Extract text from simple receipts using basic pattern matching
  async extractReceiptData(text: string): Promise<{ success: boolean; data?: any; error?: string }> {
    try {
      const response = await this.openai.chat.completions.create({
        model: "gpt-4",
        messages: [
          {
            role: "system",
            content: "You are an expert at extracting structured data from receipt text. Extract vendor, amount, date, and description information."
          },
          {
            role: "user",
            content: `Extract structured data from this receipt text:\n\n${text}\n\nReturn JSON with vendor, amount, date, description, and any other relevant details.`
          }
        ],
        temperature: 0.1,
        response_format: { type: "json_object" }
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        return { success: false, error: 'No response from text extraction' };
      }

      const extractedData = JSON.parse(content);
      return { success: true, data: extractedData };
    } catch (error) {
      logger.error('Text extraction failed:', error);
      return { success: false, error: 'Text extraction failed' };
    }
  }

  private getEnhancedOCRPrompt(documentType: string): string {
    return `
You are an expert OCR system specializing in financial documents. Analyze this ${documentType} image and extract ALL information with maximum accuracy.

Return a comprehensive JSON structure with:

{
  "text": "Complete text visible in the image, preserving layout",
  "structured_data": {
    "vendor": "Business/vendor name",
    "amount": 123.45,
    "date": "YYYY-MM-DD format", 
    "description": "Description of purchase/service",
    "invoice_number": "Invoice/receipt number if visible",
    "tax_amount": 12.34,
    "subtotal": 110.11,
    "discount_amount": 5.00,
    "shipping_amount": 8.34,
    "due_date": "YYYY-MM-DD format",
    "payment_terms": "Payment terms if visible",
    "customer_info": {
      "name": "Customer name",
      "address": "Customer address",
      "phone": "Phone number",
      "email": "Email address"
    },
    "vendor_info": {
      "name": "Vendor name", 
      "address": "Vendor address",
      "phone": "Vendor phone",
      "email": "Vendor email",
      "tax_id": "Tax ID number"
    },
    "line_items": [
      {
        "description": "Item description",
        "amount": 12.34,
        "quantity": 1,
        "unit_price": 12.34,
        "tax_amount": 1.23
      }
    ]
  },
  "confidence": 0.95
}

Critical Instructions:
- Extract ALL visible text with perfect accuracy
- Parse amounts as numbers (remove $, commas, currency symbols)
- Convert ALL dates to YYYY-MM-DD format
- Set confidence 0-1 based on image clarity and text legibility
- If information is unclear, missing, or illegible, omit that field
- Identify ALL line items in itemized documents
- Extract customer and vendor info if present
- Calculate subtotals, taxes, and totals if shown
- Preserve numerical precision
- Focus on financial transaction details
`;
  }

  private getTableExtractionPrompt(): string {
    return `
You are a specialist in extracting tabular data from financial documents. Focus ONLY on identifying and extracting table structures.

Analyze this image for tables and return:

{
  "tables": [
    {
      "headers": ["Description", "Qty", "Unit Price", "Total"],
      "rows": [
        ["Office Supplies", "2", "15.50", "31.00"],
        ["Software License", "1", "99.99", "99.99"]
      ],
      "total_rows": 2,
      "detected_structure": "invoice"
    }
  ],
  "enhanced_line_items": [
    {
      "description": "Office Supplies",
      "amount": 31.00,
      "quantity": 2,
      "unit_price": 15.50,
      "tax_amount": 2.48
    }
  ]
}

Instructions:
- Extract ALL tables found in the document
- Identify table headers accurately
- Extract each row of data precisely
- Calculate totals and amounts correctly
- Detect table structure type: invoice, expense_report, purchase_order, statement, or general
- Convert table data into enhanced line items with proper amounts
- Preserve numerical precision
- Only include actual tabular data, not scattered text
- If no clear tables exist, return empty arrays
`;
  }

  private validateOCRResult(result: OCRResult): void {
    // Ensure confidence is between 0 and 1
    if (result.confidence < 0) result.confidence = 0;
    if (result.confidence > 1) result.confidence = 1;
    
    // Validate amount format
    if (result.structured_data.amount && typeof result.structured_data.amount === 'string') {
      result.structured_data.amount = parseFloat(result.structured_data.amount as string);
    }
    
    // Validate tax amount format
    if (result.structured_data.tax_amount && typeof result.structured_data.tax_amount === 'string') {
      result.structured_data.tax_amount = parseFloat(result.structured_data.tax_amount as string);
    }
    
    // Validate date format
    if (result.structured_data.date) {
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(result.structured_data.date)) {
        // Try to parse and reformat common date formats
        const parsedDate = new Date(result.structured_data.date);
        if (!isNaN(parsedDate.getTime())) {
          result.structured_data.date = parsedDate.toISOString().split('T')[0];
        } else {
          delete result.structured_data.date;
        }
      }
    }
    
    // Validate line items
    if (result.structured_data.line_items) {
      result.structured_data.line_items = result.structured_data.line_items.filter(item => 
        item.description && item.amount && !isNaN(item.amount)
      );
    }
  }
}

export default OCRService;