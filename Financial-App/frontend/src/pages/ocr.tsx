import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../contexts/AuthContext'
import Layout from '../components/Layout'
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  Button,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  Chip,
  Alert,
  LinearProgress,
  Fab,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  ListItemSecondaryAction,
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Stepper,
  Step,
  StepLabel,
  FormControl,
  InputLabel,
  Select,
  MenuItem
} from '@mui/material'
import {
  CloudUpload as UploadIcon,
  PhotoCamera as CameraIcon,
  Visibility as ViewIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Check as CheckIcon,
  Close as CloseIcon,
  SmartToy as AIIcon,
  Receipt as ReceiptIcon,
  Description as DocumentIcon,
  Download as DownloadIcon,
  Refresh as RefreshIcon,
  AutoAwesome as AutoIcon,
  FilePresent as FileIcon,
  Image as ImageIcon,
  TextFields as TextIcon,
  AccountBalance as AccountIcon
} from '@mui/icons-material'
import { toast } from 'react-hot-toast'
import OCRProcessor from '../components/OCRProcessor'

interface OCRDocument {
  id: string
  filename: string
  file_type: string
  file_size: number
  upload_date: string
  created_at?: string
  processing_status: 'uploaded' | 'processing' | 'completed' | 'failed'
  ocr_confidence: number
  extracted_data: {
    document_type?: 'receipt' | 'invoice' | 'bill' | 'bank_statement' | 'other'
    vendor_name?: string
    vendor_address?: string
    date?: string
    invoice_number?: string
    total_amount?: number
    tax_amount?: number
    line_items?: {
      description: string
      quantity?: number
      rate?: number
      amount: number
    }[]
    payment_terms?: string
    due_date?: string
  }
  ai_analysis?: {
    suggested_account_codes: string[]
    confidence_score: number
    transaction_type: 'expense' | 'revenue' | 'asset' | 'liability'
    journal_entries: {
      account_code: string
      account_name: string
      debit_amount: number
      credit_amount: number
      description: string
    }[]
  }
  reviewed: boolean
  approved: boolean
  created_transaction_id?: string
}

export default function OCRPage() {
  const { token, company } = useAuth()
  const [documents, setDocuments] = useState<OCRDocument[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)
  const [viewDialogOpen, setViewDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [selectedDocument, setSelectedDocument] = useState<OCRDocument | null>(null)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [currentStep, setCurrentStep] = useState(0)
  const [ocrMode, setOcrMode] = useState<'client' | 'server'>('client')
  const [showOCRProcessor, setShowOCRProcessor] = useState(false)
  const [currentFile, setCurrentFile] = useState<File | null>(null)

  const [editData, setEditData] = useState({
    document_type: '',
    vendor_name: '',
    date: '',
    invoice_number: '',
    total_amount: 0,
    tax_amount: 0,
    line_items: [] as any[],
    due_date: ''
  })
  const [documentWithImage, setDocumentWithImage] = useState<OCRDocument | null>(null)
  const [editingExtractedData, setEditingExtractedData] = useState(false)
  const [extractedDataForm, setExtractedDataForm] = useState({
    document_type: '',
    vendor_name: '',
    date: '',
    invoice_number: '',
    total_amount: ''
  })

  const steps = ['Upload Documents', 'AI Processing', 'Review & Approve', 'Create Transactions']

  useEffect(() => {
    if (token && company) {
      fetchDocuments()
    }
  }, [token, company])

  const fetchDocuments = async () => {
    try {
      if (!company) return
      
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/documents/${company.id}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })
      
      if (response.ok) {
        const result = await response.json()
        setDocuments(result.documents || [])
      } else {
        console.error('Failed to fetch documents')
        setDocuments([])
      }
    } catch (error) {
      console.error('Error fetching documents:', error)
      toast.error('Failed to load documents')
      setDocuments([])
    } finally {
      setLoading(false)
    }
  }

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    const validFiles = files.filter(file => {
      const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf']
      const maxSize = 10 * 1024 * 1024 // 10MB
      
      if (!validTypes.includes(file.type)) {
        toast.error(`${file.name}: File type not supported`)
        return false
      }
      
      if (file.size > maxSize) {
        toast.error(`${file.name}: File too large (max 10MB)`)
        return false
      }
      
      return true
    })
    
    setSelectedFiles(validFiles)
    if (validFiles.length > 0) {
      // For single file, show OCR processor directly
      if (validFiles.length === 1 && ocrMode === 'client') {
        setCurrentFile(validFiles[0])
        setShowOCRProcessor(true)
      } else {
        setUploadDialogOpen(true)
      }
    }
  }

  const handleOCRComplete = async (result: {
    text: string
    confidence: number
    extractedData: any
    processingTime: number
  }) => {
    if (!company || !currentFile) return

    setProcessing(true)
    
    try {
      // First upload the file to create a document record
      const base64Data = await fileToBase64(currentFile)
      
      const uploadResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/documents/${company.id}/upload-analyze`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          image_base64: `data:${currentFile.type};base64,${base64Data}`,
          filename: currentFile.name,
          file_type: currentFile.type,
          document_type: result.extractedData.document_type || 'receipt',
          use_client_ocr: true
        })
      })

      if (uploadResponse.ok) {
        const uploadResult = await uploadResponse.json()
        const documentId = uploadResult.document_id

        // Send OCR results to server
        const ocrResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/documents/${company.id}/${documentId}/client-ocr`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            ocr_text: result.text,
            confidence: result.confidence,
            extracted_data: result.extractedData
          })
        })

        if (ocrResponse.ok) {
          const ocrResult = await ocrResponse.json()
          
          // Add to documents list
          const newDocument: OCRDocument = {
            id: documentId,
            filename: currentFile.name,
            file_type: currentFile.type,
            file_size: currentFile.size,
            upload_date: new Date().toISOString(),
            processing_status: 'completed',
            ocr_confidence: result.confidence,
            extracted_data: result.extractedData,
            reviewed: false,
            approved: false
          }
          
          setDocuments(prev => [newDocument, ...prev])
          toast.success(`Document processed successfully! (${(result.processingTime / 1000).toFixed(1)}s)`)
        } else {
          throw new Error('Failed to save OCR results')
        }
      } else {
        throw new Error('Failed to upload document')
      }
    } catch (error) {
      console.error('Error processing document:', error)
      toast.error('Failed to process document')
    } finally {
      setProcessing(false)
      setShowOCRProcessor(false)
      setCurrentFile(null)
    }
  }

  const handleOCRError = (error: string) => {
    toast.error(`OCR Error: ${error}`)
    setShowOCRProcessor(false)
    setCurrentFile(null)
  }

  const handleViewDocument = async (document: OCRDocument) => {
    setSelectedDocument(document)
    setDocumentWithImage(null)
    setEditingExtractedData(false)
    setViewDialogOpen(true)
    
    // Initialize form with current extracted data
    setExtractedDataForm({
      document_type: document.extracted_data?.document_type || '',
      vendor_name: document.extracted_data?.vendor_name || document.extracted_data?.vendor || '',
      date: document.extracted_data?.date || '',
      invoice_number: document.extracted_data?.invoice_number || '',
      total_amount: document.extracted_data?.total_amount?.toString() || ''
    })
    
    // Fetch full document data with image
    if (company && document.id) {
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/documents/${company.id}/${document.id}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        })
        
        if (response.ok) {
          const result = await response.json()
          setDocumentWithImage(result.document)
          
          // Update form with more complete data if available
          setExtractedDataForm({
            document_type: result.document.extracted_data?.document_type || '',
            vendor_name: result.document.extracted_data?.vendor_name || result.document.extracted_data?.vendor || '',
            date: result.document.extracted_data?.date || '',
            invoice_number: result.document.extracted_data?.invoice_number || '',
            total_amount: result.document.extracted_data?.total_amount?.toString() || ''
          })
        }
      } catch (error) {
        console.error('Error fetching document details:', error)
      }
    }
  }

  const handleSaveExtractedData = async () => {
    if (!selectedDocument || !company) return

    try {
      const updatedData = {
        ...selectedDocument.extracted_data,
        document_type: extractedDataForm.document_type,
        vendor_name: extractedDataForm.vendor_name,
        vendor: extractedDataForm.vendor_name, // Also store as 'vendor' for compatibility
        date: extractedDataForm.date,
        invoice_number: extractedDataForm.invoice_number,
        total_amount: parseFloat(extractedDataForm.total_amount) || 0
      }

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/documents/${company.id}/${selectedDocument.id}/data`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          extracted_data: updatedData
        })
      })

      if (response.ok) {
        const result = await response.json()
        
        // Update the document in the list (mark as reviewed when data is saved)
        setDocuments(prev => prev.map(doc => 
          doc.id === selectedDocument.id 
            ? { ...doc, extracted_data: updatedData, reviewed: true }
            : doc
        ))
        
        // Update the selected document
        setSelectedDocument(prev => prev ? { ...prev, extracted_data: updatedData, reviewed: true } : prev)
        
        // Update the document with image
        if (documentWithImage) {
          setDocumentWithImage(prev => prev ? { ...prev, extracted_data: updatedData, reviewed: true } : prev)
        }
        
        setEditingExtractedData(false)
        toast.success('Document reviewed and data updated successfully!')
      } else {
        throw new Error('Failed to update document data')
      }
    } catch (error) {
      console.error('Error updating extracted data:', error)
      toast.error('Failed to update document data')
    }
  }

  const handleCreateTransaction = async (document: OCRDocument) => {
    if (!company || !document.extracted_data) return

    if (!document.extracted_data.vendor_name && !document.extracted_data.vendor) {
      toast.error('Vendor name is required to create a transaction')
      return
    }
    
    if (!document.extracted_data.total_amount) {
      toast.error('Total amount is required to create a transaction')
      return
    }

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/documents/${company.id}/${document.id}/create-transaction`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        const result = await response.json()
        
        // Update document to mark as processed
        setDocuments(prev => prev.map(doc => 
          doc.id === document.id 
            ? { ...doc, approved: true, created_transaction_id: result.transaction.id }
            : doc
        ))
        
        toast.success(`Transaction created successfully! 
        • Vendor: ${result.vendor.name} (${result.vendor.vendor_number})
        • Debited: ${result.accounts_used.expense_account.name} ($${result.transaction.total_amount})
        • Credited: ${result.accounts_used.payable_account.name} ($${result.transaction.total_amount})`)
      } else {
        const error = await response.json()
        if (error.transaction_id) {
          // Transaction already exists
          setDocuments(prev => prev.map(doc => 
            doc.id === document.id 
              ? { ...doc, approved: true, created_transaction_id: error.transaction_id }
              : doc
          ))
          toast.error('Transaction already exists for this document')
        } else {
          throw new Error(error.error || 'Failed to create transaction')
        }
      }
    } catch (error) {
      console.error('Error creating transaction:', error)
      toast.error(`Failed to create transaction: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  const handleUpload = async () => {
    if (selectedFiles.length === 0 || !company) return

    setUploading(true)
    setCurrentStep(0)

    try {
      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i]
        
        // Convert file to base64
        const base64Data = await fileToBase64(file)
        
        const newDocument: OCRDocument = {
          id: `temp-${Date.now() + i}`,
          filename: file.name,
          file_type: file.type,
          file_size: file.size,
          upload_date: new Date().toISOString(),
          processing_status: 'uploaded',
          ocr_confidence: 0,
          extracted_data: {},
          reviewed: false,
          approved: false
        }

        setDocuments(prev => [newDocument, ...prev])
        setCurrentStep(1)
        setProcessing(true)
        
        // Update to processing status
        setDocuments(prev => prev.map(doc => 
          doc.id === newDocument.id ? { ...doc, processing_status: 'processing' } : doc
        ))

        try {
          // Call the real OCR API
          const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/documents/${company.id}/upload-analyze`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              image_base64: base64Data,
              document_type: 'receipt',
              auto_analyze: true
            })
          })

          if (response.ok) {
            const result = await response.json()
            
            // Map the API response to our document format
            const processedDocument: OCRDocument = {
              ...newDocument,
              id: `doc-${Date.now() + i}`, // Update with a proper ID
              processing_status: 'completed',
              ocr_confidence: result.ocr_result?.confidence || 0.85,
              extracted_data: {
                document_type: result.document_type || 'receipt',
                vendor_name: result.ocr_result?.structured_data?.vendor || '',
                date: result.ocr_result?.structured_data?.date || new Date().toISOString().split('T')[0],
                invoice_number: result.ocr_result?.structured_data?.invoice_number || '',
                total_amount: result.ocr_result?.structured_data?.amount || 0,
                tax_amount: result.ocr_result?.structured_data?.tax_amount || 0,
                line_items: result.ocr_result?.structured_data?.line_items || []
              },
              ai_analysis: result.ai_analysis ? {
                suggested_account_codes: ['6700'], // Default expense account
                confidence_score: result.ai_analysis.suggestion?.confidence || 0.85,
                transaction_type: 'expense',
                journal_entries: [] // Would need to extract from suggestion
              } : undefined,
              reviewed: false,
              approved: false
            }

            setDocuments(prev => prev.map(doc => 
              doc.id === newDocument.id ? processedDocument : doc
            ))
            
            setCurrentStep(2)
          } else {
            throw new Error('OCR processing failed')
          }
        } catch (apiError) {
          console.error('OCR API error:', apiError)
          
          // Fall back to failed status
          setDocuments(prev => prev.map(doc => 
            doc.id === newDocument.id ? { ...doc, processing_status: 'failed' } : doc
          ))
          
          toast.error(`Failed to process ${file.name}`)
        }
      }

      toast.success(`${selectedFiles.length} document(s) processed successfully!`)
      setCurrentStep(3)
      
    } catch (error) {
      console.error('Upload error:', error)
      toast.error('Upload failed')
    } finally {
      setUploading(false)
      setProcessing(false)
      setUploadDialogOpen(false)
      setSelectedFiles([])
      setCurrentStep(0)
    }
  }

  // Helper function to convert file to base64
  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.readAsDataURL(file)
      reader.onload = () => {
        const base64String = reader.result as string
        // Remove the data URL prefix (e.g., "data:image/jpeg;base64,")
        const base64Data = base64String.split(',')[1]
        resolve(base64Data)
      }
      reader.onerror = error => reject(error)
    })
  }

  const handleApproveDocument = async (documentId: string) => {
    if (!company) return
    
    try {
      const document = documents.find(doc => doc.id === documentId)
      if (!document || !document.extracted_data) return

      // Call the analyze-data endpoint to create transaction from extracted data
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/documents/${company.id}/analyze-data`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          extracted_data: {
            vendor: document.extracted_data.vendor_name,
            amount: document.extracted_data.total_amount,
            date: document.extracted_data.date,
            description: `${document.extracted_data.document_type} from ${document.extracted_data.vendor_name}`,
            invoice_number: document.extracted_data.invoice_number,
            tax_amount: document.extracted_data.tax_amount
          }
        })
      })

      if (response.ok) {
        const result = await response.json()
        
        setDocuments(prev => prev.map(doc => 
          doc.id === documentId ? { 
            ...doc, 
            approved: true, 
            reviewed: true,
            created_transaction_id: result.suggestion_id
          } : doc
        ))
        
        toast.success('Document approved and transaction created!')
      } else {
        throw new Error('Failed to create transaction')
      }
    } catch (error) {
      console.error('Approval error:', error)
      toast.error('Failed to approve document')
    }
  }

  const handleRejectDocument = async (documentId: string) => {
    try {
      setDocuments(prev => prev.map(doc => 
        doc.id === documentId ? { ...doc, approved: false, reviewed: true } : doc
      ))
      toast.success('Document rejected')
    } catch (error) {
      toast.error('Failed to reject document')
    }
  }

  const handleEditDocument = (document: OCRDocument) => {
    setSelectedDocument(document)
    setEditData({
      document_type: document.extracted_data.document_type || '',
      vendor_name: document.extracted_data.vendor_name || '',
      date: document.extracted_data.date || '',
      invoice_number: document.extracted_data.invoice_number || '',
      total_amount: document.extracted_data.total_amount || 0,
      tax_amount: document.extracted_data.tax_amount || 0,
      line_items: document.extracted_data.line_items || [],
      due_date: document.extracted_data.due_date || ''
    })
    setEditDialogOpen(true)
  }

  const handleSaveEdit = async () => {
    if (!selectedDocument || !company) return

    try {
      // Update the document locally
      setDocuments(prev => prev.map(doc => 
        doc.id === selectedDocument.id ? {
          ...doc,
          extracted_data: {
            ...doc.extracted_data,
            ...editData
          },
          reviewed: true
        } : doc
      ))
      
      setEditDialogOpen(false)
      setSelectedDocument(null)
      toast.success('Document updated successfully!')
    } catch (error) {
      console.error('Edit error:', error)
      toast.error('Failed to update document')
    }
  }

  const getStatusChip = (status: string, document?: OCRDocument) => {
    // If document has a created transaction, it's fully complete
    if (document?.created_transaction_id) {
      return (
        <Chip 
          label="Complete" 
          color="success"
          size="small"
        />
      )
    }
    
    const statusConfig = {
      uploaded: { color: 'info' as const, label: 'Uploaded' },
      processing: { color: 'warning' as const, label: 'Processing' },
      completed: { color: 'primary' as const, label: 'Processed' },
      failed: { color: 'error' as const, label: 'Failed' }
    }
    
    const config = statusConfig[status as keyof typeof statusConfig] || { color: 'default' as const, label: status }
    return (
      <Chip 
        label={config.label} 
        color={config.color}
        size="small"
      />
    )
  }

  const getFileIcon = (fileType: string) => {
    if (fileType.startsWith('image/')) return <ImageIcon />
    if (fileType === 'application/pdf') return <DocumentIcon />
    return <FileIcon />
  }

  const pendingDocuments = documents.filter(doc => doc.processing_status === 'completed' && !doc.reviewed)
  const reviewedDocuments = documents.filter(doc => doc.reviewed && !doc.approved)
  const processedDocuments = documents.filter(doc => doc.approved)
  const totalConfidence = documents.filter(doc => doc.ocr_confidence > 0).reduce((sum, doc) => sum + doc.ocr_confidence, 0)
  const avgConfidence = totalConfidence / documents.filter(doc => doc.ocr_confidence > 0).length || 0

  if (loading) {
    return (
      <Layout title="OCR Processing">
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
          <LinearProgress sx={{ width: '50%', color: '#00f5ff' }} />
        </Box>
      </Layout>
    )
  }

  return (
    <Layout title="OCR Document Processing">
      <Container maxWidth="xl" sx={{ py: 4 }}>
        {/* Header */}
        <Box display="flex" justifyContent="between" alignItems="center" mb={4}>
          <Box>
            <Typography variant="h4" className="gradient-text" gutterBottom>
              📄 OCR Document Processing
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Upload receipts, invoices, and bills for AI-powered data extraction and transaction creation
            </Typography>
          </Box>
          <Box display="flex" gap={2} alignItems="center">
            <FormControl size="small">
              <InputLabel>OCR Mode</InputLabel>
              <Select
                value={ocrMode}
                onChange={(e) => setOcrMode(e.target.value as 'client' | 'server')}
                sx={{ minWidth: 120 }}
              >
                <MenuItem value="client">Client-side</MenuItem>
                <MenuItem value="server">Server-side</MenuItem>
              </Select>
            </FormControl>
            
            <Button
              variant="outlined"
              component="label"
              startIcon={<CameraIcon />}
            >
              Take Photo
              <input
                type="file"
                hidden
                accept="image/*"
                capture="environment"
                onChange={handleFileSelect}
              />
            </Button>
            <Button
              variant="contained"
              component="label"
              startIcon={<UploadIcon />}
              size="large"
            >
              Upload Documents
              <input
                type="file"
                hidden
                multiple={ocrMode === 'server'}
                accept="image/*,application/pdf"
                onChange={handleFileSelect}
              />
            </Button>
          </Box>
        </Box>

        {/* Summary Cards */}
        <Grid container spacing={3} mb={4}>
          <Grid item xs={12} sm={6} md={3}>
            <Card className="glass-card">
              <CardContent>
                <Typography variant="h5" className="neon-text">
                  {documents.length}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Total Documents
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card className="glass-card">
              <CardContent>
                <Typography variant="h5" sx={{ color: '#ff9800' }}>
                  {pendingDocuments.length}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Pending Review
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card className="glass-card">
              <CardContent>
                <Typography variant="h5" sx={{ color: '#2196f3' }}>
                  {reviewedDocuments.length}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Ready to Process
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card className="glass-card">
              <CardContent>
                <Typography variant="h5" sx={{ color: '#00e676' }}>
                  {processedDocuments.length}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Processed
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card className="glass-card">
              <CardContent>
                <Typography variant="h5" sx={{ color: '#7c4dff' }}>
                  {Math.round(avgConfidence * 100)}%
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Avg OCR Accuracy
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* OCR Processor */}
        {showOCRProcessor && currentFile && (
          <OCRProcessor
            file={currentFile}
            onOCRComplete={handleOCRComplete}
            onError={handleOCRError}
          />
        )}

        {/* OCR Mode Info */}
        <Alert severity="info" sx={{ mb: 3 }}>
          <Typography variant="body2">
            <strong>{ocrMode === 'client' ? 'Client-side' : 'Server-side'} OCR Mode:</strong>{' '}
            {ocrMode === 'client' 
              ? 'Processing happens in your browser for enhanced privacy. Supports single file uploads.'
              : 'Processing happens on our servers with OpenAI Vision API for higher accuracy. Supports batch uploads.'
            }
          </Typography>
        </Alert>

        {/* Status Alerts */}
        {pendingDocuments.length > 0 && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            <Typography variant="body2">
              <strong>{pendingDocuments.length} document(s)</strong> are ready for review. Click "Review" to validate and edit the extracted data.
            </Typography>
          </Alert>
        )}
        
        {reviewedDocuments.length > 0 && (
          <Alert severity="info" sx={{ mb: 3 }}>
            <Typography variant="body2">
              <strong>{reviewedDocuments.length} document(s)</strong> have been reviewed and are ready to create accounting transactions.
            </Typography>
          </Alert>
        )}

        {/* Documents Grid */}
        <Grid container spacing={3}>
          {/* Reviewed Documents Ready to Process */}
          {reviewedDocuments.length > 0 && (
            <Grid item xs={12}>
              <Card className="glass-card">
                <CardContent>
                  <Typography variant="h6" className="gradient-text" gutterBottom>
                    ✅ Ready to Process ({reviewedDocuments.length})
                  </Typography>
                  
                  <Grid container spacing={2}>
                    {reviewedDocuments.map((document) => (
                      <Grid item xs={12} md={6} lg={4} key={document.id}>
                        <Card sx={{ bgcolor: 'rgba(33, 150, 243, 0.1)', border: '1px solid rgba(33, 150, 243, 0.3)' }}>
                          <CardContent>
                            <Box display="flex" justifyContent="between" alignItems="center" mb={2}>
                              <Box display="flex" alignItems="center" gap={1}>
                                {getFileIcon(document.file_type)}
                                <Typography variant="body2" fontWeight="bold">
                                  {document.filename}
                                </Typography>
                              </Box>
                              <Chip 
                                label="Reviewed" 
                                color="primary"
                                size="small"
                              />
                            </Box>
                            
                            <Typography variant="body2" gutterBottom>
                              <strong>Vendor:</strong> {document.extracted_data.vendor_name || document.extracted_data.vendor || 'N/A'}
                            </Typography>
                            
                            <Typography variant="body2" gutterBottom>
                              <strong>Amount:</strong> ${document.extracted_data.total_amount?.toFixed(2) || '0.00'}
                            </Typography>
                            
                            <Typography variant="body2" gutterBottom>
                              <strong>Date:</strong> {document.extracted_data.date || 'N/A'}
                            </Typography>
                            
                            <Box display="flex" gap={1} mt={2}>
                              <Button
                                size="small"
                                startIcon={<ViewIcon />}
                                onClick={() => handleViewDocument(document)}
                              >
                                View
                              </Button>
                              {!document.created_transaction_id ? (
                                <Button
                                  size="small"
                                  variant="contained"
                                  color="success"
                                  startIcon={<AccountIcon />}
                                  onClick={() => handleCreateTransaction(document)}
                                >
                                  Create Transaction
                                </Button>
                              ) : (
                                <Chip
                                  label="Transaction Created"
                                  color="success"
                                  size="small"
                                />
                              )}
                            </Box>
                          </CardContent>
                        </Card>
                      </Grid>
                    ))}
                  </Grid>
                </CardContent>
              </Card>
            </Grid>
          )}

          {/* Pending Documents */}
          {pendingDocuments.length > 0 && (
            <Grid item xs={12}>
              <Card className="glass-card">
                <CardContent>
                  <Typography variant="h6" className="gradient-text" gutterBottom>
                    🔍 Pending Review ({pendingDocuments.length})
                  </Typography>
                  
                  <Grid container spacing={2}>
                    {pendingDocuments.map((document) => (
                      <Grid item xs={12} md={6} lg={4} key={document.id}>
                        <Card sx={{ bgcolor: 'rgba(255, 193, 7, 0.1)', border: '1px solid rgba(255, 193, 7, 0.3)' }}>
                          <CardContent>
                            <Box display="flex" justifyContent="between" alignItems="center" mb={2}>
                              <Box display="flex" alignItems="center" gap={1}>
                                {getFileIcon(document.file_type)}
                                <Typography variant="body2" fontWeight="bold">
                                  {document.filename}
                                </Typography>
                              </Box>
                              {getStatusChip(document.processing_status, document)}
                            </Box>
                            
                            <Typography variant="body2" color="text.secondary" gutterBottom>
                              OCR Confidence: {Math.round(document.ocr_confidence * 100)}%
                            </Typography>
                            
                            {document.extracted_data.vendor_name && (
                              <Typography variant="body2" gutterBottom>
                                <strong>Vendor:</strong> {document.extracted_data.vendor_name}
                              </Typography>
                            )}
                            
                            {document.extracted_data.total_amount && (
                              <Typography variant="body2" gutterBottom>
                                <strong>Amount:</strong> ${document.extracted_data.total_amount.toFixed(2)}
                              </Typography>
                            )}
                            
                            {document.ai_analysis && (
                              <Box mt={2}>
                                <Chip 
                                  icon={<AIIcon />} 
                                  label={`AI: ${Math.round(document.ai_analysis.confidence_score * 100)}% confidence`}
                                  size="small" 
                                  color="primary"
                                  variant="outlined"
                                  sx={{ mb: 1 }}
                                />
                                <Typography variant="caption" color="text.secondary" display="block">
                                  Suggested: {document.ai_analysis.transaction_type}
                                </Typography>
                              </Box>
                            )}
                            
                            <Box display="flex" gap={1} mt={2}>
                              <Button
                                size="small"
                                startIcon={<ViewIcon />}
                                onClick={() => handleViewDocument(document)}
                              >
                                Review
                              </Button>
                              <Button
                                size="small"
                                startIcon={<EditIcon />}
                                onClick={() => handleEditDocument(document)}
                              >
                                Edit
                              </Button>
                              <Button
                                size="small"
                                color="success"
                                startIcon={<CheckIcon />}
                                onClick={() => handleApproveDocument(document.id)}
                              >
                                Approve
                              </Button>
                            </Box>
                          </CardContent>
                        </Card>
                      </Grid>
                    ))}
                  </Grid>
                </CardContent>
              </Card>
            </Grid>
          )}

          {/* All Documents Table */}
          <Grid item xs={12}>
            <Card className="glass-card">
              <CardContent>
                <Typography variant="h6" className="gradient-text" gutterBottom>
                  📋 All Documents ({documents.length})
                </Typography>
                
                <TableContainer component={Paper} sx={{ bgcolor: 'rgba(20, 27, 45, 0.5)' }}>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>Document</TableCell>
                        <TableCell>Upload Date</TableCell>
                        <TableCell>Type</TableCell>
                        <TableCell>Vendor</TableCell>
                        <TableCell align="right">Amount</TableCell>
                        <TableCell align="center">OCR Accuracy</TableCell>
                        <TableCell align="center">Status</TableCell>
                        <TableCell align="center">Review Status</TableCell>
                        <TableCell align="center">Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {documents.map((document) => (
                        <TableRow key={document.id} hover>
                          <TableCell>
                            <Box display="flex" alignItems="center" gap={2}>
                              {getFileIcon(document.file_type)}
                              <Box>
                                <Typography variant="body2" fontWeight="bold">
                                  {document.filename}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {document.file_type} • {(document.file_size / 1024 / 1024).toFixed(1)} MB
                                </Typography>
                              </Box>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">
                              {document.created_at 
                                ? new Date(document.created_at).toLocaleDateString()
                                : document.upload_date 
                                  ? new Date(document.upload_date).toLocaleDateString()
                                  : 'N/A'
                              }
                            </Typography>
                          </TableCell>
                          <TableCell>
                            {document.extracted_data.document_type && (
                              <Chip 
                                label={document.extracted_data.document_type}
                                size="small"
                                variant="outlined"
                              />
                            )}
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">
                              {document.extracted_data.vendor_name || 'N/A'}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            <Typography variant="body2" fontWeight="bold">
                              {document.extracted_data.total_amount 
                                ? `$${document.extracted_data.total_amount.toFixed(2)}`
                                : 'N/A'
                              }
                            </Typography>
                          </TableCell>
                          <TableCell align="center">
                            {document.ocr_confidence > 0 ? (
                              <Box>
                                <Typography variant="body2" fontWeight="bold">
                                  {Math.round(document.ocr_confidence * 100)}%
                                </Typography>
                                <LinearProgress
                                  variant="determinate"
                                  value={document.ocr_confidence * 100}
                                  sx={{
                                    width: 60,
                                    height: 4,
                                    borderRadius: 2,
                                    '& .MuiLinearProgress-bar': {
                                      backgroundColor: document.ocr_confidence > 0.8 ? '#00e676' : '#ff9800'
                                    }
                                  }}
                                />
                              </Box>
                            ) : (
                              <Typography variant="caption" color="text.secondary">
                                Processing...
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell align="center">
                            {getStatusChip(document.processing_status, document)}
                          </TableCell>
                          <TableCell align="center">
                            {document.approved ? (
                              <Chip 
                                label="Processed"
                                color="success"
                                size="small"
                              />
                            ) : document.reviewed ? (
                              <Chip 
                                label="Ready to Process"
                                color="primary"
                                size="small"
                              />
                            ) : (
                              <Chip 
                                label="Pending Review"
                                color="warning"
                                size="small"
                              />
                            )}
                          </TableCell>
                          <TableCell align="center">
                            <IconButton 
                              size="small" 
                              onClick={() => handleViewDocument(document)}
                            >
                              <ViewIcon />
                            </IconButton>
                            {document.processing_status === 'completed' && !document.reviewed && (
                              <IconButton 
                                size="small" 
                                onClick={() => handleEditDocument(document)}
                              >
                                <EditIcon />
                              </IconButton>
                            )}
                            {document.reviewed && !document.approved && !document.created_transaction_id && (
                              <IconButton 
                                size="small" 
                                color="success"
                                onClick={() => handleCreateTransaction(document)}
                                title="Create Transaction"
                              >
                                <AccountIcon />
                              </IconButton>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Upload FAB */}
        <Fab
          color="primary"
          aria-label="upload document"
          component="label"
          sx={{ position: 'fixed', bottom: 16, right: 16 }}
        >
          <UploadIcon />
          <input
            type="file"
            hidden
            multiple
            accept="image/*,application/pdf"
            onChange={handleFileSelect}
          />
        </Fab>

        {/* Upload Progress Dialog */}
        <Dialog 
          open={uploadDialogOpen} 
          onClose={() => !uploading && setUploadDialogOpen(false)}
          maxWidth="md"
          fullWidth
          PaperProps={{
            sx: {
              bgcolor: 'rgba(20, 27, 45, 0.95)',
              backdropFilter: 'blur(20px)',
              border: '1px solid rgba(255,255,255,0.1)'
            }
          }}
        >
          <DialogTitle>
            Document Upload & Processing
          </DialogTitle>
          <DialogContent>
            <Stepper activeStep={currentStep} alternativeLabel sx={{ mb: 3 }}>
              {steps.map((label) => (
                <Step key={label}>
                  <StepLabel>{label}</StepLabel>
                </Step>
              ))}
            </Stepper>

            <Typography variant="h6" gutterBottom>
              Selected Files ({selectedFiles.length})
            </Typography>
            
            <List>
              {selectedFiles.map((file, index) => (
                <ListItem key={index}>
                  <ListItemIcon>
                    {getFileIcon(file.type)}
                  </ListItemIcon>
                  <ListItemText
                    primary={file.name}
                    secondary={`${file.type} • ${(file.size / 1024 / 1024).toFixed(1)} MB`}
                  />
                </ListItem>
              ))}
            </List>

            {uploading && (
              <Box mt={2}>
                <LinearProgress />
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  {processing ? 'Processing with AI...' : 'Uploading files...'}
                </Typography>
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            {!uploading && (
              <Button onClick={() => setUploadDialogOpen(false)}>
                Cancel
              </Button>
            )}
            <Button 
              onClick={handleUpload}
              variant="contained"
              disabled={uploading || selectedFiles.length === 0}
              startIcon={uploading ? <AutoIcon /> : <UploadIcon />}
            >
              {uploading ? 'Processing...' : 'Upload & Process'}
            </Button>
          </DialogActions>
        </Dialog>

        {/* View Document Dialog */}
        <Dialog 
          open={viewDialogOpen} 
          onClose={() => setViewDialogOpen(false)}
          maxWidth="lg"
          fullWidth
          PaperProps={{
            sx: {
              bgcolor: 'rgba(20, 27, 45, 0.95)',
              backdropFilter: 'blur(20px)',
              border: '1px solid rgba(255,255,255,0.1)'
            }
          }}
        >
          {selectedDocument && (
            <>
              <DialogTitle>
                Document Review: {selectedDocument.filename}
              </DialogTitle>
              <DialogContent>
                <Grid container spacing={3}>
                  {/* Document Image */}
                  <Grid item xs={12} md={5}>
                    <Typography variant="h6" gutterBottom>
                      📷 Document Image
                    </Typography>
                    <Card sx={{ mb: 2, bgcolor: 'rgba(255,255,255,0.05)' }}>
                      <CardContent>
                        {documentWithImage?.file_data ? (
                          <Box sx={{ textAlign: 'center' }}>
                            <img 
                              src={`data:${documentWithImage.file_type};base64,${documentWithImage.file_data}`}
                              alt={documentWithImage.filename}
                              style={{ 
                                maxWidth: '100%', 
                                maxHeight: '400px', 
                                objectFit: 'contain',
                                borderRadius: '8px',
                                boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
                              }} 
                            />
                            <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                              {documentWithImage.filename} • {(documentWithImage.file_size / 1024 / 1024).toFixed(1)} MB
                            </Typography>
                          </Box>
                        ) : (
                          <Box sx={{ textAlign: 'center', py: 4 }}>
                            {documentWithImage === null ? (
                              <LinearProgress sx={{ width: '100%', mb: 2 }} />
                            ) : (
                              <ImageIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
                            )}
                            <Typography variant="body2" color="text.secondary">
                              {documentWithImage === null ? 'Loading image...' : 'Image not available'}
                            </Typography>
                            {documentWithImage !== null && (
                              <Typography variant="caption" color="text.secondary">
                                File may be stored externally or corrupted
                              </Typography>
                            )}
                          </Box>
                        )}
                      </CardContent>
                    </Card>
                    
                    {/* OCR Confidence */}
                    <Card sx={{ bgcolor: 'rgba(0, 255, 255, 0.05)' }}>
                      <CardContent>
                        <Typography variant="subtitle2" gutterBottom>
                          OCR Confidence: {Math.round(selectedDocument.ocr_confidence * 100)}%
                        </Typography>
                        <LinearProgress
                          variant="determinate"
                          value={selectedDocument.ocr_confidence * 100}
                          sx={{
                            height: 8,
                            borderRadius: 4,
                            '& .MuiLinearProgress-bar': {
                              backgroundColor: selectedDocument.ocr_confidence > 0.8 ? '#00e676' : '#ff9800'
                            }
                          }}
                        />
                        <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                          {selectedDocument.ocr_confidence > 0.9 ? 'Excellent' : 
                           selectedDocument.ocr_confidence > 0.8 ? 'Good' : 
                           selectedDocument.ocr_confidence > 0.6 ? 'Fair' : 'Poor'} quality
                        </Typography>
                      </CardContent>
                    </Card>
                  </Grid>

                  {/* Extracted Data */}
                  <Grid item xs={12} md={7}>
                    <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                      <Typography variant="h6">
                        📄 Extracted Data
                      </Typography>
                      {!editingExtractedData ? (
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<EditIcon />}
                          onClick={() => setEditingExtractedData(true)}
                        >
                          Edit Data
                        </Button>
                      ) : (
                        <Box display="flex" gap={1}>
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => setEditingExtractedData(false)}
                          >
                            Cancel
                          </Button>
                          <Button
                            size="small"
                            variant="contained"
                            color="primary"
                            startIcon={<CheckIcon />}
                            onClick={handleSaveExtractedData}
                          >
                            Save
                          </Button>
                        </Box>
                      )}
                    </Box>

                    {editingExtractedData ? (
                      <Box sx={{ mb: 2 }}>
                        <Grid container spacing={2}>
                          <Grid item xs={12}>
                            <FormControl fullWidth size="small">
                              <InputLabel>Document Type</InputLabel>
                              <Select
                                value={extractedDataForm.document_type}
                                onChange={(e) => setExtractedDataForm({
                                  ...extractedDataForm,
                                  document_type: e.target.value
                                })}
                              >
                                <MenuItem value="">None</MenuItem>
                                <MenuItem value="receipt">Receipt</MenuItem>
                                <MenuItem value="invoice">Invoice</MenuItem>
                                <MenuItem value="bill">Bill</MenuItem>
                                <MenuItem value="statement">Statement</MenuItem>
                                <MenuItem value="other">Other</MenuItem>
                              </Select>
                            </FormControl>
                          </Grid>
                          <Grid item xs={12}>
                            <TextField
                              fullWidth
                              size="small"
                              label="Vendor Name"
                              value={extractedDataForm.vendor_name}
                              onChange={(e) => setExtractedDataForm({
                                ...extractedDataForm,
                                vendor_name: e.target.value
                              })}
                            />
                          </Grid>
                          <Grid item xs={12}>
                            <TextField
                              fullWidth
                              size="small"
                              label="Date"
                              type="date"
                              value={extractedDataForm.date}
                              onChange={(e) => setExtractedDataForm({
                                ...extractedDataForm,
                                date: e.target.value
                              })}
                              InputLabelProps={{ shrink: true }}
                            />
                          </Grid>
                          <Grid item xs={12}>
                            <TextField
                              fullWidth
                              size="small"
                              label="Invoice Number"
                              value={extractedDataForm.invoice_number}
                              onChange={(e) => setExtractedDataForm({
                                ...extractedDataForm,
                                invoice_number: e.target.value
                              })}
                            />
                          </Grid>
                          <Grid item xs={12}>
                            <TextField
                              fullWidth
                              size="small"
                              label="Total Amount"
                              type="number"
                              value={extractedDataForm.total_amount}
                              onChange={(e) => setExtractedDataForm({
                                ...extractedDataForm,
                                total_amount: e.target.value
                              })}
                              inputProps={{ step: 0.01 }}
                            />
                          </Grid>
                        </Grid>
                      </Box>
                    ) : (
                      <List>
                        <ListItem>
                          <ListItemIcon>
                            <DocumentIcon />
                          </ListItemIcon>
                          <ListItemText
                            primary="Document Type"
                            secondary={selectedDocument.extracted_data.document_type || 'Not detected'}
                          />
                        </ListItem>
                        <ListItem>
                          <ListItemIcon>
                            <AccountIcon />
                          </ListItemIcon>
                          <ListItemText
                            primary="Vendor"
                            secondary={selectedDocument.extracted_data.vendor_name || selectedDocument.extracted_data.vendor || 'Not detected'}
                          />
                        </ListItem>
                        <ListItem>
                          <ListItemIcon>
                            <FileIcon />
                          </ListItemIcon>
                          <ListItemText
                            primary="Date"
                            secondary={selectedDocument.extracted_data.date || 'Not detected'}
                          />
                        </ListItem>
                        <ListItem>
                          <ListItemIcon>
                            <ReceiptIcon />
                          </ListItemIcon>
                          <ListItemText
                            primary="Invoice Number"
                            secondary={selectedDocument.extracted_data.invoice_number || 'Not detected'}
                          />
                        </ListItem>
                        <ListItem>
                          <ListItemIcon>
                            <TextIcon />
                          </ListItemIcon>
                          <ListItemText
                            primary="Total Amount"
                            secondary={selectedDocument.extracted_data.total_amount 
                              ? `$${selectedDocument.extracted_data.total_amount.toFixed(2)}`
                              : 'Not detected'
                            }
                          />
                        </ListItem>
                      </List>
                    )}

                    {/* Raw OCR Text Preview */}
                    {selectedDocument.extracted_data.raw_text && (
                      <Box sx={{ mt: 2 }}>
                        <Typography variant="subtitle2" gutterBottom>
                          Raw OCR Text (Preview):
                        </Typography>
                        <Box sx={{ 
                          bgcolor: 'rgba(255,255,255,0.05)', 
                          p: 2, 
                          borderRadius: 1, 
                          maxHeight: 100, 
                          overflow: 'auto',
                          fontFamily: 'monospace',
                          fontSize: '0.75rem'
                        }}>
                          {selectedDocument.extracted_data.raw_text.substring(0, 300)}
                          {selectedDocument.extracted_data.raw_text.length > 300 && '...'}
                        </Box>
                      </Box>
                    )}
                    
                    {/* AI Analysis */}
                    {selectedDocument.ai_analysis && (
                      <Box sx={{ mt: 3 }}>
                        <Typography variant="h6" gutterBottom>
                          🤖 AI Analysis
                        </Typography>
                        
                        <Alert severity="info" sx={{ mb: 2 }}>
                          <Typography variant="body2">
                            <strong>Confidence:</strong> {Math.round(selectedDocument.ai_analysis.confidence_score * 100)}%
                          </Typography>
                          <Typography variant="body2">
                            <strong>Transaction Type:</strong> {selectedDocument.ai_analysis.transaction_type}
                          </Typography>
                        </Alert>
                        
                        <Typography variant="subtitle1" gutterBottom>
                          Suggested Journal Entries:
                        </Typography>
                        
                        {selectedDocument.ai_analysis.journal_entries?.map((entry, index) => (
                          <Box key={index} sx={{ mb: 1, p: 1, bgcolor: 'rgba(255,255,255,0.05)', borderRadius: 1 }}>
                            <Typography variant="body2">
                              <strong>{entry.account_code} - {entry.account_name}</strong>
                            </Typography>
                            <Typography variant="body2">
                              {entry.debit_amount > 0 
                                ? `Debit: $${entry.debit_amount.toFixed(2)}`
                                : `Credit: $${entry.credit_amount.toFixed(2)}`
                              }
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {entry.description}
                            </Typography>
                          </Box>
                        ))}
                      </Box>
                    )}
                  </Grid>
                </Grid>
              </DialogContent>
              <DialogActions>
                <Button onClick={() => setViewDialogOpen(false)}>
                  Close
                </Button>
                {selectedDocument.processing_status === 'completed' && !selectedDocument.reviewed && (
                  <>
                    <Button 
                      onClick={() => handleEditDocument(selectedDocument)}
                      variant="outlined"
                    >
                      Edit Data
                    </Button>
                    <Button 
                      onClick={() => handleRejectDocument(selectedDocument.id)}
                      color="error"
                    >
                      Reject
                    </Button>
                    <Button 
                      onClick={() => {
                        handleApproveDocument(selectedDocument.id)
                        setViewDialogOpen(false)
                      }}
                      variant="contained"
                      color="success"
                    >
                      Approve & Create Transaction
                    </Button>
                  </>
                )}
              </DialogActions>
            </>
          )}
        </Dialog>

        {/* Edit Document Dialog */}
        <Dialog 
          open={editDialogOpen} 
          onClose={() => setEditDialogOpen(false)}
          maxWidth="md"
          fullWidth
          PaperProps={{
            sx: {
              bgcolor: 'rgba(20, 27, 45, 0.95)',
              backdropFilter: 'blur(20px)',
              border: '1px solid rgba(255,255,255,0.1)'
            }
          }}
        >
          <DialogTitle>
            Edit Document Data
          </DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Document Type</InputLabel>
                  <Select
                    value={editData.document_type}
                    onChange={(e) => setEditData({...editData, document_type: e.target.value})}
                  >
                    <MenuItem value="receipt">Receipt</MenuItem>
                    <MenuItem value="invoice">Invoice</MenuItem>
                    <MenuItem value="bill">Bill</MenuItem>
                    <MenuItem value="bank_statement">Bank Statement</MenuItem>
                    <MenuItem value="other">Other</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Vendor Name"
                  value={editData.vendor_name}
                  onChange={(e) => setEditData({...editData, vendor_name: e.target.value})}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Date"
                  type="date"
                  value={editData.date}
                  onChange={(e) => setEditData({...editData, date: e.target.value})}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Invoice Number"
                  value={editData.invoice_number}
                  onChange={(e) => setEditData({...editData, invoice_number: e.target.value})}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Total Amount"
                  type="number"
                  value={editData.total_amount}
                  onChange={(e) => setEditData({...editData, total_amount: parseFloat(e.target.value) || 0})}
                  inputProps={{ step: 0.01 }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Tax Amount"
                  type="number"
                  value={editData.tax_amount}
                  onChange={(e) => setEditData({...editData, tax_amount: parseFloat(e.target.value) || 0})}
                  inputProps={{ step: 0.01 }}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSaveEdit}
              variant="contained"
            >
              Save Changes
            </Button>
          </DialogActions>
        </Dialog>
      </Container>
    </Layout>
  )
}