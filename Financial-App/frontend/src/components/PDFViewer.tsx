import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/esm/Page/AnnotationLayer.css';
import 'react-pdf/dist/esm/Page/TextLayer.css';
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
  Alert
} from '@mui/material';
import {
  ZoomIn,
  ZoomOut,
  RotateLeft,
  RotateRight,
  Fullscreen,
  FullscreenExit,
  Download,
  Print,
  Edit,
  Close,
  NavigateNext,
  NavigateBefore,
  FitScreen,
  ZoomOutMap,
  Minimize,
  Settings
} from '@mui/icons-material';

// Set up PDF.js worker - use a more reliable worker source
pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;

console.log('PDF.js version:', pdfjs.version);
console.log('PDF.js worker source:', pdfjs.GlobalWorkerOptions.workerSrc);

interface PDFViewerProps {
  pdfUrl: string;
  title: string;
  onClose?: () => void;
  onMinimize?: () => void;
  isMinimized?: boolean;
  allowEditing?: boolean;
  onEdit?: () => void;
  onEditMetadata?: () => void;
  width?: string | number;
  height?: string | number;
}

const PDFViewer: React.FC<PDFViewerProps> = ({
  pdfUrl,
  title,
  onClose,
  onMinimize,
  isMinimized = false,
  allowEditing = true,
  onEdit,
  onEditMetadata,
  width = '100%',
  height = '80vh'
}) => {
  console.log('PDFViewer rendering with URL:', pdfUrl, 'for title:', title);
  const [numPages, setNumPages] = useState<number | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [rotation, setRotation] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [pdfBlob, setPdfBlob] = useState<string | null>(null);
  const [isEditMode, setIsEditMode] = useState<boolean>(false);
  
  const containerRef = useRef<HTMLDivElement>(null);

  // Memoize file and options to prevent unnecessary re-renders
  const fileConfig = useMemo(() => ({
    url: pdfUrl,
    httpHeaders: {
      'Accept': 'application/pdf',
    },
    withCredentials: false
  }), [pdfUrl]);

  const documentOptions = useMemo(() => ({
    cMapUrl: 'https://unpkg.com/pdfjs-dist@3.11.174/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: 'https://unpkg.com/pdfjs-dist@3.11.174/standard_fonts/',
  }), []);

  // Try direct URL approach with proper CORS headers
  useEffect(() => {
    console.log('PDFViewer initialized with URL:', pdfUrl);
    setLoading(false); // Set loading to false so Document component renders
    setError(null);
    setPdfBlob(pdfUrl); // Use direct URL instead of blob
  }, [pdfUrl]);

  const onDocumentLoadSuccess = useCallback(({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setLoading(false);
    setError(null);
  }, []);

  const onDocumentLoadError = useCallback((error: Error) => {
    console.error('Error loading PDF:', error);
    console.error('PDF URL that failed:', pdfUrl);
    console.error('Error details:', error.message, error.stack);
    setError('Failed to load PDF document');
    setLoading(false);
  }, [pdfUrl]);

  const handleZoomIn = () => {
    setScale(prev => Math.min(prev + 0.25, 3.0));
  };

  const handleZoomOut = () => {
    setScale(prev => Math.max(prev - 0.25, 0.5));
  };

  const handleRotateLeft = () => {
    setRotation(prev => prev - 90);
  };

  const handleRotateRight = () => {
    setRotation(prev => prev + 90);
  };

  const handleFullscreen = () => {
    if (!isFullscreen && containerRef.current) {
      containerRef.current.requestFullscreen?.();
      setIsFullscreen(true);
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const handleFitToScreen = () => {
    setScale(1.0);
  };

  const handlePageChange = (newPageNumber: number) => {
    if (newPageNumber >= 1 && newPageNumber <= (numPages || 1)) {
      setPageNumber(newPageNumber);
    }
  };

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = pdfUrl;
    link.download = `${title}.pdf`;
    link.click();
  };

  const handlePrint = () => {
    window.print();
  };

  const handleZoomMenu = (event: React.MouseEvent<HTMLElement>) => {
    setMenuAnchorEl(event.currentTarget);
  };

  const handleZoomMenuClose = () => {
    setMenuAnchorEl(null);
  };

  const handleZoomSelect = (newScale: number) => {
    setScale(newScale);
    setMenuAnchorEl(null);
  };

  const handleEditToggle = () => {
    if (onEdit) {
      onEdit(); // This will trigger the switch to PDFFormEditor
    }
  };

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
          {title}
        </Typography>
        <Box>
          <IconButton size="small" onClick={onMinimize}>
            <ZoomOutMap />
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
      ref={containerRef}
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
          {title}
        </Typography>

        {/* Page Navigation */}
        <Box display="flex" alignItems="center" gap={1}>
          <IconButton
            size="small"
            onClick={() => handlePageChange(pageNumber - 1)}
            disabled={pageNumber <= 1}
          >
            <NavigateBefore />
          </IconButton>
          
          <TextField
            size="small"
            value={pageNumber}
            onChange={(e) => handlePageChange(parseInt(e.target.value) || 1)}
            sx={{ width: 60 }}
            type="number"
            inputProps={{ min: 1, max: numPages || 1 }}
          />
          
          <Typography variant="body2" color="text.secondary">
            / {numPages || 0}
          </Typography>
          
          <IconButton
            size="small"
            onClick={() => handlePageChange(pageNumber + 1)}
            disabled={pageNumber >= (numPages || 1)}
          >
            <NavigateNext />
          </IconButton>
        </Box>

        {/* Zoom Controls */}
        <Box display="flex" alignItems="center" gap={1}>
          <IconButton size="small" onClick={handleZoomOut} disabled={scale <= 0.5}>
            <ZoomOut />
          </IconButton>
          
          <Chip
            label={`${Math.round(scale * 100)}%`}
            size="small"
            onClick={handleZoomMenu}
            sx={{ cursor: 'pointer', minWidth: 60 }}
          />
          
          <IconButton size="small" onClick={handleZoomIn} disabled={scale >= 3.0}>
            <ZoomIn />
          </IconButton>
        </Box>

        {/* View Controls */}
        <Box display="flex" alignItems="center" gap={1}>
          <Tooltip title="Rotate Left">
            <IconButton size="small" onClick={handleRotateLeft}>
              <RotateLeft />
            </IconButton>
          </Tooltip>
          
          <Tooltip title="Rotate Right">
            <IconButton size="small" onClick={handleRotateRight}>
              <RotateRight />
            </IconButton>
          </Tooltip>
          
          <Tooltip title="Fit to Screen">
            <IconButton size="small" onClick={handleFitToScreen}>
              <FitScreen />
            </IconButton>
          </Tooltip>
          
          <Tooltip title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}>
            <IconButton size="small" onClick={handleFullscreen}>
              {isFullscreen ? <FullscreenExit /> : <Fullscreen />}
            </IconButton>
          </Tooltip>
        </Box>

        {/* Action Controls */}
        <Box display="flex" alignItems="center" gap={1}>
          {allowEditing && (
            <Tooltip title={isEditMode ? "Exit Edit Mode" : "Edit Form"}>
              <IconButton 
                size="small" 
                onClick={handleEditToggle} 
                color={isEditMode ? "secondary" : "default"}
                sx={{ 
                  bgcolor: isEditMode ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
                  '&:hover': {
                    bgcolor: isEditMode ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.1)'
                  }
                }}
              >
                <Edit />
              </IconButton>
            </Tooltip>
          )}
          
          {onEditMetadata && (
            <Tooltip title="Edit Form Info">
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
            </Tooltip>
          )}
          
          <Tooltip title="Download">
            <IconButton size="small" onClick={handleDownload}>
              <Download />
            </IconButton>
          </Tooltip>
          
          <Tooltip title="Print">
            <IconButton size="small" onClick={handlePrint}>
              <Print />
            </IconButton>
          </Tooltip>
          
          {onMinimize && (
            <Tooltip title="Minimize">
              <IconButton size="small" onClick={onMinimize}>
                <Minimize />
              </IconButton>
            </Tooltip>
          )}
          
          {onClose && (
            <Tooltip title="Close">
              <IconButton size="small" onClick={onClose}>
                <Close />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      </Toolbar>

      {/* PDF Content */}
      <Box
        sx={{
          flex: 1,
          overflow: 'auto',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'flex-start',
          bgcolor: 'rgba(10, 14, 26, 0.5)',
          p: 2
        }}
      >
        {loading && (
          <Box display="flex" justifyContent="center" alignItems="center" height="100%">
            <CircularProgress sx={{ color: '#00f5ff' }} />
          </Box>
        )}

        {error && (
          <Alert severity="error" sx={{ m: 2 }}>
            {error}
          </Alert>
        )}

        {!loading && !error && pdfBlob && (
          <Document
            file={fileConfig}
            options={documentOptions}
            onLoadStart={() => {
              console.log('PDF Document loading started with URL:', pdfBlob);
            }}
            onLoadSuccess={onDocumentLoadSuccess}
            onLoadError={onDocumentLoadError}
            onSourceError={(error) => {
              console.error('PDF source error:', error);
              console.error('PDF URL with error:', pdfBlob);
            }}
            onPassword={(callback, reason) => {
              console.error('PDF password required:', reason);
            }}
            loading={
              <Box display="flex" justifyContent="center" alignItems="center" height="100%">
                <CircularProgress sx={{ color: '#00f5ff' }} />
              </Box>
            }
          >
            <Page
              pageNumber={pageNumber}
              scale={scale}
              rotate={rotation}
              renderAnnotationLayer={false}
              renderTextLayer={false}
              loading={
                <Box display="flex" justifyContent="center" alignItems="center" height="300px">
                  <CircularProgress sx={{ color: '#00f5ff' }} />
                </Box>
              }
              error={
                <Alert severity="error">
                  Failed to load page {pageNumber}
                </Alert>
              }
            />
          </Document>
        )}
      </Box>

      {/* Zoom Menu */}
      <Menu
        anchorEl={menuAnchorEl}
        open={Boolean(menuAnchorEl)}
        onClose={handleZoomMenuClose}
      >
        {[0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 2.5, 3.0].map((zoomLevel) => (
          <MenuItem
            key={zoomLevel}
            onClick={() => handleZoomSelect(zoomLevel)}
            selected={scale === zoomLevel}
          >
            {Math.round(zoomLevel * 100)}%
          </MenuItem>
        ))}
      </Menu>
    </Paper>
  );
};

export default PDFViewer;