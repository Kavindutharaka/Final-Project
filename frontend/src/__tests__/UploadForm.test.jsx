import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import UploadForm from '../components/UploadForm';
import theme from '../theme';
import { imageService } from '../services/api';

// Mock the API service
jest.mock('../services/api', () => ({
  imageService: {
    upload: jest.fn(),
  },
}));

// Mock react-toastify
jest.mock('react-toastify', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    warning: jest.fn(),
  },
}));

const renderUploadForm = (props = {}) => {
  const defaultProps = {
    onConversionStart: jest.fn(),
    onConversionComplete: jest.fn(),
    disabled: false,
  };

  return render(
    <ThemeProvider theme={theme}>
      <UploadForm {...defaultProps} {...props} />
    </ThemeProvider>
  );
};

describe('UploadForm Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders upload area with instructions', () => {
    renderUploadForm();

    expect(screen.getByText(/Drag & drop or click to upload/i)).toBeInTheDocument();
    expect(screen.getByText(/Supports PNG and JPG up to 10MB/i)).toBeInTheDocument();
  });

  test('renders convert button', () => {
    renderUploadForm();

    const uploadButton = screen.getByTestId('upload-button');
    expect(uploadButton).toBeInTheDocument();
    expect(uploadButton).toHaveTextContent(/Convert to Anime/i);
  });

  test('convert button is disabled when no file is selected', () => {
    renderUploadForm();

    const uploadButton = screen.getByTestId('upload-button');
    expect(uploadButton).toBeDisabled();
  });

  test('accepts valid image file', async () => {
    renderUploadForm();

    const fileInput = screen.getByTestId('file-input');
    const validFile = new File(['test'], 'test.png', { type: 'image/png' });

    fireEvent.change(fileInput, { target: { files: [validFile] } });

    await waitFor(() => {
      expect(screen.getByText('test.png')).toBeInTheDocument();
    });
  });

  test('enables upload button after file selection', async () => {
    renderUploadForm();

    const fileInput = screen.getByTestId('file-input');
    const validFile = new File(['test'], 'test.png', { type: 'image/png' });

    fireEvent.change(fileInput, { target: { files: [validFile] } });

    await waitFor(() => {
      const uploadButton = screen.getByTestId('upload-button');
      expect(uploadButton).not.toBeDisabled();
    });
  });

  test('calls onConversionStart and onConversionComplete on successful upload', async () => {
    const mockOnConversionStart = jest.fn();
    const mockOnConversionComplete = jest.fn();
    const mockResult = {
      data: {
        originalUrl: 'http://example.com/original.png',
        animeUrl: 'http://example.com/anime.png',
        originalFilename: 'test.png',
      },
    };

    imageService.upload.mockResolvedValueOnce(mockResult);

    renderUploadForm({
      onConversionStart: mockOnConversionStart,
      onConversionComplete: mockOnConversionComplete,
    });

    const fileInput = screen.getByTestId('file-input');
    const validFile = new File(['test'], 'test.png', { type: 'image/png' });

    fireEvent.change(fileInput, { target: { files: [validFile] } });

    await waitFor(() => {
      expect(screen.getByTestId('upload-button')).not.toBeDisabled();
    });

    const uploadButton = screen.getByTestId('upload-button');
    fireEvent.click(uploadButton);

    await waitFor(() => {
      expect(mockOnConversionStart).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(mockOnConversionComplete).toHaveBeenCalledWith(mockResult.data);
    });
  });

  test('is disabled when disabled prop is true', () => {
    renderUploadForm({ disabled: true });

    const uploadButton = screen.getByTestId('upload-button');
    expect(uploadButton).toBeDisabled();
  });
});
