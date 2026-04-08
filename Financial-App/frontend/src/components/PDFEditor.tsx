import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import {
  Box,
  Paper,
  IconButton,
  Typography,
  Toolbar,
  Tooltip,
  TextField,
  Menu,
  MenuItem,
  Chip,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  FormControl,
  InputLabel,
  Select,
  Fab,
  Stack
} from '@mui/material';
import {
  Save,
  Print,
  Edit,
  Close,
  Download,
  Share,
  Star,
  StarBorder,
  History,
  CheckCircle,
  Drafts,
  Assignment,
  TextFields,
  Highlight,
  Draw,
  Undo,
  Redo
} from '@mui/icons-material';
import { toast } from 'react-hot-toast';
import axios from 'axios';
import PDFViewer from './PDFViewer';

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;

interface PDFEditorProps {
  originalFormId: string;
  formTitle: string;
  pdfUrl: string;
  token: string;
  onClose?: () => void;
  savedFormId?: string; // If editing existing saved form
  width?: string | number;
  height?: string | number;
}

interface SavedFormData {
  id?: string;
  saved_form_name: string;
  filled_data: Record<string, any>;
  form_annotations: any[];
  completion_status: 'draft' | 'in_progress' | 'completed' | 'reviewed' | 'finalized';
  notes: string;
  is_favorite: boolean;
  calculation_results: Record<string, number>;
}

interface FormField {
  id: string;
  type: 'text' | 'number' | 'checkbox' | 'signature';
  label: string;
  value: any;
  x: number;
  y: number;
  width: number;
  height: number;
  required: boolean;
}

const PDFEditor: React.FC<PDFEditorProps> = ({
  originalFormId,
  formTitle,
  pdfUrl,
  token,
  onClose,
  savedFormId,
  width = '100%',
  height = '80vh'
}) => {
  const [editMode, setEditMode] = useState(false);
  const [formFields, setFormFields] = useState<FormField[]>([]);
  const [annotations, setAnnotations] = useState<any[]>([]);
  const [savedFormData, setSavedFormData] = useState<SavedFormData>({
    saved_form_name: `${formTitle} - ${new Date().toLocaleDateString()}`,
    filled_data: {},
    form_annotations: [],
    completion_status: 'draft',
    notes: '',
    is_favorite: false,
    calculation_results: {}
  });
  
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [printDialogOpen, setPrintDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  
  const [printOptions, setPrintOptions] = useState({
    print_type: 'filled_form' as 'blank_form' | 'filled_form' | 'draft' | 'final',
    printer_name: '',
    pages_printed: 1,
    print_notes: ''
  });

  useEffect(() => {
    if (savedFormId) {
      loadSavedForm();
    }
  }, [savedFormId]);

  const loadSavedForm = async () => {
    try {
      const response = await axios.get(`/api/v1/tax/saved/${savedFormId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (response.data.success) {
        const saved = response.data.saved_form;
        setSavedFormData({
          id: saved.id,
          saved_form_name: saved.saved_form_name,
          filled_data: saved.filled_data || {},
          form_annotations: saved.form_annotations || [],
          completion_status: saved.completion_status,
          notes: saved.notes || '',
          is_favorite: saved.is_favorite,
          calculation_results: saved.calculation_results || {}
        });
        setAnnotations(saved.form_annotations || []);
      }
    } catch (error) {
      console.error('Error loading saved form:', error);
      toast.error('Failed to load saved form');
    }
  };

  const handleFieldChange = (fieldId: string, value: any) => {
    setSavedFormData(prev => ({
      ...prev,
      filled_data: {
        ...prev.filled_data,
        [fieldId]: value
      }
    }));
    setHasUnsavedChanges(true);
  };

  const handleAddAnnotation = (annotation: any) => {
    setAnnotations(prev => [...prev, annotation]);
    setSavedFormData(prev => ({
      ...prev,
      form_annotations: [...prev.form_annotations, annotation]
    }));
    setHasUnsavedChanges(true);
  };

  const calculateValues = () => {
    // Basic calculation logic - can be expanded based on form type
    const calculations: Record<string, number> = {};
    
    // Example calculations
    Object.entries(savedFormData.filled_data).forEach(([key, value]) => {
      if (typeof value === 'number') {
        if (key.includes('income')) {
          calculations.total_income = (calculations.total_income || 0) + value;
        }
        if (key.includes('deduction')) {
          calculations.total_deductions = (calculations.total_deductions || 0) + value;
        }
      }
    });
    
    if (calculations.total_income && calculations.total_deductions) {
      calculations.taxable_income = calculations.total_income - calculations.total_deductions;
    }
    
    setSavedFormData(prev => ({
      ...prev,
      calculation_results: calculations
    }));
    
    return calculations;
  };

  const handleSave = async (saveAs = false) => {
    if (!savedFormData.saved_form_name.trim()) {
      toast.error('Please provide a name for the saved form');
      return;
    }

    setSaving(true);
    
    try {
      const calculations = calculateValues();
      const dataToSave = {
        ...savedFormData,
        calculation_results: calculations
      };

      let response;
      if (savedFormId && !saveAs) {
        // Update existing
        response = await axios.put(`/api/v1/tax/saved/${savedFormId}`, dataToSave, {
          headers: { Authorization: `Bearer ${token}` }
        });
      } else {
        // Create new
        response = await axios.post('/api/v1/tax/saved', {
          original_form_id: originalFormId,
          ...dataToSave
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }

      if (response.data.success) {
        toast.success('Form saved successfully');
        setHasUnsavedChanges(false);
        setSaveDialogOpen(false);
        
        if (!savedFormId) {
          // If this was a new save, we now have an ID
          setSavedFormData(prev => ({ ...prev, id: response.data.saved_form_id }));
        }
      }
    } catch (error) {
      console.error('Error saving form:', error);
      toast.error('Failed to save form');
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = async () => {
    try {
      if (savedFormId) {
        // Log print action in backend
        await axios.post(`/api/v1/tax/saved/${savedFormId}/print`, printOptions, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }
      
      // Trigger browser print
      window.print();
      
      toast.success('Print logged successfully');
      setPrintDialogOpen(false);
    } catch (error) {
      console.error('Error logging print:', error);
      toast.error('Failed to log print action');
    }
  };

  const handleDownload = async () => {
    try {
      const url = savedFormId 
        ? `/api/v1/tax/saved/${savedFormId}/pdf`
        : pdfUrl;
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `${savedFormData.saved_form_name}.pdf`;
      link.click();
      
      toast.success('Download started');
    } catch (error) {
      console.error('Error downloading:', error);
      toast.error('Failed to download form');
    }
  };

  const toggleEditMode = () => {
    setEditMode(!editMode);
    if (!editMode) {
      toast('Edit mode enabled. Click on the form to add fields.', { icon: 'ℹ️' });
    }
  };

  const toggleFavorite = () => {
    setSavedFormData(prev => ({
      ...prev,
      is_favorite: !prev.is_favorite
    }));
    setHasUnsavedChanges(true);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'success';
      case 'reviewed': return 'info';
      case 'in_progress': return 'warning';
      case 'finalized': return 'success';
      default: return 'default';
    }
  };

  return (
    <Paper
      className="glass-card"
      sx={{
        width,
        height,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        position: 'relative'
      }}
    >
      {/* Enhanced Toolbar */}
      <Toolbar
        sx={{
          borderBottom: '1px solid rgba(0, 245, 255, 0.2)',
          minHeight: '64px !important',
          bgcolor: 'rgba(20, 27, 45, 0.9)',
          gap: 1,
          flexWrap: 'wrap'
        }}
      >
        <Box display="flex" alignItems="center" gap={1} sx={{ flex: 1 }}>
          <Assignment sx={{ color: '#00f5ff' }} />
          <Typography variant="h6" noWrap>
            {savedFormData.saved_form_name}
          </Typography>
          <IconButton size="small" onClick={toggleFavorite}>
            {savedFormData.is_favorite ? <Star color="warning" /> : <StarBorder />}
          </IconButton>
        </Box>

        {/* Status Chip */}
        <Chip
          label={savedFormData.completion_status.replace('_', ' ')}
          color={getStatusColor(savedFormData.completion_status) as any}
          size="small"
          variant="outlined"
        />

        {/* Edit Tools */}
        <Box display="flex" alignItems="center" gap={1}>
          <Tooltip title="Toggle Edit Mode">
            <IconButton 
              size="small" 
              onClick={toggleEditMode}
              color={editMode ? 'primary' : 'default'}
            >
              <Edit />
            </IconButton>
          </Tooltip>
          
          {editMode && (
            <>
              <Tooltip title="Add Text Field">
                <IconButton size="small" color="primary">
                  <TextFields />
                </IconButton>
              </Tooltip>
              <Tooltip title="Highlight">
                <IconButton size="small" color="secondary">
                  <Highlight />
                </IconButton>
              </Tooltip>
              <Tooltip title="Draw">
                <IconButton size="small">
                  <Draw />
                </IconButton>
              </Tooltip>
            </>
          )}
        </Box>

        {/* Action Buttons */}
        <Box display="flex" alignItems="center" gap={1}>
          <Tooltip title="Save">
            <IconButton 
              size="small" 
              onClick={() => handleSave()} 
              disabled={saving}
              color={hasUnsavedChanges ? 'warning' : 'default'}
            >
              <Save />
            </IconButton>
          </Tooltip>
          
          <Tooltip title="Print">
            <IconButton size="small" onClick={() => setPrintDialogOpen(true)}>
              <Print />
            </IconButton>
          </Tooltip>
          
          <Tooltip title="Download">
            <IconButton size="small" onClick={handleDownload}>
              <Download />
            </IconButton>
          </Tooltip>
          
          <Tooltip title="Save As">
            <IconButton size="small" onClick={() => setSaveDialogOpen(true)}>
              <Share />
            </IconButton>
          </Tooltip>
          
          {onClose && (
            <Tooltip title="Close">
              <IconButton size="small" onClick={onClose}>
                <Close />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      </Toolbar>

      {/* PDF Content with overlay for editing */}
      <Box sx={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        <PDFViewer
          pdfUrl={savedFormId ? `/api/v1/tax/saved/${savedFormId}/pdf` : pdfUrl}
          title={savedFormData.saved_form_name}
          width="100%"
          height="100%"
          allowEditing={false} // We handle editing in this component
        />
        
        {/* Edit overlay */}
        {editMode && (
          <Box
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              bgcolor: 'rgba(0, 0, 0, 0.1)',
              zIndex: 10,
              pointerEvents: editMode ? 'auto' : 'none'
            }}
          >
            {/* Render form fields as overlays */}
            {formFields.map((field) => (
              <TextField
                key={field.id}
                size="small"
                variant="filled"
                label={field.label}
                value={savedFormData.filled_data[field.id] || ''}
                onChange={(e) => handleFieldChange(field.id, e.target.value)}
                sx={{
                  position: 'absolute',
                  left: field.x,
                  top: field.y,
                  width: field.width,
                  height: field.height,
                  bgcolor: 'rgba(255, 255, 255, 0.9)'
                }}
              />
            ))}
          </Box>
        )}
      </Box>

      {/* Status bar */}
      <Box
        sx={{
          px: 2,
          py: 1,
          bgcolor: 'rgba(20, 27, 45, 0.7)',
          borderTop: '1px solid rgba(0, 245, 255, 0.2)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}
      >
        <Typography variant="caption" color="text.secondary">
          {hasUnsavedChanges ? 'Unsaved changes' : 'All changes saved'}
        </Typography>
        
        <Box display="flex" gap={2} alignItems="center">
          <Typography variant="caption" color="text.secondary">
            Fields filled: {Object.keys(savedFormData.filled_data).length}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Last saved: {savedFormData.id ? 'Previously saved' : 'Not saved'}
          </Typography>
        </Box>
      </Box>

      {/* Save As Dialog */}
      <Dialog open={saveDialogOpen} onClose={() => setSaveDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Save Form</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              fullWidth
              label="Form Name"
              value={savedFormData.saved_form_name}
              onChange={(e) => setSavedFormData(prev => ({ ...prev, saved_form_name: e.target.value }))}
              required
            />
            
            <FormControl fullWidth>
              <InputLabel>Status</InputLabel>
              <Select
                value={savedFormData.completion_status}
                onChange={(e) => setSavedFormData(prev => ({ ...prev, completion_status: e.target.value as any }))}
                label="Status"
              >
                <MenuItem value="draft">Draft</MenuItem>
                <MenuItem value="in_progress">In Progress</MenuItem>
                <MenuItem value="completed">Completed</MenuItem>
                <MenuItem value="reviewed">Reviewed</MenuItem>
                <MenuItem value="finalized">Finalized</MenuItem>
              </Select>
            </FormControl>
            
            <TextField
              fullWidth
              label="Notes"
              value={savedFormData.notes}
              onChange={(e) => setSavedFormData(prev => ({ ...prev, notes: e.target.value }))}
              multiline
              rows={3}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSaveDialogOpen(false)}>Cancel</Button>
          <Button 
            variant="contained" 
            onClick={() => handleSave(true)}
            disabled={saving || !savedFormData.saved_form_name.trim()}
          >
            {saving ? <CircularProgress size={20} /> : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Print Dialog */}
      <Dialog open={printDialogOpen} onClose={() => setPrintDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Print Form</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <FormControl fullWidth>
              <InputLabel>Print Type</InputLabel>
              <Select
                value={printOptions.print_type}
                onChange={(e) => setPrintOptions(prev => ({ ...prev, print_type: e.target.value as any }))}
                label="Print Type"
              >
                <MenuItem value="blank_form">Blank Form</MenuItem>
                <MenuItem value="filled_form">Filled Form</MenuItem>
                <MenuItem value="draft">Draft</MenuItem>
                <MenuItem value="final">Final</MenuItem>
              </Select>
            </FormControl>
            
            <TextField
              fullWidth
              label="Printer Name"
              value={printOptions.printer_name}
              onChange={(e) => setPrintOptions(prev => ({ ...prev, printer_name: e.target.value }))}
            />
            
            <TextField
              fullWidth
              label="Pages to Print"
              type="number"
              value={printOptions.pages_printed}
              onChange={(e) => setPrintOptions(prev => ({ ...prev, pages_printed: parseInt(e.target.value) || 1 }))}
            />
            
            <TextField
              fullWidth
              label="Print Notes"
              value={printOptions.print_notes}
              onChange={(e) => setPrintOptions(prev => ({ ...prev, print_notes: e.target.value }))}
              multiline
              rows={2}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPrintDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handlePrint}>
            Print
          </Button>
        </DialogActions>
      </Dialog>

      {/* Unsaved changes warning */}
      {hasUnsavedChanges && (
        <Fab
          size="small"
          color="warning"
          sx={{
            position: 'absolute',
            bottom: 16,
            right: 16,
            zIndex: 100
          }}
          onClick={() => handleSave()}
        >
          <Save />
        </Fab>
      )}
    </Paper>
  );
};

export default PDFEditor;