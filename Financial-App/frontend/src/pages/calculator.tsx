import React, { useState, useEffect } from 'react'
import Layout from '../components/Layout'
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  Grid,
  TextField,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Paper,
  Divider,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  useTheme,
  IconButton,
  InputAdornment
} from '@mui/material'
import {
  Calculate as CalculateIcon,
  TrendingUp as TrendingUpIcon,
  Clear as ClearIcon,
  Percent as PercentIcon,
  AttachMoney as MoneyIcon,
  Schedule as TimeIcon,
  Analytics as AnalyticsIcon,
  Functions as FunctionIcon
} from '@mui/icons-material'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'

interface CalculatorState {
  display: string
  previousValue: number | null
  operation: string | null
  waitingForNewValue: boolean
}

interface CompoundInterestData {
  principal: number
  interestRate: number
  compoundFrequency: number
  timeMonths: number
}

interface ProjectionData {
  month: number
  amount: number
  interestEarned: number
  totalInterest: number
}

export default function Calculator() {
  const theme = useTheme()

  // Simple Calculator State
  const [calc, setCalc] = useState<CalculatorState>({
    display: '0',
    previousValue: null,
    operation: null,
    waitingForNewValue: false
  })

  const [pressedKey, setPressedKey] = useState<string | null>(null)

  // Compound Interest State
  const [compoundData, setCompoundData] = useState<CompoundInterestData>({
    principal: 1000,
    interestRate: 5,
    compoundFrequency: 12, // Monthly
    timeMonths: 12
  })

  const [projections, setProjections] = useState<ProjectionData[]>([])
  const [chartData, setChartData] = useState<Array<{month: number, amount: number}>>([])

  // Calculator button configuration
  const calculatorButtons = [
    ['C', '±', '%', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '-'],
    ['1', '2', '3', '+'],
    ['0', '.', '=']
  ]

  const frequencyOptions = [
    { value: 365, label: 'Daily', description: 'Daily compounding' },
    { value: 52, label: 'Weekly', description: 'Weekly compounding' },
    { value: 12, label: 'Monthly', description: 'Monthly compounding' },
    { value: 4, label: 'Quarterly', description: 'Quarterly compounding' },
    { value: 1, label: 'Annually', description: 'Annual compounding' }
  ]

  // Simple Calculator Functions
  const inputNumber = (num: string) => {
    if (calc.waitingForNewValue) {
      setCalc(prev => ({
        ...prev,
        display: num,
        waitingForNewValue: false
      }))
    } else {
      setCalc(prev => ({
        ...prev,
        display: prev.display === '0' ? num : prev.display + num
      }))
    }
  }

  const inputOperation = (operation: string) => {
    const currentValue = parseFloat(calc.display)

    if (calc.previousValue === null) {
      setCalc(prev => ({
        ...prev,
        previousValue: currentValue,
        operation,
        waitingForNewValue: true
      }))
    } else if (calc.operation && !calc.waitingForNewValue) {
      const result = performCalculation()
      setCalc({
        display: String(result),
        previousValue: result,
        operation,
        waitingForNewValue: true
      })
    } else {
      setCalc(prev => ({
        ...prev,
        operation,
        waitingForNewValue: true
      }))
    }
  }

  const performCalculation = (): number => {
    const current = parseFloat(calc.display)
    const previous = calc.previousValue || 0

    switch (calc.operation) {
      case '+':
        return previous + current
      case '-':
        return previous - current
      case '×':
        return previous * current
      case '÷':
        return previous / current
      case '%':
        return previous % current
      default:
        return current
    }
  }

  const calculate = () => {
    if (calc.operation && calc.previousValue !== null) {
      const result = performCalculation()
      setCalc({
        display: String(result),
        previousValue: null,
        operation: null,
        waitingForNewValue: true
      })
    }
  }

  const clearCalculator = () => {
    setCalc({
      display: '0',
      previousValue: null,
      operation: null,
      waitingForNewValue: false
    })
  }

  const inputDecimal = () => {
    if (calc.waitingForNewValue) {
      setCalc(prev => ({
        ...prev,
        display: '0.',
        waitingForNewValue: false
      }))
    } else if (calc.display.indexOf('.') === -1) {
      setCalc(prev => ({
        ...prev,
        display: prev.display + '.'
      }))
    }
  }

  const toggleSign = () => {
    const value = parseFloat(calc.display)
    setCalc(prev => ({
      ...prev,
      display: String(value * -1)
    }))
  }

  const handleButtonPress = (button: string) => {
    if (button === 'C') {
      clearCalculator()
    } else if (button === '=') {
      calculate()
    } else if (button === '.') {
      inputDecimal()
    } else if (button === '±') {
      toggleSign()
    } else if (['+', '-', '×', '÷', '%'].includes(button)) {
      inputOperation(button)
    } else {
      inputNumber(button)
    }
  }

  // Visual feedback for key presses
  const showKeyPress = (buttonLabel: string) => {
    setPressedKey(buttonLabel)
    setTimeout(() => setPressedKey(null), 150)
  }

  // Keyboard event handler
  const handleKeyPress = (event: KeyboardEvent) => {
    event.preventDefault()
    
    const key = event.key
    
    // Numbers 0-9
    if (/^[0-9]$/.test(key)) {
      showKeyPress(key)
      inputNumber(key)
    }
    // Decimal point
    else if (key === '.' || key === ',') {
      showKeyPress('.')
      inputDecimal()
    }
    // Operations
    else if (key === '+') {
      showKeyPress('+')
      inputOperation('+')
    }
    else if (key === '-') {
      showKeyPress('-')
      inputOperation('-')
    }
    else if (key === '*') {
      showKeyPress('×')
      inputOperation('×')
    }
    else if (key === '/') {
      showKeyPress('÷')
      inputOperation('÷')
    }
    else if (key === '%') {
      showKeyPress('%')
      inputOperation('%')
    }
    // Equals
    else if (key === 'Enter' || key === '=') {
      showKeyPress('=')
      calculate()
    }
    // Clear
    else if (key === 'Escape' || key === 'Delete' || key.toLowerCase() === 'c') {
      showKeyPress('C')
      clearCalculator()
    }
    // Backspace (delete last digit)
    else if (key === 'Backspace') {
      if (calc.display !== '0' && !calc.waitingForNewValue) {
        const newDisplay = calc.display.slice(0, -1)
        setCalc(prev => ({
          ...prev,
          display: newDisplay === '' ? '0' : newDisplay
        }))
      }
    }
  }

  // Add keyboard event listener
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Only handle calculator keys when the calculator is in view
      // Check if we're focused on an input field, if so, don't interfere
      const activeElement = document.activeElement
      const isInputFocused = activeElement?.tagName === 'INPUT' || 
                           activeElement?.tagName === 'TEXTAREA' || 
                           activeElement?.getAttribute('contenteditable') === 'true'
      
      if (!isInputFocused) {
        handleKeyPress(event)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [calc]) // Include calc in dependencies so the handler has access to current state

  // Compound Interest Calculations
  const calculateCompoundInterest = () => {
    const { principal, interestRate, compoundFrequency, timeMonths } = compoundData
    const ratePerPeriod = interestRate / 100 // This is now the rate per compounding period
    
    const projectionData: ProjectionData[] = []
    const chartPoints: Array<{month: number, amount: number}> = []
    
    // Calculate how many compounding periods based on frequency and months
    const totalPeriods = Math.floor((timeMonths * compoundFrequency) / 12)

    for (let period = 0; period <= totalPeriods; period++) {
      const amount = principal * Math.pow(1 + ratePerPeriod, period)
      const totalInterest = amount - principal
      const periodInterest = period === 0 ? 0 : amount - (projectionData[period - 1]?.amount || principal)
      const currentMonth = Math.round((period * 12) / compoundFrequency)

      projectionData.push({
        month: currentMonth,
        amount,
        interestEarned: periodInterest,
        totalInterest
      })

      chartPoints.push({
        month: currentMonth,
        amount: Math.round(amount * 100) / 100
      })
    }

    setProjections(projectionData)
    setChartData(chartPoints)
  }

  useEffect(() => {
    calculateCompoundInterest()
  }, [compoundData])

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount)
  }

  const getButtonColor = (button: string) => {
    if (button === 'C') return theme.palette.error.main
    if (['÷', '×', '-', '+', '=', '%'].includes(button)) return theme.palette.primary.main
    if (button === '±' || button === '.') return theme.palette.secondary.main
    return theme.palette.text.primary
  }

  const getButtonBg = (button: string) => {
    if (button === 'C') return 'rgba(244, 67, 54, 0.1)'
    if (['÷', '×', '-', '+', '=', '%'].includes(button)) return 'rgba(0, 245, 255, 0.1)'
    if (button === '±' || button === '.') return 'rgba(124, 77, 255, 0.1)'
    return 'rgba(255, 255, 255, 0.05)'
  }

  return (
    <Layout title="Financial Calculator">
      <Container maxWidth="xl" sx={{ py: 4 }}>
        {/* Header */}
        <Box textAlign="center" mb={4}>
          <Typography variant="h3" gutterBottom className="gradient-text">
            <CalculateIcon sx={{ mr: 2, fontSize: 'inherit' }} />
            Financial Calculator
          </Typography>
          <Typography variant="h6" color="text.secondary">
            Simple Calculator & Compound Interest Calculator with Projections
          </Typography>
        </Box>

        <Grid container spacing={4}>
          {/* Simple Calculator */}
          <Grid item xs={12} lg={5}>
            <Card className="glass-card">
              <CardContent>
                <Box display="flex" alignItems="center" mb={1}>
                  <FunctionIcon sx={{ mr: 2, color: theme.palette.primary.main }} />
                  <Typography variant="h5" className="gradient-text">
                    Simple Calculator
                  </Typography>
                </Box>
                
                <Typography variant="caption" color="text.secondary" mb={3} display="block">
                  💡 Use your keyboard: Numbers, +, -, *, /, Enter (=), Esc (Clear), Backspace
                </Typography>

                {/* Display */}
                <Paper
                  sx={{
                    p: 3,
                    mb: 3,
                    bgcolor: 'rgba(10, 14, 26, 0.8)',
                    border: '1px solid rgba(0, 245, 255, 0.2)',
                    textAlign: 'right'
                  }}
                >
                  <Typography
                    variant="h3"
                    sx={{
                      fontFamily: 'monospace',
                      color: theme.palette.primary.main,
                      minHeight: '1.2em',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    {calc.display}
                  </Typography>
                </Paper>

                {/* Calculator Buttons */}
                <Grid container spacing={1}>
                  {calculatorButtons.map((row, rowIndex) => (
                    <Grid container item xs={12} spacing={1} key={rowIndex}>
                      {row.map((button, colIndex) => (
                        <Grid item xs={button === '0' ? 6 : 3} key={colIndex}>
                          <Button
                            fullWidth
                            variant="contained"
                            onClick={() => handleButtonPress(button)}
                            sx={{
                              height: 60,
                              fontSize: '1.2rem',
                              fontWeight: 600,
                              bgcolor: pressedKey === button ? getButtonColor(button) : getButtonBg(button),
                              color: pressedKey === button ? 'black' : getButtonColor(button),
                              border: `1px solid ${getButtonColor(button)}20`,
                              transform: pressedKey === button ? 'scale(0.95)' : 'scale(1)',
                              boxShadow: pressedKey === button ? 'inset 0 2px 4px rgba(0,0,0,0.3)' : 'none',
                              '&:hover': {
                                bgcolor: getButtonBg(button),
                                opacity: 0.8,
                                transform: 'scale(0.98)'
                              },
                              transition: 'all 0.1s ease'
                            }}
                          >
                            {button}
                          </Button>
                        </Grid>
                      ))}
                    </Grid>
                  ))}
                </Grid>
              </CardContent>
            </Card>
          </Grid>

          {/* Compound Interest Calculator */}
          <Grid item xs={12} lg={7}>
            <Card className="glass-card">
              <CardContent>
                <Box display="flex" alignItems="center" mb={3}>
                  <TrendingUpIcon sx={{ mr: 2, color: theme.palette.secondary.main }} />
                  <Typography variant="h5" className="gradient-text">
                    Compound Interest Calculator
                  </Typography>
                </Box>

                {/* Input Fields */}
                <Grid container spacing={3} mb={4}>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Principal Amount"
                      type="number"
                      value={compoundData.principal}
                      onChange={(e) => setCompoundData(prev => ({ ...prev, principal: Number(e.target.value) }))}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <MoneyIcon />
                          </InputAdornment>
                        ),
                      }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Interest Rate (%)"
                      type="number"
                      value={compoundData.interestRate}
                      onChange={(e) => setCompoundData(prev => ({ ...prev, interestRate: Number(e.target.value) }))}
                      InputProps={{
                        endAdornment: (
                          <InputAdornment position="end">
                            <PercentIcon />
                          </InputAdornment>
                        ),
                      }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <FormControl fullWidth>
                      <InputLabel>Compound Frequency</InputLabel>
                      <Select
                        value={compoundData.compoundFrequency}
                        label="Compound Frequency"
                        onChange={(e) => setCompoundData(prev => ({ ...prev, compoundFrequency: Number(e.target.value) }))}
                      >
                        {frequencyOptions.map((option) => (
                          <MenuItem key={option.value} value={option.value}>
                            <Box>
                              <Typography variant="body1">{option.label}</Typography>
                              <Typography variant="caption" color="text.secondary">
                                {option.description}
                              </Typography>
                            </Box>
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Time Period (Months)"
                      type="number"
                      value={compoundData.timeMonths}
                      onChange={(e) => setCompoundData(prev => ({ ...prev, timeMonths: Number(e.target.value) }))}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <TimeIcon />
                          </InputAdornment>
                        ),
                      }}
                    />
                  </Grid>
                </Grid>

                {/* Results Summary */}
                {projections.length > 0 && (
                  <Paper
                    sx={{
                      p: 3,
                      mb: 4,
                      bgcolor: 'rgba(0, 245, 255, 0.05)',
                      border: '1px solid rgba(0, 245, 255, 0.2)'
                    }}
                  >
                    <Grid container spacing={2}>
                      <Grid item xs={12} sm={4}>
                        <Box textAlign="center">
                          <Typography variant="h4" color="primary.main" gutterBottom>
                            {formatCurrency(projections[projections.length - 1].amount)}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            Final Amount
                          </Typography>
                        </Box>
                      </Grid>
                      <Grid item xs={12} sm={4}>
                        <Box textAlign="center">
                          <Typography variant="h4" color="secondary.main" gutterBottom>
                            {formatCurrency(projections[projections.length - 1].totalInterest)}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            Total Interest Earned
                          </Typography>
                        </Box>
                      </Grid>
                      <Grid item xs={12} sm={4}>
                        <Box textAlign="center">
                          <Typography variant="h4" color="success.main" gutterBottom>
                            {((projections[projections.length - 1].amount / compoundData.principal - 1) * 100).toFixed(1)}%
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            Total Return
                          </Typography>
                        </Box>
                      </Grid>
                    </Grid>
                  </Paper>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Charts and Projections */}
        {chartData.length > 0 && (
          <Grid container spacing={4} mt={2}>
            {/* Growth Chart */}
            <Grid item xs={12} lg={8}>
              <Card className="glass-card">
                <CardContent>
                  <Box display="flex" alignItems="center" mb={3}>
                    <AnalyticsIcon sx={{ mr: 2, color: theme.palette.success.main }} />
                    <Typography variant="h6" className="gradient-text">
                      Growth Projection Chart
                    </Typography>
                  </Box>
                  <Box height={400}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                        <XAxis 
                          dataKey="month" 
                          stroke={theme.palette.text.secondary}
                          label={{ value: 'Months', position: 'insideBottom', offset: -10 }}
                        />
                        <YAxis 
                          stroke={theme.palette.text.secondary}
                          tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                          label={{ value: 'Amount ($)', angle: -90, position: 'insideLeft' }}
                        />
                        <Tooltip
                          formatter={(value) => [formatCurrency(Number(value)), 'Amount']}
                          labelStyle={{ color: theme.palette.text.primary }}
                          contentStyle={{
                            backgroundColor: 'rgba(20, 27, 45, 0.95)',
                            border: '1px solid rgba(0, 245, 255, 0.3)',
                            borderRadius: 8
                          }}
                        />
                        <Legend />
                        <Line
                          type="monotone"
                          dataKey="amount"
                          stroke={theme.palette.primary.main}
                          strokeWidth={3}
                          dot={{ fill: theme.palette.primary.main, strokeWidth: 2, r: 4 }}
                          activeDot={{ r: 6, stroke: theme.palette.primary.main, strokeWidth: 2 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            {/* Month-by-Month Breakdown */}
            <Grid item xs={12} lg={4}>
              <Card className="glass-card">
                <CardContent>
                  <Typography variant="h6" className="gradient-text" gutterBottom>
                    Period-by-Period Breakdown
                  </Typography>
                  <TableContainer sx={{ maxHeight: 400 }}>
                    <Table stickyHeader size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ bgcolor: 'rgba(20, 27, 45, 0.95)' }}>Month</TableCell>
                          <TableCell align="right" sx={{ bgcolor: 'rgba(20, 27, 45, 0.95)' }}>Amount</TableCell>
                          <TableCell align="right" sx={{ bgcolor: 'rgba(20, 27, 45, 0.95)' }}>Interest</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {projections.map((row) => (
                          <TableRow key={row.month} hover>
                            <TableCell component="th" scope="row">
                              <Chip 
                                label={row.month} 
                                size="small" 
                                color={row.month === 0 ? 'secondary' : 'primary'}
                                variant="outlined"
                              />
                            </TableCell>
                            <TableCell align="right">
                              <Typography variant="body2" fontWeight={600}>
                                {formatCurrency(row.amount)}
                              </Typography>
                            </TableCell>
                            <TableCell align="right">
                              <Typography 
                                variant="body2" 
                                color={row.totalInterest > 0 ? 'success.main' : 'text.secondary'}
                              >
                                {row.month === 0 ? '-' : formatCurrency(row.totalInterest)}
                              </Typography>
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
        )}
      </Container>
    </Layout>
  )
}