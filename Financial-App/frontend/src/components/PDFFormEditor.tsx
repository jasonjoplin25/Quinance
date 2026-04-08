import React, { useRef, useEffect, useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import {
  Box,
  Paper,
  IconButton,
  Typography,
  Toolbar,
  Tooltip,
  Button,
  CircularProgress,
  Alert
} from '@mui/material';
import {
  Close,
  Minimize,
  Save,
  Download,
  Print,
  Undo,
  Redo,
  Settings
} from '@mui/icons-material';

// Function to load saved form data and populate form fields using CORRECT PDF.js Express APIs
const loadSavedFormData = async (instanceId: string, token: string, annotationManager: any) => {
  try {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const url = `${apiUrl}/api/v1/tax/user-forms/${instanceId}/data`;
    
    console.log('=== LOADING SAVED FORM DATA ===');
    console.log('Instance ID:', instanceId);
    console.log('Load URL:', url);
    console.log('Token available:', !!token);
    
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    
    console.log('=== LOAD API RESPONSE ===');
    console.log('Response status:', response.status);
    console.log('Response ok:', response.ok);
    console.log('Response headers:', Object.fromEntries(response.headers.entries()));
    
    if (!response.ok) {
      console.error('❌ Failed to fetch form data. Status:', response.status);
      const errorText = await response.text();
      console.error('Error response body:', errorText);
      return;
    }
    
    const result = await response.json();
    console.log('✅ Raw API response for form data:', result);
    
    console.log('=== DEBUGGING LOAD PROCESS ===');
    console.log('API Response:', result);
    console.log('Success:', result.success);
    console.log('Form instance:', result.form_instance);
    
    if (result.success && result.form_instance && result.form_instance.filled_data) {
      const filledData = result.form_instance.filled_data;
      console.log('=== RECEIVED FORM DATA FROM DATABASE ===');
      console.log('Filled data object:', filledData);
      console.log('Type of filled data:', typeof filledData);
      console.log('Number of saved fields:', Object.keys(filledData).length);
      console.log('Field names from DB:', Object.keys(filledData));
      console.log('Field values from DB:', Object.values(filledData));
      
      // Wait for document to be fully ready
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Get the field manager
      const fieldManager = annotationManager.getFieldManager();
      console.log('Field manager available for loading:', !!fieldManager);
      
      if (!fieldManager) {
        console.error('❌ Field manager not available - PDF may not have form fields');
        
        // Try alternative method using annotations
        console.log('Trying annotation-based population...');
        const annotations = annotationManager.getAnnotationsList();
        console.log('Available annotations:', annotations.length);
        
        annotations.forEach((annotation: any, index: number) => {
          console.log(`Annotation ${index}:`, annotation.fieldName, annotation.constructor.name);
          if (annotation.fieldName && filledData[annotation.fieldName] !== undefined) {
            try {
              annotation.fieldValue = filledData[annotation.fieldName];
              console.log(`Set annotation ${annotation.fieldName} = ${filledData[annotation.fieldName]}`);
            } catch (error) {
              console.error(`Error setting annotation ${annotation.fieldName}:`, error);
            }
          }
        });
        
        return;
      }
      
      console.log('=== POPULATING FORM FIELDS ===');
      let fieldsPopulated = 0;
      let fieldsAttempted = 0;
      
      // Method 1: Try to populate via annotations (more reliable for form fields)
      console.log('Method 1: Populating via annotations...');
      const annotations = annotationManager.getAnnotationsList();
      
      annotations.forEach((annotation: any, index: number) => {
        if (annotation.fieldName && filledData[annotation.fieldName] !== undefined) {
          fieldsAttempted++;
          const value = filledData[annotation.fieldName];
          console.log(`Attempting to set annotation field ${annotation.fieldName} = ${value}`);
          
          try {
            // Set the field value directly on the annotation
            annotation.fieldValue = value;
            
            // Try to set via getField if available (this is the correct method)
            if (annotation.getField && typeof annotation.getField === 'function') {
              try {
                const field = annotation.getField();
                if (field && field.setValue) {
                  field.setValue(value);
                  console.log(`✓ Used field.setValue for ${annotation.fieldName}`);
                }
              } catch (fieldError) {
                console.log(`Could not use field.setValue for ${annotation.fieldName}:`, fieldError);
              }
            }
            
            // Force refresh the annotation display (correct method)
            try {
              annotationManager.redrawAnnotation(annotation);
            } catch (redrawError) {
              console.log(`Could not redraw annotation ${annotation.fieldName}:`, redrawError);
            }
            
            fieldsPopulated++;
            console.log(`✓ SUCCESS: Set annotation ${annotation.fieldName} = ${value}`);
          } catch (error) {
            console.error(`❌ Error setting annotation field ${annotation.fieldName}:`, error);
          }
        }
      });
      
      // Method 2: Try field manager as fallback
      if (fieldsPopulated === 0 && fieldManager) {
        console.log('Method 2: Fallback to field manager...');
        
        fieldManager.forEachField((field: any) => {
          if (field && field.name && filledData[field.name] !== undefined) {
            fieldsAttempted++;
            const value = filledData[field.name];
            console.log(`Attempting to set field manager field ${field.name} = ${value}`);
            
            try {
              if (typeof field.setValue === 'function') {
                field.setValue(value);
                fieldsPopulated++;
                console.log(`✓ Field manager SUCCESS: Set ${field.name} = ${value}`);
              }
            } catch (error) {
              console.error(`❌ Error setting field manager field ${field.name}:`, error);
            }
          }
        });
      }
      
      console.log(`=== LOAD RESULTS ===`);
      console.log(`Fields attempted: ${fieldsAttempted}`);
      console.log(`Fields successfully populated: ${fieldsPopulated}`);
      
      // Force a visual refresh of the document
      try {
        annotationManager.drawAnnotationsFromList(annotations);
        console.log('Refreshed annotations display');
      } catch (error) {
        console.error('Error refreshing annotations display:', error);
      }
      
    } else {
      console.log('❌ No saved form data found for this instance');
      console.log('Response structure:', {
        success: result.success,
        hasFormInstance: !!result.form_instance,
        hasFilledData: !!(result.form_instance && result.form_instance.filled_data)
      });
    }
  } catch (error) {
    console.error('Error loading saved form data:', error);
  }
};

interface PDFFormEditorProps {
  pdfUrl: string;
  title: string;
  onClose?: () => void;
  onMinimize?: () => void;
  isMinimized?: boolean;
  onSave?: (formData: any) => void;
  onEditMetadata?: () => void;
  width?: string | number;
  height?: string | number;
  formId?: string;
  instanceId?: string;
  token?: string;
}

const PDFFormEditor: React.FC<PDFFormEditorProps> = ({
  pdfUrl,
  title,
  onClose,
  onMinimize,
  isMinimized = false,
  onSave,
  onEditMetadata,
  width = '100%',
  height = '80vh',
  formId,
  instanceId,
  token
}) => {
  const viewer = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [instance, setInstance] = useState<any>(null);
  const [hasChanges, setHasChanges] = useState(false);
  const [isClient, setIsClient] = useState(false);

  // Ensure component only renders on client side
  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    if (!viewer.current || !isClient) return;

    console.log('Initializing PDF.js Express with URL:', pdfUrl);
    setLoading(true);
    setError(null);

    // Dynamic import of WebViewer to avoid SSR issues
    import('@pdftron/pdfjs-express').then((module) => {
      const WebViewer = module.default;
      
      WebViewer(
      {
        path: '/webviewer/lib',
        initialDoc: pdfUrl,
        licenseKey: 'demo:1703288400000:7b5dcaea0300000000dd4b8ca7e996a5', // Demo license
        enableRedaction: false,
        enableMeasurement: false,
        enableFilePicker: false,
        workerTransportPromise: Promise.resolve(),
        isReadOnly: false,
        backendType: 'ems'
      },
      viewer.current
    ).then((webViewerInstance: any) => {
      console.log('PDF.js Express initialized successfully');
      setInstance(webViewerInstance);
      setLoading(false);

      const { documentViewer, annotationManager } = webViewerInstance.Core;
      const { UI } = webViewerInstance;

      // Configure UI for form filling
      UI.disableElements([
        'ribbons', 'toggleNotesButton', 'toolsOverlay', 'searchOverlay'
      ]);

      UI.enableElements([
        'downloadButton', 'printButton', 'fullscreenButton'
      ]);

      // Wait for document to load
      documentViewer.addEventListener('documentLoaded', async () => {
        console.log('Document loaded in PDF.js Express');
        
        // Enable form filling
        annotationManager.enableReadOnlyMode(false);
        
        // Load saved form data if instanceId is provided
        if (instanceId && token) {
          console.log('Loading saved form data for instance:', instanceId);
          await loadSavedFormData(instanceId, token, annotationManager);
        }
        
        // CORRECT: Listen for form field changes using the proper events
        annotationManager.addEventListener('fieldChanged', (field: any, value: any) => {
          setHasChanges(true);
          console.log('✓ Field changed:', field?.name || 'unknown field', '=', value);
        });
        
        // Also listen for annotation changes for additional form field detection
        annotationManager.addEventListener('annotationChanged', (annotations: any, action: any) => {
          if (action === 'modify' || action === 'add') {
            setHasChanges(true);
            console.log('✓ Form annotation changed:', action);
          }
        });

        // Document loaded - debug available form fields
        documentViewer.addEventListener('documentCompletelyLoaded', () => {
          console.log('=== DOCUMENT LOADED - DEBUGGING FORM FIELDS ===');
          
          // Get ALL annotations and analyze form structure
          const annotations = annotationManager.getAnnotationsList();
          console.log(`📊 Total annotations found: ${annotations.length}`);
          
          let formFieldAnnotations: any[] = [];
          let widgetAnnotations: any[] = [];
          
          annotations.forEach((annotation: any, index: number) => {
            const typeName = annotation.constructor.name;
            
            // Log all annotation types
            console.log(`Annotation ${index}: ${typeName}`, {
              fieldName: annotation.fieldName,
              fieldValue: annotation.fieldValue,
              hasGetField: typeof annotation.getField === 'function'
            });
            
            // Collect form-related annotations
            if (annotation.fieldName) {
              formFieldAnnotations.push({
                index,
                type: typeName,
                fieldName: annotation.fieldName,
                fieldValue: annotation.fieldValue,
                hasGetField: typeof annotation.getField === 'function'
              });
            }
            
            // Collect widget annotations
            if (typeName.includes('Widget') || typeName.includes('Text') || typeName.includes('Choice')) {
              widgetAnnotations.push({
                index,
                type: typeName,
                fieldName: annotation.fieldName
              });
            }
          });
          
          console.log('📋 Form field annotations:', formFieldAnnotations);
          console.log('📋 Widget annotations:', widgetAnnotations);
          
          // Also check field manager
          const fieldManager = annotationManager.getFieldManager();
          if (fieldManager) {
            console.log('✓ Field manager available');
            let fieldManagerFields: any[] = [];
            
            fieldManager.forEachField((field: any) => {
              if (field) {
                fieldManagerFields.push({
                  name: field.name,
                  type: field.constructor?.name,
                  hasGetValue: typeof field.getValue === 'function',
                  hasSetValue: typeof field.setValue === 'function',
                  currentValue: field.getValue ? field.getValue() : field.value
                });
              }
            });
            
            console.log('📋 Field manager fields:', fieldManagerFields);
          }
          
          console.log('✅ Document analysis complete');
        });
      });

      // Handle document load errors
      documentViewer.addEventListener('documentLoadError', (error: any) => {
        console.error('Error loading document in PDF.js Express:', error);
        setError('Failed to load PDF document for editing. The PDF may have formatting issues.');
        setLoading(false);
      });

      // Handle runtime errors
      window.addEventListener('unhandledrejection', (event: any) => {
        if (event.reason?.message?.includes('float unrepresentable in integer range')) {
          console.warn('PDF.js Express encountered a runtime error with this PDF file - this is a known issue with some PDF formats');
          event.preventDefault(); // Prevent error from stopping execution
        }
      });

      }).catch((error: any) => {
        console.error('Error initializing PDF.js Express:', error);
        setError('Failed to initialize PDF editor');
        setLoading(false);
      });
    }).catch((error: any) => {
      console.error('Error importing PDF.js Express:', error);
      setError('Failed to load PDF editor');
      setLoading(false);
    });

    // Cleanup
    return () => {
      if (instance) {
        instance.UI.dispose();
      }
    };
  }, [pdfUrl, isClient]);

  const handleSave = useCallback(async () => {
    if (!instance || !token || !formId) {
      console.error('Missing required data for saving:', { instance: !!instance, token: !!token, formId });
      return;
    }

    try {
      const { documentViewer, annotationManager } = instance.Core;
      
      // Get form field data using PDF.js Express API
      const annotations = annotationManager.getAnnotationsList();
      let formData: any = {};
      
      console.log('=== DEBUGGING SAVE PROCESS ===');
      
      // Method 1: Use fieldChanged events data (most reliable for filled forms)
      console.log('Method 1: Extracting from annotations with field data...');
      annotations.forEach((annotation: any, index: number) => {
        console.log(`Annotation ${index}:`, {
          type: annotation.constructor.name,
          fieldName: annotation.fieldName,
          fieldValue: annotation.fieldValue,
          hasGetField: typeof annotation.getField === 'function'
        });
        
        // Look for widget annotations with field names
        if (annotation.fieldName && annotation.fieldValue !== undefined && annotation.fieldValue !== '') {
          formData[annotation.fieldName] = annotation.fieldValue;
          console.log(`✓ Found filled field: ${annotation.fieldName} = ${annotation.fieldValue}`);
        }
        
        // Also try getField method if available
        if (annotation.getField && typeof annotation.getField === 'function') {
          try {
            const field = annotation.getField();
            if (field && field.name && field.getValue) {
              const value = field.getValue();
              if (value !== undefined && value !== null && value !== '') {
                formData[field.name] = value;
                console.log(`✓ Found via getField: ${field.name} = ${value}`);
              }
            }
          } catch (error) {
            console.log(`Could not get field from annotation ${index}:`, error);
          }
        }
      });
      
      // Method 2: Try field manager as fallback
      const fieldManager = annotationManager.getFieldManager();
      if (fieldManager && Object.keys(formData).length === 0) {
        console.log('Method 2: Trying field manager fallback...');
        
        fieldManager.forEachField((field: any) => {
          if (field && field.name) {
            console.log(`Field manager field: ${field.name}`);
            
            try {
              const value = field.getValue ? field.getValue() : field.value;
              if (value !== undefined && value !== null && value !== '') {
                formData[field.name] = value;
                console.log(`✓ Field manager: ${field.name} = ${value}`);
              }
            } catch (error) {
              console.error(`Error with field manager field ${field.name}:`, error);
            }
          }
        });
      }
      
      // Method 3: Extract from actual widget elements (last resort)
      if (Object.keys(formData).length === 0) {
        console.log('Method 3: Extracting from widget elements directly...');
        
        const widgetAnnotations = annotations.filter((ann: any) => 
          ann.constructor.name.includes('Widget') || 
          ann.constructor.name.includes('Text') ||
          ann.constructor.name.includes('Choice')
        );
        
        console.log(`Found ${widgetAnnotations.length} widget annotations`);
        
        widgetAnnotations.forEach((widget: any, index: number) => {
          console.log(`Widget ${index}:`, widget.constructor.name, widget.fieldName);
          
          // Try multiple ways to get the field value
          let fieldName = widget.fieldName;
          let fieldValue = widget.fieldValue;
          
          // If no direct value, try element inspection
          if (!fieldValue && widget.element) {
            try {
              const element = widget.element;
              if (element.value !== undefined) {
                fieldValue = element.value;
              } else if (element.textContent !== undefined) {
                fieldValue = element.textContent;
              }
            } catch (error) {
              console.log(`Could not extract from element for widget ${index}:`, error);
            }
          }
          
          if (fieldName && fieldValue !== undefined && fieldValue !== '') {
            formData[fieldName] = fieldValue;
            console.log(`✓ Widget extraction: ${fieldName} = ${fieldValue}`);
          }
        });
      }
      
      console.log('=== FINAL FORM DATA TO SAVE ===');
      console.log('Form data object:', formData);
      console.log('Number of fields with data:', Object.keys(formData).length);
      console.log('Field names:', Object.keys(formData));
      console.log('Field values:', Object.values(formData));

      if (Object.keys(formData).length === 0) {
        console.warn('No form field values found. This could mean:');
        console.warn('1. PDF has no form fields');
        console.warn('2. Form fields have not been filled out');
        console.warn('3. PDF.js Express field manager is not working properly');
        return; // Don't save empty data
      }

      console.log('Form data to save:', formData);
      console.log('Number of form fields found:', Object.keys(formData).length);
      
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      
      const requestBody = {
        filled_data: formData,
        status: 'draft'
      };
      
      console.log('=== API SAVE REQUEST ===');
      console.log('Instance ID:', instanceId);
      console.log('Request body:', requestBody);
      console.log('Request body stringified:', JSON.stringify(requestBody, null, 2));
      console.log('Form data keys:', Object.keys(formData));
      console.log('Form data values:', Object.values(formData));
      
      if (instanceId) {
        // Update existing form instance
        const url = `${apiUrl}/api/v1/tax/user-forms/${instanceId}`;
        console.log('Making PUT request to:', url);
        
        const response = await fetch(url, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(requestBody)
        });
        
        console.log('=== API SAVE RESPONSE ===');
        console.log('Response status:', response.status);
        console.log('Response headers:', Object.fromEntries(response.headers.entries()));
        
        const result = await response.json();
        console.log('Response body:', result);
        
        if (result.success) {
          console.log('✅ Form instance updated successfully');
          console.log('✅ Saved form data:', formData);
          if (onSave) onSave(formData);
          setHasChanges(false);
        } else {
          console.error('❌ Failed to update form instance:', result.error);
          throw new Error(result.error || 'Failed to update form instance');
        }
      } else {
        // Create new form instance
        console.log('=== CREATING NEW FORM INSTANCE ===');
        const createUrl = `${apiUrl}/api/v1/tax/user-forms`;
        const createBody = {
          pdf_form_id: formId,
          form_instance_name: `${title} - ${new Date().toLocaleDateString()}`
        };
        
        console.log('Create URL:', createUrl);
        console.log('Create body:', createBody);
        
        const response = await fetch(createUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(createBody)
        });
        
        console.log('Create response status:', response.status);
        const createResult = await response.json();
        console.log('Create response:', createResult);
        
        if (createResult.success) {
          const newInstanceId = createResult.instance_id;
          console.log('✅ Created instance ID:', newInstanceId, 'type:', typeof newInstanceId);
          
          // Now update the created instance with form data
          console.log('=== UPDATING NEW INSTANCE WITH FORM DATA ===');
          const updateUrl = `${apiUrl}/api/v1/tax/user-forms/${newInstanceId}`;
          const updateBody = {
            filled_data: formData,
            status: 'draft'
          };
          
          console.log('Update URL:', updateUrl);
          console.log('Update body:', updateBody);
          
          const updateResponse = await fetch(updateUrl, {
            method: 'PUT',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(updateBody)
          });
          
          console.log('Update response status:', updateResponse.status);
          const updateResult = await updateResponse.json();
          console.log('Update response:', updateResult);
          
          if (updateResult.success) {
            console.log('✅ Form instance created and saved successfully');
            if (onSave) onSave({ formData, instanceId: newInstanceId });
            setHasChanges(false);
          } else {
            console.error('❌ Failed to save form data to new instance:', updateResult.error);
            throw new Error(updateResult.error || 'Failed to save form data');
          }
        } else {
          console.error('❌ Failed to create form instance:', createResult.error);
          throw new Error(createResult.error || 'Failed to create form instance');
        }
      }
      
    } catch (error) {
      console.error('Error saving form data:', error);
      // Show error toast
      const { toast } = await import('react-hot-toast');
      toast.error('Failed to save form data');
    }
  }, [instance, token, formId, instanceId, title, onSave]);

  const handleDownload = useCallback(async () => {
    if (!instance || !instanceId || !token) return;

    try {
      console.log('=== DOWNLOADING WITH SAVED FORM DATA ===');
      
      // Get the saved form data from the database (same as load function)
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const url = `${apiUrl}/api/v1/tax/user-forms/${instanceId}/data`;
      
      console.log('Fetching saved form data for download from:', url);
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        console.error('Failed to fetch saved form data for download');
        throw new Error('Could not fetch saved form data');
      }
      
      const result = await response.json();
      console.log('Download API response:', result);
      
      let formData: any = {};
      
      if (result.success && result.form_instance && result.form_instance.filled_data) {
        formData = result.form_instance.filled_data;
        console.log('Using saved form data for download:', formData);
        console.log('Number of saved fields to download:', Object.keys(formData).length);
      } else {
        console.log('No saved data found - extracting current form state...');
        
        // Fallback: extract from current form state
        const { documentViewer, annotationManager } = instance.Core;
        const annotations = annotationManager.getAnnotationsList();
        
        annotations.forEach((annotation: any) => {
          if (annotation.fieldName && annotation.fieldValue !== undefined && annotation.fieldValue !== '') {
            formData[annotation.fieldName] = annotation.fieldValue;
          }
        });
        
        const fieldManager = annotationManager.getFieldManager();
        if (fieldManager) {
          fieldManager.forEachField((field: any) => {
            if (field && field.name && field.getValue) {
              try {
                const value = field.getValue();
                if (value !== undefined && value !== null && value !== '') {
                  formData[field.name] = value;
                }
              } catch (error) {
                console.log(`Could not get field value: ${field.name}`);
              }
            }
          });
        }
      }
      
      console.log('Final form data for download:', formData);
      console.log('Number of fields to download:', Object.keys(formData).length);
      
      if (Object.keys(formData).length === 0) {
        console.warn('No form data found - downloading blank PDF');
        // Fall back to regular PDF download
        const link = document.createElement('a');
        link.href = pdfUrl;
        link.download = `${title}.pdf`;
        link.click();
        return;
      }
      
      // Use pdf-lib to create filled PDF (same approach as print)
      const { PDFDocument } = await import('pdf-lib');
      
      // Fetch the original PDF
      const originalPdfBytes = await fetch(pdfUrl).then(res => res.arrayBuffer());
      const pdfDoc = await PDFDocument.load(originalPdfBytes);
      
      // Get the form and fill fields
      const form = pdfDoc.getForm();
      const fields = form.getFields();
      
      console.log('Available PDF form fields for download:', fields.map(f => f.getName()));
      
      // Fill form fields with current data (same logic as print)
      let fieldsFilledForDownload = 0;
      Object.entries(formData).forEach(([fieldName, value]) => {
        try {
          const field = form.getField(fieldName);
          const fieldType = field.constructor.name;
          
          console.log(`Filling download field ${fieldName} (type: ${fieldType}) with value:`, value);
          
          if (fieldType.includes('PDFTextField')) {
            (field as any).setText(String(value));
            fieldsFilledForDownload++;
          } else if (fieldType.includes('PDFCheckBox')) {
            // Handle checkbox values properly - same logic as print function
            if (value === 'Off' || value === false || value === 'false' || value === '' || value === null || value === undefined) {
              (field as any).uncheck();
              console.log(`Unchecking checkbox ${fieldName} for download (value was: ${value})`);
            } else {
              // Values like "1", "2", "Yes", "On", etc. should check the box
              (field as any).check();
              console.log(`Checking checkbox ${fieldName} for download (value was: ${value})`);
            }
            fieldsFilledForDownload++;
          } else if (fieldType.includes('PDFDropdown')) {
            (field as any).select(String(value));
            fieldsFilledForDownload++;
          } else if (fieldType.includes('PDFRadioGroup')) {
            // For radio groups, the value should match one of the options
            try {
              (field as any).select(String(value));
              console.log(`Selected radio option for download ${fieldName} = ${value}`);
            } catch (radioError) {
              console.log(`Could not select radio option for download ${fieldName} = ${value}:`, radioError);
            }
            fieldsFilledForDownload++;
          }
        } catch (error) {
          console.log(`Could not fill field ${fieldName} for download:`, error);
        }
      });
      
      console.log(`Successfully filled ${fieldsFilledForDownload} fields for download`);
      
      // Don't flatten the form to keep it editable
      // form.flatten();
      
      // Save the filled PDF
      const filledPdfBytes = await pdfDoc.save();
      const blob = new Blob([filledPdfBytes], { type: 'application/pdf' });
      
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${title}_filled.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);
      
      console.log('✅ Downloaded filled PDF successfully');
    } catch (error) {
      console.error('Error downloading filled form:', error);
      // Fallback to blank PDF download
      const link = document.createElement('a');
      link.href = pdfUrl;
      link.download = `${title}.pdf`;
      link.click();
    }
  }, [instance, title, pdfUrl, instanceId, token]);

  const handlePrint = useCallback(async () => {
    if (!instance) return;

    try {
      console.log('=== PRINTING WITH FORM DATA ===');
      const { documentViewer, annotationManager } = instance.Core;
      
      // First, let's create a PDF with the current form data using pdf-lib
      try {
        console.log('Creating print PDF with filled form data using pdf-lib...');
        
        // Import pdf-lib
        const { PDFDocument } = await import('pdf-lib');
        
        // Get form data from the current state
        const annotations = annotationManager.getAnnotationsList();
        const formData: any = {};
        
        console.log('Extracting current form field values for print...');
        annotations.forEach((annotation: any) => {
          if (annotation.fieldName && annotation.fieldValue !== undefined && annotation.fieldValue !== '') {
            formData[annotation.fieldName] = annotation.fieldValue;
            console.log(`Print form data: ${annotation.fieldName} = ${annotation.fieldValue}`);
          }
        });
        
        // Also check field manager
        const fieldManager = annotationManager.getFieldManager();
        if (fieldManager) {
          fieldManager.forEachField((field: any) => {
            if (field && field.name && field.getValue) {
              try {
                const value = field.getValue();
                if (value !== undefined && value !== null && value !== '') {
                  formData[field.name] = value;
                  console.log(`Print field manager data: ${field.name} = ${value}`);
                }
              } catch (error) {
                console.log(`Could not get field value for print: ${field.name}`);
              }
            }
          });
        }
        
        console.log('Form data for print:', formData);
        console.log('Number of filled fields to print:', Object.keys(formData).length);
        
        // Fetch the original PDF
        const originalPdfBytes = await fetch(pdfUrl).then(res => res.arrayBuffer());
        const pdfDoc = await PDFDocument.load(originalPdfBytes);
        
        // Get the form and fill fields
        const form = pdfDoc.getForm();
        const fields = form.getFields();
        
        console.log('Available PDF form fields for printing:', fields.map(f => f.getName()));
        
        // Fill form fields with current data
        let fieldsFilledForPrint = 0;
        Object.entries(formData).forEach(([fieldName, value]) => {
          try {
            const field = form.getField(fieldName);
            const fieldType = field.constructor.name;
            
            console.log(`Filling print field ${fieldName} (type: ${fieldType}) with value:`, value);
            
            if (fieldType.includes('PDFTextField')) {
              (field as any).setText(String(value));
              fieldsFilledForPrint++;
            } else if (fieldType.includes('PDFCheckBox')) {
              // Handle checkbox values properly - "Off" means unchecked, anything else means checked
              if (value === 'Off' || value === false || value === 'false' || value === '' || value === null || value === undefined) {
                (field as any).uncheck();
                console.log(`Unchecking checkbox ${fieldName} (value was: ${value})`);
              } else {
                // Values like "1", "2", "Yes", "On", etc. should check the box
                (field as any).check();
                console.log(`Checking checkbox ${fieldName} (value was: ${value})`);
              }
              fieldsFilledForPrint++;
            } else if (fieldType.includes('PDFDropdown')) {
              (field as any).select(String(value));
              fieldsFilledForPrint++;
            } else if (fieldType.includes('PDFRadioGroup')) {
              // For radio groups, the value should match one of the options
              try {
                (field as any).select(String(value));
                console.log(`Selected radio option ${fieldName} = ${value}`);
              } catch (radioError) {
                console.log(`Could not select radio option ${fieldName} = ${value}:`, radioError);
              }
              fieldsFilledForPrint++;
            }
          } catch (error) {
            console.log(`Could not fill field ${fieldName} for print:`, error);
          }
        });
        
        console.log(`Successfully filled ${fieldsFilledForPrint} fields for print`);
        
        // Save the filled PDF
        const filledPdfBytes = await pdfDoc.save();
        const blob = new Blob([filledPdfBytes], { type: 'application/pdf' });
        const blobUrl = URL.createObjectURL(blob);
        
        console.log('Created filled PDF blob for printing');
        
        // Create a hidden iframe for printing (original approach)
        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);
        
        // Load the PDF in the iframe and print it
        iframe.src = blobUrl;
        
        iframe.onload = () => {
          console.log('PDF loaded in iframe, opening print dialog');
          try {
            // Focus the iframe and trigger print
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
          } catch (printError) {
            console.log('Iframe print failed, trying window open method');
            
            // Alternative: Open in new window
            const printWindow = window.open(blobUrl, '_blank');
            if (printWindow) {
              printWindow.onload = () => {
                printWindow.print();
              };
            } else {
              alert('Please allow popups to print this document');
            }
          }
          
          // DON'T auto-close at all - only clean up when window is manually closed
          // Monitor for manual window close and clean up resources then
          const checkClosed = setInterval(() => {
            // Check if the iframe is still valid and the print dialog might be closed
            try {
              // If we can't access the iframe content anymore, it might be done
              if (!iframe.contentWindow || iframe.contentWindow.closed) {
                clearInterval(checkClosed);
                if (document.body.contains(iframe)) {
                  document.body.removeChild(iframe);
                }
                URL.revokeObjectURL(blobUrl);
                console.log('Print dialog closed, cleaned up resources');
              }
            } catch (error) {
              // If we get an error accessing the iframe, clean up
              clearInterval(checkClosed);
              if (document.body.contains(iframe)) {
                document.body.removeChild(iframe);
              }
              URL.revokeObjectURL(blobUrl);
              console.log('Print iframe no longer accessible, cleaned up');
            }
          }, 5000); // Check every 5 seconds, but never force close
        };
        
      } catch (pdfError) {
        console.error('Error creating filled PDF for print:', pdfError);
        
        // Fallback: try the WebViewer print function
        console.log('Falling back to WebViewer native print function');
        try {
          instance.UI.print();
        } catch (webViewerError) {
          console.error('WebViewer print also failed:', webViewerError);
          alert('Print functionality is currently unavailable. Please try downloading the form instead.');
        }
      }
      
    } catch (error) {
      console.error('Error in print function:', error);
      alert('Print functionality encountered an error. Please try downloading the form instead.');
    }
  }, [instance, title, pdfUrl]);

  const handleUndo = useCallback(() => {
    if (instance) {
      instance.Core.documentViewer.getAnnotationManager().undo();
    }
  }, [instance]);

  const handleRedo = useCallback(() => {
    if (instance) {
      instance.Core.documentViewer.getAnnotationManager().redo();
    }
  }, [instance]);

  // Show loading during SSR hydration
  if (!isClient) {
    return (
      <Box 
        display="flex" 
        justifyContent="center" 
        alignItems="center" 
        width={width}
        height={height}
      >
        <CircularProgress sx={{ color: '#00f5ff' }} />
      </Box>
    );
  }

  if (isMinimized) {
    return (
      <Paper
        sx={{
          position: 'fixed',
          bottom: 20,
          right: 20,
          width: 250,
          height: 60,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 2,
          zIndex: 1000,
          bgcolor: 'background.paper',
          border: '1px solid rgba(0, 245, 255, 0.3)',
          boxShadow: '0 4px 20px rgba(0, 245, 255, 0.2)'
        }}
      >
        <Typography variant="body2" noWrap>
          {title} (Editing)
        </Typography>
        <Box>
          <IconButton size="small" onClick={onMinimize}>
            <Minimize />
          </IconButton>
          <IconButton size="small" onClick={onClose}>
            <Close />
          </IconButton>
        </Box>
      </Paper>
    );
  }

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
      {/* Toolbar */}
      <Toolbar
        sx={{
          borderBottom: '1px solid rgba(0, 245, 255, 0.2)',
          minHeight: '56px !important',
          bgcolor: 'rgba(20, 27, 45, 0.9)',
          gap: 1
        }}
      >
        <Typography variant="h6" component="div" sx={{ flexGrow: 1 }} noWrap>
          {title} - Form Editor
        </Typography>

        <Box display="flex" alignItems="center" gap={1}>
          <Tooltip title="Undo">
            <span>
              <IconButton size="small" onClick={handleUndo} disabled={!instance}>
                <Undo />
              </IconButton>
            </span>
          </Tooltip>

          <Tooltip title="Redo">
            <span>
              <IconButton size="small" onClick={handleRedo} disabled={!instance}>
                <Redo />
              </IconButton>
            </span>
          </Tooltip>

          <Tooltip title="Save Form Data">
            <span>
              <IconButton 
                size="small" 
                onClick={handleSave} 
                disabled={!instance || !hasChanges}
                color={hasChanges ? "warning" : "default"}
              >
                <Save />
              </IconButton>
            </span>
          </Tooltip>

          <Tooltip title="Download Filled PDF">
            <span>
              <IconButton size="small" onClick={handleDownload} disabled={!instance}>
                <Download />
              </IconButton>
            </span>
          </Tooltip>

          <Tooltip title="Print">
            <span>
              <IconButton size="small" onClick={handlePrint} disabled={!instance}>
                <Print />
              </IconButton>
            </span>
          </Tooltip>

          {onEditMetadata && (
            <Tooltip title="Edit Form Info">
              <span>
                <IconButton 
                  size="small" 
                  onClick={onEditMetadata}
                  sx={{ 
                    color: 'info.main',
                    '&:hover': {
                      bgcolor: 'info.main',
                      color: 'white'
                    }
                  }}
                >
                  <Settings />
                </IconButton>
              </span>
            </Tooltip>
          )}

          {onMinimize && (
            <Tooltip title="Minimize">
              <IconButton size="small" onClick={onMinimize}>
                <Minimize />
              </IconButton>
            </Tooltip>
          )}

          {onClose && (
            <Tooltip title="Close Editor">
              <IconButton size="small" onClick={onClose}>
                <Close />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      </Toolbar>

      {/* PDF Editor Content */}
      <Box
        sx={{
          flex: 1,
          position: 'relative',
          overflow: 'hidden',
          bgcolor: 'rgba(10, 14, 26, 0.5)'
        }}
      >
        {loading && (
          <Box 
            display="flex" 
            justifyContent="center" 
            alignItems="center" 
            height="100%"
            position="absolute"
            top="0"
            left="0"
            right="0"
            bottom="0"
            bgcolor="rgba(0, 0, 0, 0.5)"
            zIndex="1"
          >
            <Box textAlign="center">
              <CircularProgress sx={{ color: '#00f5ff', mb: 2 }} />
              <Typography color="white">Loading PDF Editor...</Typography>
            </Box>
          </Box>
        )}

        {error && (
          <Box 
            display="flex" 
            justifyContent="center" 
            alignItems="center" 
            height="100%"
            p={2}
          >
            <Alert severity="error" sx={{ maxWidth: 400 }}>
              {error}
            </Alert>
          </Box>
        )}

        <div 
          ref={viewer} 
          style={{ 
            width: '100%', 
            height: '100%',
            display: loading || error ? 'none' : 'block'
          }} 
        />
      </Box>
    </Paper>
  );
};

export default PDFFormEditor;