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
  Accordion,
  AccordionSummary,
  AccordionDetails,
  LinearProgress,
  Fab
} from '@mui/material'
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  ExpandMore as ExpandMoreIcon,
  AccountBalance as AccountIcon,
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  MonetizationOn as MoneyIcon,
  Business as BusinessIcon,
  Receipt as ExpenseIcon
} from '@mui/icons-material'
import { toast } from 'react-hot-toast'

interface Account {
  id?: string
  code: string
  name: string
  type: string
  normal_balance: string
  opening_balance: number
  current_balance: number
  parent_account?: string
  parent_account_id?: string
  account_category_id?: string
  is_active: boolean
  description?: string
}

interface ChartOfAccounts {
  [key: string]: {
    type: string
    type_name?: string
    normal_balance: string
    accounts: Account[]
    categories?: {
      [key: string]: AccountCategory
    }
  }
}

interface AccountFormData {
  code: string
  name: string
  account_category_id: string
  description: string
  parent_account_id?: string
}

interface AccountCategory {
  name: string
  accounts: Account[]
}

const getAccountTypeInfo = (typeName: string) => {
  const typeMap: { [key: string]: { icon: any, color: string } } = {
    'Assets': { icon: <AccountIcon />, color: '#00e676' },
    'Liabilities': { icon: <TrendingDownIcon />, color: '#ff9800' },
    'Equity': { icon: <MoneyIcon />, color: '#7c4dff' },
    'Revenue': { icon: <TrendingUpIcon />, color: '#00e676' },
    'Expenses': { icon: <ExpenseIcon />, color: '#f44336' }
  }
  return typeMap[typeName] || { icon: <BusinessIcon />, color: '#666' }
}

export default function AccountsPage() {
  const { token, company } = useAuth()
  const [chartData, setChartData] = useState<ChartOfAccounts>({})
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingAccount, setEditingAccount] = useState<Account | null>(null)
  const [formData, setFormData] = useState<AccountFormData>({
    code: '',
    name: '',
    account_category_id: '',
    description: '',
    parent_account_id: ''
  })
  const [accountCategories, setAccountCategories] = useState([])

  useEffect(() => {
    if (token && company) {
      fetchChartOfAccounts()
      fetchAccountCategories()
    }
  }, [token, company])

  const fetchAccountCategories = async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/accounts/categories`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })
      
      const data = await response.json()
      
      if (response.ok) {
        setAccountCategories(data.categories || [])
      }
    } catch (error) {
      console.error('Failed to fetch account categories:', error)
    }
  }

  const fetchChartOfAccounts = async () => {
    if (!token || !company) {
      setLoading(false)
      return
    }
    
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/accounts/${company?.id}/chart`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      const data = await response.json()
      
      if (response.ok) {
        setChartData(data.chart_of_accounts)
      } else {
        toast.error('Failed to load chart of accounts')
      }
    } catch (error) {
      toast.error('Connection error')
    } finally {
      setLoading(false)
    }
  }

  const handleOpenDialog = (account?: Account) => {
    if (account) {
      setEditingAccount(account)
      setFormData({
        code: account.code,
        name: account.name,
        account_category_id: account.account_category_id || '',
        description: account.description || '',
        parent_account_id: account.parent_account_id || ''
      })
    } else {
      setEditingAccount(null)
      setFormData({
        code: '',
        name: '',
        account_category_id: '',
        description: '',
        parent_account_id: ''
      })
    }
    setDialogOpen(true)
  }

  const handleCloseDialog = () => {
    setDialogOpen(false)
    setEditingAccount(null)
  }

  const handleSaveAccount = async () => {
    try {
      console.log('Sending account data:', formData)
      
      // Clean up the form data - remove empty parent_account_id
      const cleanFormData = { ...formData }
      if (cleanFormData.parent_account_id === '') {
        delete cleanFormData.parent_account_id
      }
      
      console.log('Cleaned account data:', cleanFormData)
      
      const url = editingAccount 
        ? `http://localhost:3001/api/v1/accounts/${company?.id}/${editingAccount.id}`
        : `http://localhost:3001/api/v1/accounts/${company?.id}`
      
      const response = await fetch(url, {
        method: editingAccount ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(cleanFormData)
      })

      const data = await response.json()

      if (response.ok) {
        toast.success(editingAccount ? 'Account updated!' : 'Account created!')
        fetchChartOfAccounts() // Refresh data
        handleCloseDialog()
      } else {
        console.error('Account creation failed:', data)
        console.error('Errors array:', data.errors)
        if (data.errors && data.errors.length > 0) {
          data.errors.forEach((error: any, index: number) => {
            console.error(`Error ${index}:`, error)
          })
        }
        toast.error(data.error || `Failed to save account: ${JSON.stringify(data.errors || data)}`)
      }
    } catch (error) {
      toast.error('Connection error')
    }
  }

  const handleDeleteAccount = async (account: any) => {
    if (!confirm('Are you sure you want to delete this account?')) return

    try {
      const response = await fetch(`http://localhost:3001/api/v1/accounts/${company?.id}/${account.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      })

      if (response.ok) {
        toast.success('Account deleted!')
        fetchChartOfAccounts()
      } else {
        const data = await response.json()
        toast.error(data.error || 'Failed to delete account')
      }
    } catch (error) {
      toast.error('Connection error')
    }
  }

  const calculateTotals = () => {
    const totals: { [key: string]: number } = {}
    Object.entries(chartData).forEach(([key, accountType]) => {
      let typeTotal = 0
      if (accountType && accountType.categories) {
        Object.values(accountType.categories).forEach((category: AccountCategory) => {
          if (category.accounts && Array.isArray(category.accounts)) {
            typeTotal += category.accounts.reduce((sum: number, account: Account) => sum + (account.current_balance || 0), 0)
          }
        })
      }
      totals[key] = typeTotal
    })
    return totals
  }

  const getAccountTypeIcon = (typeName: string) => {
    return getAccountTypeInfo(typeName).icon
  }

  const getAccountTypeColor = (typeName: string) => {
    return getAccountTypeInfo(typeName).color
  }

  if (loading) {
    return (
      <Layout title="Chart of Accounts">
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
          <LinearProgress sx={{ width: '50%', color: '#00f5ff' }} />
        </Box>
      </Layout>
    )
  }

  const totals = calculateTotals()

  return (
    <Layout title="Chart of Accounts">
      <Container maxWidth="xl" sx={{ py: 4 }}>
        {/* Header */}
        <Box display="flex" justifyContent="between" alignItems="center" mb={4}>
          <Box>
            <Typography variant="h4" className="gradient-text" gutterBottom>
              📊 Chart of Accounts
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Manage your complete chart of accounts with GAAP compliance
            </Typography>
          </Box>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => handleOpenDialog()}
            size="large"
          >
            Add Account
          </Button>
        </Box>

        {/* Summary Cards */}
        <Grid container spacing={3} mb={4}>
          {Object.entries(chartData || {}).map(([typeKey, typeData]) => {
            const typeInfo = getAccountTypeInfo(typeData.type || typeKey)
            return (
            <Grid item xs={12} sm={6} md={2.4} key={typeKey}>
              <Card className="glass-card">
                <CardContent>
                  <Box display="flex" alignItems="center" justifyContent="between">
                    <Box>
                      <Typography variant="h5" sx={{ color: typeInfo.color }}>
                        ${(totals[typeKey] || 0).toLocaleString()}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {typeData.type || typeKey}
                      </Typography>
                    </Box>
                    <Box sx={{ color: typeInfo.color, fontSize: 32 }}>
                      {typeInfo.icon}
                    </Box>
                  </Box>
                  <Typography variant="caption" color="text.secondary">
                    {typeData.accounts?.length || 0} accounts
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          )})}
        </Grid>

        {/* Account Groups */}
        <div data-tutorial="chart-of-accounts">
        {Object.entries(chartData).map(([key, accountType]) => {
          // Count total accounts in this type
          let totalAccounts = 0
          if (accountType && accountType.categories) {
            Object.values(accountType.categories).forEach((category: AccountCategory) => {
              if (category.accounts) totalAccounts += category.accounts.length
            })
          }
          
          return (
          <Accordion key={key} className="glass-card" sx={{ mb: 2 }} defaultExpanded>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box display="flex" alignItems="center" gap={2} width="100%">
                <Box sx={{ color: getAccountTypeColor(key), fontSize: 32 }}>
                  {getAccountTypeIcon(key)}
                </Box>
                <Box flexGrow={1}>
                  <Typography variant="h6" className="gradient-text">
                    {accountType.type_name} Accounts
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Normal Balance: {accountType.normal_balance.toUpperCase()} • {totalAccounts} accounts
                  </Typography>
                </Box>
                <Chip 
                  label={`$${totals[key]?.toLocaleString() || '0'}`}
                  sx={{ 
                    backgroundColor: `${getAccountTypeColor(key)}20`,
                    color: getAccountTypeColor(key),
                    fontWeight: 'bold'
                  }}
                />
              </Box>
            </AccordionSummary>
            <AccordionDetails>
              {Object.entries(accountType.categories || {}).map(([catKey, category]: [string, AccountCategory]) => (
                <Box key={catKey} mb={3}>
                  <Typography variant="subtitle1" color="primary" gutterBottom sx={{ mb: 2 }}>
                    {category.name}
                  </Typography>
                  
                  <TableContainer component={Paper} sx={{ bgcolor: 'rgba(20, 27, 45, 0.5)', mb: 2 }}>
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableCell>Code</TableCell>
                          <TableCell>Account Name</TableCell>
                          <TableCell align="right">Current Balance</TableCell>
                          <TableCell align="right">Health</TableCell>
                          <TableCell align="center">Actions</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {category.accounts.map((account) => (
                      <TableRow key={account.code} hover>
                        <TableCell>
                          <Chip 
                            label={account.code}
                            size="small"
                            variant="outlined"
                            color="primary"
                          />
                        </TableCell>
                        <TableCell>
                          <Box>
                            <Typography variant="body2" fontWeight="bold">
                              {account.name}
                            </Typography>
                            {account.description && (
                              <Typography variant="caption" color="text.secondary">
                                {account.description}
                              </Typography>
                            )}
                          </Box>
                        </TableCell>
                        <TableCell align="right">
                          <Typography 
                            variant="body2"
                            fontWeight="bold"
                            color={(account.current_balance || 0) >= 0 ? 'inherit' : 'error'}
                          >
                            ${(account.current_balance || 0).toLocaleString()}
                          </Typography>
                        </TableCell>
                        <TableCell align="right">
                          <LinearProgress
                            variant="determinate"
                            value={Math.min(100, (Math.abs(account.current_balance || 0) / 50000) * 100)}
                            sx={{
                              width: 60,
                              height: 8,
                              borderRadius: 4,
                              backgroundColor: 'rgba(255,255,255,0.1)',
                              '& .MuiLinearProgress-bar': {
                                backgroundColor: Math.abs(account.current_balance || 0) > 25000 ? '#00e676' : '#ff9800'
                              }
                            }}
                          />
                        </TableCell>
                        <TableCell align="center">
                          <IconButton 
                            size="small" 
                            onClick={() => handleOpenDialog(account)}
                            sx={{ mr: 1 }}
                          >
                            <EditIcon />
                          </IconButton>
                          <IconButton 
                            size="small" 
                            onClick={() => handleDeleteAccount(account)}
                            color="error"
                          >
                            <DeleteIcon />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>
                ))}
              </AccordionDetails>
            </Accordion>
          )
        })}
        </div>

        {/* GAAP Compliance Alert */}
        <Alert severity="info" sx={{ mt: 3 }}>
          <Typography variant="body2">
            <strong>GAAP Compliance:</strong> All accounts follow Generally Accepted Accounting Principles. 
            Assets and Expenses have normal debit balances, while Liabilities, Equity, and Revenue have normal credit balances.
          </Typography>
        </Alert>

        {/* Add Account FAB */}
        <Fab
          color="primary"
          aria-label="add account"
          onClick={() => handleOpenDialog()}
          data-tutorial="create-account-button"
          sx={{
            position: 'fixed',
            bottom: 16,
            right: 16
          }}
        >
          <AddIcon />
        </Fab>

        {/* Add/Edit Account Dialog */}
        <Dialog 
          open={dialogOpen} 
          onClose={handleCloseDialog}
          maxWidth="sm"
          fullWidth
          disableAutoFocus
          disableEnforceFocus
          PaperProps={{
            sx: {
              bgcolor: 'rgba(20, 27, 45, 0.95)',
              backdropFilter: 'blur(20px)',
              border: '1px solid rgba(255,255,255,0.1)'
            }
          }}
        >
          <DialogTitle>
            {editingAccount ? 'Edit Account' : 'Add New Account'}
          </DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Account Code"
                  value={formData.code}
                  onChange={(e) => setFormData({...formData, code: e.target.value})}
                  placeholder="e.g., 1001"
                  disabled={!!editingAccount}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Account Category</InputLabel>
                  <Select
                    value={formData.account_category_id}
                    onChange={(e) => setFormData({...formData, account_category_id: e.target.value})}
                  >
                    {accountCategories.map((category: any) => (
                      <MenuItem key={category.id} value={category.id}>
                        {category.name} ({category.type_name})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Account Name"
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  placeholder="e.g., Cash in Bank"
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Description"
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  placeholder="Optional description"
                  multiline
                  rows={2}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseDialog}>Cancel</Button>
            <Button 
              onClick={handleSaveAccount}
              variant="contained"
              disabled={!formData.code || !formData.name || !formData.account_category_id}
            >
              {editingAccount ? 'Update' : 'Create'} Account
            </Button>
          </DialogActions>
        </Dialog>
      </Container>
    </Layout>
  )
}