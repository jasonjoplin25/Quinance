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
  Divider,
  LinearProgress,
  Fab,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Badge,
  Autocomplete
} from '@mui/material'
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Receipt as TransactionIcon,
  SmartToy as AIIcon,
  Check as CheckIcon,
  Warning as WarningIcon,
  AccountBalance as AccountIcon,
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  Visibility as ViewIcon,
  FilterList as FilterIcon,
  Block as VoidIcon
} from '@mui/icons-material'
import { toast } from 'react-hot-toast'

interface JournalEntry {
  account_code: string
  account_name: string
  debit_amount: number
  credit_amount: number
  description: string
}

interface Transaction {
  id: string
  reference: string
  date: string
  description: string
  entries: JournalEntry[]
  total_amount: number
  is_balanced: boolean
  status: 'draft' | 'posted' | 'reviewed' | 'void'
  created_by: string
  created_at: string
  ai_generated?: boolean
  confidence_score?: number
}

interface Account {
  id: string
  code: string
  name: string
  type: string
  balance: number
}

export default function TransactionsPage() {
  const { token, user, company, handleApiError } = useAuth()
  
  // Helper function to safely format currency
  const formatCurrency = (value: any): string => {
    const num = typeof value === 'string' ? parseFloat(value) : value
    return (num || 0).toFixed(2)
  }
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null)
  const [viewTransaction, setViewTransaction] = useState<Transaction | null>(null)
  const [aiDialogOpen, setAiDialogOpen] = useState(false)
  
  const [formData, setFormData] = useState({
    reference: '',
    date: new Date().toISOString().split('T')[0],
    description: '',
    entries: [
      { account_code: '', account_name: '', debit_amount: 0, credit_amount: 0, description: '' },
      { account_code: '', account_name: '', debit_amount: 0, credit_amount: 0, description: '' }
    ]
  })

  const [aiFormData, setAiFormData] = useState({
    description: '',
    amount: '',
    date: new Date().toISOString().split('T')[0]
  })

  const [filter, setFilter] = useState({
    status: 'all',
    dateFrom: '',
    dateTo: '',
    search: ''
  })

  useEffect(() => {
    if (token && company) {
      fetchTransactions()
      fetchAccounts()
    }
  }, [token, company])

  const fetchTransactions = async () => {
    if (!company) return
    
    try {
      // Fetch real transactions from API
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/${company.id}/transactions`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      if (response.ok) {
        const data = await response.json()
        setTransactions(data.transactions || [])
      } else {
        // Check if it's an auth error first
        if (!handleApiError(response)) {
          // Start with empty transactions for new users
          setTransactions([])
        }
      }
    } catch (error) {
      toast.error('Failed to load transactions')
    } finally {
      setLoading(false)
    }
  }

  const fetchTransactionDetails = async (transactionId: string) => {
    if (!company) return null
    
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/${company.id}/transactions/${transactionId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      if (response.ok) {
        const data = await response.json()
        // Combine transaction and entries into our expected format
        return {
          ...data.transaction,
          entries: data.entries || []
        }
      } else {
        // Check if it's an auth error first
        if (handleApiError(response)) {
          return null
        }
        toast.error('Failed to fetch transaction details')
        return null
      }
    } catch (error) {
      console.error('Error fetching transaction details:', error)
      toast.error('Failed to fetch transaction details')
      return null
    }
  }

  const fetchAccounts = async () => {
    if (!token || !company) {
      return
    }
    
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/accounts/${company.id}/chart`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      if (response.ok) {
        const data = await response.json()
        const allAccounts: Account[] = []
        Object.values(data.chart_of_accounts).forEach((accountType: any) => {
          Object.values(accountType.categories).forEach((category: any) => {
            if (category.accounts && Array.isArray(category.accounts)) {
              allAccounts.push(...category.accounts)
            }
          })
        })
        setAccounts(allAccounts)
      } else {
        // Check if it's an auth error first
        if (!handleApiError(response)) {
          console.error('Failed to fetch accounts')
        }
      }
    } catch (error) {
      console.error('Failed to fetch accounts:', error)
    }
  }

  const handleOpenDialog = (transaction?: Transaction) => {
    if (transaction) {
      setEditingTransaction(transaction)
      setFormData({
        reference: transaction.reference,
        date: transaction.date,
        description: transaction.description,
        entries: [...(transaction.entries || [])]
      })
    } else {
      setEditingTransaction(null)
      setFormData({
        reference: `JE-${String(transactions.length + 1).padStart(3, '0')}`,
        date: new Date().toISOString().split('T')[0],
        description: '',
        entries: [
          { account_code: '', account_name: '', debit_amount: 0, credit_amount: 0, description: '' },
          { account_code: '', account_name: '', debit_amount: 0, credit_amount: 0, description: '' }
        ]
      })
    }
    setDialogOpen(true)
  }

  const handleViewTransaction = async (transaction: Transaction) => {
    const fullTransaction = await fetchTransactionDetails(transaction.id)
    if (fullTransaction) {
      setViewTransaction(fullTransaction)
    }
  }

  const handleVoidTransaction = async (transactionId: string) => {
    if (!company) return
    
    if (!confirm('Are you sure you want to void this transaction? This action cannot be undone.')) {
      return
    }
    
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/${company.id}/transactions/${transactionId}/void`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      
      if (response.ok) {
        toast.success('Transaction voided successfully')
        fetchTransactions() // Refresh the list
      } else {
        // Check if it's an auth error first
        if (!handleApiError(response)) {
          try {
            const errorData = await response.json()
            toast.error(errorData.error || 'Failed to void transaction')
          } catch {
            toast.error('Failed to void transaction')
          }
        }
      }
    } catch (error) {
      console.error('Error voiding transaction:', error)
      toast.error('Failed to void transaction')
    }
  }

  const handleCloseDialog = () => {
    setDialogOpen(false)
    setEditingTransaction(null)
  }

  const addEntry = () => {
    setFormData({
      ...formData,
      entries: [
        ...formData.entries,
        { account_code: '', account_name: '', debit_amount: 0, credit_amount: 0, description: '' }
      ]
    })
  }

  const removeEntry = (index: number) => {
    if (formData.entries.length > 2) {
      const newEntries = formData.entries.filter((_, i) => i !== index)
      setFormData({ ...formData, entries: newEntries })
    }
  }

  const updateEntry = (index: number, field: string, value: any) => {
    const newEntries = [...formData.entries]
    if (field === 'account') {
      newEntries[index].account_code = value.code
      newEntries[index].account_name = value.name
    } else {
      newEntries[index] = { ...newEntries[index], [field]: value }
    }
    setFormData({ ...formData, entries: newEntries })
  }

  const calculateTotals = () => {
    const totalDebits = formData.entries.reduce((sum, entry) => sum + Number(entry.debit_amount || 0), 0)
    const totalCredits = formData.entries.reduce((sum, entry) => sum + Number(entry.credit_amount || 0), 0)
    return { totalDebits, totalCredits, isBalanced: Math.abs(totalDebits - totalCredits) < 0.01 }
  }

  const handleSaveTransaction = async () => {
    const { isBalanced } = calculateTotals()
    
    if (!isBalanced) {
      toast.error('Transaction must be balanced (debits = credits)')
      return
    }

    try {
      const transactionData = {
        transaction_date: formData.date,
        reference: formData.reference,
        description: formData.description,
        type: 'journal_entry',
        entries: formData.entries.map(entry => {
          // Find account by code to get the ID
          const account = accounts.find(acc => acc.code === entry.account_code)
          if (!account) {
            throw new Error(`Account with code ${entry.account_code} not found`)
          }
          
          return {
            account_id: account.id,
            debit_amount: entry.debit_amount || 0,
            credit_amount: entry.credit_amount || 0,
            description: entry.description
          }
        })
      }

      console.log('Sending transaction data:', transactionData)

      if (editingTransaction) {
        // Note: Transaction editing is disabled for accounting compliance
        // Transactions should be voided and recreated instead
        toast.error('Editing transactions is not allowed. Please void and create a new transaction.')
        return
      } else {
        // Create new transaction
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/${company?.id}/transactions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(transactionData)
        })

        if (response.ok) {
          toast.success('Transaction created!')
          fetchTransactions() // Refresh the list
        } else {
          // Check if it's an auth error first
          if (handleApiError(response)) {
            return
          }
          
          try {
            const errorData = await response.json()
            console.error('Transaction creation error:', errorData)
            if (errorData.errors && Array.isArray(errorData.errors)) {
              const errorMessages = errorData.errors.map((err: any) => err.msg || err.message).join(', ')
              throw new Error(`Validation errors: ${errorMessages}`)
            }
            throw new Error(errorData.error || 'Failed to create transaction')
          } catch (jsonError) {
            throw new Error('Failed to create transaction')
          }
        }
      }

      handleCloseDialog()
    } catch (error) {
      console.error('Error saving transaction:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to save transaction')
    }
  }

  const handleAIAnalysis = async () => {
    if (!token) {
      toast.error('Authentication required')
      return
    }
    
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/ai/test/analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(aiFormData)
      })
      
      if (response.ok) {
        const data = await response.json()
        // Convert AI suggestion to transaction form
        setFormData({
          reference: `JE-${String(transactions.length + 1).padStart(3, '0')}`,
          date: aiFormData.date,
          description: aiFormData.description,
          entries: data.analysis.suggested_entries
        })
        setAiDialogOpen(false)
        setDialogOpen(true)
        toast.success('AI analysis complete! Review and save transaction.')
      } else {
        // Check if it's an auth error first
        if (!handleApiError(response)) {
          try {
            const data = await response.json()
            toast.error(data.error || 'AI analysis failed')
          } catch {
            toast.error('AI analysis failed')
          }
        }
      }
    } catch (error) {
      toast.error('Connection error')
    }
  }

  const getStatusChip = (status: string) => {
    const colors = {
      draft: 'warning',
      posted: 'success',
      reviewed: 'info',
      void: 'error'
    } as const
    
    return (
      <Chip 
        label={status.toUpperCase()} 
        color={colors[status as keyof typeof colors]} 
        size="small" 
      />
    )
  }

  const filteredTransactions = transactions.filter(transaction => {
    if (filter.status !== 'all' && transaction.status !== filter.status) return false
    if (filter.search && !transaction.description.toLowerCase().includes(filter.search.toLowerCase())) return false
    return true
  })

  if (loading) {
    return (
      <Layout title="Transactions">
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
          <LinearProgress sx={{ width: '50%', color: '#00f5ff' }} />
        </Box>
      </Layout>
    )
  }

  const { totalDebits, totalCredits, isBalanced } = calculateTotals()

  return (
    <Layout title="Transactions & Journal Entries">
      <Container maxWidth="xl" sx={{ py: 4 }}>
        {/* Header */}
        <Box display="flex" justifyContent="between" alignItems="center" mb={4}>
          <Box>
            <Typography variant="h4" className="gradient-text" gutterBottom>
              📝 Transaction Management
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Create, manage, and review all journal entries and transactions
            </Typography>
          </Box>
          <Box display="flex" gap={2}>
            <Button
              variant="outlined"
              startIcon={<AIIcon />}
              onClick={() => setAiDialogOpen(true)}
            >
              AI Assistant
            </Button>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => handleOpenDialog()}
              size="large"
            >
              New Transaction
            </Button>
          </Box>
        </Box>

        {/* Summary Cards */}
        <Grid container spacing={3} mb={4}>
          <Grid item xs={12} sm={6} md={3}>
            <Card className="glass-card">
              <CardContent>
                <Typography variant="h5" className="neon-text">
                  {transactions.length}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Total Transactions
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card className="glass-card">
              <CardContent>
                <Typography variant="h5" sx={{ color: '#00e676' }}>
                  {transactions.filter(t => t.status === 'posted').length}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Posted
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card className="glass-card">
              <CardContent>
                <Typography variant="h5" sx={{ color: '#ff9800' }}>
                  {transactions.filter(t => t.status === 'draft').length}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Drafts
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card className="glass-card">
              <CardContent>
                <Badge badgeContent={transactions.filter(t => t.ai_generated).length} color="primary">
                  <AIIcon sx={{ color: '#00f5ff', fontSize: 32 }} />
                </Badge>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  AI Generated
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Filters */}
        <Card className="glass-card" sx={{ mb: 3 }} data-tutorial="transaction-filters">
          <CardContent>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} sm={6} md={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Status</InputLabel>
                  <Select
                    value={filter.status}
                    onChange={(e) => setFilter({...filter, status: e.target.value})}
                  >
                    <MenuItem value="all">All Status</MenuItem>
                    <MenuItem value="draft">Draft</MenuItem>
                    <MenuItem value="posted">Posted</MenuItem>
                    <MenuItem value="reviewed">Reviewed</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6} md={6}>
                <TextField
                  fullWidth
                  size="small"
                  label="Search descriptions"
                  value={filter.search}
                  onChange={(e) => setFilter({...filter, search: e.target.value})}
                  placeholder="Search transaction descriptions..."
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<FilterIcon />}
                  onClick={() => setFilter({ status: 'all', dateFrom: '', dateTo: '', search: '' })}
                >
                  Reset Filters
                </Button>
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        {/* Transactions Table */}
        <Card className="glass-card" data-tutorial="transactions-list">
          <CardContent>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Reference</TableCell>
                    <TableCell>Date</TableCell>
                    <TableCell>Description</TableCell>
                    <TableCell align="right">Amount</TableCell>
                    <TableCell align="center">Status</TableCell>
                    <TableCell align="center">Balance</TableCell>
                    <TableCell align="center">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredTransactions.map((transaction) => (
                    <TableRow key={transaction.id} hover>
                      <TableCell>
                        <Box display="flex" alignItems="center" gap={1}>
                          <Typography variant="body2" fontWeight="bold">
                            {transaction.reference}
                          </Typography>
                          {transaction.ai_generated && (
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
                        <Typography variant="body2">
                          {new Date(transaction.date).toLocaleDateString()}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {transaction.description}
                        </Typography>
                        {transaction.confidence_score && (
                          <Typography variant="caption" color="text.secondary">
                            AI Confidence: {Math.round(transaction.confidence_score * 100)}%
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell align="right">
                        <Typography variant="body2" fontWeight="bold">
                          ${transaction.total_amount.toLocaleString()}
                        </Typography>
                      </TableCell>
                      <TableCell align="center">
                        {getStatusChip(transaction.status)}
                      </TableCell>
                      <TableCell align="center">
                        {transaction.is_balanced ? (
                          <CheckIcon sx={{ color: '#00e676' }} />
                        ) : (
                          <WarningIcon sx={{ color: '#f44336' }} />
                        )}
                      </TableCell>
                      <TableCell align="center">
                        <IconButton 
                          size="small" 
                          onClick={() => handleViewTransaction(transaction)}
                          sx={{ mr: 1 }}
                        >
                          <ViewIcon />
                        </IconButton>
                        <IconButton 
                          size="small" 
                          color="error"
                          onClick={() => handleVoidTransaction(transaction.id)}
                          disabled={transaction.status === 'void'}
                          title={transaction.status === 'void' ? 'Transaction already voided' : 'Void transaction'}
                        >
                          <VoidIcon />
                        </IconButton>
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
          aria-label="add transaction"
          onClick={() => handleOpenDialog()}
          sx={{ position: 'fixed', bottom: 16, right: 16 }}
        >
          <AddIcon />
        </Fab>

        {/* AI Analysis Dialog */}
        <Dialog 
          open={aiDialogOpen} 
          onClose={() => setAiDialogOpen(false)}
          maxWidth="sm"
          fullWidth
          PaperProps={{
            sx: {
              bgcolor: 'rgba(20, 27, 45, 0.95)',
              backdropFilter: 'blur(20px)',
              border: '1px solid rgba(0, 245, 255, 0.3)'
            }
          }}
        >
          <DialogTitle className="gradient-text">
            🤖 AI Transaction Assistant
          </DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Transaction Description"
                  value={aiFormData.description}
                  onChange={(e) => setAiFormData({...aiFormData, description: e.target.value})}
                  placeholder="e.g., Office supplies from Staples"
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Amount"
                  type="number"
                  value={aiFormData.amount}
                  onChange={(e) => setAiFormData({...aiFormData, amount: e.target.value})}
                  placeholder="156.78"
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Date"
                  type="date"
                  value={aiFormData.date}
                  onChange={(e) => setAiFormData({...aiFormData, date: e.target.value})}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setAiDialogOpen(false)}>Cancel</Button>
            <Button 
              onClick={handleAIAnalysis}
              variant="contained"
              startIcon={<AIIcon />}
              disabled={!aiFormData.description || !aiFormData.amount}
            >
              Generate Journal Entry
            </Button>
          </DialogActions>
        </Dialog>

        {/* Transaction Form Dialog */}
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
            {editingTransaction ? 'Edit Transaction' : 'New Transaction'}
          </DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  label="Reference"
                  value={formData.reference}
                  onChange={(e) => setFormData({...formData, reference: e.target.value})}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  label="Date"
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({...formData, date: e.target.value})}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  label="Description"
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                />
              </Grid>
            </Grid>

            <Divider sx={{ my: 3 }} />

            <Typography variant="h6" gutterBottom>
              Journal Entries
            </Typography>

            {formData.entries.map((entry, index) => (
              <Card key={index} sx={{ mb: 2, bgcolor: 'rgba(255,255,255,0.05)' }}>
                <CardContent>
                  <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} sm={4}>
                      <Autocomplete
                        options={accounts}
                        getOptionLabel={(option) => `${option.code} - ${option.name}`}
                        value={accounts.find(a => a.code === entry.account_code) || null}
                        onChange={(_, value) => value && updateEntry(index, 'account', value)}
                        renderInput={(params) => (
                          <TextField {...params} label="Account" fullWidth />
                        )}
                      />
                    </Grid>
                    <Grid item xs={12} sm={2}>
                      <TextField
                        fullWidth
                        label="Debit"
                        type="number"
                        value={entry.debit_amount || ''}
                        onChange={(e) => updateEntry(index, 'debit_amount', parseFloat(e.target.value) || 0)}
                      />
                    </Grid>
                    <Grid item xs={12} sm={2}>
                      <TextField
                        fullWidth
                        label="Credit"
                        type="number"
                        value={entry.credit_amount || ''}
                        onChange={(e) => updateEntry(index, 'credit_amount', parseFloat(e.target.value) || 0)}
                      />
                    </Grid>
                    <Grid item xs={12} sm={3}>
                      <TextField
                        fullWidth
                        label="Description"
                        value={entry.description}
                        onChange={(e) => updateEntry(index, 'description', e.target.value)}
                      />
                    </Grid>
                    <Grid item xs={12} sm={1}>
                      <IconButton 
                        onClick={() => removeEntry(index)}
                        disabled={formData.entries.length <= 2}
                        color="error"
                      >
                        <DeleteIcon />
                      </IconButton>
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            ))}

            <Button onClick={addEntry} startIcon={<AddIcon />} sx={{ mb: 2 }}>
              Add Entry
            </Button>

            {/* Balance Check */}
            <Alert 
              severity={isBalanced ? 'success' : 'error'} 
              sx={{ mb: 2 }}
            >
              <Typography variant="body2">
                <strong>Debits:</strong> ${formatCurrency(totalDebits)} | 
                <strong> Credits:</strong> ${formatCurrency(totalCredits)} | 
                <strong> Difference:</strong> ${formatCurrency(totalDebits - totalCredits)}
                {isBalanced ? ' ✓ Balanced' : ' ⚠ Not Balanced'}
              </Typography>
            </Alert>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseDialog}>Cancel</Button>
            <Button 
              onClick={handleSaveTransaction}
              variant="contained"
              disabled={!isBalanced || !formData.description}
            >
              {editingTransaction ? 'Update' : 'Create'} Transaction
            </Button>
          </DialogActions>
        </Dialog>

        {/* View Transaction Dialog */}
        <Dialog 
          open={!!viewTransaction} 
          onClose={() => setViewTransaction(null)}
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
          {viewTransaction && (
            <>
              <DialogTitle>
                Transaction Details: {viewTransaction.reference}
              </DialogTitle>
              <DialogContent>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="body2" color="text.secondary">Date</Typography>
                    <Typography variant="body1">{viewTransaction.date}</Typography>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="body2" color="text.secondary">Status</Typography>
                    {getStatusChip(viewTransaction.status)}
                  </Grid>
                  <Grid item xs={12}>
                    <Typography variant="body2" color="text.secondary">Description</Typography>
                    <Typography variant="body1">{viewTransaction.description}</Typography>
                  </Grid>
                </Grid>

                <Divider sx={{ my: 2 }} />

                <Typography variant="h6" gutterBottom>Journal Entries</Typography>
                <TableContainer component={Paper} sx={{ bgcolor: 'rgba(255,255,255,0.05)' }}>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>Account</TableCell>
                        <TableCell align="right">Debit</TableCell>
                        <TableCell align="right">Credit</TableCell>
                        <TableCell>Description</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {(viewTransaction.entries || []).map((entry, index) => (
                        <TableRow key={index}>
                          <TableCell>
                            <Typography variant="body2">
                              {entry.account_code} - {entry.account_name}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            {Number(entry.debit_amount || 0) > 0 && `$${formatCurrency(entry.debit_amount)}`}
                          </TableCell>
                          <TableCell align="right">
                            {Number(entry.credit_amount || 0) > 0 && `$${formatCurrency(entry.credit_amount)}`}
                          </TableCell>
                          <TableCell>{entry.description}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </DialogContent>
              <DialogActions>
                <Button onClick={() => setViewTransaction(null)}>Close</Button>
                <Button 
                  onClick={() => {
                    setViewTransaction(null)
                    handleOpenDialog(viewTransaction)
                  }}
                  variant="outlined"
                >
                  Edit
                </Button>
              </DialogActions>
            </>
          )}
        </Dialog>
      </Container>
    </Layout>
  )
}