import { useState, useEffect } from 'react'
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
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Chip,
  Grid,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  Alert,
  LinearProgress,
  Fab,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  ListItemSecondaryAction,
  Tabs,
  Tab,
  Accordion,
  AccordionSummary,
  AccordionDetails
} from '@mui/material'
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  AccountBalance as PortfolioIcon,
  Assessment as AnalyticsIcon,
  PieChart as AllocationIcon,
  Home as RealEstateIcon,
  DirectionsCar as VehicleIcon,
  Diamond as JewelryIcon,
  CurrencyBitcoin as CryptoIcon,
  ShowChart as StockIcon,
  Savings as CashIcon,
  ExpandMore as ExpandMoreIcon,
  Refresh as RefreshIcon,
  AttachFile as AttachFileIcon,
  CloudUpload as UploadIcon,
  Description as DocumentIcon,
  InsertDriveFile as FileIcon,
  PictureAsPdf as PdfIcon,
  Download as DownloadIcon
} from '@mui/icons-material'
import { toast } from 'react-hot-toast'
import { PieChart, Pie, Cell, ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'
import Tesseract, { createWorker } from 'tesseract.js'

interface Portfolio {
  id: string
  name: string
  description?: string
  portfolio_type: 'personal' | 'business' | 'investment' | 'retirement'
  is_default: boolean
  total_value: number
  total_cost_basis: number
  created_at: string
}

interface Asset {
  id: string
  portfolio_id: string
  name: string
  symbol?: string
  description?: string
  quantity: number
  current_price: number
  current_value: number
  cost_basis: number
  unrealized_gain_loss: number
  asset_type: string
  purchase_date?: string
  location?: string
  condition?: string
  notes?: string
  currency: string
  category_name: string
  category_code: string
  asset_class: string
  created_at: string
}

interface AssetCategory {
  id: string
  name: string
  code: string
  asset_class: string
  description?: string
  metadata?: any
}

interface AssetDocument {
  id: string
  asset_id: string
  document_type: string
  title: string
  description?: string
  file_name: string
  file_path: string
  mime_type: string
  file_size: number
  processing_status: 'pending' | 'processing' | 'completed' | 'failed'
  extracted_data?: any
  ocr_metadata?: any
  ocr_raw_text?: string
  uploaded_by?: string
  created_at: string
  updated_at: string
}

export default function PortfolioPage() {
  const { token, company } = useAuth()
  const [portfolios, setPortfolios] = useState<Portfolio[]>([])
  const [currentPortfolio, setCurrentPortfolio] = useState<Portfolio | null>(null)
  const [assets, setAssets] = useState<Asset[]>([])
  const [categories, setCategories] = useState<AssetCategory[]>([])
  const [performance, setPerformance] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState(0)
  
  // Dialog states
  const [portfolioDialogOpen, setPortfolioDialogOpen] = useState(false)
  const [assetDialogOpen, setAssetDialogOpen] = useState(false)
  const [editingPortfolio, setEditingPortfolio] = useState<Portfolio | null>(null)
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null)
  
  // Form states
  const [portfolioForm, setPortfolioForm] = useState({
    name: '',
    description: '',
    portfolio_type: 'personal' as const,
    is_default: false
  })
  
  const [assetForm, setAssetForm] = useState({
    category_id: '',
    name: '',
    symbol: '',
    description: '',
    quantity: 0,
    current_price: 0,
    cost_basis: 0,
    asset_type: '',
    purchase_date: '',
    location: '',
    condition: '',
    notes: '',
    currency: 'USD'
  })

  // Document management states
  const [documentsDialogOpen, setDocumentsDialogOpen] = useState(false)
  const [selectedAssetForDocs, setSelectedAssetForDocs] = useState<Asset | null>(null)
  const [assetDocuments, setAssetDocuments] = useState<AssetDocument[]>([])
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploadForm, setUploadForm] = useState({
    document_type: 'other',
    title: '',
    description: ''
  })
  const [viewingDocument, setViewingDocument] = useState<AssetDocument | null>(null)
  const [documentViewerOpen, setDocumentViewerOpen] = useState(false)

  useEffect(() => {
    if (token && company?.id) {
      fetchPortfolios()
      fetchAssetCategories()
    }
  }, [token, company?.id])

  useEffect(() => {
    if (currentPortfolio) {
      fetchAssets(currentPortfolio.id)
      fetchPerformance(currentPortfolio.id)
    }
  }, [currentPortfolio])

  const fetchPortfolios = async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/portfolio/${company?.id}/portfolios`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      if (response.ok) {
        const data = await response.json()
        setPortfolios(data.portfolios || [])
        
        // Set default portfolio or first one
        const defaultPortfolio = data.portfolios?.find((p: Portfolio) => p.is_default) || data.portfolios?.[0]
        if (defaultPortfolio) {
          setCurrentPortfolio(defaultPortfolio)
        }
      }
    } catch (error) {
      console.error('Failed to fetch portfolios:', error)
      toast.error('Failed to load portfolios')
    } finally {
      setLoading(false)
    }
  }

  const fetchAssets = async (portfolioId: string) => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/portfolio/${company?.id}/portfolios/${portfolioId}/assets`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      if (response.ok) {
        const data = await response.json()
        setAssets(data.assets || [])
      }
    } catch (error) {
      console.error('Failed to fetch assets:', error)
      toast.error('Failed to load assets')
    }
  }

  const fetchAssetCategories = async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/portfolio/asset-categories`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      if (response.ok) {
        const data = await response.json()
        setCategories(data.categories || [])
      }
    } catch (error) {
      console.error('Failed to fetch categories:', error)
    }
  }

  const fetchPerformance = async (portfolioId: string) => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/portfolio/${company?.id}/portfolios/${portfolioId}/performance`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      if (response.ok) {
        const data = await response.json()
        setPerformance(data.performance)
      }
    } catch (error) {
      console.error('Failed to fetch performance:', error)
    }
  }

  const handleCreatePortfolio = async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/portfolio/${company?.id}/portfolios`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(portfolioForm)
      })

      if (response.ok) {
        const data = await response.json()
        toast.success('Portfolio created successfully!')
        fetchPortfolios()
        setPortfolioDialogOpen(false)
        resetPortfolioForm()
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to create portfolio')
      }
    } catch (error) {
      toast.error('Failed to create portfolio')
    }
  }

  const handleUpdatePortfolio = async () => {
    if (!editingPortfolio) return

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/portfolio/${company?.id}/portfolios/${editingPortfolio.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(portfolioForm)
      })

      if (response.ok) {
        toast.success('Portfolio updated successfully!')
        fetchPortfolios()
        setPortfolioDialogOpen(false)
        resetPortfolioForm()
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to update portfolio')
      }
    } catch (error) {
      toast.error('Failed to update portfolio')
    }
  }

  const handleCreateAsset = async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/portfolio/${company?.id}/portfolios/${currentPortfolio?.id}/assets`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(assetForm)
      })

      if (response.ok) {
        toast.success('Asset added successfully!')
        if (currentPortfolio) {
          fetchAssets(currentPortfolio.id)
          fetchPerformance(currentPortfolio.id)
          fetchPortfolios() // Refresh portfolio totals
        }
        setAssetDialogOpen(false)
        resetAssetForm()
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to add asset')
      }
    } catch (error) {
      toast.error('Failed to add asset')
    }
  }

  const handleUpdateAsset = async () => {
    if (!editingAsset || !currentPortfolio) return

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/portfolio/${company?.id}/portfolios/${currentPortfolio.id}/assets/${editingAsset.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(assetForm)
      })

      if (response.ok) {
        toast.success('Asset updated successfully!')
        fetchAssets(currentPortfolio.id)
        fetchPerformance(currentPortfolio.id)
        fetchPortfolios()
        setAssetDialogOpen(false)
        resetAssetForm()
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to update asset')
      }
    } catch (error) {
      toast.error('Failed to update asset')
    }
  }

  const handleDeleteAsset = async (assetId: string) => {
    if (!currentPortfolio) return
    if (!confirm('Are you sure you want to remove this asset?')) return

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/portfolio/${company?.id}/portfolios/${currentPortfolio.id}/assets/${assetId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      })

      if (response.ok) {
        toast.success('Asset removed successfully!')
        fetchAssets(currentPortfolio.id)
        fetchPerformance(currentPortfolio.id)
        fetchPortfolios()
      } else {
        toast.error('Failed to remove asset')
      }
    } catch (error) {
      toast.error('Failed to remove asset')
    }
  }

  const resetPortfolioForm = () => {
    setPortfolioForm({
      name: '',
      description: '',
      portfolio_type: 'personal',
      is_default: false
    })
    setEditingPortfolio(null)
  }

  const resetAssetForm = () => {
    setAssetForm({
      category_id: '',
      name: '',
      symbol: '',
      description: '',
      quantity: 0,
      current_price: 0,
      cost_basis: 0,
      asset_type: '',
      purchase_date: '',
      location: '',
      condition: '',
      notes: '',
      currency: 'USD'
    })
    setEditingAsset(null)
  }

  const openPortfolioDialog = (portfolio?: Portfolio) => {
    if (portfolio) {
      setEditingPortfolio(portfolio)
      setPortfolioForm({
        name: portfolio.name,
        description: portfolio.description || '',
        portfolio_type: portfolio.portfolio_type,
        is_default: portfolio.is_default
      })
    } else {
      resetPortfolioForm()
    }
    setPortfolioDialogOpen(true)
  }

  const openAssetDialog = (asset?: Asset) => {
    if (asset) {
      setEditingAsset(asset)
      setAssetForm({
        category_id: asset.category_id || '',
        name: asset.name,
        symbol: asset.symbol || '',
        description: asset.description || '',
        quantity: asset.quantity,
        current_price: asset.current_price,
        cost_basis: asset.cost_basis,
        asset_type: asset.asset_type,
        purchase_date: asset.purchase_date || '',
        location: asset.location || '',
        condition: asset.condition || '',
        notes: asset.notes || '',
        currency: asset.currency
      })
    } else {
      resetAssetForm()
    }
    setAssetDialogOpen(true)
  }

  const getAssetIcon = (assetClass: string) => {
    const iconMap: { [key: string]: any } = {
      'financial': <StockIcon />,
      'cryptocurrency': <CryptoIcon />,
      'real_estate': <RealEstateIcon />,
      'physical': <VehicleIcon />,
      'collectible': <JewelryIcon />,
      'commodity': <AnalyticsIcon />,
      'other': <PortfolioIcon />
    }
    return iconMap[assetClass] || <PortfolioIcon />
  }

  const formatCurrency = (amount: number, currency = 'USD') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(amount)
  }

  const formatPercent = (value: number) => {
    return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`
  }

  const getGainLossColor = (value: number) => {
    return value >= 0 ? '#00e676' : '#f44336'
  }

  // Document management functions
  const fetchAssetDocuments = async (assetId: string) => {
    try {
      const response = await fetch(`http://localhost:3001/api/v1/portfolio/assets/${assetId}/documents`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      const data = await response.json()
      if (data.documents) {
        setAssetDocuments(data.documents)
      }
    } catch (error) {
      console.error('Error fetching documents:', error)
      toast.error('Failed to fetch documents')
    }
  }

  const openDocumentsDialog = async (asset: Asset) => {
    setSelectedAssetForDocs(asset)
    setDocumentsDialogOpen(true)
    await fetchAssetDocuments(asset.id)
  }

  const handleUploadDocument = async () => {
    if (!selectedFile || !selectedAssetForDocs) {
      toast.error('Please select a file and asset')
      return
    }

    console.log('Starting document upload for asset:', selectedAssetForDocs.id)
    console.log('File details:', {
      name: selectedFile.name,
      size: selectedFile.size,
      type: selectedFile.type
    })

    const formData = new FormData()
    formData.append('document', selectedFile)
    formData.append('document_type', uploadForm.document_type)
    formData.append('title', uploadForm.title || selectedFile.name)
    formData.append('description', uploadForm.description)

    try {
      console.log('Sending upload request to backend...')
      const response = await fetch(`http://localhost:3001/api/v1/portfolio/assets/${selectedAssetForDocs.id}/documents`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData
      })

      console.log('Upload response status:', response.status)
      const data = await response.json()
      console.log('Upload response data:', data)
      
      if (response.ok) {
        toast.success('Document uploaded successfully')
        await fetchAssetDocuments(selectedAssetForDocs.id)
        setUploadDialogOpen(false)
        resetUploadForm()
        
        // Process OCR if it's an image or PDF
        if (data.document && ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'].includes(selectedFile.type)) {
          await processDocumentOCR(data.document)
        }
      } else {
        toast.error(data.error || 'Failed to upload document')
      }
    } catch (error) {
      console.error('Error uploading document:', error)
      toast.error('Network error: Failed to upload document')
    }
  }

  const processDocumentOCR = async (document: AssetDocument) => {
    try {
      // Only process OCR for images and PDFs
      if (!['image/jpeg', 'image/png', 'image/gif', 'application/pdf'].includes(document.mime_type)) {
        return
      }

      // Update document status to processing
      await fetch(`http://localhost:3001/api/v1/portfolio/documents/${document.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ processing_status: 'processing' })
      })

      // Refresh the documents list to show processing status
      if (selectedAssetForDocs) {
        await fetchAssetDocuments(selectedAssetForDocs.id)
      }

      // Create Tesseract worker with proper initialization
      const worker = await createWorker('eng')

      try {
        // Fetch the actual file for OCR processing
        const fileResponse = await fetch(`http://localhost:3001/uploads/asset-documents/${document.file_name}`)
        
        if (!fileResponse.ok) {
          throw new Error('Failed to fetch file for OCR processing')
        }

        const fileBlob = await fileResponse.blob()
        
        // Perform OCR
        const { data: { text, confidence } } = await worker.recognize(fileBlob)

        // Extract structured data based on document type and content
        const extractedData = extractStructuredData(text, document.document_type)

        // Send OCR results to backend
        const response = await fetch(`http://localhost:3001/api/v1/portfolio/documents/${document.id}/process-ocr`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            raw_text: text,
            extracted_data: extractedData,
            metadata: {
              confidence: confidence,
              language: 'eng',
              processing_date: new Date().toISOString()
            }
          })
        })

        if (response.ok) {
          toast.success('OCR processing completed')
        } else {
          throw new Error('Failed to save OCR results')
        }

      } finally {
        await worker.terminate()
      }

      // Refresh the documents list to show results
      if (selectedAssetForDocs) {
        await fetchAssetDocuments(selectedAssetForDocs.id)
      }

    } catch (error) {
      console.error('Error processing OCR:', error)
      toast.error('Failed to process OCR')
      
      // Update document status to failed
      try {
        await fetch(`http://localhost:3001/api/v1/portfolio/documents/${document.id}`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ processing_status: 'failed' })
        })
        
        if (selectedAssetForDocs) {
          await fetchAssetDocuments(selectedAssetForDocs.id)
        }
      } catch (updateError) {
        console.error('Error updating document status:', updateError)
      }
    }
  }

  const handleDeleteDocument = async (documentId: string) => {
    try {
      const response = await fetch(`http://localhost:3001/api/v1/portfolio/documents/${documentId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        }
      })

      if (response.ok) {
        toast.success('Document deleted successfully')
        if (selectedAssetForDocs) {
          await fetchAssetDocuments(selectedAssetForDocs.id)
        }
      } else {
        toast.error('Failed to delete document')
      }
    } catch (error) {
      console.error('Error deleting document:', error)
      toast.error('Failed to delete document')
    }
  }

  const resetUploadForm = () => {
    setSelectedFile(null)
    setUploadForm({
      document_type: 'other',
      title: '',
      description: ''
    })
  }

  const getFileIcon = (mimeType: string) => {
    if (mimeType.includes('pdf')) return <PdfIcon />
    if (mimeType.includes('image')) return <FileIcon />
    return <DocumentIcon />
  }

  const getDocumentTypeLabel = (type: string) => {
    const labels: { [key: string]: string } = {
      'purchase_receipt': 'Purchase Receipt',
      'insurance': 'Insurance',
      'appraisal': 'Appraisal',
      'warranty': 'Warranty',
      'manual': 'Manual',
      'deed': 'Deed',
      'title': 'Title',
      'report': 'Report',
      'file': 'File',
      'award': 'Award',
      'other': 'Other'
    }
    return labels[type] || type
  }

  const handleViewDocument = (document: AssetDocument) => {
    setViewingDocument(document)
    setDocumentViewerOpen(true)
  }

  const handleDownloadDocument = (document: AssetDocument) => {
    const downloadUrl = `http://localhost:3001/uploads/asset-documents/${document.file_name}`
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = document.title || document.file_name
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const extractStructuredData = (text: string, documentType: string) => {
    const data: any = { raw_text: text }

    try {
      switch (documentType) {
        case 'purchase_receipt':
          // Extract purchase receipt data
          const amountMatch = text.match(/(?:total|amount|price)[:\s]*[$]?(\d+\.?\d*)/i)
          const dateMatch = text.match(/(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4})/i)
          const vendorMatch = text.match(/(?:from|store|vendor|merchant)[:\s]*([^\n]{1,50})/i)

          if (amountMatch) data.amount = parseFloat(amountMatch[1])
          if (dateMatch) data.purchase_date = dateMatch[1]
          if (vendorMatch) data.vendor = vendorMatch[1].trim()
          break

        case 'appraisal':
          // Extract appraisal data
          const appraisalValueMatch = text.match(/(?:value|worth|appraised)[:\s]*[$]?(\d+\.?\d*)/i)
          const appraisalDateMatch = text.match(/(?:dated|date)[:\s]*(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4})/i)
          const appraiserMatch = text.match(/(?:appraiser|by)[:\s]*([^\n]{1,50})/i)

          if (appraisalValueMatch) data.appraised_value = parseFloat(appraisalValueMatch[1])
          if (appraisalDateMatch) data.appraisal_date = appraisalDateMatch[1]
          if (appraiserMatch) data.appraiser = appraiserMatch[1].trim()
          break

        case 'insurance':
          // Extract insurance data
          const policyMatch = text.match(/(?:policy)[:\s#]*([^\n\s]{5,20})/i)
          const premiumMatch = text.match(/(?:premium|amount)[:\s]*[$]?(\d+\.?\d*)/i)
          const expiryMatch = text.match(/(?:expires?|expir(?:y|ation))[:\s]*(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4})/i)

          if (policyMatch) data.policy_number = policyMatch[1]
          if (premiumMatch) data.premium = parseFloat(premiumMatch[1])
          if (expiryMatch) data.expiry_date = expiryMatch[1]
          break

        case 'warranty':
          // Extract warranty data
          const warrantyNumberMatch = text.match(/(?:warranty|serial)[:\s#]*([^\n\s]{5,20})/i)
          const warrantyExpiryMatch = text.match(/(?:expires?|valid until)[:\s]*(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4})/i)
          
          if (warrantyNumberMatch) data.warranty_number = warrantyNumberMatch[1]
          if (warrantyExpiryMatch) data.warranty_expiry = warrantyExpiryMatch[1]
          break

        case 'deed':
          // Extract deed data
          const propertyAddressMatch = text.match(/(?:property|address|located)[:\s]*([^\n]{10,100})/i)
          const grantorMatch = text.match(/(?:grantor|seller)[:\s]*([^\n]{5,50})/i)
          const granteeMatch = text.match(/(?:grantee|buyer|purchaser)[:\s]*([^\n]{5,50})/i)
          const recordingMatch = text.match(/(?:recorded|book|page)[:\s#]*([^\n]{5,20})/i)
          
          if (propertyAddressMatch) data.property_address = propertyAddressMatch[1].trim()
          if (grantorMatch) data.grantor = grantorMatch[1].trim()
          if (granteeMatch) data.grantee = granteeMatch[1].trim()
          if (recordingMatch) data.recording_info = recordingMatch[1].trim()
          break

        case 'title':
          // Extract title data
          const titleNumberMatch = text.match(/(?:title|policy)[:\s#]*([^\n\s]{5,20})/i)
          const ownerMatch = text.match(/(?:owner|insured)[:\s]*([^\n]{5,50})/i)
          const effectiveDateMatch = text.match(/(?:effective|issue)[:\s]*(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4})/i)
          
          if (titleNumberMatch) data.title_number = titleNumberMatch[1]
          if (ownerMatch) data.owner = ownerMatch[1].trim()
          if (effectiveDateMatch) data.effective_date = effectiveDateMatch[1]
          break

        case 'report':
          // Extract report data
          const reportTypeMatch = text.match(/(?:report type|subject)[:\s]*([^\n]{5,50})/i)
          const reportDateMatch = text.match(/(?:report date|dated)[:\s]*(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4})/i)
          const preparedByMatch = text.match(/(?:prepared by|author)[:\s]*([^\n]{5,50})/i)
          
          if (reportTypeMatch) data.report_type = reportTypeMatch[1].trim()
          if (reportDateMatch) data.report_date = reportDateMatch[1]
          if (preparedByMatch) data.prepared_by = preparedByMatch[1].trim()
          break

        case 'award':
          // Extract award data
          const awardTitleMatch = text.match(/(?:award|title|achievement)[:\s]*([^\n]{5,100})/i)
          const awardDateMatch = text.match(/(?:awarded|dated|given)[:\s]*(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4})/i)
          const organizationMatch = text.match(/(?:from|by|organization)[:\s]*([^\n]{5,50})/i)
          
          if (awardTitleMatch) data.award_title = awardTitleMatch[1].trim()
          if (awardDateMatch) data.award_date = awardDateMatch[1]
          if (organizationMatch) data.organization = organizationMatch[1].trim()
          break

        case 'file':
          // For generic files, extract common document identifiers
          const documentIdMatch = text.match(/(?:document|file|id)[:\s#]*([^\n\s]{3,20})/i)
          const subjectMatch = text.match(/(?:subject|re)[:\s]*([^\n]{5,100})/i)
          
          if (documentIdMatch) data.document_id = documentIdMatch[1]
          if (subjectMatch) data.subject = subjectMatch[1].trim()
          break

        default:
          // For other types, just extract common fields
          const generalAmountMatch = text.match(/[$](\d+\.?\d*)/i)
          const generalDateMatch = text.match(/(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4})/i)
          
          if (generalAmountMatch) data.amount = parseFloat(generalAmountMatch[1])
          if (generalDateMatch) data.date = generalDateMatch[1]
      }

      // Extract serial numbers and model numbers
      const serialMatch = text.match(/(?:serial|s\/n|sn)[:\s#]*([^\n\s]{3,20})/i)
      const modelMatch = text.match(/(?:model|m\/n|mn)[:\s#]*([^\n\s]{3,20})/i)
      
      if (serialMatch) data.serial_number = serialMatch[1]
      if (modelMatch) data.model_number = modelMatch[1]

    } catch (error) {
      console.warn('Error extracting structured data:', error)
    }

    return data
  }

  // Chart colors for asset allocation
  const COLORS = ['#00e676', '#2196f3', '#ff9800', '#9c27b0', '#f44336', '#607d8b', '#795548', '#4caf50']

  const TabPanel = ({ children, value, index }: { children: React.ReactNode, value: number, index: number }) => (
    <div hidden={value !== index}>
      {value === index && children}
    </div>
  )

  if (loading) {
    return (
      <Layout title="Portfolio">
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
          <LinearProgress sx={{ width: '50%', color: '#00f5ff' }} />
        </Box>
      </Layout>
    )
  }

  return (
    <Layout title="Portfolio Management">
      <Container maxWidth="xl" sx={{ py: 4 }}>
        {/* Header */}
        <Box display="flex" justifyContent="between" alignItems="center" mb={4}>
          <Box>
            <Typography variant="h4" className="gradient-text" gutterBottom>
              📊 Portfolio Management
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Track and manage your financial and physical assets
            </Typography>
          </Box>
          <Box display="flex" gap={2}>
            <Button
              variant="outlined"
              startIcon={<AddIcon />}
              onClick={() => openPortfolioDialog()}
            >
              New Portfolio
            </Button>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => openAssetDialog()}
              disabled={!currentPortfolio}
              size="large"
            >
              Add Asset
            </Button>
          </Box>
        </Box>

        {/* Portfolio Selector */}
        {portfolios.length > 0 && (
          <Card className="glass-card" sx={{ mb: 3 }}>
            <CardContent>
              <Grid container spacing={3} alignItems="center">
                <Grid item xs={12} md={4}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Active Portfolio</InputLabel>
                    <Select
                      value={currentPortfolio?.id || ''}
                      onChange={(e) => {
                        const portfolio = portfolios.find(p => p.id === e.target.value)
                        setCurrentPortfolio(portfolio || null)
                      }}
                    >
                      {portfolios.map(portfolio => (
                        <MenuItem key={portfolio.id} value={portfolio.id}>
                          <Box display="flex" alignItems="center" gap={1}>
                            <PortfolioIcon />
                            {portfolio.name}
                            {portfolio.is_default && (
                              <Chip label="Default" size="small" color="primary" />
                            )}
                          </Box>
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                {currentPortfolio && (
                  <Grid item xs={12} md={8}>
                    <Grid container spacing={2}>
                      <Grid item xs={6} sm={3}>
                        <Typography variant="body2" color="text.secondary">Total Value</Typography>
                        <Typography variant="h6" className="neon-text">
                          {formatCurrency(currentPortfolio.total_value)}
                        </Typography>
                      </Grid>
                      <Grid item xs={6} sm={3}>
                        <Typography variant="body2" color="text.secondary">Cost Basis</Typography>
                        <Typography variant="h6">
                          {formatCurrency(currentPortfolio.total_cost_basis)}
                        </Typography>
                      </Grid>
                      <Grid item xs={6} sm={3}>
                        <Typography variant="body2" color="text.secondary">Gain/Loss</Typography>
                        <Typography 
                          variant="h6" 
                          sx={{ color: getGainLossColor(currentPortfolio.total_value - currentPortfolio.total_cost_basis) }}
                        >
                          {formatCurrency(currentPortfolio.total_value - currentPortfolio.total_cost_basis)}
                        </Typography>
                      </Grid>
                      <Grid item xs={6} sm={3}>
                        <Typography variant="body2" color="text.secondary">Assets</Typography>
                        <Typography variant="h6">
                          {assets.length}
                        </Typography>
                      </Grid>
                    </Grid>
                  </Grid>
                )}
              </Grid>
            </CardContent>
          </Card>
        )}

        {currentPortfolio ? (
          <Box>
            {/* Tabs */}
            <Card className="glass-card">
              <Tabs 
                value={activeTab} 
                onChange={(_, newValue) => setActiveTab(newValue)}
                sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}
              >
                <Tab 
                  label="Assets" 
                  icon={<PortfolioIcon />} 
                  iconPosition="start"
                />
                <Tab 
                  label="Analytics" 
                  icon={<AnalyticsIcon />} 
                  iconPosition="start"
                />
                <Tab 
                  label="Allocation" 
                  icon={<AllocationIcon />} 
                  iconPosition="start"
                />
              </Tabs>

              <CardContent>
                {/* Assets Tab */}
                <TabPanel value={activeTab} index={0}>
                  {assets.length === 0 ? (
                    <Alert severity="info" sx={{ my: 2 }}>
                      No assets in this portfolio yet. Add your first asset to get started!
                    </Alert>
                  ) : (
                    <TableContainer component={Paper} sx={{ bgcolor: 'rgba(20, 27, 45, 0.5)' }}>
                      <Table>
                        <TableHead>
                          <TableRow>
                            <TableCell>Asset</TableCell>
                            <TableCell>Category</TableCell>
                            <TableCell align="right">Quantity</TableCell>
                            <TableCell align="right">Price</TableCell>
                            <TableCell align="right">Value</TableCell>
                            <TableCell align="right">Cost Basis</TableCell>
                            <TableCell align="right">Gain/Loss</TableCell>
                            <TableCell align="center">Actions</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {assets.map((asset) => (
                            <TableRow key={asset.id} hover>
                              <TableCell>
                                <Box display="flex" alignItems="center" gap={2}>
                                  {getAssetIcon(asset.asset_class)}
                                  <Box>
                                    <Typography variant="body2" fontWeight="bold">
                                      {asset.name}
                                    </Typography>
                                    {asset.symbol && (
                                      <Typography variant="caption" color="text.secondary">
                                        {asset.symbol}
                                      </Typography>
                                    )}
                                    {asset.location && (
                                      <Typography variant="caption" color="text.secondary" display="block">
                                        📍 {asset.location}
                                      </Typography>
                                    )}
                                  </Box>
                                </Box>
                              </TableCell>
                              <TableCell>
                                <Chip 
                                  label={asset.category_name}
                                  size="small"
                                  variant="outlined"
                                />
                              </TableCell>
                              <TableCell align="right">
                                <Typography variant="body2">
                                  {asset.quantity.toLocaleString()}
                                </Typography>
                              </TableCell>
                              <TableCell align="right">
                                <Typography variant="body2">
                                  {formatCurrency(asset.current_price, asset.currency)}
                                </Typography>
                              </TableCell>
                              <TableCell align="right">
                                <Typography variant="body2" fontWeight="bold">
                                  {formatCurrency(asset.current_value, asset.currency)}
                                </Typography>
                              </TableCell>
                              <TableCell align="right">
                                <Typography variant="body2">
                                  {formatCurrency(asset.cost_basis, asset.currency)}
                                </Typography>
                              </TableCell>
                              <TableCell align="right">
                                <Typography 
                                  variant="body2" 
                                  fontWeight="bold"
                                  sx={{ color: getGainLossColor(asset.unrealized_gain_loss) }}
                                >
                                  {asset.unrealized_gain_loss >= 0 ? '+' : ''}{formatCurrency(asset.unrealized_gain_loss, asset.currency)}
                                </Typography>
                              </TableCell>
                              <TableCell align="center">
                                <IconButton 
                                  size="small" 
                                  onClick={() => openAssetDialog(asset)}
                                  title="Edit Asset"
                                >
                                  <EditIcon />
                                </IconButton>
                                <IconButton 
                                  size="small" 
                                  onClick={() => openDocumentsDialog(asset)}
                                  title="View Documents"
                                >
                                  <AttachFileIcon />
                                </IconButton>
                                <IconButton 
                                  size="small" 
                                  onClick={() => handleDeleteAsset(asset.id)}
                                  color="error"
                                  title="Delete Asset"
                                >
                                  <DeleteIcon />
                                </IconButton>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </TabPanel>

                {/* Analytics Tab */}
                <TabPanel value={activeTab} index={1}>
                  {performance && (
                    <Grid container spacing={3}>
                      <Grid item xs={12} md={6}>
                        <Card sx={{ bgcolor: 'rgba(0, 245, 255, 0.05)' }}>
                          <CardContent>
                            <Typography variant="h6" gutterBottom>
                              📈 Performance Summary
                            </Typography>
                            <Grid container spacing={2}>
                              <Grid item xs={6}>
                                <Typography variant="body2" color="text.secondary">Total Value</Typography>
                                <Typography variant="h5" className="neon-text">
                                  {formatCurrency(performance.totalValue)}
                                </Typography>
                              </Grid>
                              <Grid item xs={6}>
                                <Typography variant="body2" color="text.secondary">Total Gain/Loss</Typography>
                                <Typography 
                                  variant="h5" 
                                  sx={{ color: getGainLossColor(performance.totalGainLoss) }}
                                >
                                  {performance.totalGainLoss >= 0 ? '+' : ''}{formatCurrency(performance.totalGainLoss)}
                                </Typography>
                              </Grid>
                              <Grid item xs={6}>
                                <Typography variant="body2" color="text.secondary">Cost Basis</Typography>
                                <Typography variant="body1">
                                  {formatCurrency(performance.totalCostBasis)}
                                </Typography>
                              </Grid>
                              <Grid item xs={6}>
                                <Typography variant="body2" color="text.secondary">Return %</Typography>
                                <Typography 
                                  variant="body1"
                                  sx={{ color: getGainLossColor(performance.totalGainLossPercent) }}
                                >
                                  {formatPercent(performance.totalGainLossPercent)}
                                </Typography>
                              </Grid>
                            </Grid>
                          </CardContent>
                        </Card>
                      </Grid>
                      <Grid item xs={12} md={6}>
                        <Card sx={{ bgcolor: 'rgba(255, 152, 0, 0.05)' }}>
                          <CardContent>
                            <Typography variant="h6" gutterBottom>
                              🎯 Portfolio Metrics
                            </Typography>
                            <Grid container spacing={2}>
                              <Grid item xs={6}>
                                <Typography variant="body2" color="text.secondary">Total Assets</Typography>
                                <Typography variant="h5">
                                  {performance.assetCount}
                                </Typography>
                              </Grid>
                              <Grid item xs={6}>
                                <Typography variant="body2" color="text.secondary">Asset Classes</Typography>
                                <Typography variant="h5">
                                  {performance.assetAllocation?.length || 0}
                                </Typography>
                              </Grid>
                            </Grid>
                          </CardContent>
                        </Card>
                      </Grid>
                    </Grid>
                  )}
                </TabPanel>

                {/* Allocation Tab */}
                <TabPanel value={activeTab} index={2}>
                  {performance?.assetAllocation && performance.assetAllocation.length > 0 ? (
                    <Grid container spacing={3}>
                      <Grid item xs={12} md={6}>
                        <Card sx={{ bgcolor: 'rgba(156, 39, 176, 0.05)' }}>
                          <CardContent>
                            <Typography variant="h6" gutterBottom>
                              🥧 Asset Allocation by Category
                            </Typography>
                            <Box sx={{ position: 'relative' }}>
                              <ResponsiveContainer width="100%" height={300}>
                                <PieChart>
                                  <Pie
                                    data={performance.assetAllocation}
                                    cx="50%"
                                    cy="50%"
                                    labelLine={false}
                                    label={({ name, percentage }) => percentage > 5 ? `${name}: ${percentage.toFixed(1)}%` : ''}
                                    outerRadius={100}
                                    innerRadius={40}
                                    fill="#8884d8"
                                    dataKey="total_value"
                                    animationBegin={0}
                                    animationDuration={800}
                                  >
                                    {performance.assetAllocation.map((entry: any, index: number) => (
                                      <Cell 
                                        key={`cell-${index}`} 
                                        fill={COLORS[index % COLORS.length]}
                                        style={{ cursor: 'pointer' }}
                                      />
                                    ))}
                                  </Pie>
                                  <Tooltip 
                                    formatter={(value: any, name, props) => [
                                      formatCurrency(parseFloat(value)),
                                      'Value'
                                    ]}
                                    labelFormatter={(label) => `${label}`}
                                  />
                                </PieChart>
                              </ResponsiveContainer>
                              {/* Center total value */}
                              <Box 
                                sx={{ 
                                  position: 'absolute',
                                  top: '50%',
                                  left: '50%',
                                  transform: 'translate(-50%, -50%)',
                                  textAlign: 'center',
                                  pointerEvents: 'none'
                                }}
                              >
                                <Typography variant="caption" color="text.secondary">
                                  Total Value
                                </Typography>
                                <Typography variant="h6" className="neon-text">
                                  {formatCurrency(performance.totalValue)}
                                </Typography>
                              </Box>
                            </Box>
                          </CardContent>
                        </Card>
                      </Grid>
                      <Grid item xs={12} md={6}>
                        <Card sx={{ bgcolor: 'rgba(33, 150, 243, 0.05)' }}>
                          <CardContent>
                            <Typography variant="h6" gutterBottom>
                              📊 Allocation Breakdown
                            </Typography>
                            <List>
                              {performance.assetAllocation.map((allocation: any, index: number) => (
                                <ListItem 
                                  key={allocation.asset_class}
                                  sx={{ 
                                    border: '1px solid rgba(255,255,255,0.1)',
                                    borderRadius: 2,
                                    mb: 1,
                                    bgcolor: 'rgba(255,255,255,0.02)'
                                  }}
                                >
                                  <ListItemIcon>
                                    <Box display="flex" alignItems="center" gap={1}>
                                      <Box 
                                        sx={{ 
                                          width: 20, 
                                          height: 20, 
                                          backgroundColor: COLORS[index % COLORS.length],
                                          borderRadius: '50%',
                                          boxShadow: '0 0 10px rgba(255,255,255,0.3)'
                                        }} 
                                      />
                                      {getAssetIcon(allocation.asset_class)}
                                    </Box>
                                  </ListItemIcon>
                                  <ListItemText
                                    primary={
                                      <Typography variant="body1" fontWeight="bold">
                                        {allocation.name}
                                      </Typography>
                                    }
                                    secondary={
                                      <Box>
                                        <Typography variant="body2" color="text.secondary">
                                          {allocation.asset_count} asset{allocation.asset_count !== 1 ? 's' : ''} • {allocation.percentage.toFixed(1)}%
                                        </Typography>
                                        <Box display="flex" alignItems="center" gap={1} mt={1}>
                                          <Box 
                                            sx={{ 
                                              width: '100px', 
                                              height: '6px', 
                                              bgcolor: 'rgba(255,255,255,0.1)', 
                                              borderRadius: 3,
                                              overflow: 'hidden'
                                            }}
                                          >
                                            <Box 
                                              sx={{ 
                                                width: `${allocation.percentage}%`, 
                                                height: '100%', 
                                                bgcolor: COLORS[index % COLORS.length],
                                                borderRadius: 3
                                              }}
                                            />
                                          </Box>
                                          <Typography variant="caption" color="text.secondary">
                                            {allocation.percentage.toFixed(1)}%
                                          </Typography>
                                        </Box>
                                      </Box>
                                    }
                                  />
                                  <ListItemSecondaryAction>
                                    <Typography variant="body1" fontWeight="bold" className="neon-text">
                                      {formatCurrency(parseFloat(allocation.total_value))}
                                    </Typography>
                                  </ListItemSecondaryAction>
                                </ListItem>
                              ))}
                            </List>
                          </CardContent>
                        </Card>
                      </Grid>
                      
                      {/* Additional allocation insights */}
                      <Grid item xs={12}>
                        <Card sx={{ bgcolor: 'rgba(255, 193, 7, 0.05)' }}>
                          <CardContent>
                            <Typography variant="h6" gutterBottom>
                              🎯 Allocation Insights
                            </Typography>
                            <Grid container spacing={2}>
                              <Grid item xs={12} sm={6} md={3}>
                                <Box textAlign="center" p={2}>
                                  <Typography variant="body2" color="text.secondary">
                                    Largest Holding
                                  </Typography>
                                  <Typography variant="h6">
                                    {performance.assetAllocation.reduce((max: any, current: any) => 
                                      parseFloat(current.total_value) > parseFloat(max.total_value) ? current : max
                                    ).name}
                                  </Typography>
                                  <Typography variant="body2" className="neon-text">
                                    {performance.assetAllocation.reduce((max: any, current: any) => 
                                      parseFloat(current.total_value) > parseFloat(max.total_value) ? current : max
                                    ).percentage.toFixed(1)}%
                                  </Typography>
                                </Box>
                              </Grid>
                              <Grid item xs={12} sm={6} md={3}>
                                <Box textAlign="center" p={2}>
                                  <Typography variant="body2" color="text.secondary">
                                    Diversification
                                  </Typography>
                                  <Typography variant="h6">
                                    {performance.assetAllocation.length} Classes
                                  </Typography>
                                  <Typography variant="body2" color="text.secondary">
                                    {performance.assetAllocation.length >= 5 ? 'Well Diversified' : 'Consider More Diversity'}
                                  </Typography>
                                </Box>
                              </Grid>
                              <Grid item xs={12} sm={6} md={3}>
                                <Box textAlign="center" p={2}>
                                  <Typography variant="body2" color="text.secondary">
                                    Total Assets
                                  </Typography>
                                  <Typography variant="h6">
                                    {performance.assetCount}
                                  </Typography>
                                  <Typography variant="body2" color="text.secondary">
                                    Individual Holdings
                                  </Typography>
                                </Box>
                              </Grid>
                              <Grid item xs={12} sm={6} md={3}>
                                <Box textAlign="center" p={2}>
                                  <Typography variant="body2" color="text.secondary">
                                    Avg per Asset
                                  </Typography>
                                  <Typography variant="h6">
                                    {formatCurrency(performance.totalValue / performance.assetCount)}
                                  </Typography>
                                  <Typography variant="body2" color="text.secondary">
                                    Average Value
                                  </Typography>
                                </Box>
                              </Grid>
                            </Grid>
                          </CardContent>
                        </Card>
                      </Grid>
                    </Grid>
                  ) : (
                    <Card sx={{ textAlign: 'center', py: 6 }}>
                      <CardContent>
                        <AllocationIcon sx={{ fontSize: 80, color: 'text.secondary', mb: 2 }} />
                        <Typography variant="h5" gutterBottom>
                          No Allocation Data
                        </Typography>
                        <Typography variant="body1" color="text.secondary" paragraph>
                          Add assets to your portfolio to see allocation charts and insights
                        </Typography>
                        <Button
                          variant="contained"
                          startIcon={<AddIcon />}
                          onClick={() => openAssetDialog()}
                          size="large"
                        >
                          Add First Asset
                        </Button>
                      </CardContent>
                    </Card>
                  )}
                </TabPanel>
              </CardContent>
            </Card>
          </Box>
        ) : (
          <Card className="glass-card">
            <CardContent sx={{ textAlign: 'center', py: 6 }}>
              <PortfolioIcon sx={{ fontSize: 80, color: 'text.secondary', mb: 2 }} />
              <Typography variant="h5" gutterBottom>
                No Portfolio Selected
              </Typography>
              <Typography variant="body1" color="text.secondary" paragraph>
                Create your first portfolio to start tracking your assets and investments
              </Typography>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => openPortfolioDialog()}
                size="large"
              >
                Create Portfolio
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Floating Action Buttons */}
        {currentPortfolio && (
          <>
            <Fab
              color="primary"
              aria-label="add asset"
              onClick={() => openAssetDialog()}
              sx={{ position: 'fixed', bottom: 80, right: 16 }}
            >
              <AddIcon />
            </Fab>
            
            <Fab
              color="secondary"
              aria-label="refresh"
              onClick={() => {
                if (currentPortfolio) {
                  fetchAssets(currentPortfolio.id)
                  fetchPerformance(currentPortfolio.id)
                  fetchPortfolios()
                }
              }}
              sx={{ position: 'fixed', bottom: 16, right: 16 }}
            >
              <RefreshIcon />
            </Fab>
          </>
        )}

        {/* Portfolio Dialog */}
        <Dialog 
          open={portfolioDialogOpen} 
          onClose={() => setPortfolioDialogOpen(false)}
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
            {editingPortfolio ? 'Edit Portfolio' : 'Create New Portfolio'}
          </DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Portfolio Name"
                  value={portfolioForm.name}
                  onChange={(e) => setPortfolioForm({...portfolioForm, name: e.target.value})}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Portfolio Type</InputLabel>
                  <Select
                    value={portfolioForm.portfolio_type}
                    onChange={(e) => setPortfolioForm({...portfolioForm, portfolio_type: e.target.value as any})}
                  >
                    <MenuItem value="personal">Personal</MenuItem>
                    <MenuItem value="business">Business</MenuItem>
                    <MenuItem value="investment">Investment</MenuItem>
                    <MenuItem value="retirement">Retirement</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Description"
                  multiline
                  rows={3}
                  value={portfolioForm.description}
                  onChange={(e) => setPortfolioForm({...portfolioForm, description: e.target.value})}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setPortfolioDialogOpen(false)}>Cancel</Button>
            <Button 
              onClick={editingPortfolio ? handleUpdatePortfolio : handleCreatePortfolio}
              variant="contained"
              disabled={!portfolioForm.name}
            >
              {editingPortfolio ? 'Update' : 'Create'} Portfolio
            </Button>
          </DialogActions>
        </Dialog>

        {/* Asset Dialog */}
        <Dialog 
          open={assetDialogOpen} 
          onClose={() => setAssetDialogOpen(false)}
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
          <DialogTitle>
            {editingAsset ? 'Edit Asset' : 'Add New Asset'}
          </DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Asset Category</InputLabel>
                  <Select
                    value={assetForm.category_id}
                    onChange={(e) => {
                      const category = categories.find(c => c.id === e.target.value)
                      setAssetForm({
                        ...assetForm, 
                        category_id: e.target.value,
                        asset_type: category?.code.toLowerCase() || ''
                      })
                    }}
                  >
                    {categories.map(category => (
                      <MenuItem key={category.id} value={category.id}>
                        <Box display="flex" alignItems="center" gap={1}>
                          {getAssetIcon(category.asset_class)}
                          {category.name}
                        </Box>
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Asset Name"
                  value={assetForm.name}
                  onChange={(e) => setAssetForm({...assetForm, name: e.target.value})}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Symbol/Ticker (Optional)"
                  value={assetForm.symbol}
                  onChange={(e) => setAssetForm({...assetForm, symbol: e.target.value})}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Currency"
                  value={assetForm.currency}
                  onChange={(e) => setAssetForm({...assetForm, currency: e.target.value})}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  label="Quantity"
                  type="number"
                  value={assetForm.quantity}
                  onChange={(e) => setAssetForm({...assetForm, quantity: parseFloat(e.target.value) || 0})}
                  inputProps={{ step: 0.00000001 }}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  label="Current Price"
                  type="number"
                  value={assetForm.current_price}
                  onChange={(e) => setAssetForm({...assetForm, current_price: parseFloat(e.target.value) || 0})}
                  inputProps={{ step: 0.01 }}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  label="Cost Basis"
                  type="number"
                  value={assetForm.cost_basis}
                  onChange={(e) => setAssetForm({...assetForm, cost_basis: parseFloat(e.target.value) || 0})}
                  inputProps={{ step: 0.01 }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Purchase Date (Optional)"
                  type="date"
                  value={assetForm.purchase_date}
                  onChange={(e) => setAssetForm({...assetForm, purchase_date: e.target.value})}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Location (Optional)"
                  value={assetForm.location}
                  onChange={(e) => setAssetForm({...assetForm, location: e.target.value})}
                  placeholder="e.g., Bank name, Storage location"
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Description"
                  multiline
                  rows={2}
                  value={assetForm.description}
                  onChange={(e) => setAssetForm({...assetForm, description: e.target.value})}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Notes"
                  multiline
                  rows={2}
                  value={assetForm.notes}
                  onChange={(e) => setAssetForm({...assetForm, notes: e.target.value})}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setAssetDialogOpen(false)}>Cancel</Button>
            <Button 
              onClick={editingAsset ? handleUpdateAsset : handleCreateAsset}
              variant="contained"
              disabled={!assetForm.name || !assetForm.category_id}
            >
              {editingAsset ? 'Update' : 'Add'} Asset
            </Button>
          </DialogActions>
        </Dialog>

        {/* Documents Dialog */}
        <Dialog
          open={documentsDialogOpen}
          onClose={() => setDocumentsDialogOpen(false)}
          maxWidth="lg"
          fullWidth
          PaperProps={{
            sx: {
              bgcolor: 'rgba(20, 27, 45, 0.95)',
              backdropFilter: 'blur(20px)',
              border: '1px solid rgba(255,255,255,0.1)',
              minHeight: '500px'
            }
          }}
        >
          <DialogTitle>
            <Box display="flex" justifyContent="space-between" alignItems="center">
              <Typography variant="h6">
                Documents for {selectedAssetForDocs?.name}
              </Typography>
              <Button
                startIcon={<UploadIcon />}
                variant="contained"
                onClick={() => setUploadDialogOpen(true)}
              >
                Upload Document
              </Button>
            </Box>
          </DialogTitle>
          <DialogContent>
            {assetDocuments.length === 0 ? (
              <Box 
                display="flex" 
                flexDirection="column" 
                alignItems="center" 
                justifyContent="center" 
                minHeight="300px"
                textAlign="center"
              >
                <DocumentIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
                <Typography variant="h6" color="text.secondary" gutterBottom>
                  No Documents Found
                </Typography>
                <Typography variant="body2" color="text.secondary" mb={3}>
                  Upload documents like receipts, appraisals, or warranties for this asset
                </Typography>
                <Button
                  startIcon={<UploadIcon />}
                  variant="contained"
                  onClick={() => setUploadDialogOpen(true)}
                >
                  Upload First Document
                </Button>
              </Box>
            ) : (
              <Grid container spacing={2}>
                {assetDocuments.map((doc) => (
                  <Grid item xs={12} md={6} key={doc.id}>
                    <Card sx={{ bgcolor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}>
                      <CardContent>
                        <Box display="flex" alignItems="center" mb={2}>
                          {getFileIcon(doc.mime_type)}
                          <Box ml={2} flex={1}>
                            <Typography variant="subtitle1" gutterBottom>
                              {doc.title}
                            </Typography>
                            <Chip 
                              label={getDocumentTypeLabel(doc.document_type)}
                              size="small"
                              color="primary"
                              variant="outlined"
                            />
                          </Box>
                          <Box display="flex" gap={1}>
                            <IconButton
                              size="small"
                              color="primary"
                              onClick={() => handleViewDocument(doc)}
                              title="View Document"
                            >
                              <ViewIcon />
                            </IconButton>
                            <IconButton
                              size="small"
                              color="secondary"
                              onClick={() => handleDownloadDocument(doc)}
                              title="Download Document"
                            >
                              <DownloadIcon />
                            </IconButton>
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => handleDeleteDocument(doc.id)}
                              title="Delete Document"
                            >
                              <DeleteIcon />
                            </IconButton>
                          </Box>
                        </Box>
                        
                        {doc.description && (
                          <Typography variant="body2" color="text.secondary" mb={1}>
                            {doc.description}
                          </Typography>
                        )}
                        
                        <Typography variant="caption" color="text.secondary">
                          File: {doc.file_name} ({(doc.file_size / 1024).toFixed(1)} KB)
                        </Typography>
                        
                        {doc.processing_status !== 'pending' && (doc.extracted_data || doc.ocr_raw_text) && (
                          <>
                            {doc.extracted_data && Object.keys(doc.extracted_data).filter(key => key !== 'raw_text').length > 0 && (
                              <Box mt={2} p={2} sx={{ bgcolor: 'rgba(0, 230, 118, 0.1)', borderRadius: 1, border: '1px solid rgba(0, 230, 118, 0.2)' }}>
                                <Typography variant="subtitle2" gutterBottom>Extracted Information</Typography>
                                <Grid container spacing={1}>
                                  {Object.entries(doc.extracted_data).map(([key, value]) => {
                                    if (key === 'raw_text' || !value) return null
                                    return (
                                      <Grid item xs={12} sm={6} key={key}>
                                        <Typography variant="caption" color="text.secondary" display="block">
                                          {key.replace(/_/g, ' ').toUpperCase()}
                                        </Typography>
                                        <Typography variant="body2">
                                          {typeof value === 'number' && key.includes('amount') || key.includes('value') || key.includes('premium') 
                                            ? formatCurrency(value) 
                                            : String(value)
                                          }
                                        </Typography>
                                      </Grid>
                                    )
                                  })}
                                </Grid>
                              </Box>
                            )}
                            
                            {doc.ocr_raw_text && (
                              <Accordion sx={{ mt: 2, bgcolor: 'rgba(255,255,255,0.03)' }}>
                                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                                  <Typography variant="body2">Full OCR Text</Typography>
                                </AccordionSummary>
                                <AccordionDetails>
                                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                                    {doc.ocr_raw_text}
                                  </Typography>
                                </AccordionDetails>
                              </Accordion>
                            )}
                          </>
                        )}
                        
                        {doc.processing_status === 'processing' && (
                          <Box mt={2}>
                            <Typography variant="caption" color="text.secondary">
                              Processing OCR...
                            </Typography>
                            <LinearProgress />
                          </Box>
                        )}
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDocumentsDialogOpen(false)}>Close</Button>
          </DialogActions>
        </Dialog>

        {/* Upload Document Dialog */}
        <Dialog
          open={uploadDialogOpen}
          onClose={() => { setUploadDialogOpen(false); resetUploadForm(); }}
          maxWidth="sm"
          fullWidth
          PaperProps={{
            sx: {
              bgcolor: 'rgba(20, 27, 45, 0.95)',
              backdropFilter: 'blur(20px)',
              border: '1px solid rgba(255,255,255,0.1)'
            }
          }}
        >
          <DialogTitle>Upload Document</DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12}>
                <Box
                  border="2px dashed rgba(255,255,255,0.3)"
                  borderRadius={2}
                  p={3}
                  textAlign="center"
                  sx={{
                    cursor: 'pointer',
                    '&:hover': {
                      borderColor: 'rgba(255,255,255,0.5)',
                      bgcolor: 'rgba(255,255,255,0.02)'
                    }
                  }}
                  onClick={() => document.getElementById('file-upload')?.click()}
                >
                  <input
                    id="file-upload"
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) {
                        setSelectedFile(file)
                        if (!uploadForm.title) {
                          setUploadForm({ ...uploadForm, title: file.name })
                        }
                      }
                    }}
                    style={{ display: 'none' }}
                  />
                  {selectedFile ? (
                    <Box>
                      <FileIcon sx={{ fontSize: 48, color: 'primary.main', mb: 1 }} />
                      <Typography variant="h6">{selectedFile.name}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {(selectedFile.size / 1024).toFixed(1)} KB
                      </Typography>
                    </Box>
                  ) : (
                    <Box>
                      <UploadIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
                      <Typography variant="h6">Choose File</Typography>
                      <Typography variant="body2" color="text.secondary">
                        Click to upload images (JPG, PNG) or PDF files
                      </Typography>
                    </Box>
                  )}
                </Box>
              </Grid>
              
              <Grid item xs={12}>
                <FormControl fullWidth>
                  <InputLabel>Document Type</InputLabel>
                  <Select
                    value={uploadForm.document_type}
                    onChange={(e) => setUploadForm({ ...uploadForm, document_type: e.target.value })}
                  >
                    <MenuItem value="purchase_receipt">Purchase Receipt</MenuItem>
                    <MenuItem value="insurance">Insurance Document</MenuItem>
                    <MenuItem value="appraisal">Appraisal Report</MenuItem>
                    <MenuItem value="warranty">Warranty Information</MenuItem>
                    <MenuItem value="manual">User Manual</MenuItem>
                    <MenuItem value="deed">Deed</MenuItem>
                    <MenuItem value="title">Title</MenuItem>
                    <MenuItem value="report">Report</MenuItem>
                    <MenuItem value="file">File</MenuItem>
                    <MenuItem value="award">Award</MenuItem>
                    <MenuItem value="other">Other</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Title"
                  value={uploadForm.title}
                  onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
                />
              </Grid>
              
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Description (Optional)"
                  multiline
                  rows={3}
                  value={uploadForm.description}
                  onChange={(e) => setUploadForm({ ...uploadForm, description: e.target.value })}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => { setUploadDialogOpen(false); resetUploadForm(); }}>
              Cancel
            </Button>
            <Button
              onClick={handleUploadDocument}
              variant="contained"
              disabled={!selectedFile}
            >
              Upload Document
            </Button>
          </DialogActions>
        </Dialog>

        {/* Document Viewer Dialog */}
        <Dialog
          open={documentViewerOpen}
          onClose={() => setDocumentViewerOpen(false)}
          maxWidth="lg"
          fullWidth
          PaperProps={{
            sx: {
              bgcolor: 'rgba(20, 27, 45, 0.95)',
              backdropFilter: 'blur(20px)',
              border: '1px solid rgba(255,255,255,0.1)',
              maxHeight: '90vh'
            }
          }}
        >
          <DialogTitle>
            <Box display="flex" justifyContent="space-between" alignItems="center">
              <Typography variant="h6">
                {viewingDocument?.title}
              </Typography>
              <Box display="flex" gap={1}>
                <IconButton
                  color="secondary"
                  onClick={() => viewingDocument && handleDownloadDocument(viewingDocument)}
                  title="Download"
                >
                  <DownloadIcon />
                </IconButton>
                <IconButton onClick={() => setDocumentViewerOpen(false)}>
                  <DeleteIcon />
                </IconButton>
              </Box>
            </Box>
          </DialogTitle>
          <DialogContent>
            {viewingDocument && (
              <Box>
                {/* Document metadata */}
                <Box mb={3} p={2} sx={{ bgcolor: 'rgba(255,255,255,0.05)', borderRadius: 1 }}>
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                      <Typography variant="caption" color="text.secondary">Document Type</Typography>
                      <Typography variant="body2">{getDocumentTypeLabel(viewingDocument.document_type)}</Typography>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Typography variant="caption" color="text.secondary">File Size</Typography>
                      <Typography variant="body2">{(viewingDocument.file_size / 1024).toFixed(1)} KB</Typography>
                    </Grid>
                    <Grid item xs={12}>
                      <Typography variant="caption" color="text.secondary">Description</Typography>
                      <Typography variant="body2">{viewingDocument.description || 'No description'}</Typography>
                    </Grid>
                  </Grid>
                </Box>

                {/* Document preview */}
                <Box textAlign="center" mb={3}>
                  {viewingDocument.mime_type.includes('image') ? (
                    <img
                      src={`http://localhost:3001/uploads/asset-documents/${viewingDocument.file_name}`}
                      alt={viewingDocument.title}
                      style={{ 
                        maxWidth: '100%', 
                        maxHeight: '500px', 
                        objectFit: 'contain',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: '8px'
                      }}
                    />
                  ) : viewingDocument.mime_type.includes('pdf') ? (
                    <Box p={4} sx={{ bgcolor: 'rgba(255,255,255,0.05)', borderRadius: 1 }}>
                      <PdfIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
                      <Typography variant="h6" gutterBottom>PDF Document</Typography>
                      <Typography variant="body2" color="text.secondary" mb={2}>
                        PDF preview is not available. Click download to view the full document.
                      </Typography>
                      <Button
                        variant="contained"
                        startIcon={<DownloadIcon />}
                        onClick={() => handleDownloadDocument(viewingDocument)}
                      >
                        Download PDF
                      </Button>
                    </Box>
                  ) : (
                    <Box p={4} sx={{ bgcolor: 'rgba(255,255,255,0.05)', borderRadius: 1 }}>
                      <FileIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
                      <Typography variant="h6" gutterBottom>File Preview Not Available</Typography>
                      <Typography variant="body2" color="text.secondary" mb={2}>
                        This file type cannot be previewed. Click download to view the file.
                      </Typography>
                      <Button
                        variant="contained"
                        startIcon={<DownloadIcon />}
                        onClick={() => handleDownloadDocument(viewingDocument)}
                      >
                        Download File
                      </Button>
                    </Box>
                  )}
                </Box>

                {/* OCR extracted data */}
                {viewingDocument.extracted_data && Object.keys(viewingDocument.extracted_data).filter(key => key !== 'raw_text').length > 0 && (
                  <Accordion sx={{ mb: 2, bgcolor: 'rgba(0, 230, 118, 0.1)' }}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                      <Typography variant="subtitle1">Extracted Information</Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                      <Grid container spacing={2}>
                        {Object.entries(viewingDocument.extracted_data).map(([key, value]) => {
                          if (key === 'raw_text' || !value) return null
                          return (
                            <Grid item xs={12} sm={6} key={key}>
                              <Typography variant="caption" color="text.secondary" display="block">
                                {key.replace(/_/g, ' ').toUpperCase()}
                              </Typography>
                              <Typography variant="body2">
                                {typeof value === 'number' && (key.includes('amount') || key.includes('value') || key.includes('premium'))
                                  ? formatCurrency(value) 
                                  : String(value)
                                }
                              </Typography>
                            </Grid>
                          )
                        })}
                      </Grid>
                    </AccordionDetails>
                  </Accordion>
                )}

                {/* OCR raw text */}
                {viewingDocument.ocr_raw_text && (
                  <Accordion sx={{ bgcolor: 'rgba(255,255,255,0.03)' }}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                      <Typography variant="subtitle1">Full OCR Text</Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', fontFamily: 'monospace' }}>
                        {viewingDocument.ocr_raw_text}
                      </Typography>
                    </AccordionDetails>
                  </Accordion>
                )}
              </Box>
            )}
          </DialogContent>
        </Dialog>

      </Container>
    </Layout>
  )
}