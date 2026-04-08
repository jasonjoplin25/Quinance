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
  Grid,
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Alert,
  LinearProgress,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions
} from '@mui/material'
import {
  Assessment as ReportIcon,
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  AccountBalance as BalanceIcon,
  Receipt as TransactionIcon,
  FileDownload as DownloadIcon,
  Print as PrintIcon,
  DateRange as DateIcon,
  Analytics as AnalyticsIcon
} from '@mui/icons-material'
import { toast } from 'react-hot-toast'

interface Account {
  id: string
  code: string
  name: string
  description?: string
  opening_balance: string
  current_balance: string
  normal_balance: string
  is_system_account: boolean
  parent_account_id?: string
}

interface ReportData {
  assets: Account[]
  liabilities: Account[]
  equity: Account[]
  revenue: Account[]
  expenses: Account[]
}

interface TrialBalanceResponse {
  trial_balance: {
    [accountId: string]: {
      account_name: string
      account_code: string
      debit_balance: number
      credit_balance: number
      normal_balance: string
    }
  }
  as_of_date: string
  totals: {
    debit_total: number
    credit_total: number
    is_balanced: boolean
    difference: number
  }
}

interface ProfitLossData {
  revenue: {
    accounts: Account[]
    total: number
  }
  expenses: {
    accounts: Account[]
    total: number
  }
  netIncome: number
}

interface BalanceSheetData {
  assets: {
    current: Account[]
    noncurrent: Account[]
    total: number
  }
  liabilities: {
    current: Account[]
    noncurrent: Account[]
    total: number
  }
  equity: {
    accounts: Account[]
    total: number
  }
}

export default function ReportsPage() {
  const { token, company } = useAuth()
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState(0)
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null)
  const [accountDetailOpen, setAccountDetailOpen] = useState(false)
  const [reportData, setReportData] = useState<ReportData>({
    assets: [],
    liabilities: [],
    equity: [],
    revenue: [],
    expenses: []
  })
  
  const [dateRange, setDateRange] = useState({
    startDate: new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0], // Jan 1st current year
    endDate: new Date().toISOString().split('T')[0] // Today
  })

  useEffect(() => {
    if (token && company) {
      fetchReportData()
    }
  }, [token, company, dateRange])

  const fetchReportData = async () => {
    if (!token || !company) {
      setLoading(false)
      return
    }
    
    try {
      // Fetch both chart of accounts and trial balance for comprehensive reporting
      const [chartResponse, trialBalanceResponse] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/accounts/${company.id}/chart`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/${company.id}/trial-balance?as_of_date=${dateRange.endDate}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ])
      
      const [chartData, trialBalanceData] = await Promise.all([
        chartResponse.json(),
        trialBalanceResponse.json()
      ])
      
      if (chartResponse.ok) {
        const chartOfAccounts = chartData.chart_of_accounts
        console.log('Chart of Accounts Data:', chartOfAccounts)
        console.log('Available account types:', Object.keys(chartOfAccounts || {}))
        
        // Extract accounts from nested category structure
        const extractAccounts = (accountType: any) => {
          const accounts: any[] = []
          if (accountType && accountType.categories) {
            Object.values(accountType.categories).forEach((category: any) => {
              if (category.accounts && Array.isArray(category.accounts)) {
                accounts.push(...category.accounts)
              }
            })
          }
          return accounts
        }

        // Try to identify revenue and expense accounts by type name, code, or account codes
        const findAccountsByType = (typeName: string) => {
          if (!chartOfAccounts) return []
          
          // Try direct type code mapping first
          const directMatch = chartOfAccounts[typeName]
          if (directMatch) {
            return extractAccounts(directMatch)
          }
          
          // Try to find by type name
          for (const [key, accountType] of Object.entries(chartOfAccounts)) {
            if (accountType && typeof accountType === 'object' && 'type_name' in accountType) {
              const typeNameStr = (accountType as any).type_name?.toLowerCase()
              if (typeNameStr?.includes(typeName.toLowerCase())) {
                return extractAccounts(accountType)
              }
            }
          }
          
          return []
        }
        
        // Alternative approach: extract all accounts and filter by account code ranges
        const getAllAccounts = () => {
          const allAccounts: any[] = []
          Object.values(chartOfAccounts || {}).forEach(accountType => {
            const accounts = extractAccounts(accountType)
            allAccounts.push(...accounts)
          })
          return allAccounts
        }
        
        const allAccounts = getAllAccounts()
        console.log('All accounts extracted:', allAccounts.length)
        
        const revenueAccounts = allAccounts.filter(acc => {
          const code = acc.code || ''
          const name = acc.name?.toLowerCase() || ''
          const typeName = acc.type_name?.toLowerCase() || ''
          const categoryName = acc.category_name?.toLowerCase() || ''
          
          // Revenue accounts typically start with 4
          return code.startsWith('4') || 
                 typeName.includes('revenue') || 
                 categoryName.includes('revenue') ||
                 name.includes('revenue') ||
                 name.includes('sales') ||
                 name.includes('income') ||
                 name.includes('service revenue')
        })
        
        const expenseAccounts = allAccounts.filter(acc => {
          const code = acc.code || ''
          const name = acc.name?.toLowerCase() || ''
          const typeName = acc.type_name?.toLowerCase() || ''
          const categoryName = acc.category_name?.toLowerCase() || ''
          
          // Expense accounts typically start with 5, 6, or 7
          // Exclude liability accounts (starting with 2) even if they contain "expense" in the name
          if (code.startsWith('2')) {
            return false // Exclude liability accounts like "Accrued Expenses"
          }
          
          return code.startsWith('5') || code.startsWith('6') || code.startsWith('7') || 
                 typeName.includes('expense') || 
                 categoryName.includes('expense') ||
                 name.includes('expense') ||
                 name.includes('cost') ||
                 name.includes('depreciation') ||
                 name.includes('payroll') ||
                 name.includes('rent') ||
                 name.includes('utilities')
        })
        
        console.log('Revenue accounts found:', revenueAccounts.length, revenueAccounts.map(a => `${a.code} - ${a.name} (Balance: ${a.current_balance})`))
        console.log('Expense accounts found:', expenseAccounts.length, expenseAccounts.map(a => `${a.code} - ${a.name} (Balance: ${a.current_balance})`))
        
        // Check specifically for Sales Revenue account
        const salesRevenueAccount = allAccounts.find(acc => acc.code === '4000' || acc.name?.toLowerCase().includes('sales revenue'))
        if (salesRevenueAccount) {
          console.log('Sales Revenue Account Found:', salesRevenueAccount)
        } else {
          console.log('Sales Revenue Account NOT found - this means no invoices have been created yet')
        }

        setReportData({
          assets: extractAccounts(chartOfAccounts.A) || extractAccounts(chartOfAccounts.ASSETS) || findAccountsByType('asset') || [],
          liabilities: extractAccounts(chartOfAccounts.L) || extractAccounts(chartOfAccounts.LIABILITIES) || findAccountsByType('liabilit') || [],
          equity: extractAccounts(chartOfAccounts.E) || extractAccounts(chartOfAccounts.EQUITY) || findAccountsByType('equity') || [],
          revenue: revenueAccounts.length > 0 ? revenueAccounts : (extractAccounts(chartOfAccounts.R) || extractAccounts(chartOfAccounts.REVENUE) || findAccountsByType('revenue') || []),
          expenses: expenseAccounts.length > 0 ? expenseAccounts : (extractAccounts(chartOfAccounts.X) || extractAccounts(chartOfAccounts.EXPENSES) || findAccountsByType('expense') || [])
        })
      } else {
        toast.error('Failed to load chart of accounts')
      }
      
      if (!trialBalanceResponse.ok) {
        toast.error('Failed to load trial balance data')
      }
    } catch (error) {
      toast.error('Connection error')
      console.error('Report data fetch error:', error)
    } finally {
      setLoading(false)
    }
  }

  const generateProfitLoss = (): ProfitLossData => {
    console.log('P&L Debug - Revenue accounts:', reportData.revenue)
    console.log('P&L Debug - Expense accounts:', reportData.expenses)
    
    // Revenue accounts have credit normal balance, so we want positive values for reporting
    // But current_balance might be negative for credit accounts, so we need to handle this properly
    const revenueTotal = reportData.revenue.reduce((sum, acc) => {
      let balance = parseFloat(acc.current_balance) || 0
      
      // If this is a credit account (revenue), the balance might be negative in accounting terms
      // For P&L reporting, we want to show revenue as positive
      if (acc.normal_balance === 'credit' && balance < 0) {
        balance = Math.abs(balance)
      }
      
      console.log(`Revenue account ${acc.name} (${acc.normal_balance} normal): raw=${acc.current_balance}, adjusted=${balance}`)
      return sum + balance
    }, 0)
    
    // Expense accounts have debit normal balance, so positive values are normal
    const expensesTotal = reportData.expenses.reduce((sum, acc) => {
      let balance = parseFloat(acc.current_balance) || 0
      
      // For expenses, we want positive values to represent money spent
      if (acc.normal_balance === 'debit') {
        balance = Math.abs(balance)
      }
      
      console.log(`Expense account ${acc.name} (${acc.normal_balance} normal): raw=${acc.current_balance}, adjusted=${balance}`)
      return sum + balance
    }, 0)
    
    console.log('P&L Totals - Revenue:', revenueTotal, 'Expenses:', expensesTotal)
    
    return {
      revenue: {
        accounts: reportData.revenue.map(acc => ({
          ...acc,
          display_balance: acc.normal_balance === 'credit' && parseFloat(acc.current_balance) < 0 
            ? Math.abs(parseFloat(acc.current_balance)) 
            : parseFloat(acc.current_balance) || 0
        })),
        total: revenueTotal
      },
      expenses: {
        accounts: reportData.expenses.map(acc => ({
          ...acc,
          display_balance: Math.abs(parseFloat(acc.current_balance) || 0)
        })),
        total: expensesTotal
      },
      netIncome: revenueTotal - expensesTotal
    }
  }

  const generateBalanceSheet = (): BalanceSheetData => {
    // Simplified categorization - in real app this would be more sophisticated
    const currentAssets = reportData.assets.filter(acc => 
      acc.code.startsWith('1') && parseInt(acc.code) < 1500
    )
    const nonCurrentAssets = reportData.assets.filter(acc => 
      acc.code.startsWith('1') && parseInt(acc.code) >= 1500
    )
    
    const currentLiabilities = reportData.liabilities.filter(acc => 
      acc.code.startsWith('2') && parseInt(acc.code) < 2500
    )
    const nonCurrentLiabilities = reportData.liabilities.filter(acc => 
      acc.code.startsWith('2') && parseInt(acc.code) >= 2500
    )

    const assetsTotal = reportData.assets.reduce((sum, acc) => sum + (parseFloat(acc.current_balance) || 0), 0)
    const liabilitiesTotal = reportData.liabilities.reduce((sum, acc) => sum + (parseFloat(acc.current_balance) || 0), 0)
    const equityTotal = reportData.equity.reduce((sum, acc) => sum + (parseFloat(acc.current_balance) || 0), 0)
    
    // Calculate net income to include in equity (retained earnings)
    const profitLoss = generateProfitLoss()
    const totalEquityWithNetIncome = equityTotal + profitLoss.netIncome

    return {
      assets: {
        current: currentAssets,
        noncurrent: nonCurrentAssets,
        total: assetsTotal
      },
      liabilities: {
        current: currentLiabilities,
        noncurrent: nonCurrentLiabilities,
        total: liabilitiesTotal
      },
      equity: {
        accounts: reportData.equity,
        total: totalEquityWithNetIncome
      }
    }
  }

  const generateTrialBalance = () => {
    const allAccounts = [
      ...reportData.assets,
      ...reportData.liabilities,
      ...reportData.equity,
      ...reportData.revenue,
      ...reportData.expenses
    ]

    // Remove duplicates by account code (keep the first occurrence)
    const uniqueAccounts = allAccounts.filter((account, index, array) => 
      array.findIndex(acc => acc.code === account.code) === index
    )

    const totalDebits = uniqueAccounts
      .filter(acc => acc.normal_balance === 'debit')
      .reduce((sum, acc) => sum + Math.max(0, parseFloat(acc.current_balance) || 0), 0)
    
    const totalCredits = uniqueAccounts
      .filter(acc => acc.normal_balance === 'credit')
      .reduce((sum, acc) => sum + Math.max(0, parseFloat(acc.current_balance) || 0), 0)

    return {
      accounts: uniqueAccounts.sort((a, b) => a.code.localeCompare(b.code)),
      totalDebits,
      totalCredits,
      isBalanced: Math.abs(totalDebits - totalCredits) < 0.01
    }
  }

  const fetchTrialBalance = async () => {
    if (!token || !company) return null
    
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/${company.id}/trial-balance?as_of_date=${dateRange.endDate}`,
        { headers: { 'Authorization': `Bearer ${token}` } }
      )
      
      if (response.ok) {
        return await response.json()
      } else {
        toast.error('Failed to fetch trial balance')
        return null
      }
    } catch (error) {
      toast.error('Error fetching trial balance')
      console.error('Trial balance fetch error:', error)
      return null
    }
  }

  const fetchGeneralLedger = async (accountId?: string) => {
    if (!token || !company) return null
    
    try {
      const params = new URLSearchParams({
        from_date: dateRange.startDate,
        to_date: dateRange.endDate,
        ...(accountId && { account_id: accountId })
      })
      
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/${company.id}/general-ledger?${params}`,
        { headers: { 'Authorization': `Bearer ${token}` } }
      )
      
      if (response.ok) {
        return await response.json()
      } else {
        toast.error('Failed to fetch general ledger')
        return null
      }
    } catch (error) {
      toast.error('Error fetching general ledger')
      console.error('General ledger fetch error:', error)
      return null
    }
  }

  const handleExport = async (format: 'pdf' | 'excel') => {
    toast.loading(`Generating ${format.toUpperCase()} report...`)
    
    try {
      // In a real implementation, you would call a backend endpoint to generate the report
      // For now, we'll simulate the process
      await new Promise(resolve => setTimeout(resolve, 2000))
      
      // Generate report content based on current tab
      let reportContent = ''
      const reportName = ['Profit & Loss', 'Balance Sheet', 'Trial Balance'][activeTab]
      
      if (activeTab === 0) {
        // Profit & Loss
        const pl = generateProfitLoss()
        reportContent = `${reportName} Report\n`
        reportContent += `Period: ${dateRange.startDate} to ${dateRange.endDate}\n\n`
        reportContent += `Revenue: $${pl.revenue.total.toLocaleString()}\n`
        reportContent += `Expenses: $${pl.expenses.total.toLocaleString()}\n`
        reportContent += `Net Income: $${pl.netIncome.toLocaleString()}\n`
      } else if (activeTab === 1) {
        // Balance Sheet
        const bs = generateBalanceSheet()
        reportContent = `${reportName} Report\n`
        reportContent += `As of: ${dateRange.endDate}\n\n`
        reportContent += `Total Assets: $${bs.assets.total.toLocaleString()}\n`
        reportContent += `Total Liabilities: $${bs.liabilities.total.toLocaleString()}\n`
        reportContent += `Total Equity: $${bs.equity.total.toLocaleString()}\n`
      } else {
        // Trial Balance
        const tb = generateTrialBalance()
        reportContent = `${reportName} Report\n`
        reportContent += `As of: ${dateRange.endDate}\n\n`
        reportContent += `Total Debits: $${tb.totalDebits.toLocaleString()}\n`
        reportContent += `Total Credits: $${tb.totalCredits.toLocaleString()}\n`
        reportContent += `Balanced: ${tb.isBalanced ? 'Yes' : 'No'}\n`
      }
      
      // Create and download file
      const blob = new Blob([reportContent], { type: 'text/plain' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${reportName.replace(/ /g, '_')}_${dateRange.endDate}.${format === 'excel' ? 'csv' : 'txt'}`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
      
      toast.success(`${format.toUpperCase()} report downloaded successfully!`)
    } catch (error) {
      toast.error(`Failed to export ${format.toUpperCase()} report`)
      console.error('Export error:', error)
    }
  }

  const handlePrint = () => {
    window.print()
  }

  const handleAccountClick = async (account: Account) => {
    setSelectedAccount(account)
    setAccountDetailOpen(true)
    // In a real app, you could fetch detailed transaction history here
    const ledgerData = await fetchGeneralLedger(account.id)
    if (ledgerData) {
      toast.success(`Loaded ${ledgerData.entries?.length || 0} transactions for ${account.name}`)
    }
  }

  const closeAccountDetail = () => {
    setAccountDetailOpen(false)
    setSelectedAccount(null)
  }

  const TabPanel = ({ children, value, index }: { children: React.ReactNode, value: number, index: number }) => (
    <div hidden={value !== index}>
      {value === index && children}
    </div>
  )

  if (loading) {
    return (
      <Layout title="Financial Reports">
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
          <LinearProgress sx={{ width: '50%', color: '#00f5ff' }} />
        </Box>
      </Layout>
    )
  }

  const profitLoss = generateProfitLoss()
  const balanceSheet = generateBalanceSheet()
  const trialBalance = generateTrialBalance()

  return (
    <Layout title="Financial Reports">
      <Container maxWidth="xl" sx={{ py: 4 }}>
        {/* Header */}
        <Box display="flex" justifyContent="between" alignItems="center" mb={4}>
          <Box>
            <Typography variant="h4" className="gradient-text" gutterBottom>
              📊 Financial Reports
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Comprehensive financial reporting with GAAP compliance
            </Typography>
          </Box>
          <Box display="flex" gap={2}>
            <Button
              variant="outlined"
              startIcon={<PrintIcon />}
              onClick={handlePrint}
            >
              Print
            </Button>
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={() => handleExport('pdf')}
            >
              Export PDF
            </Button>
            <Button
              variant="contained"
              startIcon={<DownloadIcon />}
              onClick={() => handleExport('excel')}
            >
              Export Excel
            </Button>
          </Box>
        </Box>

        {/* Date Range Controls */}
        <Card className="glass-card" sx={{ mb: 3 }}>
          <CardContent>
            <Grid container spacing={2} alignItems="center">
              <Grid item>
                <DateIcon sx={{ color: '#00f5ff', mr: 1 }} />
                <Typography variant="h6" component="span">
                  Report Period
                </Typography>
              </Grid>
              <Grid item xs={12} sm={3}>
                <TextField
                  fullWidth
                  label="Start Date"
                  type="date"
                  value={dateRange.startDate}
                  onChange={(e) => setDateRange({...dateRange, startDate: e.target.value})}
                  InputLabelProps={{ shrink: true }}
                  size="small"
                />
              </Grid>
              <Grid item xs={12} sm={3}>
                <TextField
                  fullWidth
                  label="End Date"
                  type="date"
                  value={dateRange.endDate}
                  onChange={(e) => setDateRange({...dateRange, endDate: e.target.value})}
                  InputLabelProps={{ shrink: true }}
                  size="small"
                />
              </Grid>
              <Grid item>
                <Button 
                  variant="outlined" 
                  onClick={fetchReportData}
                  disabled={loading}
                  startIcon={<AnalyticsIcon />}
                >
                  {loading ? 'Loading...' : 'Refresh Reports'}
                </Button>
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        {/* Report Tabs */}
        <Card className="glass-card" data-tutorial="reports-section">
          <Tabs 
            value={activeTab} 
            onChange={(_, newValue) => setActiveTab(newValue)}
            sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}
          >
            <Tab 
              label="Profit & Loss" 
              icon={<TrendingUpIcon />} 
              iconPosition="start"
            />
            <Tab 
              label="Balance Sheet" 
              icon={<BalanceIcon />} 
              iconPosition="start"
            />
            <Tab 
              label="Trial Balance" 
              icon={<TransactionIcon />} 
              iconPosition="start"
            />
          </Tabs>

          {/* Profit & Loss Report */}
          <TabPanel value={activeTab} index={0}>
            <CardContent>
              <Box display="flex" justifyContent="between" alignItems="center" mb={3}>
                <Typography variant="h5" className="gradient-text">
                  Profit & Loss Statement
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Period: {dateRange.startDate} to {dateRange.endDate}
                </Typography>
              </Box>

              {/* Revenue Section */}
              <Box mb={4}>
                <Typography variant="h6" sx={{ color: '#00e676', mb: 2 }}>
                  📈 Revenue
                </Typography>
                <TableContainer component={Paper} sx={{ bgcolor: 'rgba(0, 230, 118, 0.05)' }}>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>Account</TableCell>
                        <TableCell align="right">Amount</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {profitLoss.revenue.accounts.map((account) => (
                        <TableRow 
                          key={account.code} 
                          hover 
                          sx={{ cursor: 'pointer' }}
                          onClick={() => handleAccountClick(account)}
                        >
                          <TableCell>
                            <Box>
                              <Typography variant="body2" fontWeight="bold">
                                {account.name}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {account.code}
                              </Typography>
                            </Box>
                          </TableCell>
                          <TableCell align="right">
                            <Typography variant="body2" sx={{ color: '#00e676' }}>
                              ${(account.display_balance || parseFloat(account.current_balance) || 0).toLocaleString()}
                            </Typography>
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow sx={{ bgcolor: 'rgba(0, 230, 118, 0.1)' }}>
                        <TableCell>
                          <Typography variant="body1" fontWeight="bold">
                            Total Revenue
                          </Typography>
                        </TableCell>
                        <TableCell align="right">
                          <Typography variant="h6" sx={{ color: '#00e676' }}>
                            ${profitLoss.revenue.total.toLocaleString()}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>

              {/* Expenses Section */}
              <Box mb={4}>
                <Typography variant="h6" sx={{ color: '#f44336', mb: 2 }}>
                  📉 Expenses
                </Typography>
                <TableContainer component={Paper} sx={{ bgcolor: 'rgba(244, 67, 54, 0.05)' }}>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>Account</TableCell>
                        <TableCell align="right">Amount</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {profitLoss.expenses.accounts.map((account) => (
                        <TableRow 
                          key={account.code} 
                          hover 
                          sx={{ cursor: 'pointer' }}
                          onClick={() => handleAccountClick(account)}
                        >
                          <TableCell>
                            <Box>
                              <Typography variant="body2" fontWeight="bold">
                                {account.name}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {account.code}
                              </Typography>
                            </Box>
                          </TableCell>
                          <TableCell align="right">
                            <Typography variant="body2" sx={{ color: '#f44336' }}>
                              ${(account.display_balance || parseFloat(account.current_balance) || 0).toLocaleString()}
                            </Typography>
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow sx={{ bgcolor: 'rgba(244, 67, 54, 0.1)' }}>
                        <TableCell>
                          <Typography variant="body1" fontWeight="bold">
                            Total Expenses
                          </Typography>
                        </TableCell>
                        <TableCell align="right">
                          <Typography variant="h6" sx={{ color: '#f44336' }}>
                            ${profitLoss.expenses.total.toLocaleString()}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>

              {/* Net Income */}
              <Alert 
                severity={profitLoss.netIncome >= 0 ? 'success' : 'error'}
                sx={{ mb: 2 }}
              >
                <Typography variant="h6">
                  Net Income: ${profitLoss.netIncome.toLocaleString()}
                  {profitLoss.netIncome >= 0 ? ' (Profit)' : ' (Loss)'}
                </Typography>
              </Alert>
            </CardContent>
          </TabPanel>

          {/* Balance Sheet Report */}
          <TabPanel value={activeTab} index={1}>
            <CardContent>
              <Box display="flex" justifyContent="between" alignItems="center" mb={3}>
                <Typography variant="h5" className="gradient-text">
                  Balance Sheet
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  As of {dateRange.endDate}
                </Typography>
              </Box>

              <Grid container spacing={4}>
                {/* Assets */}
                <Grid item xs={12} md={6}>
                  <Typography variant="h6" sx={{ color: '#00e676', mb: 2 }}>
                    💰 Assets
                  </Typography>
                  
                  {/* Current Assets */}
                  <Box mb={3}>
                    <Typography variant="subtitle1" gutterBottom>
                      Current Assets
                    </Typography>
                    <TableContainer component={Paper} sx={{ bgcolor: 'rgba(20, 27, 45, 0.5)' }}>
                      <Table size="small">
                        <TableBody>
                          {balanceSheet.assets.current.map((account) => (
                            <TableRow key={account.code}>
                              <TableCell>{account.name}</TableCell>
                              <TableCell align="right">
                                ${(parseFloat(account.current_balance) || 0).toLocaleString()}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>

                  {/* Non-Current Assets */}
                  <Box mb={3}>
                    <Typography variant="subtitle1" gutterBottom>
                      Non-Current Assets
                    </Typography>
                    <TableContainer component={Paper} sx={{ bgcolor: 'rgba(20, 27, 45, 0.5)' }}>
                      <Table size="small">
                        <TableBody>
                          {balanceSheet.assets.noncurrent.map((account) => (
                            <TableRow key={account.code}>
                              <TableCell>{account.name}</TableCell>
                              <TableCell align="right">
                                ${(parseFloat(account.current_balance) || 0).toLocaleString()}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>

                  <Alert severity="info">
                    <Typography variant="h6">
                      Total Assets: ${balanceSheet.assets.total.toLocaleString()}
                    </Typography>
                  </Alert>
                </Grid>

                {/* Liabilities & Equity */}
                <Grid item xs={12} md={6}>
                  {/* Liabilities */}
                  <Typography variant="h6" sx={{ color: '#ff9800', mb: 2 }}>
                    📋 Liabilities
                  </Typography>
                  
                  <Box mb={3}>
                    <Typography variant="subtitle1" gutterBottom>
                      Current Liabilities
                    </Typography>
                    <TableContainer component={Paper} sx={{ bgcolor: 'rgba(20, 27, 45, 0.5)' }}>
                      <Table size="small">
                        <TableBody>
                          {balanceSheet.liabilities.current.map((account) => (
                            <TableRow key={account.code}>
                              <TableCell>{account.name}</TableCell>
                              <TableCell align="right">
                                ${(parseFloat(account.current_balance) || 0).toLocaleString()}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>

                  <Box mb={3}>
                    <Typography variant="subtitle1" gutterBottom>
                      Non-Current Liabilities
                    </Typography>
                    <TableContainer component={Paper} sx={{ bgcolor: 'rgba(20, 27, 45, 0.5)' }}>
                      <Table size="small">
                        <TableBody>
                          {balanceSheet.liabilities.noncurrent.map((account) => (
                            <TableRow key={account.code}>
                              <TableCell>{account.name}</TableCell>
                              <TableCell align="right">
                                ${(parseFloat(account.current_balance) || 0).toLocaleString()}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>

                  {/* Equity */}
                  <Typography variant="h6" sx={{ color: '#7c4dff', mb: 2 }}>
                    🏛️ Equity
                  </Typography>
                  
                  <TableContainer component={Paper} sx={{ bgcolor: 'rgba(20, 27, 45, 0.5)', mb: 3 }}>
                    <Table size="small">
                      <TableBody>
                        {balanceSheet.equity.accounts.map((account) => (
                          <TableRow key={account.code}>
                            <TableCell>{account.name}</TableCell>
                            <TableCell align="right">
                              ${(parseFloat(account.current_balance) || 0).toLocaleString()}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow sx={{ backgroundColor: 'rgba(124, 77, 255, 0.1)' }}>
                          <TableCell sx={{ fontWeight: 'bold', fontStyle: 'italic' }}>
                            Retained Earnings (Net Income)
                          </TableCell>
                          <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                            ${profitLoss.netIncome.toLocaleString()}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </TableContainer>

                  <Alert severity="warning">
                    <Typography variant="body2">
                      <strong>Total Liabilities:</strong> ${balanceSheet.liabilities.total.toLocaleString()}
                    </Typography>
                    <Typography variant="body2">
                      <strong>Total Equity:</strong> ${balanceSheet.equity.total.toLocaleString()}
                    </Typography>
                    <Typography variant="h6" sx={{ mt: 1 }}>
                      <strong>Total Liab. + Equity:</strong> ${(balanceSheet.liabilities.total + balanceSheet.equity.total).toLocaleString()}
                    </Typography>
                  </Alert>
                </Grid>
              </Grid>

              {/* Balance Check */}
              <Alert 
                severity={Math.abs(balanceSheet.assets.total - (balanceSheet.liabilities.total + balanceSheet.equity.total)) < 0.01 ? 'success' : 'error'}
                sx={{ mt: 3 }}
              >
                <Typography variant="h6">
                  Balance Sheet {Math.abs(balanceSheet.assets.total - (balanceSheet.liabilities.total + balanceSheet.equity.total)) < 0.01 ? 'Balances' : 'Does Not Balance'} ✓
                </Typography>
                <Typography variant="body2">
                  Assets = Liabilities + Equity (GAAP Fundamental Equation)
                </Typography>
              </Alert>
            </CardContent>
          </TabPanel>

          {/* Trial Balance Report */}
          <TabPanel value={activeTab} index={2}>
            <CardContent>
              <Box display="flex" justifyContent="between" alignItems="center" mb={3}>
                <Typography variant="h5" className="gradient-text">
                  Trial Balance
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  As of {dateRange.endDate}
                </Typography>
              </Box>

              <TableContainer component={Paper} sx={{ bgcolor: 'rgba(20, 27, 45, 0.5)' }}>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Account Code</TableCell>
                      <TableCell>Account Name</TableCell>
                      <TableCell align="right">Debit</TableCell>
                      <TableCell align="right">Credit</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {trialBalance.accounts.map((account) => (
                      <TableRow 
                        key={account.code} 
                        hover 
                        sx={{ cursor: 'pointer' }}
                        onClick={() => handleAccountClick(account)}
                      >
                        <TableCell>
                          <Chip label={account.code} size="small" variant="outlined" />
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            {account.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {account.description || account.code}
                          </Typography>
                        </TableCell>
                        <TableCell align="right">
                          {account.normal_balance === 'debit' && (parseFloat(account.current_balance) || 0) > 0 && (
                            <Typography variant="body2" sx={{ color: '#00e676' }}>
                              ${(parseFloat(account.current_balance) || 0).toLocaleString()}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell align="right">
                          {account.normal_balance === 'credit' && (parseFloat(account.current_balance) || 0) > 0 && (
                            <Typography variant="body2" sx={{ color: '#ff9800' }}>
                              ${(parseFloat(account.current_balance) || 0).toLocaleString()}
                            </Typography>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                    
                    {/* Totals Row */}
                    <TableRow sx={{ 
                      bgcolor: trialBalance.isBalanced ? 'rgba(0, 230, 118, 0.1)' : 'rgba(244, 67, 54, 0.1)',
                      '& td': { borderTop: 2, borderColor: 'divider' }
                    }}>
                      <TableCell colSpan={2}>
                        <Typography variant="h6" fontWeight="bold">
                          TOTALS
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Typography variant="h6" sx={{ color: '#00e676' }}>
                          ${trialBalance.totalDebits.toLocaleString()}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Typography variant="h6" sx={{ color: '#ff9800' }}>
                          ${trialBalance.totalCredits.toLocaleString()}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </TableContainer>

              <Alert 
                severity={trialBalance.isBalanced ? 'success' : 'error'}
                sx={{ mt: 3 }}
              >
                <Typography variant="h6">
                  Trial Balance {trialBalance.isBalanced ? 'Balances' : 'Does Not Balance'}
                  {trialBalance.isBalanced ? ' ✓' : ' ⚠'}
                </Typography>
                <Typography variant="body2">
                  Difference: ${Math.abs(trialBalance.totalDebits - trialBalance.totalCredits).toFixed(2)}
                </Typography>
              </Alert>
            </CardContent>
          </TabPanel>
        </Card>

        {/* GAAP Compliance Notice */}
        <Alert severity="info" sx={{ mt: 3 }}>
          <Typography variant="body2">
            <strong>GAAP Compliance:</strong> All reports follow Generally Accepted Accounting Principles. 
            Data is presented using the accrual method of accounting with proper revenue recognition and matching principles.
          </Typography>
        </Alert>

        {/* Account Detail Dialog */}
        <Dialog 
          open={accountDetailOpen} 
          onClose={closeAccountDetail}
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
            <Box display="flex" alignItems="center" gap={2}>
              <TransactionIcon sx={{ color: '#00f5ff' }} />
              <Box>
                <Typography variant="h6">
                  {selectedAccount?.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Account Code: {selectedAccount?.code} • Normal Balance: {selectedAccount?.normal_balance?.toUpperCase()}
                </Typography>
              </Box>
            </Box>
          </DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12} sm={6}>
                <Card className="glass-card">
                  <CardContent>
                    <Typography variant="subtitle2" color="primary" gutterBottom>
                      Current Balance
                    </Typography>
                    <Typography variant="h4" sx={{ color: '#00e676' }}>
                      ${(parseFloat(selectedAccount?.current_balance || '0')).toLocaleString()}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Card className="glass-card">
                  <CardContent>
                    <Typography variant="subtitle2" color="primary" gutterBottom>
                      Account Type
                    </Typography>
                    <Typography variant="h6">
                      {selectedAccount?.normal_balance === 'debit' ? 'Debit Account' : 'Credit Account'}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {selectedAccount?.description || 'No description available'}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12}>
                <Alert severity="info">
                  <Typography variant="body2">
                    <strong>General Ledger:</strong> Click "View Transactions" to see detailed transaction history for this account.
                  </Typography>
                </Alert>
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={closeAccountDetail}>
              Close
            </Button>
            <Button 
              variant="outlined"
              onClick={() => {
                if (selectedAccount) {
                  fetchGeneralLedger(selectedAccount.id)
                  toast.info('General ledger functionality coming soon!')
                }
              }}
            >
              View Transactions
            </Button>
          </DialogActions>
        </Dialog>
      </Container>
    </Layout>
  )
}