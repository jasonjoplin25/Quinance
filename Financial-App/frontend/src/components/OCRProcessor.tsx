import React, { useState, useCallback } from 'react'
import { createWorker } from 'tesseract.js'
import {
  Box,
  Card,
  CardContent,
  Typography,
  LinearProgress,
  Alert,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel
} from '@mui/material'
import { 
  CloudUpload as UploadIcon,
  Visibility as PreviewIcon,
  SmartToy as AIIcon
} from '@mui/icons-material'
import { toast } from 'react-hot-toast'

interface OCRProcessorProps {
  file: File
  onOCRComplete: (result: {
    text: string
    confidence: number
    extractedData: any
    processingTime: number
  }) => void
  onError: (error: string) => void
}

interface TesseractProgress {
  status: string
  progress: number
}

const OCRProcessor: React.FC<OCRProcessorProps> = ({ file, onOCRComplete, onError }) => {
  const [processing, setProcessing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [currentStep, setCurrentStep] = useState('')
  const [language, setLanguage] = useState('eng')
  const [useAdvancedOptions, setUseAdvancedOptions] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string>('')

  // Create image preview
  React.useEffect(() => {
    if (file) {
      const url = URL.createObjectURL(file)
      setPreviewUrl(url)
      return () => URL.revokeObjectURL(url)
    }
  }, [file])

  const processWithTesseract = useCallback(async () => {
    const startTime = Date.now()
    setProcessing(true)
    setProgress(0)
    setCurrentStep('Initializing OCR...')

    try {
      // Create Tesseract worker with progress tracking
      const worker = await createWorker(language, 1, {
        logger: (m: any) => {
          setCurrentStep(m.status || 'Processing...')
          if (typeof m.progress === 'number') {
            setProgress(Math.round(m.progress * 100))
          }
        }
      })

      // Set advanced options if enabled
      if (useAdvancedOptions) {
        await worker.setParameters({
          tessedit_char_whitelist: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,$-:/',
          preserve_interword_spaces: '1'
        })
      }

      setCurrentStep('Recognizing text...')
      
      // Perform OCR
      const { data } = await worker.recognize(file)
      
      // Clean up worker
      await worker.terminate()

      const processingTime = Date.now() - startTime
      const confidence = data.confidence / 100 // Convert to 0-1 scale

      // Extract structured data from OCR text
      const extractedData = extractStructuredData(data.text, confidence)

      setCurrentStep('Processing complete!')
      setProgress(100)

      // Call completion handler
      onOCRComplete({
        text: data.text,
        confidence,
        extractedData,
        processingTime
      })

      toast.success(`OCR completed in ${(processingTime / 1000).toFixed(1)}s with ${Math.round(confidence * 100)}% confidence`)
    } catch (error) {
      console.error('OCR processing failed:', error)
      onError(error instanceof Error ? error.message : 'OCR processing failed')
      toast.error('OCR processing failed')
    } finally {
      setProcessing(false)
    }
  }, [file, language, useAdvancedOptions, onOCRComplete, onError])

  // Extract structured data from OCR text using pattern matching
  const extractStructuredData = (text: string, confidence: number) => {
    const lines = text.split('\n').filter(line => line.trim().length > 0)
    const textLower = text.toLowerCase()

    // Initialize extracted data structure
    const extracted: any = {
      document_type: detectDocumentType(textLower),
      raw_text: text,
      confidence: confidence
    }

    // Extract vendor/business name (usually first few lines)
    const vendorLine = lines.find(line => 
      line.length > 3 && 
      !line.match(/^\d+[\.\-\/]\d+/) && // Not a date
      !line.match(/^\$?\d+\.?\d*$/) && // Not just a number/price
      line.match(/[A-Za-z]/)
    )
    if (vendorLine) {
      extracted.vendor_name = vendorLine.trim()
    }

    // Extract total amount
    const amountMatches = text.match(/(?:total|amount|sum)[\s:]*\$?(\d+\.?\d*)/i) ||
                         text.match(/\$(\d+\.?\d*)/g)
    if (amountMatches) {
      const amounts = amountMatches.map(match => 
        parseFloat(match.replace(/[^\d.]/g, ''))
      ).filter(num => !isNaN(num))
      if (amounts.length > 0) {
        extracted.total_amount = Math.max(...amounts) // Take the largest amount as total
      }
    }

    // Extract date
    const dateMatches = text.match(/(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/g) ||
                       text.match(/(\d{4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2})/g)
    if (dateMatches) {
      try {
        const parsedDate = new Date(dateMatches[0])
        if (!isNaN(parsedDate.getTime())) {
          extracted.date = parsedDate.toISOString().split('T')[0]
        }
      } catch (e) {
        // Invalid date, skip
      }
    }

    // Extract tax amount
    const taxMatches = text.match(/(?:tax|vat)[\s:]*\$?(\d+\.?\d*)/i)
    if (taxMatches) {
      extracted.tax_amount = parseFloat(taxMatches[1])
    }

    // Extract invoice/receipt number
    const invoiceMatches = text.match(/(?:invoice|receipt|ref)[\s#:]*([A-Z0-9\-]+)/i)
    if (invoiceMatches) {
      extracted.invoice_number = invoiceMatches[1]
    }

    // Extract line items (basic pattern matching)
    const lineItems = extractLineItems(lines)
    if (lineItems.length > 0) {
      extracted.line_items = lineItems
    }

    return extracted
  }

  const detectDocumentType = (text: string): 'receipt' | 'invoice' | 'bill' | 'other' => {
    if (text.includes('invoice')) return 'invoice'
    if (text.includes('bill to:') || text.includes('billing')) return 'bill'
    if (text.includes('receipt') || text.includes('purchase')) return 'receipt'
    return 'other'
  }

  const extractLineItems = (lines: string[]) => {
    const items: any[] = []
    
    for (const line of lines) {
      // Look for lines with item description and amount
      const itemMatch = line.match(/^([A-Za-z][A-Za-z\s]+)\s+.*\$?(\d+\.?\d*)$/i)
      if (itemMatch) {
        const description = itemMatch[1].trim()
        const amount = parseFloat(itemMatch[2])
        
        if (description.length > 2 && amount > 0) {
          items.push({
            description,
            amount,
            quantity: 1 // Default quantity
          })
        }
      }
    }
    
    return items
  }

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          📄 OCR Processing
        </Typography>

        {/* File Preview */}
        {previewUrl && (
          <Box sx={{ mb: 2, textAlign: 'center' }}>
            <img 
              src={previewUrl} 
              alt="Document preview" 
              style={{ 
                maxWidth: '100%', 
                maxHeight: '200px', 
                objectFit: 'contain',
                borderRadius: '8px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
              }} 
            />
          </Box>
        )}

        {/* OCR Options */}
        <Box sx={{ mb: 2 }}>
          <FormControl size="small" sx={{ minWidth: 120, mr: 2 }}>
            <InputLabel>Language</InputLabel>
            <Select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              disabled={processing}
            >
              <MenuItem value="eng">English</MenuItem>
              <MenuItem value="spa">Spanish</MenuItem>
              <MenuItem value="fra">French</MenuItem>
              <MenuItem value="deu">German</MenuItem>
              <MenuItem value="por">Portuguese</MenuItem>
            </Select>
          </FormControl>

          <FormControlLabel
            control={
              <Switch
                checked={useAdvancedOptions}
                onChange={(e) => setUseAdvancedOptions(e.target.checked)}
                disabled={processing}
              />
            }
            label="Advanced Options"
          />
        </Box>

        {/* Processing Status */}
        {processing && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              {currentStep}
            </Typography>
            <LinearProgress 
              variant="determinate" 
              value={progress} 
              sx={{ height: 8, borderRadius: 4 }}
            />
            <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
              {progress}% complete
            </Typography>
          </Box>
        )}

        {/* Process Button */}
        <Button
          variant="contained"
          startIcon={processing ? <AIIcon /> : <UploadIcon />}
          onClick={processWithTesseract}
          disabled={processing || !file}
          fullWidth
          size="large"
        >
          {processing ? 'Processing with AI...' : 'Start OCR Processing'}
        </Button>

        {/* Info Alert */}
        <Alert severity="info" sx={{ mt: 2 }}>
          <Typography variant="body2">
            This uses client-side OCR processing with Tesseract.js for enhanced privacy. 
            No data is sent to servers during OCR processing.
          </Typography>
        </Alert>
      </CardContent>
    </Card>
  )
}

export default OCRProcessor