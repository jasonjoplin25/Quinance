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
  Tabs,
  Tab,
  Alert,
  LinearProgress,
  Fab,
  Divider,
  Autocomplete,
  Avatar,
  Stepper,
  Step,
  StepLabel
} from '@mui/material'
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
  Receipt as InvoiceIcon,
  Description as BillIcon,
  Send as SendIcon,
  Payment as PaymentIcon,
  Download as DownloadIcon,
  Print as PrintIcon,
  Email as EmailIcon,
  CheckCircle as PaidIcon,
  CheckCircle,
  Schedule as PendingIcon,
  Warning as OverdueIcon,
  SmartToy as AIIcon,
  AttachFile as AttachIcon
} from '@mui/icons-material'
import { toast } from 'react-hot-toast'

// Add print styles for professional invoice
if (typeof document !== 'undefined' && !document.getElementById('invoice-print-styles')) {
  const style = document.createElement('style');
  style.id = 'invoice-print-styles';
  style.textContent = `
    @media print {
      @page {
        size: A4;
        margin: 15mm;
      }
      
      body * {
        visibility: hidden;
      }
      
      .print-invoice, .print-invoice * {
        visibility: visible !important;
        color: #000 !important;
        background: transparent !important;
      }
      
      .print-invoice {
        position: absolute;
        left: 0;
        top: 0;
        width: 100%;
        font-size: 11px !important;
        line-height: 1.3 !important;
      }
      
      .MuiDialog-paper {
        box-shadow: none !important;
        background: white !important;
      }
      
      .MuiDialogTitle-root,
      .MuiDialogActions-root {
        display: none !important;
      }
      
      .print-invoice h3 {
        font-size: 22px !important;
        margin-bottom: 6px !important;
      }
      
      .print-invoice h4 {
        font-size: 18px !important;
        margin: 8px 0 !important;
      }
      
      .print-invoice h6 {
        font-size: 13px !important;
        margin: 4px 0 !important;
      }
      
      .print-invoice .MuiTableCell-root {
        border: 1px solid #000 !important;
        padding: 3px 6px !important;
        font-size: 10px !important;
      }
      
      .print-invoice .MuiBox-root {
        margin: 8px 0 !important;
      }
    }
  `;
  document.head.appendChild(style);
}

interface InvoiceItem {
  id: string
  description: string
  quantity: number
  rate: number
  amount: number
  account_code?: string
  unit_price?: number
  total?: number
}

interface Invoice {
  id: string
  type?: 'invoice' | 'bill'
  number?: string
  invoice_number?: string
  bill_number?: string
  contact_id?: string
  customer_id?: string
  vendor_id?: string
  contact_name?: string
  customer_name?: string
  vendor_name?: string
  contact_email?: string
  customer_email?: string
  vendor_email?: string
  issue_date?: string
  invoice_date?: string
  bill_date?: string
  due_date: string
  subtotal: number
  tax_amount: number
  discount_amount?: number
  total_amount: number
  amount_paid: number
  amount_due: number
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled' | 'pending' | 'approved' | 'void'
  items?: InvoiceItem[]
  line_items?: InvoiceItem[]
  notes?: string
  description?: string
  terms?: string
  reference_number?: string
  created_at: string
  ai_generated?: boolean
}

export default function InvoicesPage() {
  const { token, company } = useAuth()
  const [companyDetails, setCompanyDetails] = useState<any>(null)

  // Helper function to safely format numbers
  const formatCurrency = (value: any): string => {
    const num = typeof value === 'string' ? parseFloat(value) : value
    return (num || 0).toFixed(2)
  }
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [bills, setBills] = useState<Invoice[]>([])
  const [contacts, setContacts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState(0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [viewDialogOpen, setViewDialogOpen] = useState(false)
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null)
  const [viewingInvoice, setViewingInvoice] = useState<Invoice | null>(null)
  const [currentStep, setCurrentStep] = useState(0)
  
  const [formData, setFormData] = useState({
    type: 'invoice' as 'invoice' | 'bill',
    contact_id: '',
    issue_date: new Date().toISOString().split('T')[0],
    due_date: '',
    notes: '',
    terms: 'Payment due within 30 days',
    tax_rate: 8.5,
    discount_amount: 0,
    items: [
      { id: '1', description: '', quantity: 1, rate: 0, amount: 0 }
    ] as InvoiceItem[]
  })

  const [filter, setFilter] = useState({
    search: '',
    status: 'all',
    dateFrom: '',
    dateTo: ''
  })

  const steps = ['Basic Info', 'Line Items', 'Review & Send']

  useEffect(() => {
    if (token && company) {
      fetchInvoices()
      fetchBills()
      fetchContacts()
      fetchCompanyDetails()
    }
  }, [token, company])

  const fetchCompanyDetails = async () => {
    if (!token) return
    
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/auth/profile`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      if (response.ok) {
        const data = await response.json()
        if (data.companies && data.companies.length > 0) {
          setCompanyDetails(data.companies[0])
        }
      }
    } catch (error) {
      console.error('Error fetching company details:', error)
    }
  }

  const fetchInvoices = async () => {
    if (!token || !company) {
      setLoading(false)
      return
    }
    
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/${company.id}/invoices`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      if (response.ok) {
        const data = await response.json()
        setInvoices(data.invoices || [])
      } else {
        // Start with empty invoices for new users
        setInvoices([])
      }
    } catch (error) {
      toast.error('Failed to load invoices')
    }
  }

  const fetchBills = async () => {
    if (!token || !company) return
    
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/${company.id}/bills`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      if (response.ok) {
        const data = await response.json()
        // Add type field to distinguish bills from invoices
        const billsWithType = (data.bills || []).map((bill: any) => ({
          ...bill,
          type: 'bill' as const,
          // Map bill fields to invoice interface
          number: bill.bill_number,
          contact_id: bill.vendor_id,
          contact_name: bill.vendor_name,
          contact_email: bill.vendor_email,
          issue_date: bill.bill_date,
          notes: bill.description
        }))
        setBills(billsWithType)
      } else {
        setBills([])
      }
    } catch (error) {
      toast.error('Failed to load bills')
    } finally {
      setLoading(false)
    }
  }

  const fetchContacts = async () => {
    if (!token || !company) return
    
    try {
      // Fetch both customers and vendors
      const [customersResponse, vendorsResponse] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/${company.id}/customers`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/${company.id}/vendors`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ])
      
      const customers = customersResponse.ok ? (await customersResponse.json()).customers || [] : []
      const vendors = vendorsResponse.ok ? (await vendorsResponse.json()).vendors || [] : []
      
      const allContacts = [
        ...customers.map((c: any) => ({ ...c, type: 'customer' })),
        ...vendors.map((v: any) => ({ ...v, type: 'vendor' }))
      ]
      
      setContacts(allContacts)
    } catch (error) {
      console.error('Failed to fetch contacts:', error)
    }
  }

  const handleOpenDialog = (invoice?: Invoice) => {
    if (invoice) {
      setEditingInvoice(invoice)
      setFormData({
        type: 'invoice',
        contact_id: invoice.customer_id || invoice.contact_id || '',
        issue_date: (invoice.invoice_date || invoice.issue_date || '').split('T')[0],
        due_date: (invoice.due_date || '').split('T')[0],
        notes: invoice.description || invoice.notes || '',
        terms: invoice.terms || 'Payment due within 30 days',
        tax_rate: invoice.subtotal > 0 ? (invoice.tax_amount / invoice.subtotal) * 100 : 8.5,
        discount_amount: invoice.discount_amount || 0,
        items: invoice.items?.length ? [...invoice.items] : [{ id: '1', description: '', quantity: 1, rate: 0, amount: 0 }]
      })
    } else {
      setEditingInvoice(null)
      setFormData({
        type: activeTab === 0 ? 'invoice' : 'bill',
        contact_id: '',
        issue_date: new Date().toISOString().split('T')[0],
        due_date: '',
        notes: '',
        terms: 'Payment due within 30 days',
        tax_rate: 8.5,
        discount_amount: 0,
        items: [{ id: '1', description: '', quantity: 1, rate: 0, amount: 0 }]
      })
    }
    setCurrentStep(0)
    setDialogOpen(true)
  }

  const handleCloseDialog = () => {
    setDialogOpen(false)
    setEditingInvoice(null)
    setCurrentStep(0)
  }

  const handleNextStep = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1)
    }
  }

  const handlePrevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1)
    }
  }

  const addItem = () => {
    const newItem: InvoiceItem = {
      id: String(Date.now()),
      description: '',
      quantity: 1,
      rate: 0,
      amount: 0
    }
    setFormData({
      ...formData,
      items: [...formData.items, newItem]
    })
  }

  const removeItem = (index: number) => {
    if (formData.items.length > 1) {
      const newItems = formData.items.filter((_, i) => i !== index)
      setFormData({ ...formData, items: newItems })
    }
  }

  const updateItem = (index: number, field: string, value: any) => {
    const newItems = [...formData.items]
    newItems[index] = { ...newItems[index], [field]: value }
    
    // Recalculate amount when quantity or rate changes
    if (field === 'quantity' || field === 'rate') {
      newItems[index].amount = newItems[index].quantity * newItems[index].rate
    }
    
    setFormData({ ...formData, items: newItems })
  }

  const calculateTotals = () => {
    const subtotal = formData.items.reduce((sum, item) => sum + item.amount, 0)
    const taxAmount = (subtotal * formData.tax_rate) / 100
    const total = subtotal + taxAmount - formData.discount_amount
    
    return { subtotal, taxAmount, total }
  }

  const handleSaveInvoice = async () => {
    if (!token || !company) return
    
    try {
      const { subtotal, taxAmount, total } = calculateTotals()
      
      const isInvoice = formData.type === 'invoice'
      
      const requestData = isInvoice ? {
        customer_id: formData.contact_id,
        invoice_date: formData.issue_date,
        due_date: formData.due_date,
        description: formData.notes,
        terms: formData.terms,
        tax_rate: Number(formData.tax_rate) || 0,
        discount_amount: Number(formData.discount_amount) || 0,
        line_items: formData.items.map(item => ({
          description: item.description,
          quantity: Number(item.quantity) || 1,
          unit_price: Number(item.rate) || 0
        })),
        create_transaction: !editingInvoice // Only create transaction for new invoices
      } : {
        vendor_id: formData.contact_id,
        bill_date: formData.issue_date,
        due_date: formData.due_date,
        description: formData.notes,
        tax_rate: Number(formData.tax_rate) || 0,
        discount_amount: Number(formData.discount_amount) || 0,
        line_items: formData.items.map(item => ({
          description: item.description,
          quantity: Number(item.quantity) || 1,
          unit_price: Number(item.rate) || 0
        })),
        create_transaction: !editingInvoice // Only create transaction for new bills
      }
      
      const endpoint = isInvoice ? 'invoices' : 'bills'
      const url = editingInvoice 
        ? `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/${company.id}/${endpoint}/${editingInvoice.id}`
        : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/${company.id}/${endpoint}`
      
      const response = await fetch(url, {
        method: editingInvoice ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(requestData)
      })
      
      const data = await response.json()
      
      if (response.ok) {
        const itemType = isInvoice ? 'Invoice' : 'Bill'
        toast.success(editingInvoice ? `${itemType} updated!` : `${itemType} created!`)
        if (isInvoice) {
          fetchInvoices()
        } else {
          fetchBills()
        }
        handleCloseDialog()
      } else {
        console.error('Invoice/Bill save error:', data)
        if (data.errors && Array.isArray(data.errors)) {
          // Show validation errors
          const errorMessages = data.errors.map((err: any) => `${err.path}: ${err.msg}`).join(', ')
          toast.error(`Validation errors: ${errorMessages}`)
        } else {
          toast.error(data.error || `Failed to save ${isInvoice ? 'invoice' : 'bill'}`)
        }
      }
    } catch (error) {
      console.error('Invoice/Bill save exception:', error)
      toast.error(`Failed to save ${formData.type === 'invoice' ? 'invoice' : 'bill'}`)
    }
  }

  const handleSendInvoice = async (invoice: Invoice) => {
    if (!token || !company) return
    
    try {
      const isInvoice = invoice.type !== 'bill'
      const endpoint = isInvoice ? 'invoices' : 'bills'
      
      if (isInvoice) {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/${company.id}/${endpoint}/${invoice.id}/send`,
          {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
          }
        )
        
        const data = await response.json()
        
        if (response.ok) {
          toast.success(data.email_sent ? 'Invoice sent via email!' : 'Invoice marked as sent')
          fetchInvoices()
        } else {
          toast.error(data.error || 'Failed to send invoice')
        }
      } else {
        // For bills, we submit for approval instead of sending
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/${company.id}/${endpoint}/${invoice.id}`,
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ status: 'pending' })
          }
        )
        
        const data = await response.json()
        
        if (response.ok) {
          toast.success('Bill submitted for approval')
          fetchBills()
        } else {
          toast.error(data.error || 'Failed to submit bill')
        }
      }
    } catch (error) {
      toast.error('Failed to process request')
    }
  }

  const handleMarkPaid = async (invoice: Invoice) => {
    if (!token || !company) return
    
    try {
      const isInvoice = invoice.type !== 'bill'
      const endpoint = isInvoice ? 'invoices' : 'bills'
      
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/${company.id}/${endpoint}/${invoice.id}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            status: 'paid',
            amount_paid: invoice.total_amount,
            amount_due: 0
          })
        }
      )
      
      const data = await response.json()
      
      if (response.ok) {
        toast.success('Marked as paid!')
        if (isInvoice) {
          fetchInvoices()
        } else {
          fetchBills()
        }
      } else {
        toast.error(data.error || `Failed to update ${isInvoice ? 'invoice' : 'bill'}`)
      }
    } catch (error) {
      toast.error(`Failed to update ${invoice.type === 'bill' ? 'bill' : 'invoice'}`)
    }
  }

  const handlePrintInvoice = () => {
    window.print()
  }

  const handleDownloadPDF = async (invoice: Invoice) => {
    try {
      // In a real implementation, you would call a backend PDF generation endpoint
      // For now, we'll create a simple text representation
      const content = `
INVOICE: ${invoice.invoice_number || invoice.number}

Bill To: ${invoice.customer_name || invoice.contact_name}
Email: ${invoice.customer_email || invoice.contact_email || 'N/A'}

Issue Date: ${new Date(invoice.invoice_date || invoice.issue_date || new Date()).toLocaleDateString()}
Due Date: ${new Date(invoice.due_date || new Date()).toLocaleDateString()}

Items:
${(invoice.items || []).map(item => 
  `- ${item.description}: ${item.quantity} × $${formatCurrency(item.rate || item.unit_price || 0)} = $${formatCurrency(item.amount || item.total || 0)}`
).join('\n')}

Subtotal: $${formatCurrency(invoice.subtotal)}
Tax: $${formatCurrency(invoice.tax_amount)}
Total: $${formatCurrency(invoice.total_amount)}
Amount Due: $${formatCurrency(invoice.amount_due)}

Terms: ${invoice.terms || 'N/A'}
Notes: ${invoice.description || invoice.notes || 'N/A'}
      `
      
      const blob = new Blob([content], { type: 'text/plain' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `Invoice_${invoice.invoice_number || invoice.number}.txt`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
      
      toast.success('Invoice downloaded!')
    } catch (error) {
      toast.error('Failed to download invoice')
    }
  }

  const getStatusChip = (status: string) => {
    const statusConfig = {
      draft: { color: 'default' as const, icon: <EditIcon /> },
      sent: { color: 'info' as const, icon: <SendIcon /> },
      pending: { color: 'warning' as const, icon: <PendingIcon /> },
      approved: { color: 'info' as const, icon: <CheckCircle /> },
      paid: { color: 'success' as const, icon: <PaidIcon /> },
      overdue: { color: 'error' as const, icon: <OverdueIcon /> },
      cancelled: { color: 'error' as const, icon: <DeleteIcon /> },
      void: { color: 'error' as const, icon: <DeleteIcon /> }
    }
    
    const config = statusConfig[status as keyof typeof statusConfig] || { color: 'default' as const, icon: <EditIcon /> }
    return (
      <Chip 
        label={status.toUpperCase()} 
        color={config.color}
        size="small"
        icon={config.icon}
      />
    )
  }

  const currentData = activeTab === 0 ? invoices : bills
  
  const filteredInvoices = currentData.filter(item => {
    if (filter.search) {
      const searchLower = filter.search.toLowerCase()
      const number = item.invoice_number || item.bill_number || item.number || ''
      const contactName = item.customer_name || item.vendor_name || item.contact_name || ''
      if (!number.toLowerCase().includes(searchLower) && 
          !contactName.toLowerCase().includes(searchLower)) return false
    }
    
    if (filter.status !== 'all' && item.status !== filter.status) return false
    
    return true
  })

  const invoiceStats = {
    total: invoices.length,
    totalAmount: invoices.reduce((sum, i) => sum + Number(i.total_amount || 0), 0),
    totalDue: invoices.reduce((sum, i) => sum + Number(i.amount_due || 0), 0),
    overdue: invoices.filter(i => i.status === 'overdue').length
  }

  const billStats = {
    total: bills.length,
    totalAmount: bills.reduce((sum, b) => sum + Number(b.total_amount || 0), 0),
    totalDue: bills.reduce((sum, b) => sum + Number(b.amount_due || 0), 0)
  }

  const TabPanel = ({ children, value, index }: { children: React.ReactNode, value: number, index: number }) => (
    <div hidden={value !== index}>
      {value === index && children}
    </div>
  )

  if (loading) {
    return (
      <Layout title="Invoices & Bills">
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
          <LinearProgress sx={{ width: '50%', color: '#00f5ff' }} />
        </Box>
      </Layout>
    )
  }

  const { subtotal, taxAmount, total } = calculateTotals()

  return (
    <Layout title="Invoice & Bill Management">
      <Container maxWidth="xl" sx={{ py: 4 }}>
        {/* Header */}
        <Box display="flex" justifyContent="between" alignItems="center" mb={4}>
          <Box>
            <Typography variant="h4" className="gradient-text" gutterBottom>
              📄 Invoice & Bill Management
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Create, manage, and track invoices and bills with AI assistance
            </Typography>
          </Box>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => handleOpenDialog()}
            size="large"
          >
            Create New
          </Button>
        </Box>

        {/* Summary Cards */}
        <Grid container spacing={3} mb={4}>
          <Grid item xs={12} sm={6} md={3}>
            <Card className="glass-card">
              <CardContent>
                <Typography variant="h5" className="neon-text">
                  {invoiceStats.total}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Total Invoices
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card className="glass-card">
              <CardContent>
                <Typography variant="h5" sx={{ color: '#00e676' }}>
                  ${invoiceStats.totalDue.toLocaleString()}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Outstanding Invoices
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card className="glass-card">
              <CardContent>
                <Typography variant="h5" className="neon-text">
                  {billStats.total}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Total Bills
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card className="glass-card">
              <CardContent>
                <Typography variant="h5" sx={{ color: '#ff9800' }}>
                  ${billStats.totalDue.toLocaleString()}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Outstanding Bills
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Invoice/Bill Tabs */}
        <Card className="glass-card">
          <Tabs 
            value={activeTab} 
            onChange={(_, newValue) => setActiveTab(newValue)}
            sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}
          >
            <Tab 
              label={`Invoices (${invoices.length})`}
              icon={<InvoiceIcon />} 
              iconPosition="start"
            />
            <Tab 
              label={`Bills (${bills.length})`}
              icon={<BillIcon />} 
              iconPosition="start"
            />
          </Tabs>

          <CardContent>
            {/* Filters */}
            <Grid container spacing={2} alignItems="center" mb={3}>
              <Grid item xs={12} sm={6} md={4}>
                <TextField
                  fullWidth
                  size="small"
                  label="Search invoices"
                  value={filter.search}
                  onChange={(e) => setFilter({...filter, search: e.target.value})}
                  placeholder="Search by number or contact..."
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Status</InputLabel>
                  <Select
                    value={filter.status}
                    onChange={(e) => setFilter({...filter, status: e.target.value})}
                  >
                    <MenuItem value="all">All Status</MenuItem>
                    <MenuItem value="draft">Draft</MenuItem>
                    <MenuItem value="sent">Sent</MenuItem>
                    <MenuItem value="paid">Paid</MenuItem>
                    <MenuItem value="overdue">Overdue</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>

            {/* Invoices/Bills Table */}
            <TableContainer component={Paper} sx={{ bgcolor: 'rgba(20, 27, 45, 0.5)' }}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Number</TableCell>
                    <TableCell>Contact</TableCell>
                    <TableCell>Description</TableCell>
                    <TableCell>Issue Date</TableCell>
                    <TableCell>Due Date</TableCell>
                    <TableCell align="right">Amount</TableCell>
                    <TableCell align="right">Amount Due</TableCell>
                    <TableCell align="center">Status</TableCell>
                    <TableCell align="center">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredInvoices.map((invoice) => (
                    <TableRow key={invoice.id} hover>
                      <TableCell>
                        <Box display="flex" alignItems="center" gap={1}>
                          <Typography variant="body2" fontWeight="bold">
                            {invoice.invoice_number || invoice.number}
                          </Typography>
                          {invoice.ai_generated && (
                            <Chip 
                              icon={<AIIcon />} 
                              label="AI" 
                              size="small" 
                              color="primary"
                              variant="outlined"
                            />
                          )}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Box>
                          <Typography variant="body2" fontWeight="bold">
                            {invoice.customer_name || invoice.contact_name}
                          </Typography>
                          {(invoice.customer_email || invoice.contact_email) && (
                            <Typography variant="caption" color="text.secondary">
                              {invoice.customer_email || invoice.contact_email}
                            </Typography>
                          )}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ maxWidth: '200px' }}>
                          {invoice.line_items && invoice.line_items.length > 0 
                            ? invoice.line_items.map((item: any, index: number) => item.description).join(', ')
                            : '-'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {new Date(invoice.invoice_date || invoice.issue_date || new Date()).toLocaleDateString()}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {new Date(invoice.due_date || new Date()).toLocaleDateString()}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Typography variant="body2" fontWeight="bold">
                          ${invoice.total_amount.toLocaleString()}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Typography 
                          variant="body2" 
                          fontWeight="bold"
                          color={invoice.amount_due > 0 ? '#ff9800' : '#00e676'}
                        >
                          ${invoice.amount_due.toLocaleString()}
                        </Typography>
                      </TableCell>
                      <TableCell align="center">
                        {getStatusChip(invoice.status)}
                      </TableCell>
                      <TableCell align="center">
                        <IconButton 
                          size="small" 
                          onClick={() => setViewingInvoice(invoice)}
                          sx={{ mr: 1 }}
                        >
                          <ViewIcon />
                        </IconButton>
                        <IconButton 
                          size="small" 
                          onClick={() => handleOpenDialog(invoice)}
                          sx={{ mr: 1 }}
                        >
                          <EditIcon />
                        </IconButton>
                        {((invoice.type !== 'bill' && invoice.status === 'draft') || 
                          (invoice.type === 'bill' && invoice.status === 'draft')) && (
                          <IconButton 
                            size="small" 
                            onClick={() => handleSendInvoice(invoice)}
                            sx={{ mr: 1 }}
                            color="primary"
                            title={invoice.type === 'bill' ? 'Submit for Approval' : 'Send Invoice'}
                          >
                            <SendIcon />
                          </IconButton>
                        )}
                        {((invoice.type !== 'bill' && invoice.status === 'sent') || 
                          (invoice.type === 'bill' && (invoice.status === 'approved' || invoice.status === 'pending'))) && 
                          invoice.amount_due > 0 && (
                          <IconButton 
                            size="small" 
                            onClick={() => handleMarkPaid(invoice)}
                            sx={{ mr: 1 }}
                            color="success"
                            title="Mark as Paid"
                          >
                            <PaymentIcon />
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

        {/* Floating Action Button */}
        <Fab
          color="primary"
          aria-label="create invoice"
          onClick={() => handleOpenDialog()}
          sx={{ position: 'fixed', bottom: 16, right: 16 }}
        >
          <AddIcon />
        </Fab>

        {/* Create/Edit Invoice Dialog */}
        <Dialog 
          open={dialogOpen} 
          onClose={handleCloseDialog}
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
            <Box display="flex" justifyContent="between" alignItems="center">
              <Typography variant="h6">
                {editingInvoice ? 'Edit' : 'Create'} {formData.type === 'invoice' ? 'Invoice' : 'Bill'}
              </Typography>
              <Stepper activeStep={currentStep} alternativeLabel>
                {steps.map((label) => (
                  <Step key={label}>
                    <StepLabel>{label}</StepLabel>
                  </Step>
                ))}
              </Stepper>
            </Box>
          </DialogTitle>
          <DialogContent>
            {/* Step 1: Basic Info */}
            {currentStep === 0 && (
              <Grid container spacing={2} sx={{ mt: 1 }}>
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth>
                    <InputLabel>Type</InputLabel>
                    <Select
                      value={formData.type}
                      onChange={(e) => setFormData({...formData, type: e.target.value as 'invoice' | 'bill'})}
                    >
                      <MenuItem value="invoice">Invoice (Customer)</MenuItem>
                      <MenuItem value="bill">Bill (Vendor)</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Autocomplete
                    options={contacts.filter(c => 
                      formData.type === 'invoice' ? c.type === 'customer' : c.type === 'vendor'
                    )}
                    getOptionLabel={(option) => option.name}
                    value={contacts.find(c => c.id === formData.contact_id) || null}
                    onChange={(_, value) => setFormData({...formData, contact_id: value?.id || ''})}
                    renderInput={(params) => (
                      <TextField {...params} label="Contact" fullWidth required />
                    )}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Issue Date"
                    type="date"
                    value={formData.issue_date}
                    onChange={(e) => setFormData({...formData, issue_date: e.target.value})}
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Due Date"
                    type="date"
                    value={formData.due_date}
                    onChange={(e) => setFormData({...formData, due_date: e.target.value})}
                    InputLabelProps={{ shrink: true }}
                    required
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Terms & Conditions"
                    multiline
                    rows={2}
                    value={formData.terms}
                    onChange={(e) => setFormData({...formData, terms: e.target.value})}
                  />
                </Grid>
              </Grid>
            )}

            {/* Step 2: Line Items */}
            {currentStep === 1 && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="h6" gutterBottom>
                  Line Items
                </Typography>
                
                {formData.items.map((item, index) => (
                  <Card key={item.id} sx={{ mb: 2, bgcolor: 'rgba(255,255,255,0.05)' }}>
                    <CardContent>
                      <Grid container spacing={2} alignItems="center">
                        <Grid item xs={12} sm={4}>
                          <TextField
                            fullWidth
                            label="Description"
                            value={item.description}
                            onChange={(e) => updateItem(index, 'description', e.target.value)}
                            placeholder="Item description"
                          />
                        </Grid>
                        <Grid item xs={12} sm={2}>
                          <TextField
                            fullWidth
                            label="Quantity"
                            type="number"
                            value={item.quantity}
                            onChange={(e) => updateItem(index, 'quantity', parseFloat(e.target.value) || 0)}
                          />
                        </Grid>
                        <Grid item xs={12} sm={2}>
                          <TextField
                            fullWidth
                            label="Rate"
                            type="number"
                            value={item.rate}
                            onChange={(e) => updateItem(index, 'rate', parseFloat(e.target.value) || 0)}
                            inputProps={{ step: 0.01 }}
                          />
                        </Grid>
                        <Grid item xs={12} sm={2}>
                          <TextField
                            fullWidth
                            label="Amount"
                            value={formatCurrency(item.amount)}
                            disabled
                          />
                        </Grid>
                        <Grid item xs={12} sm={2}>
                          <IconButton 
                            onClick={() => removeItem(index)}
                            disabled={formData.items.length <= 1}
                            color="error"
                          >
                            <DeleteIcon />
                          </IconButton>
                        </Grid>
                      </Grid>
                    </CardContent>
                  </Card>
                ))}

                <Button onClick={addItem} startIcon={<AddIcon />} sx={{ mb: 3 }}>
                  Add Item
                </Button>

                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Tax Rate (%)"
                      type="number"
                      value={formData.tax_rate}
                      onChange={(e) => setFormData({...formData, tax_rate: parseFloat(e.target.value) || 0})}
                      inputProps={{ step: 0.1 }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Discount Amount"
                      type="number"
                      value={formData.discount_amount}
                      onChange={(e) => setFormData({...formData, discount_amount: parseFloat(e.target.value) || 0})}
                      inputProps={{ step: 0.01 }}
                    />
                  </Grid>
                </Grid>
              </Box>
            )}

            {/* Step 3: Review */}
            {currentStep === 2 && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="h6" gutterBottom>
                  Review & Summary
                </Typography>
                
                <Grid container spacing={3}>
                  <Grid item xs={12} md={8}>
                    <Card sx={{ bgcolor: 'rgba(255,255,255,0.05)' }}>
                      <CardContent>
                        <Typography variant="h6" gutterBottom>
                          Items
                        </Typography>
                        {formData.items.map((item, index) => (
                          <Box key={item.id} display="flex" justifyContent="between" py={1}>
                            <Box>
                              <Typography variant="body2">{item.description}</Typography>
                              <Typography variant="caption" color="text.secondary">
                                {item.quantity} × ${item.rate}
                              </Typography>
                            </Box>
                            <Typography variant="body2" fontWeight="bold">
                              ${formatCurrency(item.amount)}
                            </Typography>
                          </Box>
                        ))}
                      </CardContent>
                    </Card>
                  </Grid>
                  
                  <Grid item xs={12} md={4}>
                    <Card sx={{ bgcolor: 'rgba(0, 245, 255, 0.05)' }}>
                      <CardContent>
                        <Typography variant="h6" gutterBottom>
                          Total Summary
                        </Typography>
                        <Box display="flex" justifyContent="between" py={1}>
                          <Typography>Subtotal:</Typography>
                          <Typography>${formatCurrency(subtotal)}</Typography>
                        </Box>
                        <Box display="flex" justifyContent="between" py={1}>
                          <Typography>Tax ({formData.tax_rate}%):</Typography>
                          <Typography>${formatCurrency(taxAmount)}</Typography>
                        </Box>
                        {formData.discount_amount > 0 && (
                          <Box display="flex" justifyContent="between" py={1}>
                            <Typography>Discount:</Typography>
                            <Typography>-${formatCurrency(formData.discount_amount)}</Typography>
                          </Box>
                        )}
                        <Divider sx={{ my: 1 }} />
                        <Box display="flex" justifyContent="between" py={1}>
                          <Typography variant="h6">Total:</Typography>
                          <Typography variant="h6" className="neon-text">
                            ${formatCurrency(total)}
                          </Typography>
                        </Box>
                      </CardContent>
                    </Card>
                  </Grid>
                </Grid>

                <TextField
                  fullWidth
                  label="Notes"
                  multiline
                  rows={3}
                  value={formData.notes}
                  onChange={(e) => setFormData({...formData, notes: e.target.value})}
                  placeholder="Additional notes for this invoice..."
                  sx={{ mt: 2 }}
                />
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseDialog}>Cancel</Button>
            {currentStep > 0 && (
              <Button onClick={handlePrevStep}>Previous</Button>
            )}
            {currentStep < steps.length - 1 ? (
              <Button 
                onClick={handleNextStep}
                variant="contained"
                disabled={currentStep === 0 && (!formData.contact_id || !formData.due_date)}
              >
                Next
              </Button>
            ) : (
              <Button 
                onClick={handleSaveInvoice}
                variant="contained"
              >
                {editingInvoice ? 'Update' : 'Create'} {formData.type === 'invoice' ? 'Invoice' : 'Bill'}
              </Button>
            )}
          </DialogActions>
        </Dialog>

        {/* View Invoice Dialog */}
        <Dialog 
          open={!!viewingInvoice} 
          onClose={() => setViewingInvoice(null)}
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
          {viewingInvoice && (
            <>
              <DialogTitle>
                <Box display="flex" justifyContent="between" alignItems="center">
                  <Typography variant="h6">
                    Invoice: {viewingInvoice.invoice_number || viewingInvoice.number}
                  </Typography>
                  <Box display="flex" gap={1}>
                    {getStatusChip(viewingInvoice.status)}
                  </Box>
                </Box>
              </DialogTitle>
              <DialogContent sx={{ p: 3, '@media print': { p: '20mm', fontSize: '12px' } }}>
                {/* Professional Invoice Template */}
                <Box className="print-invoice" sx={{ '@media print': { '& *': { color: '#000 !important' } } }}>
                  
                  {/* Company Letterhead */}
                  <Box sx={{ 
                    textAlign: 'center', 
                    borderBottom: '3px solid #1976d2', 
                    pb: 3, 
                    mb: 4,
                    '@media print': { borderColor: '#000' }
                  }}>
                    <Typography variant="h3" sx={{ 
                      fontWeight: 'bold', 
                      color: '#1976d2',
                      '@media print': { color: '#000', fontSize: '28px' }
                    }}>
                      {companyDetails?.name || company?.name || 'Your Company Name'}
                    </Typography>
                    <Typography variant="subtitle1" sx={{ mt: 1, fontWeight: 500 }}>
                      {companyDetails?.address && `${companyDetails.address}${companyDetails.city ? ', ' + companyDetails.city : ''}${companyDetails.state ? ', ' + companyDetails.state : ''} ${companyDetails.zip_code || ''}`}
                    </Typography>
                    {companyDetails?.phone && (
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        Phone: {companyDetails.phone}
                      </Typography>
                    )}
                    {companyDetails?.email && (
                      <Typography variant="body2">
                        Email: {companyDetails.email}
                      </Typography>
                    )}
                  </Box>

                  {/* Invoice Header */}
                  <Box sx={{ mb: 4 }}>
                    <Grid container justifyContent="space-between" alignItems="flex-start">
                      <Grid item xs={6}>
                        <Typography variant="h4" sx={{ 
                          fontWeight: 'bold', 
                          color: '#1976d2',
                          '@media print': { color: '#000', fontSize: '24px' }
                        }}>
                          INVOICE
                        </Typography>
                        <Typography variant="h6" sx={{ mt: 1, '@media print': { fontSize: '16px' } }}>
                          #{viewingInvoice.invoice_number || viewingInvoice.number}
                        </Typography>
                      </Grid>
                      <Grid item xs={6} sx={{ textAlign: 'right' }}>
                        <Typography variant="body1" sx={{ fontWeight: 'bold' }}>
                          Issue Date: {new Date(viewingInvoice.invoice_date || viewingInvoice.issue_date).toLocaleDateString()}
                        </Typography>
                        <Typography variant="body1" sx={{ fontWeight: 'bold', mt: 1 }}>
                          Due Date: {new Date(viewingInvoice.due_date).toLocaleDateString()}
                        </Typography>
                      </Grid>
                    </Grid>
                  </Box>

                  {/* Bill To Section */}
                  <Grid container spacing={4} sx={{ mb: 4 }}>
                    <Grid item xs={6}>
                      <Typography variant="h6" sx={{ 
                        fontWeight: 'bold', 
                        borderBottom: '2px solid #1976d2', 
                        pb: 1, 
                        mb: 2,
                        '@media print': { borderColor: '#000' }
                      }}>
                        Bill To:
                      </Typography>
                      <Typography variant="body1" sx={{ fontWeight: 'bold', fontSize: '16px' }}>
                        {viewingInvoice.customer_name || viewingInvoice.contact_name}
                      </Typography>
                      {(viewingInvoice.customer_address || viewingInvoice.billing_address) && (
                        <Typography variant="body2" sx={{ mt: 1 }}>
                          {viewingInvoice.customer_address || viewingInvoice.billing_address}
                        </Typography>
                      )}
                      {((viewingInvoice.customer_city || viewingInvoice.billing_city) || (viewingInvoice.customer_state || viewingInvoice.billing_state) || (viewingInvoice.customer_zip || viewingInvoice.billing_zip)) && (
                        <Typography variant="body2">
                          {`${viewingInvoice.customer_city || viewingInvoice.billing_city || ''}${(viewingInvoice.customer_state || viewingInvoice.billing_state) ? ', ' + (viewingInvoice.customer_state || viewingInvoice.billing_state) : ''} ${viewingInvoice.customer_zip || viewingInvoice.billing_zip || ''}`.trim()}
                        </Typography>
                      )}
                      {(viewingInvoice.customer_email || viewingInvoice.contact_email) && (
                        <Typography variant="body2" sx={{ mt: 1 }}>
                          <strong>Email:</strong> {viewingInvoice.customer_email || viewingInvoice.contact_email}
                        </Typography>
                      )}
                      {(viewingInvoice.customer_phone) && (
                        <Typography variant="body2">
                          <strong>Phone:</strong> {viewingInvoice.customer_phone}
                        </Typography>
                      )}
                    </Grid>
                    <Grid item xs={6}>
                      <Typography variant="h6" sx={{ 
                        fontWeight: 'bold', 
                        borderBottom: '2px solid #1976d2', 
                        pb: 1, 
                        mb: 2,
                        '@media print': { borderColor: '#000' }
                      }}>
                        Invoice Details:
                      </Typography>
                      {viewingInvoice.line_items && viewingInvoice.line_items.length > 0 && (
                        <Typography variant="body2" sx={{ mb: 2 }}>
                          <strong>Services:</strong> {viewingInvoice.line_items.map((item: any) => item.description).join(', ')}
                        </Typography>
                      )}
                      <Typography variant="body2">
                        <strong>Payment Terms:</strong> {viewingInvoice.terms || 'Payment due within 30 days'}
                      </Typography>
                    </Grid>
                  </Grid>

                  {/* Items Table */}
                  <TableContainer sx={{ 
                    border: '1px solid #ddd', 
                    borderRadius: 1, 
                    mb: 3,
                    '@media print': { 
                      border: '1px solid #000',
                      borderRadius: 0
                    }
                  }}>
                    <Table sx={{ '@ media print': { fontSize: '12px' } }}>
                      <TableHead>
                        <TableRow sx={{ 
                          bgcolor: '#f5f5f5',
                          '@media print': { bgcolor: '#f0f0f0' }
                        }}>
                          <TableCell sx={{ fontWeight: 'bold', borderBottom: '2px solid #ddd' }}>
                            Description
                          </TableCell>
                          <TableCell align="center" sx={{ fontWeight: 'bold', borderBottom: '2px solid #ddd' }}>
                            Qty
                          </TableCell>
                          <TableCell align="right" sx={{ fontWeight: 'bold', borderBottom: '2px solid #ddd' }}>
                            Rate
                          </TableCell>
                          <TableCell align="right" sx={{ fontWeight: 'bold', borderBottom: '2px solid #ddd' }}>
                            Amount
                          </TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {(viewingInvoice.items || []).map((item, index) => (
                          <TableRow key={index} sx={{ 
                            '&:nth-of-type(odd)': { bgcolor: '#fafafa' },
                            '@media print': { 
                              '&:nth-of-type(odd)': { bgcolor: '#f9f9f9' }
                            }
                          }}>
                            <TableCell sx={{ borderBottom: '1px solid #e0e0e0', py: 2 }}>
                              {item.description}
                            </TableCell>
                            <TableCell align="center" sx={{ borderBottom: '1px solid #e0e0e0', py: 2 }}>
                              {item.quantity}
                            </TableCell>
                            <TableCell align="right" sx={{ borderBottom: '1px solid #e0e0e0', py: 2 }}>
                              ${formatCurrency(item.rate || item.unit_price || 0)}
                            </TableCell>
                            <TableCell align="right" sx={{ borderBottom: '1px solid #e0e0e0', py: 2, fontWeight: 'bold' }}>
                              ${formatCurrency(item.amount || item.total || 0)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>

                  {/* Totals Section */}
                  <Grid container justifyContent="flex-end" sx={{ mb: 4 }}>
                    <Grid item xs={12} sm={6} md={5}>
                      <Box sx={{ 
                        border: '1px solid #ddd', 
                        borderRadius: 1, 
                        p: 2,
                        '@media print': { 
                          border: '1px solid #000',
                          borderRadius: 0
                        }
                      }}>
                        <Box display="flex" justifyContent="space-between" sx={{ py: 1, borderBottom: '1px solid #e0e0e0' }}>
                          <Typography>Subtotal:</Typography>
                          <Typography>${formatCurrency(viewingInvoice.subtotal)}</Typography>
                        </Box>
                        {parseFloat(viewingInvoice.discount_amount || 0) > 0 && (
                          <Box display="flex" justifyContent="space-between" sx={{ py: 1, borderBottom: '1px solid #e0e0e0' }}>
                            <Typography>Discount:</Typography>
                            <Typography color="error">-${formatCurrency(viewingInvoice.discount_amount)}</Typography>
                          </Box>
                        )}
                        <Box display="flex" justifyContent="space-between" sx={{ py: 1, borderBottom: '1px solid #e0e0e0' }}>
                          <Typography>Tax:</Typography>
                          <Typography>${formatCurrency(viewingInvoice.tax_amount)}</Typography>
                        </Box>
                        <Box display="flex" justifyContent="space-between" sx={{ 
                          py: 2, 
                          bgcolor: '#f5f5f5', 
                          mx: -2, 
                          px: 2,
                          '@media print': { bgcolor: '#f0f0f0' }
                        }}>
                          <Typography variant="h6" sx={{ fontWeight: 'bold' }}>Total:</Typography>
                          <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                            ${formatCurrency(viewingInvoice.total_amount)}
                          </Typography>
                        </Box>
                        <Box display="flex" justifyContent="space-between" sx={{ pt: 1 }}>
                          <Typography sx={{ fontWeight: 'bold', fontSize: '18px' }}>Amount Due:</Typography>
                          <Typography sx={{ 
                            fontWeight: 'bold', 
                            fontSize: '18px',
                            color: parseFloat(viewingInvoice.amount_due || 0) > 0 ? '#f57c00' : '#4caf50',
                            '@media print': { color: '#000' }
                          }}>
                            ${formatCurrency(viewingInvoice.amount_due)}
                          </Typography>
                        </Box>
                      </Box>
                    </Grid>
                  </Grid>

                  {/* Footer Section */}
                  <Box sx={{ 
                    borderTop: '1px solid #ddd', 
                    pt: 3, 
                    mt: 4,
                    '@media print': { borderColor: '#000' }
                  }}>
                    {viewingInvoice.notes && (
                      <Box sx={{ mb: 3 }}>
                        <Typography variant="h6" sx={{ fontWeight: 'bold', mb: 1 }}>Notes:</Typography>
                        <Typography variant="body1">{viewingInvoice.notes}</Typography>
                      </Box>
                    )}
                    
                    <Typography variant="body2" sx={{ 
                      textAlign: 'center', 
                      fontStyle: 'italic',
                      color: 'text.secondary',
                      '@media print': { color: '#666' }
                    }}>
                      Thank you for your business! Please remit payment by the due date.
                    </Typography>
                  </Box>

                </Box>
              </DialogContent>
              <DialogActions>
                <Button onClick={() => setViewingInvoice(null)}>Close</Button>
                <Button 
                  startIcon={<PrintIcon />} 
                  variant="outlined"
                  onClick={handlePrintInvoice}
                >
                  Print
                </Button>
                <Button 
                  startIcon={<DownloadIcon />} 
                  variant="outlined"
                  onClick={() => handleDownloadPDF(viewingInvoice)}
                >
                  Download PDF
                </Button>
                {viewingInvoice.status === 'draft' && (
                  <Button 
                    startIcon={<SendIcon />} 
                    variant="contained"
                    onClick={() => {
                      handleSendInvoice(viewingInvoice)
                      setViewingInvoice(null)
                    }}
                  >
                    Send
                  </Button>
                )}
              </DialogActions>
            </>
          )}
        </Dialog>
      </Container>
    </Layout>
  )
}