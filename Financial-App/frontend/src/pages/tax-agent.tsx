import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Layout from '../components/Layout';
import PDFViewer from '../components/PDFViewer';
import PDFEditor from '../components/PDFEditor';
import PDFFormEditor from '../components/PDFFormEditor';
import AIAssistant from '../components/AIAssistant';
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  Button,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Alert,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Fab,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  ListItemButton,
  IconButton,
  Autocomplete,
  Stack,
  Tab,
  Tabs,
  Badge
} from '@mui/material';
import {
  Upload as UploadIcon,
  Chat as ChatIcon,
  Search as SearchIcon,
  PictureAsPdf as PdfIcon,
  Article as FormIcon,
  MenuBook as InstructionsIcon,
  Visibility as ViewIcon,
  Close as CloseIcon,
  Minimize as MinimizeIcon,
  Edit as EditIcon,
  Delete as DeleteIcon
} from '@mui/icons-material';
import { toast } from 'react-hot-toast';
import axios from 'axios';

interface TaxForm {
  id: string;
  form_number: string;
  form_name: string;
  tax_year: string;
  description: string;
  form_type: string;
  entity_type: string;
  is_system_form: boolean;
  file_name: string;
  file_size: number;
  is_fillable: boolean;
  uploaded_at: string;
}

interface OpenDocument {
  id: string;
  form: TaxForm;
  isMinimized: boolean;
  width: string;
  isEditor: boolean;
  instanceId?: string;
}

interface UserForm {
  instance_id: string;
  form_instance_name: string;
  status: 'draft' | 'in_progress' | 'completed' | 'reviewed' | 'finalized';
  last_modified: string;
  completed_at: string | null;
  is_favorite: boolean;
  form_id: string;
  form_number: string;
  form_name: string;
  tax_year: string;
  form_type: string;
}

interface UploadFormData {
  form_number: string;
  form_name: string;
  tax_year: string;
  description: string;
  form_type: string;
  entity_type: string;
  file: File | null;
}

interface EditFormData {
  form_number: string;
  form_name: string;
  tax_year: string;
  description: string;
  form_type: string;
  entity_type: string;
}

export default function TaxAgent() {
  const { user, company, token } = useAuth();
  const [forms, setForms] = useState<TaxForm[]>([]);
  const [filteredForms, setFilteredForms] = useState<TaxForm[]>([]);
  const [userForms, setUserForms] = useState<UserForm[]>([]);
  const [filteredUserForms, setFilteredUserForms] = useState<UserForm[]>([]);
  const [loading, setLoading] = useState(true);
  const [userFormsLoading, setUserFormsLoading] = useState(false);
  const [openDocuments, setOpenDocuments] = useState<OpenDocument[]>([]);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [editFormDialogOpen, setEditFormDialogOpen] = useState(false);
  const [editingForm, setEditingForm] = useState<TaxForm | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterEntityType, setFilterEntityType] = useState<string>('all');
  const [filterYear, setFilterYear] = useState<string>('all');
  const [selectedForm, setSelectedForm] = useState<TaxForm | null>(null);
  
  const [uploadData, setUploadData] = useState<UploadFormData>({
    form_number: '',
    form_name: '',
    tax_year: '2024',
    description: '',
    form_type: 'form',
    entity_type: 'general',
    file: null
  });

  const [editData, setEditData] = useState<EditFormData>({
    form_number: '',
    form_name: '',
    tax_year: '2024',
    description: '',
    form_type: 'form',
    entity_type: 'general'
  });

  useEffect(() => {
    if (token) {
      fetchTaxForms();
      fetchUserForms();
    }
  }, [token]);

  useEffect(() => {
    filterForms();
  }, [forms, searchTerm, filterType, filterEntityType, filterYear]);

  const fetchTaxForms = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/tax/forms-library`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (response.data.success) {
        setForms(response.data.forms);
      } else {
        toast.error('Failed to load tax forms');
      }
    } catch (error) {
      console.error('Error fetching tax forms:', error);
      toast.error('Error loading tax forms');
    } finally {
      setLoading(false);
    }
  };

  const fetchUserForms = async () => {
    try {
      setUserFormsLoading(true);
      const response = await axios.get(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/tax/user-forms`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (response.data.success) {
        setUserForms(response.data.user_forms);
      } else {
        toast.error('Failed to load user forms');
      }
    } catch (error) {
      console.error('Error fetching user forms:', error);
      toast.error('Error loading user forms');
    } finally {
      setUserFormsLoading(false);
    }
  };

  const handleDeleteForm = async (instanceId: string, formName: string) => {
    if (!confirm(`Are you sure you want to delete "${formName}"? This action cannot be undone.`)) {
      return;
    }

    try {
      const response = await axios.delete(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/tax/user-forms/${instanceId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (response.data.success) {
        toast.success('Form deleted successfully');
        
        // Close the document if it's currently open
        setOpenDocuments(docs => docs.filter(doc => doc.instanceId !== instanceId));
        
        // Refresh the user forms list
        fetchUserForms();
      } else {
        toast.error(response.data.error || 'Failed to delete form');
      }
    } catch (error) {
      console.error('Error deleting form:', error);
      toast.error('Failed to delete form');
    }
  };

  const handleEditFormOpen = (form: TaxForm) => {
    setEditingForm(form);
    setEditData({
      form_number: form.form_number,
      form_name: form.form_name,
      tax_year: form.tax_year,
      description: form.description || '',
      form_type: form.form_type,
      entity_type: form.entity_type
    });
    setEditFormDialogOpen(true);
  };

  const handleEditFormSubmit = async () => {
    if (!editingForm || !editData.form_number || !editData.form_name || !editData.tax_year) {
      toast.error('Please fill in all required fields');
      return;
    }

    try {
      const response = await axios.put(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/tax/forms-library/${editingForm.id}`, {
        form_number: editData.form_number,
        form_name: editData.form_name,
        tax_year: editData.tax_year,
        description: editData.description,
        form_type: editData.form_type,
        entity_type: editData.entity_type
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data.success) {
        toast.success('Form updated successfully');
        setEditFormDialogOpen(false);
        setEditingForm(null);
        fetchTaxForms(); // Refresh the forms list
        setEditData({
          form_number: '',
          form_name: '',
          tax_year: '2024',
          description: '',
          form_type: 'form',
          entity_type: 'general'
        });
      } else {
        toast.error(response.data.error || 'Failed to update form');
      }
    } catch (error) {
      console.error('Error updating form:', error);
      toast.error('Failed to update form');
    }
  };

  const filterForms = () => {
    let filtered = [...forms];

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(form =>
        form.form_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        form.form_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
        form.description?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Type filter
    if (filterType !== 'all') {
      filtered = filtered.filter(form => form.form_type === filterType);
    }

    // Entity type filter
    if (filterEntityType !== 'all') {
      filtered = filtered.filter(form => form.entity_type === filterEntityType);
    }

    // Year filter
    if (filterYear !== 'all') {
      filtered = filtered.filter(form => form.tax_year === filterYear);
    }

    setFilteredForms(filtered);
  };

  const handleCloseDocument = (documentId: string) => {
    setOpenDocuments(docs => docs.filter(doc => doc.id !== documentId));
  };

  const handleMinimizeDocument = (documentId: string) => {
    setOpenDocuments(docs => 
      docs.map(doc => 
        doc.id === documentId 
          ? { ...doc, isMinimized: !doc.isMinimized }
          : doc
      )
    );
  };

  const handleFormSelect = (form: TaxForm) => {
    openForm(form);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type === 'application/pdf') {
      setUploadData(prev => ({ ...prev, file }));
    } else {
      toast.error('Please select a valid PDF file');
    }
  };

  const handleUploadSubmit = async () => {
    if (!uploadData.form_number || !uploadData.form_name || !uploadData.file) {
      toast.error('Please fill in all required fields');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('pdf', uploadData.file);
      formData.append('form_number', uploadData.form_number);
      formData.append('form_name', uploadData.form_name);
      formData.append('tax_year', uploadData.tax_year);
      formData.append('description', uploadData.description);
      formData.append('form_type', uploadData.form_type);
      formData.append('entity_type', uploadData.entity_type);

      const response = await axios.post(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/tax/forms/upload`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });

      if (response.data.success) {
        toast.success('Tax form uploaded successfully');
        setUploadDialogOpen(false);
        fetchTaxForms(); // Refresh the forms list
        setUploadData({
          form_number: '',
          form_name: '',
          tax_year: '2024',
          description: '',
          form_type: 'form',
          entity_type: 'general',
          file: null
        });
      } else {
        toast.error(response.data.error || 'Failed to upload tax form');
      }
    } catch (error) {
      console.error('Error uploading tax form:', error);
      toast.error('Failed to upload tax form');
    }
  };

  const openForm = (form: TaxForm) => {
    const newDocument: OpenDocument = {
      id: `form-${form.id}`,
      form: form,
      isMinimized: false,
      width: '100%',
      isEditor: false
    };

    // Check if document is already open
    const existingDoc = openDocuments.find(doc => doc.id === newDocument.id);
    if (existingDoc) {
      // If minimized, restore it
      if (existingDoc.isMinimized) {
        setOpenDocuments(docs => 
          docs.map(doc => 
            doc.id === newDocument.id 
              ? { ...doc, isMinimized: false }
              : doc
          )
        );
      }
      return;
    }

    // Add new document
    setOpenDocuments(prev => [...prev, newDocument]);
  };

  const handleEditForm = (documentId: string) => {
    // Switch document to PDF.js Express editor mode
    setOpenDocuments(docs => 
      docs.map(doc => 
        doc.id === documentId 
          ? { ...doc, isEditor: true }
          : doc
      )
    );
    toast('Switching to advanced PDF form editor...', { 
      icon: '🔄',
      duration: 2000 
    });
  };

  const getPdfUrl = (form: TaxForm) => {
    const url = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/api/v1/tax/forms-library/${form.id}/pdf`;
    console.log('PDF URL for form:', form.form_number, 'URL:', url);
    return url;
  };

  const getAvailableYears = () => {
    const years = [...new Set(forms.map(form => form.tax_year))].sort().reverse();
    return years;
  };

  const activeDocuments = openDocuments.filter(doc => !doc.isMinimized);

  if (!user) {
    return (
      <Layout title="Tax Agent">
        <Container maxWidth="lg" sx={{ py: 4 }}>
          <Alert severity="warning">
            Please log in to access the Tax Agent.
          </Alert>
        </Container>
      </Layout>
    );
  }

  return (
    <Layout title="Tax Agent">
      <Box sx={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
        {/* Header */}
        <Box sx={{ p: 2, borderBottom: '1px solid rgba(0, 245, 255, 0.2)' }}>
          <Box display="flex" justifyContent="between" alignItems="center" mb={2}>
            <Typography variant="h4" className="gradient-text">
              🧾 Tax Agent
            </Typography>
            <Box display="flex" gap={2}>
              <Button
                variant="outlined"
                startIcon={<UploadIcon />}
                onClick={() => setUploadDialogOpen(true)}
              >
                Upload Form
              </Button>
              <Button
                variant="contained"
                startIcon={<ChatIcon />}
                onClick={() => setChatOpen(true)}
              >
                Tax Assistant
              </Button>
            </Box>
          </Box>

          {/* Tabs for Forms vs Saved Forms */}
          <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
            <Tabs value={activeTab} onChange={(e, v) => setActiveTab(v)}>
              <Tab label={`Forms Library (${forms.length})`} />
              <Tab label={`My Saved Forms (${userForms.length})`} />
            </Tabs>
          </Box>

          {activeTab === 0 && (
            <>
              {/* Search and Filters */}
              <Grid container spacing={2} alignItems="center">
                <Grid item xs={12} md={3}>
                  <TextField
                    fullWidth
                    size="small"
                    placeholder="Search forms..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    InputProps={{
                      startAdornment: <SearchIcon sx={{ mr: 1, color: 'text.secondary' }} />
                    }}
                  />
                </Grid>

                <Grid item xs={12} md={4}>
                  <Autocomplete
                    options={forms}
                    getOptionLabel={(option) => `${option.form_number} - ${option.form_name} (${option.tax_year})`}
                    value={selectedForm}
                    onChange={(event, newValue) => setSelectedForm(newValue)}
                    isOptionEqualToValue={(option, value) => option.id === value.id}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        size="small"
                        label="Select Form to Open"
                        placeholder="Choose a form from database..."
                      />
                    )}
                    renderOption={(props, option) => (
                      <Box component="li" {...props} key={option.id}>
                        <Box>
                          <Typography variant="body2" fontWeight="bold">
                            {option.form_number} - {option.form_name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {option.tax_year} • {option.form_type} • {option.entity_type}
                          </Typography>
                        </Box>
                      </Box>
                    )}
                  />
                </Grid>

                <Grid item xs={12} md={1}>
                  <Button
                    fullWidth
                    variant="contained"
                    size="small"
                    disabled={!selectedForm}
                    onClick={() => selectedForm && openForm(selectedForm)}
                    sx={{ height: '40px' }}
                  >
                    Open
                  </Button>
                </Grid>
                
                <Grid item xs={6} md={2}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Type</InputLabel>
                    <Select
                      value={filterType}
                      onChange={(e) => setFilterType(e.target.value)}
                      label="Type"
                    >
                      <MenuItem value="all">All Types</MenuItem>
                      <MenuItem value="form">Forms</MenuItem>
                      <MenuItem value="instructions">Instructions</MenuItem>
                      <MenuItem value="worksheet">Worksheets</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                
                <Grid item xs={6} md={2}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Entity</InputLabel>
                    <Select
                      value={filterEntityType}
                      onChange={(e) => setFilterEntityType(e.target.value)}
                      label="Entity"
                    >
                      <MenuItem value="all">All Entities</MenuItem>
                      <MenuItem value="individual">Individual</MenuItem>
                      <MenuItem value="corporation">Corporation</MenuItem>
                      <MenuItem value="partnership">Partnership</MenuItem>
                      <MenuItem value="llc">LLC</MenuItem>
                      <MenuItem value="trust">Trust</MenuItem>
                      <MenuItem value="estate">Estate</MenuItem>
                      <MenuItem value="non-profit">Non-Profit</MenuItem>
                      <MenuItem value="general">General</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>
            </>
          )}

          {activeTab === 1 && (
            <Grid container spacing={2}>
              {userFormsLoading ? (
                <Grid item xs={12}>
                  <Box display="flex" justifyContent="center" p={3}>
                    <CircularProgress />
                  </Box>
                </Grid>
              ) : userForms.length === 0 ? (
                <Grid item xs={12}>
                  <Alert severity="info">
                    No saved forms yet. Open a form from the Forms Library tab and start editing to create your first saved form.
                  </Alert>
                </Grid>
              ) : (
                userForms.map((userForm) => (
                  <Grid item xs={12} sm={6} md={4} key={userForm.instance_id}>
                    <Card 
                      className="glass-card"
                      sx={{ 
                        height: '100%', 
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        '&:hover': {
                          transform: 'translateY(-2px)',
                          boxShadow: '0 8px 25px rgba(0, 245, 255, 0.3)'
                        }
                      }}
                      onClick={(e) => {
                        // Don't open if clicking on delete button
                        if ((e.target as HTMLElement).closest('.delete-button')) {
                          return;
                        }
                        
                        // Find the original form and open it with this instance
                        const originalForm = forms.find(f => f.id === userForm.form_id);
                        if (originalForm) {
                          const newDocument: OpenDocument = {
                            id: `instance-${userForm.instance_id}`,
                            form: originalForm,
                            isMinimized: false,
                            width: '100%',
                            isEditor: true,
                            instanceId: userForm.instance_id
                          };
                          setOpenDocuments(prev => {
                            const existing = prev.find(doc => doc.id === newDocument.id);
                            if (existing) {
                              return prev.map(doc => 
                                doc.id === newDocument.id 
                                  ? { ...doc, isMinimized: false }
                                  : doc
                              );
                            }
                            return [...prev, newDocument];
                          });
                        }
                      }}
                    >
                      <CardContent>
                        <Box display="flex" alignItems="center" justifyContent="space-between" mb={1}>
                          <Typography variant="h6" className="gradient-text" noWrap>
                            {userForm.form_number}
                          </Typography>
                          <Box display="flex" alignItems="center" gap={1}>
                            <Chip 
                              label={userForm.status} 
                              size="small" 
                              color={userForm.status === 'completed' ? 'success' : 
                                     userForm.status === 'in_progress' ? 'warning' : 'default'}
                            />
                            <IconButton 
                              size="small" 
                              className="delete-button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteForm(userForm.instance_id, userForm.form_instance_name);
                              }}
                              sx={{ 
                                color: 'error.main',
                                '&:hover': {
                                  bgcolor: 'error.main',
                                  color: 'white'
                                }
                              }}
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Box>
                        </Box>
                        <Typography variant="body1" fontWeight="500" mb={1} noWrap>
                          {userForm.form_instance_name}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" mb={2}>
                          {userForm.form_name} ({userForm.tax_year})
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Last modified: {new Date(userForm.last_modified).toLocaleDateString()}
                        </Typography>
                        {userForm.is_favorite && (
                          <Chip label="⭐ Favorite" size="small" sx={{ ml: 1 }} />
                        )}
                      </CardContent>
                    </Card>
                  </Grid>
                ))
              )}
            </Grid>
          )}
        </Box>

        {/* Main Content */}
        <Box sx={{ flex: 1, display: 'flex', overflow: 'hidden', p: 2 }}>
          {/* PDF Viewers */}
          {activeDocuments.length > 0 ? (
            <Box
              sx={{
                width: '100%',
                display: 'flex',
                gap: 2,
                height: '100%',
                overflow: 'hidden'
              }}
            >
              {activeDocuments.map((doc) => {
                if (doc.isEditor) {
                  return (
                    <PDFFormEditor
                      key={doc.id}
                      pdfUrl={getPdfUrl(doc.form)}
                      title={`${doc.form.form_number} - ${doc.form.form_name}`}
                      width="100%"
                      height="100%"
                      onClose={() => handleCloseDocument(doc.id)}
                      onMinimize={() => handleMinimizeDocument(doc.id)}
                      formId={doc.form.id}
                      instanceId={doc.instanceId}
                      token={token}
                      onSave={(data) => {
                        console.log('Form data saved:', data);
                        toast('Form data saved successfully!', { icon: '✅' });
                        
                        // Refresh user forms list
                        fetchUserForms();
                        
                        // Update document instanceId if this was a new form
                        if (data.instanceId && !doc.instanceId) {
                          setOpenDocuments(docs => 
                            docs.map(d => 
                              d.id === doc.id 
                                ? { ...d, instanceId: data.instanceId }
                                : d
                            )
                          );
                        }
                      }}
                      onEditMetadata={() => handleEditFormOpen(doc.form)}
                    />
                  );
                } else {
                  return (
                    <PDFViewer
                      key={doc.id}
                      pdfUrl={getPdfUrl(doc.form)}
                      title={`${doc.form.form_number} - ${doc.form.form_name}`}
                      width="100%"
                      height="100%"
                      onClose={() => handleCloseDocument(doc.id)}
                      onMinimize={() => handleMinimizeDocument(doc.id)}
                      allowEditing={true}
                      onEdit={() => handleEditForm(doc.id)}
                      onEditMetadata={() => handleEditFormOpen(doc.form)}
                    />
                  );
                }
              })}
            </Box>
          ) : (
            <Box
              sx={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                color: 'text.secondary'
              }}
            >
              <Typography variant="h6">
                Select a form from the dropdown above to view it here
              </Typography>
            </Box>
          )}
        </Box>

        {/* Upload Dialog */}
        <Dialog
          open={uploadDialogOpen}
          onClose={() => setUploadDialogOpen(false)}
          maxWidth="sm"
          fullWidth
        >
          <DialogTitle>Upload New Tax Form</DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={6}>
                <TextField
                  fullWidth
                  label="Form Number"
                  value={uploadData.form_number}
                  onChange={(e) => setUploadData(prev => ({ ...prev, form_number: e.target.value }))}
                  placeholder="e.g., 1040, 1120"
                  required
                />
              </Grid>
              <Grid item xs={6}>
                <TextField
                  fullWidth
                  label="Tax Year"
                  value={uploadData.tax_year}
                  onChange={(e) => setUploadData(prev => ({ ...prev, tax_year: e.target.value }))}
                  required
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Form Name"
                  value={uploadData.form_name}
                  onChange={(e) => setUploadData(prev => ({ ...prev, form_name: e.target.value }))}
                  placeholder="e.g., Individual Income Tax Return"
                  required
                />
              </Grid>
              <Grid item xs={6}>
                <FormControl fullWidth>
                  <InputLabel>Form Type</InputLabel>
                  <Select
                    value={uploadData.form_type}
                    onChange={(e) => setUploadData(prev => ({ ...prev, form_type: e.target.value }))}
                    label="Form Type"
                  >
                    <MenuItem value="form">Form</MenuItem>
                    <MenuItem value="instructions">Instructions</MenuItem>
                    <MenuItem value="worksheet">Worksheet</MenuItem>
                    <MenuItem value="schedule">Schedule</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={6}>
                <FormControl fullWidth>
                  <InputLabel>Entity Type</InputLabel>
                  <Select
                    value={uploadData.entity_type}
                    onChange={(e) => setUploadData(prev => ({ ...prev, entity_type: e.target.value }))}
                    label="Entity Type"
                  >
                    <MenuItem value="individual">Individual</MenuItem>
                    <MenuItem value="corporation">Corporation</MenuItem>
                    <MenuItem value="partnership">Partnership</MenuItem>
                    <MenuItem value="llc">LLC</MenuItem>
                    <MenuItem value="trust">Trust</MenuItem>
                    <MenuItem value="estate">Estate</MenuItem>
                    <MenuItem value="non-profit">Non-Profit</MenuItem>
                    <MenuItem value="general">General</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Description"
                  value={uploadData.description}
                  onChange={(e) => setUploadData(prev => ({ ...prev, description: e.target.value }))}
                  multiline
                  rows={2}
                />
              </Grid>
              <Grid item xs={12}>
                <input
                  type="file"
                  accept=".pdf"
                  onChange={handleFileUpload}
                  style={{ display: 'none' }}
                  id="pdf-upload"
                />
                <label htmlFor="pdf-upload">
                  <Button
                    component="span"
                    variant="outlined"
                    startIcon={<UploadIcon />}
                    fullWidth
                    sx={{ py: 2 }}
                  >
                    {uploadData.file ? uploadData.file.name : 'Select PDF File *'}
                  </Button>
                </label>
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setUploadDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleUploadSubmit}
              variant="contained"
              disabled={!uploadData.form_number || !uploadData.form_name || !uploadData.file}
            >
              Upload
            </Button>
          </DialogActions>
        </Dialog>

        {/* Edit Form Dialog */}
        <Dialog
          open={editFormDialogOpen}
          onClose={() => setEditFormDialogOpen(false)}
          maxWidth="sm"
          fullWidth
        >
          <DialogTitle>Edit Form Information</DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={6}>
                <TextField
                  fullWidth
                  label="Form Number"
                  value={editData.form_number}
                  onChange={(e) => setEditData(prev => ({ ...prev, form_number: e.target.value }))}
                  placeholder="e.g., 1040, 1120"
                  required
                />
              </Grid>
              <Grid item xs={6}>
                <TextField
                  fullWidth
                  label="Tax Year"
                  value={editData.tax_year}
                  onChange={(e) => setEditData(prev => ({ ...prev, tax_year: e.target.value }))}
                  required
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Form Name"
                  value={editData.form_name}
                  onChange={(e) => setEditData(prev => ({ ...prev, form_name: e.target.value }))}
                  placeholder="e.g., Individual Income Tax Return"
                  required
                />
              </Grid>
              <Grid item xs={6}>
                <FormControl fullWidth>
                  <InputLabel>Form Type</InputLabel>
                  <Select
                    value={editData.form_type}
                    onChange={(e) => setEditData(prev => ({ ...prev, form_type: e.target.value }))}
                    label="Form Type"
                  >
                    <MenuItem value="form">Form</MenuItem>
                    <MenuItem value="instructions">Instructions</MenuItem>
                    <MenuItem value="worksheet">Worksheet</MenuItem>
                    <MenuItem value="schedule">Schedule</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={6}>
                <FormControl fullWidth>
                  <InputLabel>Entity Type</InputLabel>
                  <Select
                    value={editData.entity_type}
                    onChange={(e) => setEditData(prev => ({ ...prev, entity_type: e.target.value }))}
                    label="Entity Type"
                  >
                    <MenuItem value="individual">Individual</MenuItem>
                    <MenuItem value="corporation">Corporation</MenuItem>
                    <MenuItem value="partnership">Partnership</MenuItem>
                    <MenuItem value="llc">LLC</MenuItem>
                    <MenuItem value="trust">Trust</MenuItem>
                    <MenuItem value="estate">Estate</MenuItem>
                    <MenuItem value="non-profit">Non-Profit</MenuItem>
                    <MenuItem value="general">General</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Description"
                  value={editData.description}
                  onChange={(e) => setEditData(prev => ({ ...prev, description: e.target.value }))}
                  multiline
                  rows={2}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setEditFormDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleEditFormSubmit}
              variant="contained"
              disabled={!editData.form_number || !editData.form_name || !editData.tax_year}
            >
              Update Form
            </Button>
          </DialogActions>
        </Dialog>

        {/* AI Assistant */}
        {chatOpen && (
          <AIAssistant
            onClose={() => setChatOpen(false)}
            isMinimized={false}
            context={{
              page: 'tax-agent',
              data: {
                openDocuments,
                currentForms: forms.length,
                savedForms: userForms.length
              }
            }}
          />
        )}
      </Box>
    </Layout>
  );
}