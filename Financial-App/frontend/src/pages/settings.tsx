import React, { useState, useEffect, useCallback } from 'react'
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
  Grid,
  Tab,
  Tabs,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
  Chip,
  Alert,
  LinearProgress,
  Divider,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemSecondaryAction
} from '@mui/material'
import {
  Settings as SettingsIcon,
  SmartToy as AIIcon,
  Security as SecurityIcon,
  Notifications as NotificationIcon,
  Person as PersonIcon,
  Business as BusinessIcon,
  Save as SaveIcon,
  PlayArrow as TestIcon,
  CheckCircle as CheckIcon,
  Error as ErrorIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
  Refresh as RefreshIcon
} from '@mui/icons-material'
import { toast } from 'react-hot-toast'

interface AIProvider {
  name: string
  available: boolean
  models: string[]
  currentModel: string
  error?: string
}

interface AIProviderStatus {
  [key: string]: AIProvider
}

interface AIProviderConfig {
  apiKey: string
  model: string
  temperature: number
  maxTokens: number
}

interface OllamaConfig {
  endpoint: string
  model: string
  temperature: number
  maxTokens: number
}

interface AISettings {
  defaultProvider: string
  openai: AIProviderConfig
  anthropic: AIProviderConfig
  deepseek: AIProviderConfig
  openrouter: AIProviderConfig
  ollama: OllamaConfig
  [key: string]: string | AIProviderConfig | OllamaConfig
}

interface NotificationSettings {
  email: boolean
  browser: boolean
  aiSuggestions: boolean
  reports: boolean
  push?: boolean
  sms?: boolean
}

interface UserSettings {
  firstName: string
  lastName: string
  email: string
  phone?: string
  notifications: NotificationSettings
  preferences?: any
  timezone?: string
  language?: string
  theme?: string
  numberFormat?: string
}

interface CompanySettings {
  name: string
  accountingMethod: string
  baseCurrency: string
  fiscalYearEnd: string
  taxId: string
  address: string
  city: string
  state: string
  zipCode: string
  phone: string
  email: string
  businessType?: string
}

export default function SettingsPage() {
  const { token, user, company, handleApiError } = useAuth()
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState(0)
  const [providers, setProviders] = useState<AIProviderStatus>({})
  const [testDialogOpen, setTestDialogOpen] = useState(false)
  const [testingProvider, setTestingProvider] = useState<string>('')
  const [testResults, setTestResults] = useState<any>(null)
  
  const [aiSettings, setAiSettings] = useState<AISettings>({
    defaultProvider: 'openai',
    openai: {
      apiKey: '',
      model: 'gpt-4o',
      temperature: 0.1,
      maxTokens: 1500
    },
    anthropic: {
      apiKey: '',
      model: 'claude-3-5-sonnet-20241022',
      temperature: 0.1,
      maxTokens: 1500
    },
    deepseek: {
      apiKey: '',
      model: 'deepseek-chat',
      temperature: 0.1,
      maxTokens: 1500
    },
    openrouter: {
      apiKey: '',
      model: 'anthropic/claude-3.5-sonnet',
      temperature: 0.1,
      maxTokens: 1500
    },
    ollama: {
      endpoint: 'http://172.23.144.1:11434',
      model: 'deepseek-r1:1.5b',
      temperature: 0.1,
      maxTokens: 1500
    }
  })

  // Add optimized update functions to prevent unnecessary re-renders
  const updateAiSetting = useCallback((provider: string, field: string, value: any) => {
    setAiSettings(prev => ({
      ...prev,
      [provider]: {
        ...prev[provider],
        [field]: value
      }
    }))
  }, [])

  const updateCompanySetting = useCallback((field: string, value: any) => {
    setCompanySettings(prev => ({
      ...prev,
      [field]: value
    }))
  }, [])

  const updateUserSetting = useCallback((field: string, value: any) => {
    setUserSettings(prev => ({
      ...prev,
      [field]: value
    }))
  }, [])

  const [companySettings, setCompanySettings] = useState<CompanySettings>({
    name: company?.name || '',
    accountingMethod: company?.accounting_method || 'accrual',
    baseCurrency: company?.base_currency || 'USD',
    fiscalYearEnd: '12-31',
    taxId: '',
    address: '',
    city: '',
    state: '',
    zipCode: '',
    phone: '',
    email: ''
  })

  const [userSettings, setUserSettings] = useState<UserSettings>({
    firstName: user?.first_name || '',
    lastName: user?.last_name || '',
    email: user?.email || '',
    notifications: {
      email: true,
      browser: true,
      aiSuggestions: true,
      reports: false
    },
    preferences: {
      theme: 'dark',
      language: 'en',
      dateFormat: 'MM/DD/YYYY',
      numberFormat: 'US'
    }
  })

  const [showApiKeys, setShowApiKeys] = useState({
    openai: false,
    anthropic: false,
    deepseek: false,
    openrouter: false
  })

  const [passwordChange, setPasswordChange] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  })

  // Memoized handlers to prevent re-renders
  const handleTabChange = useCallback((_: any, newValue: number) => setActiveTab(newValue), [])
  
  const handleDefaultProviderChange = useCallback((e: any) => {
    setAiSettings(prev => ({...prev, defaultProvider: e.target.value}))
  }, [])

  const handleOpenaiTemperatureChange = useCallback((e: any) => {
    setAiSettings(prev => ({
      ...prev,
      openai: { ...prev.openai, temperature: parseFloat(e.target.value) }
    }))
  }, [])

  const handleOpenaiMaxTokensChange = useCallback((e: any) => {
    setAiSettings(prev => ({
      ...prev,
      openai: { ...prev.openai, maxTokens: parseInt(e.target.value) }
    }))
  }, [])

  const handleBaseCurrencyChange = useCallback((e: any) => {
    setCompanySettings(prev => ({
      ...prev,
      baseCurrency: e.target.value
    }))
  }, [])

  const handleFiscalYearChange = useCallback((e: any) => {
    setCompanySettings(prev => ({
      ...prev,
      fiscalYearEnd: e.target.value
    }))
  }, [])

  const handleAddressChange = useCallback((e: any) => {
    setCompanySettings(prev => ({
      ...prev,
      address: e.target.value
    }))
  }, [])

  const handlePhoneChange = useCallback((e: any) => {
    setCompanySettings(prev => ({
      ...prev,
      phone: e.target.value
    }))
  }, [])

  const handleEmailChange = useCallback((e: any) => {
    setCompanySettings(prev => ({
      ...prev,
      email: e.target.value
    }))
  }, [])

  const handleEmailNotificationChange = useCallback((e: any) => {
    setUserSettings(prev => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        email: e.target.checked
      }
    }))
  }, [])

  const handleAiSuggestionsChange = useCallback((e: any) => {
    setUserSettings(prev => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        aiSuggestions: e.target.checked
      }
    }))
  }, [])

  const handleCurrentPasswordChange = useCallback((e: any) => {
    setPasswordChange(prev => ({
      ...prev,
      currentPassword: e.target.value
    }))
  }, [])

  const handleNewPasswordChange = useCallback((e: any) => {
    setPasswordChange(prev => ({
      ...prev,
      newPassword: e.target.value
    }))
  }, [])

  const handleConfirmPasswordChange = useCallback((e: any) => {
    setPasswordChange(prev => ({
      ...prev,
      confirmPassword: e.target.value
    }))
  }, [])

  const toggleApiKeyVisibility = useCallback((provider: string) => {
    setShowApiKeys(prev => ({
      ...prev,
      [provider]: !prev[provider]
    }))
  }, [])

  useEffect(() => {
    if (token) {
      fetchProviderStatus()
      fetchSavedConfigs()
      fetchUserProfile()
    }
  }, [token])

  const fetchProviderStatus = useCallback(async () => {
    if (!token) {
      setLoading(false)
      return
    }
    
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/ai/providers`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      if (handleApiError(response)) {
        return
      }
      
      const data = await response.json()
      
      if (response.ok) {
        setProviders(data.providers)
        // Only update aiSettings if defaultProvider actually changed
        setAiSettings(prev => {
          const updated = { ...prev }
          
          // Only update if defaultProvider changed
          if (data.defaultProvider && data.defaultProvider !== prev.defaultProvider) {
            updated.defaultProvider = data.defaultProvider
          }
          
          // Validate current model selections against available models (only if needed)
          Object.keys(data.providers).forEach(provider => {
            if (data.providers[provider]?.models?.length > 0) {
              const providerConfig = updated[provider]
              if (providerConfig && typeof providerConfig === 'object' && 'model' in providerConfig) {
                const currentModel = providerConfig.model
                if (currentModel && !data.providers[provider].models.includes(currentModel)) {
                  // If saved model is not in available models, reset to first available
                  providerConfig.model = data.providers[provider].models[0]
                }
              }
            }
          })
          
          // Only return new object if something actually changed
          return JSON.stringify(updated) !== JSON.stringify(prev) ? updated : prev
        })
      } else {
        toast.error('Failed to load AI provider status')
      }
    } catch (error) {
      toast.error('Connection error')
    } finally {
      setLoading(false)
    }
  }, [token])

  const fetchSavedConfigs = useCallback(async () => {
    if (!token) return
    
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/ai/providers/configs`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      if (handleApiError(response)) {
        return
      }
      
      const data = await response.json()
      
      if (response.ok) {
        setAiSettings(data)
      } else {
        console.warn('Failed to load saved configurations:', data.error)
        // If no saved configs, keep defaults but make sure they're valid once providers load
        if (data.error?.includes('Company ID')) {
          toast.error('Authentication issue. Please log in again.')
        }
      }
    } catch (error) {
      console.warn('Connection error while loading saved configurations:', error)
    }
  }, [token])

  const fetchUserProfile = useCallback(async () => {
    if (!token) return
    
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/auth/profile`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      if (handleApiError(response)) {
        return
      }
      
      const data = await response.json()
      
      if (response.ok) {
        // Update user settings with actual data
        if (data.user) {
          setUserSettings({
            firstName: data.user.first_name || '',
            lastName: data.user.last_name || '',
            email: data.user.email || '',
            phone: data.user.phone || '',
            notifications: {
              email: true,
              push: true,
              sms: false
            },
            timezone: 'UTC',
            language: 'en',
            theme: 'light',
            numberFormat: 'US'
          })
        }
        
        // Update company settings with actual data
        if (data.companies && data.companies.length > 0) {
          const company = data.companies[0] // Get first company
          setCompanySettings({
            name: company.name || '',
            accountingMethod: company.accounting_method || 'accrual',
            baseCurrency: company.base_currency || 'USD',
            fiscalYearEnd: company.fiscal_year_end || '',
            taxId: company.tax_id || '',
            businessType: company.business_type || '',
            industry: company.industry || '',
            address: company.address || '',
            city: company.city || '',
            state: company.state || '',
            zipCode: company.zip_code || '',
            phone: company.phone || '',
            email: company.email || '',
            website: company.website || ''
          })
        }
      } else {
        console.warn('Failed to load profile:', data.error)
        toast.error('Failed to load profile data')
      }
    } catch (error) {
      console.error('Connection error while loading profile:', error)
      toast.error('Failed to load profile data')
    }
  }, [token])

  const handleUpdateProviderConfig = useCallback(async (provider: string, config: any) => {
    if (!token) {
      toast.error('Authentication required')
      return
    }
    
    try {
      // Remove empty fields for Ollama
      const cleanConfig = { ...config }
      if (provider === 'ollama' && !cleanConfig.apiKey) {
        delete cleanConfig.apiKey
      }
      
      console.log('Sending config for', provider, ':', cleanConfig)
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/ai/providers/${provider}/config`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(cleanConfig)
      })

      const data = await response.json()

      if (response.ok) {
        toast.success(`${provider.charAt(0).toUpperCase() + provider.slice(1)} configuration updated!`)
        fetchProviderStatus() // Refresh status
        fetchSavedConfigs() // Refresh saved configurations
      } else {
        toast.error(data.error || 'Failed to update configuration')
      }
    } catch (error) {
      toast.error('Connection error')
    }
  }, [token, fetchProviderStatus, fetchSavedConfigs])

  const handleSaveDefaultProvider = useCallback(async () => {
    if (!token) {
      toast.error('Authentication required')
      return
    }
    
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/ai/providers/default`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ defaultProvider: aiSettings.defaultProvider })
      })

      const data = await response.json()

      if (response.ok) {
        toast.success('Default provider updated!')
        fetchProviderStatus() // Refresh status
        fetchSavedConfigs() // Refresh saved configurations
      } else {
        toast.error(data.error || 'Failed to update default provider')
      }
    } catch (error) {
      toast.error('Connection error')
    }
  }, [token, aiSettings.defaultProvider, fetchProviderStatus, fetchSavedConfigs])

  const handleTestProvider = useCallback(async (provider: string) => {
    if (!token) {
      toast.error('Authentication required')
      return
    }
    
    setTestingProvider(provider)
    setTestDialogOpen(true)
    
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/ai/providers/${provider}/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          model: (aiSettings[provider as keyof typeof aiSettings] as AIProviderConfig | OllamaConfig)?.model
        })
      })

      const data = await response.json()
      setTestResults(data.result)
      
      if (data.result.success) {
        toast.success(`${provider} test successful!`)
      } else {
        toast.error(`${provider} test failed: ${data.result.error}`)
      }
    } catch (error) {
      toast.error('Test failed')
      setTestResults({ success: false, error: 'Connection error' })
    }
  }, [token, aiSettings])

  const handleSaveCompanySettings = useCallback(async () => {
    if (!token) {
      toast.error('Authentication required')
      return
    }
    
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/auth/company`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: companySettings.name,
          accounting_method: companySettings.accountingMethod,
          base_currency: companySettings.baseCurrency,
          fiscal_year_end: companySettings.fiscalYearEnd,
          tax_id: companySettings.taxId,
          address: companySettings.address,
          city: companySettings.city,
          state: companySettings.state,
          zip_code: companySettings.zipCode,
          phone: companySettings.phone,
          email: companySettings.email
        })
      })

      const data = await response.json()

      if (response.ok) {
        toast.success('Company settings updated successfully!')
      } else {
        toast.error(data.error || 'Failed to update company settings')
      }
    } catch (error) {
      console.error('Company settings error:', error)
      toast.error('Failed to update company settings')
    }
  }, [token, companySettings])

  const handleSaveProfileSettings = useCallback(async () => {
    if (!token) {
      toast.error('Authentication required')
      return
    }
    
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/auth/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          first_name: userSettings.firstName,
          last_name: userSettings.lastName,
          email: userSettings.email
        })
      })

      const data = await response.json()

      if (response.ok) {
        toast.success('Profile updated successfully!')
      } else {
        toast.error(data.error || 'Failed to update profile')
      }
    } catch (error) {
      console.error('Profile update error:', error)
      toast.error('Failed to update profile')
    }
  }, [token, userSettings])

  const handleChangePassword = useCallback(async () => {
    if (!token) {
      toast.error('Authentication required')
      return
    }

    if (!passwordChange.currentPassword || !passwordChange.newPassword || !passwordChange.confirmPassword) {
      toast.error('Please fill in all password fields')
      return
    }

    if (passwordChange.newPassword !== passwordChange.confirmPassword) {
      toast.error('New passwords do not match')
      return
    }

    if (passwordChange.newPassword.length < 8) {
      toast.error('New password must be at least 8 characters long')
      return
    }
    
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          currentPassword: passwordChange.currentPassword,
          newPassword: passwordChange.newPassword
        })
      })

      const data = await response.json()

      if (response.ok) {
        toast.success('Password updated successfully!')
        setPasswordChange({ currentPassword: '', newPassword: '', confirmPassword: '' })
      } else {
        toast.error(data.error || 'Failed to update password')
      }
    } catch (error) {
      console.error('Password change error:', error)
      toast.error('Failed to update password')
    }
  }, [token, passwordChange])

  const TabPanel = useCallback(({ children, value, index }: { children: React.ReactNode, value: number, index: number }) => {
    if (value !== index) {
      return <div style={{ display: 'none' }} />
    }
    return <div>{children}</div>
  }, [])

  const getProviderStatusChip = useCallback((provider: AIProvider) => {
    if (provider.available) {
      return <Chip icon={<CheckIcon />} label="Available" color="success" size="small" />
    } else {
      return <Chip icon={<ErrorIcon />} label="Unavailable" color="error" size="small" />
    }
  }, [])

  if (loading) {
    return (
      <Layout title="Settings">
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
          <LinearProgress sx={{ width: '50%', color: '#00f5ff' }} />
        </Box>
      </Layout>
    )
  }

  return (
    <Layout title="Settings">
      <Container maxWidth="xl" sx={{ py: 4 }}>
        {/* Header */}
        <Box mb={4}>
          <Typography variant="h4" className="gradient-text" gutterBottom>
            ⚙️ Settings & Configuration
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Configure AI providers, company settings, and user preferences
          </Typography>
        </Box>

        {/* Settings Tabs */}
        <Card className="glass-card">
          <Tabs 
            value={activeTab} 
            onChange={handleTabChange}
            sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}
          >
            <Tab 
              label="AI Providers" 
              icon={<AIIcon />} 
              iconPosition="start"
            />
            <Tab 
              label="Company" 
              icon={<BusinessIcon />} 
              iconPosition="start"
            />
            <Tab 
              label="User Profile" 
              icon={<PersonIcon />} 
              iconPosition="start"
            />
            <Tab 
              label="Security" 
              icon={<SecurityIcon />} 
              iconPosition="start"
            />
          </Tabs>

          {/* AI Providers Tab */}
          <TabPanel value={activeTab} index={0}>
            <CardContent>
              <Box display="flex" justifyContent="between" alignItems="center" mb={3}>
                <Typography variant="h6" className="gradient-text">
                  🤖 AI Provider Configuration
                </Typography>
                <Button
                  variant="outlined"
                  startIcon={<RefreshIcon />}
                  onClick={fetchProviderStatus}
                >
                  Refresh Status
                </Button>
              </Box>

              {/* Provider Status Overview */}
              <Grid container spacing={2} mb={4}>
                {Object.entries(providers).map(([key, provider]) => (
                  <Grid item xs={12} sm={6} md={4} key={key}>
                    <Card sx={{ bgcolor: 'rgba(255,255,255,0.05)' }}>
                      <CardContent>
                        <Box display="flex" justifyContent="between" alignItems="center" mb={2}>
                          <Typography variant="h6">{provider.name}</Typography>
                          {getProviderStatusChip(provider)}
                        </Box>
                        <Typography variant="body2" color="text.secondary" gutterBottom>
                          Current Model: {provider.currentModel}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" gutterBottom>
                          Available Models: {provider.models.length}
                        </Typography>
                        {provider.error && (
                          <Typography variant="caption" color="error">
                            Error: {provider.error}
                          </Typography>
                        )}
                        <Box mt={2}>
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<TestIcon />}
                            onClick={() => handleTestProvider(key)}
                            disabled={!provider.available}
                          >
                            Test
                          </Button>
                        </Box>
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>

              {/* Default Provider Selection */}
              <Box mb={4}>
                <Typography variant="h6" sx={{ color: '#00f5ff', mb: 2 }}>
                  🎯 Default AI Provider
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}>
                    <FormControl fullWidth>
                      <InputLabel>Default Provider</InputLabel>
                      <Select
                        value={aiSettings.defaultProvider}
                        onChange={handleDefaultProviderChange}
                      >
                        <MenuItem value="openai">OpenAI</MenuItem>
                        <MenuItem value="anthropic">Anthropic Claude</MenuItem>
                        <MenuItem value="deepseek">DeepSeek</MenuItem>
                        <MenuItem value="openrouter">OpenRouter</MenuItem>
                        <MenuItem value="ollama">Local Ollama</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Alert severity="info" sx={{ mt: 1 }}>
                      <Typography variant="body2">
                        This provider will be used by default for AI analysis. You can override this for specific operations.
                      </Typography>
                    </Alert>
                  </Grid>
                  <Grid item xs={12}>
                    <Button
                      variant="contained"
                      startIcon={<SaveIcon />}
                      onClick={handleSaveDefaultProvider}
                      sx={{ mt: 2 }}
                    >
                      Save Default Provider
                    </Button>
                  </Grid>
                </Grid>
              </Box>

              <Divider sx={{ my: 4 }} />

              {/* OpenAI Configuration */}
              <Box mb={4}>
                <Typography variant="h6" sx={{ color: '#00e676', mb: 2 }}>
                  OpenAI Configuration
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      label="API Key"
                      type={showApiKeys.openai ? 'text' : 'password'}
                      value={aiSettings.openai.apiKey}
                      onChange={(e) => updateAiSetting('openai', 'apiKey', e.target.value)}
                      placeholder="sk-..."
                      InputProps={{
                        endAdornment: (
                          <IconButton
                            onClick={() => toggleApiKeyVisibility('openai')}
                          >
                            {showApiKeys.openai ? <VisibilityOffIcon /> : <VisibilityIcon />}
                          </IconButton>
                        )
                      }}
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <FormControl fullWidth>
                      <InputLabel>Model</InputLabel>
                      <Select
                        value={aiSettings.openai.model}
                        onChange={(e) => updateAiSetting('openai', 'model', e.target.value)}
                      >
                        {providers.openai?.models?.length > 0 ? (
                          providers.openai.models.map((model) => (
                            <MenuItem key={model} value={model}>
                              {model}
                            </MenuItem>
                          ))
                        ) : (
                          <MenuItem value="" disabled>Loading models...</MenuItem>
                        )}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      label="Temperature"
                      type="number"
                      value={aiSettings.openai.temperature}
                      onChange={handleOpenaiTemperatureChange}
                      inputProps={{ min: 0, max: 1, step: 0.1 }}
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      label="Max Tokens"
                      type="number"
                      value={aiSettings.openai.maxTokens}
                      onChange={handleOpenaiMaxTokensChange}
                    />
                  </Grid>
                  <Grid item xs={12}>
                    <Button
                      variant="contained"
                      startIcon={<SaveIcon />}
                      onClick={() => handleUpdateProviderConfig('openai', aiSettings.openai)}
                    >
                      Save OpenAI Settings
                    </Button>
                  </Grid>
                </Grid>
              </Box>

              {/* Anthropic Configuration */}
              <Box mb={4}>
                <Typography variant="h6" sx={{ color: '#ff9800', mb: 2 }}>
                  Anthropic Claude Configuration
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      label="API Key"
                      type={showApiKeys.anthropic ? 'text' : 'password'}
                      value={aiSettings.anthropic.apiKey}
                      onChange={(e) => updateAiSetting('anthropic', 'apiKey', e.target.value)}
                      placeholder="sk-ant-..."
                      InputProps={{
                        endAdornment: (
                          <IconButton
                            onClick={() => toggleApiKeyVisibility('anthropic')}
                          >
                            {showApiKeys.anthropic ? <VisibilityOffIcon /> : <VisibilityIcon />}
                          </IconButton>
                        )
                      }}
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <FormControl fullWidth>
                      <InputLabel>Model</InputLabel>
                      <Select
                        value={providers.anthropic?.models?.includes(aiSettings.anthropic.model) ? aiSettings.anthropic.model : ''}
                        onChange={(e) => updateAiSetting('anthropic', 'model', e.target.value)}
                      >
                        {providers.anthropic?.models?.length > 0 ? (
                          providers.anthropic.models.map((model) => (
                            <MenuItem key={model} value={model}>
                              {model.replace(/-20\d{6}/, '').split('-').map(word => 
                                word.charAt(0).toUpperCase() + word.slice(1)
                              ).join(' ')}
                            </MenuItem>
                          ))
                        ) : (
                          <MenuItem value="" disabled>Loading models...</MenuItem>
                        )}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12}>
                    <Button
                      variant="contained"
                      startIcon={<SaveIcon />}
                      onClick={() => handleUpdateProviderConfig('anthropic', aiSettings.anthropic)}
                    >
                      Save Anthropic Settings
                    </Button>
                  </Grid>
                </Grid>
              </Box>

              {/* DeepSeek Configuration */}
              <Box mb={4}>
                <Typography variant="h6" sx={{ color: '#e91e63', mb: 2 }}>
                  DeepSeek Configuration
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      label="API Key"
                      type={showApiKeys.deepseek ? 'text' : 'password'}
                      value={aiSettings.deepseek.apiKey}
                      onChange={(e) => updateAiSetting('deepseek', 'apiKey', e.target.value)}
                      placeholder="sk-..."
                      InputProps={{
                        endAdornment: (
                          <IconButton
                            onClick={() => toggleApiKeyVisibility('deepseek')}
                          >
                            {showApiKeys.deepseek ? <VisibilityOffIcon /> : <VisibilityIcon />}
                          </IconButton>
                        )
                      }}
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <FormControl fullWidth>
                      <InputLabel>Model</InputLabel>
                      <Select
                        value={providers.deepseek?.models?.includes(aiSettings.deepseek.model) ? aiSettings.deepseek.model : ''}
                        onChange={(e) => updateAiSetting('deepseek', 'model', e.target.value)}
                      >
                        {providers.deepseek?.models?.length > 0 ? (
                          providers.deepseek.models.map((model) => (
                            <MenuItem key={model} value={model}>
                              {model}
                            </MenuItem>
                          ))
                        ) : (
                          <MenuItem value="" disabled>Loading models...</MenuItem>
                        )}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12}>
                    <Button
                      variant="contained"
                      startIcon={<SaveIcon />}
                      onClick={() => handleUpdateProviderConfig('deepseek', aiSettings.deepseek)}
                    >
                      Save DeepSeek Settings
                    </Button>
                  </Grid>
                </Grid>
              </Box>

              {/* OpenRouter Configuration */}
              <Box mb={4}>
                <Typography variant="h6" sx={{ color: '#9c27b0', mb: 2 }}>
                  OpenRouter Configuration
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      label="API Key"
                      type={showApiKeys.openrouter ? 'text' : 'password'}
                      value={aiSettings.openrouter.apiKey}
                      onChange={(e) => updateAiSetting('openrouter', 'apiKey', e.target.value)}
                      placeholder="sk-or-..."
                      InputProps={{
                        endAdornment: (
                          <IconButton
                            onClick={() => toggleApiKeyVisibility('openrouter')}
                          >
                            {showApiKeys.openrouter ? <VisibilityOffIcon /> : <VisibilityIcon />}
                          </IconButton>
                        )
                      }}
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <FormControl fullWidth>
                      <InputLabel>Model</InputLabel>
                      <Select
                        value={providers.openrouter?.models?.includes(aiSettings.openrouter.model) ? aiSettings.openrouter.model : ''}
                        onChange={(e) => updateAiSetting('openrouter', 'model', e.target.value)}
                      >
                        {providers.openrouter?.models?.length > 0 ? (
                          providers.openrouter.models.map((model) => (
                            <MenuItem key={model} value={model}>
                              {model.split('/').pop()?.replace(/-/g, ' ')?.replace(/\b\w/g, l => l.toUpperCase()) || model}
                            </MenuItem>
                          ))
                        ) : (
                          <MenuItem value="" disabled>Loading models...</MenuItem>
                        )}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12}>
                    <Button
                      variant="contained"
                      startIcon={<SaveIcon />}
                      onClick={() => handleUpdateProviderConfig('openrouter', aiSettings.openrouter)}
                    >
                      Save OpenRouter Settings
                    </Button>
                  </Grid>
                </Grid>
              </Box>

              {/* Ollama Configuration */}
              <Box mb={4}>
                <Typography variant="h6" sx={{ color: '#7c4dff', mb: 2 }}>
                  Local Ollama Configuration
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      label="Endpoint URL"
                      value={aiSettings.ollama.endpoint}
                      onChange={(e) => updateAiSetting('ollama', 'endpoint', e.target.value)}
                      placeholder="http://localhost:11434"
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <FormControl fullWidth>
                      <InputLabel>Model</InputLabel>
                      <Select
                        value={aiSettings.ollama.model}
                        onChange={(e) => updateAiSetting('ollama', 'model', e.target.value)}
                      >
                        {providers.ollama?.models?.length > 0 ? (
                          providers.ollama.models.map((model) => (
                            <MenuItem key={model} value={model}>
                              {model}
                            </MenuItem>
                          ))
                        ) : (
                          <MenuItem value="llama3">llama3 (default)</MenuItem>
                        )}
                        {/* Fallback options for common models */}
                        {aiSettings.ollama.model === 'deepseek-r1:1.5b' && 
                         !providers.ollama?.models?.includes('deepseek-r1:1.5b') && (
                          <MenuItem value="deepseek-r1:1.5b">deepseek-r1:1.5b</MenuItem>
                        )}
                        {aiSettings.ollama.model === 'qwen2.5vl:3b' && 
                         !providers.ollama?.models?.includes('qwen2.5vl:3b') && (
                          <MenuItem value="qwen2.5vl:3b">qwen2.5vl:3b</MenuItem>
                        )}
                        {aiSettings.ollama.model === 'gemma3:1b' && 
                         !providers.ollama?.models?.includes('gemma3:1b') && (
                          <MenuItem value="gemma3:1b">gemma3:1b</MenuItem>
                        )}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12}>
                    <Button
                      variant="contained"
                      startIcon={<SaveIcon />}
                      onClick={() => handleUpdateProviderConfig('ollama', aiSettings.ollama)}
                    >
                      Save Ollama Settings
                    </Button>
                  </Grid>
                </Grid>
              </Box>

              <Alert severity="info">
                <Typography variant="body2">
                  <strong>Note:</strong> OpenAI, Anthropic, DeepSeek, and OpenRouter require valid API keys. 
                  Ollama requires a local installation running on your machine.
                  Test each provider after configuration to ensure connectivity.
                </Typography>
              </Alert>

              {providers.ollama && !providers.ollama.available && (
                <Alert severity="warning" sx={{ mt: 2 }}>
                  <Typography variant="body2">
                    <strong>WSL to Windows Ollama Configuration:</strong><br />
                    1. Start Ollama on Windows: <code>ollama serve --host 0.0.0.0</code><br />
                    2. Find your Windows IP: Run <code>ipconfig</code> in Windows CMD and look for "WSL" adapter IP<br />
                    3. Update endpoint above (try: http://[WindowsIP]:11434)<br />
                    4. Common Windows IPs: localhost, 127.0.0.1, 172.x.x.1, 192.168.x.1<br />
                    5. Pull DeepSeek R1: <code>ollama pull deepseek-r1:14b</code><br />
                    6. Test connection with "Refresh Status" button
                  </Typography>
                </Alert>
              )}
            </CardContent>
          </TabPanel>

          {/* Company Settings Tab */}
          <TabPanel value={activeTab} index={1}>
            <CardContent>
              <Typography variant="h6" className="gradient-text" gutterBottom>
                🏢 Company Information
              </Typography>
              
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Company Name"
                    value={companySettings.name}
                    onChange={(e) => updateCompanySetting('name', e.target.value)}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <FormControl fullWidth>
                    <InputLabel>Accounting Method</InputLabel>
                    <Select
                      value={companySettings.accountingMethod}
                      onChange={(e) => updateCompanySetting('accountingMethod', e.target.value)}
                    >
                      <MenuItem value="accrual">Accrual</MenuItem>
                      <MenuItem value="cash">Cash</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} md={6}>
                  <FormControl fullWidth>
                    <InputLabel>Base Currency</InputLabel>
                    <Select
                      value={companySettings.baseCurrency}
                      onChange={handleBaseCurrencyChange}
                    >
                      <MenuItem value="USD">USD - US Dollar</MenuItem>
                      <MenuItem value="EUR">EUR - Euro</MenuItem>
                      <MenuItem value="GBP">GBP - British Pound</MenuItem>
                      <MenuItem value="CAD">CAD - Canadian Dollar</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Fiscal Year End"
                    value={companySettings.fiscalYearEnd}
                    onChange={handleFiscalYearChange}
                    placeholder="MM-DD"
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Address"
                    multiline
                    rows={2}
                    value={companySettings.address}
                    onChange={handleAddressChange}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="City"
                    value={companySettings.city}
                    onChange={(e) => setCompanySettings({...companySettings, city: e.target.value})}
                  />
                </Grid>
                <Grid item xs={12} md={3}>
                  <TextField
                    fullWidth
                    label="State"
                    value={companySettings.state}
                    onChange={(e) => setCompanySettings({...companySettings, state: e.target.value})}
                  />
                </Grid>
                <Grid item xs={12} md={3}>
                  <TextField
                    fullWidth
                    label="ZIP Code"
                    value={companySettings.zipCode}
                    onChange={(e) => setCompanySettings({...companySettings, zipCode: e.target.value})}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Phone"
                    value={companySettings.phone}
                    onChange={handlePhoneChange}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Email"
                    type="email"
                    value={companySettings.email}
                    onChange={handleEmailChange}
                  />
                </Grid>
                <Grid item xs={12}>
                  <Button
                    variant="contained"
                    startIcon={<SaveIcon />}
                    size="large"
                    onClick={handleSaveCompanySettings}
                  >
                    Save Company Settings
                  </Button>
                </Grid>
              </Grid>
            </CardContent>
          </TabPanel>

          {/* User Profile Tab */}
          <TabPanel value={activeTab} index={2}>
            <CardContent>
              <Typography variant="h6" className="gradient-text" gutterBottom>
                👤 Profile Information
              </Typography>
              
              <Grid container spacing={3} mb={4}>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="First Name"
                    value={userSettings.firstName}
                    onChange={(e) => updateUserSetting('firstName', e.target.value)}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Last Name"
                    value={userSettings.lastName}
                    onChange={(e) => updateUserSetting('lastName', e.target.value)}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Email"
                    type="email"
                    value={userSettings.email}
                    onChange={(e) => updateUserSetting('email', e.target.value)}
                  />
                </Grid>
              </Grid>

              <Divider sx={{ my: 3 }} />

              <Typography variant="h6" className="gradient-text" gutterBottom>
                🔔 Notification Preferences
              </Typography>
              
              <List>
                <ListItem>
                  <ListItemIcon>
                    <NotificationIcon />
                  </ListItemIcon>
                  <ListItemText
                    primary="Email Notifications"
                    secondary="Receive notifications via email"
                  />
                  <ListItemSecondaryAction>
                    <Switch
                      checked={userSettings.notifications.email}
                      onChange={handleEmailNotificationChange}
                    />
                  </ListItemSecondaryAction>
                </ListItem>
                <ListItem>
                  <ListItemIcon>
                    <AIIcon />
                  </ListItemIcon>
                  <ListItemText
                    primary="AI Suggestions"
                    secondary="Get notified about AI-generated suggestions"
                  />
                  <ListItemSecondaryAction>
                    <Switch
                      checked={userSettings.notifications.aiSuggestions}
                      onChange={handleAiSuggestionsChange}
                    />
                  </ListItemSecondaryAction>
                </ListItem>
              </List>

              <Button
                variant="contained"
                startIcon={<SaveIcon />}
                size="large"
                sx={{ mt: 3 }}
                onClick={handleSaveProfileSettings}
              >
                Save Profile Settings
              </Button>
            </CardContent>
          </TabPanel>

          {/* Security Tab */}
          <TabPanel value={activeTab} index={3}>
            <CardContent>
              <Typography variant="h6" className="gradient-text" gutterBottom>
                🔒 Security Settings
              </Typography>
              
              <Alert severity="info" sx={{ mb: 3 }}>
                <Typography variant="body2">
                  Security features are currently under development. 
                  Your data is encrypted and stored securely.
                </Typography>
              </Alert>

              <Grid container spacing={3}>
                <Grid item xs={12}>
                  <Typography variant="subtitle1" gutterBottom>
                    Change Password
                  </Typography>
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    label="Current Password"
                    type="password"
                    value={passwordChange.currentPassword}
                    onChange={handleCurrentPasswordChange}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    label="New Password"
                    type="password"
                    value={passwordChange.newPassword}
                    onChange={handleNewPasswordChange}
                    helperText="Minimum 8 characters"
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    label="Confirm Password"
                    type="password"
                    value={passwordChange.confirmPassword}
                    onChange={handleConfirmPasswordChange}
                    error={passwordChange.confirmPassword !== '' && passwordChange.newPassword !== passwordChange.confirmPassword}
                    helperText={passwordChange.confirmPassword !== '' && passwordChange.newPassword !== passwordChange.confirmPassword ? 'Passwords do not match' : ''}
                  />
                </Grid>
                <Grid item xs={12}>
                  <Button
                    variant="contained"
                    startIcon={<SaveIcon />}
                    onClick={handleChangePassword}
                    disabled={!passwordChange.currentPassword || !passwordChange.newPassword || !passwordChange.confirmPassword || passwordChange.newPassword !== passwordChange.confirmPassword}
                  >
                    Update Password
                  </Button>
                </Grid>
              </Grid>
            </CardContent>
          </TabPanel>
        </Card>

        {/* Provider Test Dialog */}
        <Dialog 
          open={testDialogOpen} 
          onClose={() => setTestDialogOpen(false)}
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
          <DialogTitle>
            Testing {testingProvider} Provider
          </DialogTitle>
          <DialogContent>
            {testResults ? (
              <Box>
                <Alert severity={testResults.success ? 'success' : 'error'} sx={{ mb: 2 }}>
                  <Typography variant="body2">
                    {testResults.success ? 'Connection successful!' : `Error: ${testResults.error}`}
                  </Typography>
                </Alert>
                {testResults.success && (
                  <Box>
                    <Typography variant="body2">
                      <strong>Provider:</strong> {testResults.provider}
                    </Typography>
                    <Typography variant="body2">
                      <strong>Model:</strong> {testResults.model}
                    </Typography>
                    <Typography variant="body2">
                      <strong>Response Time:</strong> {testResults.processingTime}ms
                    </Typography>
                    {testResults.mock && (
                      <Typography variant="caption" color="warning.main">
                        Note: This was a mock response. Configure API key for real testing.
                      </Typography>
                    )}
                  </Box>
                )}
              </Box>
            ) : (
              <Box display="flex" alignItems="center" gap={2}>
                <LinearProgress sx={{ flexGrow: 1 }} />
                <Typography variant="body2">Testing connection...</Typography>
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setTestDialogOpen(false)}>
              Close
            </Button>
          </DialogActions>
        </Dialog>
      </Container>
    </Layout>
  )
}