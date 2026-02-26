import { useState, useCallback } from 'react';
import { imageService } from '../services/api';
import { toast } from 'react-toastify';

const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/jpg'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

/**
 * Custom hook for handling image uploads with validation and progress tracking
 */
const useImageUpload = () => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const validateFile = useCallback((file) => {
    if (!file) {
      return { valid: false, error: 'No file selected' };
    }

    if (!ACCEPTED_TYPES.includes(file.type)) {
      return { valid: false, error: 'Invalid file type. Please upload PNG or JPG images.' };
    }

    if (file.size > MAX_FILE_SIZE) {
      return { valid: false, error: 'File too large. Maximum size is 10MB.' };
    }

    return { valid: true, error: null };
  }, []);

  const selectFile = useCallback((file) => {
    const validation = validateFile(file);

    if (!validation.valid) {
      toast.error(validation.error);
      setError(validation.error);
      return false;
    }

    setSelectedFile(file);
    setError(null);
    setResult(null);

    // Create preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreview(reader.result);
    };
    reader.readAsDataURL(file);

    return true;
  }, [validateFile]);

  const clearFile = useCallback(() => {
    setSelectedFile(null);
    setPreview(null);
    setUploadProgress(0);
    setError(null);
    setResult(null);
  }, []);

  const upload = useCallback(async () => {
    if (!selectedFile) {
      const errorMsg = 'Please select an image first';
      toast.warning(errorMsg);
      setError(errorMsg);
      return null;
    }

    setUploading(true);
    setUploadProgress(0);
    setError(null);

    try {
      const response = await imageService.upload(selectedFile, (progressEvent) => {
        const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        setUploadProgress(progress);
      });

      setResult(response.data);
      toast.success('Image converted successfully!');
      return response.data;
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Upload failed';
      setError(errorMsg);
      // Error toast is handled by API interceptor
      return null;
    } finally {
      setUploading(false);
    }
  }, [selectedFile]);

  return {
    // State
    selectedFile,
    preview,
    uploading,
    uploadProgress,
    error,
    result,

    // Actions
    selectFile,
    clearFile,
    upload,
    validateFile,

    // Computed
    isValid: selectedFile && !error,
    canUpload: selectedFile && !uploading && !error,
  };
};

export default useImageUpload;
