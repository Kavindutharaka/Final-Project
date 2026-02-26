import React, { useState, useRef, useCallback } from 'react';
import {
  Box,
  Typography,
  Button,
  LinearProgress,
  Paper,
  IconButton,
} from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import ImageIcon from '@mui/icons-material/Image';
import CloseIcon from '@mui/icons-material/Close';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { imageService } from '../services/api';
import { toast } from 'react-toastify';

const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/jpg'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

const UploadForm = ({ onConversionStart, onConversionComplete, disabled }) => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [conversionStatus, setConversionStatus] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const validateFile = (file) => {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.error('Invalid file type. Please upload PNG or JPG images.');
      return false;
    }
    if (file.size > MAX_FILE_SIZE) {
      toast.error('File too large. Maximum size is 10MB.');
      return false;
    }
    return true;
  };

  const handleFileSelect = useCallback((file) => {
    if (!file || !validateFile(file)) return;

    setSelectedFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreview(reader.result);
    };
    reader.readAsDataURL(file);
  }, []);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    handleFileSelect(file);
  };

  const handleInputChange = (e) => {
    const file = e.target.files[0];
    handleFileSelect(file);
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setPreview(null);
    setUploadProgress(0);
    setConversionStatus('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      toast.warning('Please select an image first');
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setConversionStatus('Uploading...');
    onConversionStart?.();

    try {
      // Upload with progress tracking
      const response = await imageService.upload(selectedFile, (progressEvent) => {
        const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        setUploadProgress(progress);
        if (progress === 100) {
          setConversionStatus('Processing with AI...');
        }
      });

      setConversionStatus('Conversion complete!');
      toast.success('Image converted successfully!');

      onConversionComplete?.({
        ...response.data,
        originalUrl: preview,           // local data URL — no auth needed for display
        originalFilename: selectedFile.name,
      });

      // Reset form after successful upload
      setTimeout(() => {
        handleClearFile();
      }, 1000);
    } catch (error) {
      console.error('Upload failed:', error);
      setConversionStatus('Conversion failed');
      // Error toast is handled by API interceptor
    } finally {
      setUploading(false);
    }
  };

  return (
    <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
      {/* Drop Zone */}
      <Paper
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !disabled && !uploading && fileInputRef.current?.click()}
        sx={{
          p: 4,
          textAlign: 'center',
          cursor: disabled || uploading ? 'default' : 'pointer',
          border: '2px dashed',
          borderColor: isDragging
            ? 'primary.main'
            : 'rgba(124, 77, 255, 0.3)',
          background: isDragging
            ? 'rgba(124, 77, 255, 0.1)'
            : 'rgba(22, 33, 62, 0.5)',
          borderRadius: 3,
          transition: 'all 0.3s ease',
          minHeight: 200,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          '&:hover': {
            borderColor: disabled || uploading ? 'rgba(124, 77, 255, 0.3)' : 'primary.main',
            background: disabled || uploading ? 'rgba(22, 33, 62, 0.5)' : 'rgba(124, 77, 255, 0.05)',
          },
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".png,.jpg,.jpeg"
          onChange={handleInputChange}
          style={{ display: 'none' }}
          disabled={disabled || uploading}
          data-testid="file-input"
        />

        {preview ? (
          <Box sx={{ position: 'relative', maxWidth: '100%' }}>
            <IconButton
              onClick={(e) => {
                e.stopPropagation();
                handleClearFile();
              }}
              disabled={uploading}
              sx={{
                position: 'absolute',
                top: -10,
                right: -10,
                background: 'rgba(255, 82, 82, 0.9)',
                '&:hover': { background: 'error.main' },
                zIndex: 1,
              }}
              size="small"
            >
              <CloseIcon fontSize="small" />
            </IconButton>
            <Box
              component="img"
              src={preview}
              alt="Preview"
              sx={{
                maxWidth: '100%',
                maxHeight: 250,
                borderRadius: 2,
                boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)',
              }}
            />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
              {selectedFile?.name}
            </Typography>
          </Box>
        ) : (
          <>
            <Box
              sx={{
                width: 80,
                height: 80,
                borderRadius: '50%',
                background: 'linear-gradient(45deg, rgba(124, 77, 255, 0.2), rgba(255, 64, 129, 0.2))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                mb: 2,
              }}
            >
              {isDragging ? (
                <ImageIcon sx={{ fontSize: 40, color: 'primary.main' }} />
              ) : (
                <CloudUploadIcon sx={{ fontSize: 40, color: 'primary.main' }} />
              )}
            </Box>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
              {isDragging ? 'Drop your image here' : 'Drag & drop or click to upload'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Supports PNG and JPG up to 10MB
            </Typography>
          </>
        )}
      </Paper>

      {/* Progress Section */}
      {uploading && (
        <Box sx={{ mt: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="body2" color="text.secondary">
              {conversionStatus}
            </Typography>
            <Typography variant="body2" color="primary.main">
              {uploadProgress}%
            </Typography>
          </Box>
          <LinearProgress
            variant={uploadProgress === 100 ? 'indeterminate' : 'determinate'}
            value={uploadProgress}
            sx={{
              height: 8,
              borderRadius: 4,
            }}
          />
        </Box>
      )}

      {/* Upload Button */}
      <Button
        variant="contained"
        size="large"
        onClick={handleUpload}
        disabled={!selectedFile || uploading || disabled}
        startIcon={uploading ? null : <AutoAwesomeIcon />}
        sx={{
          mt: 3,
          py: 1.5,
          fontSize: '1rem',
        }}
        data-testid="upload-button"
      >
        {uploading ? 'Converting...' : 'Convert to Anime'}
      </Button>

      {/* TODO: Add style selection dropdown */}
      {/* TODO: Add quality/resolution options */}
    </Box>
  );
};

export default UploadForm;
