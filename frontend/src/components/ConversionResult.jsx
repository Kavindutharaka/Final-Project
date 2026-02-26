import React, { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  Box,
  Typography,
  Button,
  IconButton,
  Tooltip,
  Chip,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import CompareIcon from '@mui/icons-material/Compare';
import AddPhotoAlternateIcon from '@mui/icons-material/AddPhotoAlternate';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { imageService } from '../services/api';
import { toast } from 'react-toastify';

const ConversionResult = ({ result, onNewConversion }) => {
  const [viewMode, setViewMode] = useState('side-by-side'); // 'original', 'anime', 'side-by-side'
  const [downloading, setDownloading] = useState(false);
  const [animeBlobUrl, setAnimeBlobUrl] = useState(null);

  const { originalUrl, animeUrl, originalFilename } = result || {};

  // Fetch the anime image via authenticated axios and store as a blob URL
  // (img tags can't send auth headers, so we fetch it and create an object URL)
  useEffect(() => {
    if (!animeUrl) return;
    let objectUrl = null;
    imageService.fetchImageBlob(animeUrl)
      .then((res) => {
        objectUrl = URL.createObjectURL(res.data);
        setAnimeBlobUrl(objectUrl);
      })
      .catch((err) => console.error('Failed to load anime image:', err));
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [animeUrl]);

  const handleDownload = async (type) => {
    setDownloading(true);
    try {
      const url = type === 'original' ? originalUrl : animeUrl;
      const filename = type === 'original'
        ? originalFilename
        : `anime_${originalFilename}`;

      await imageService.downloadImage(url, filename);
      toast.success(`${type === 'original' ? 'Original' : 'Anime'} image downloaded!`);
    } catch (error) {
      console.error('Download failed:', error);
      toast.error('Failed to download image');
    } finally {
      setDownloading(false);
    }
  };

  if (!result) return null;

  return (
    <Card
      sx={{
        p: 3,
        background: 'linear-gradient(135deg, rgba(0, 230, 118, 0.1) 0%, rgba(124, 77, 255, 0.1) 100%)',
        border: '1px solid rgba(0, 230, 118, 0.3)',
      }}
    >
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        <CheckCircleIcon sx={{ color: 'success.main', mr: 1 }} />
        <Typography variant="h5" sx={{ fontWeight: 600, flexGrow: 1 }}>
          Conversion Complete!
        </Typography>
        <Chip
          label="Saved to Library"
          size="small"
          color="success"
          variant="outlined"
        />
      </Box>

      {/* View Mode Toggle */}
      <Box sx={{ display: 'flex', gap: 1, mb: 2, justifyContent: 'center' }}>
        <Button
          size="small"
          variant={viewMode === 'original' ? 'contained' : 'outlined'}
          onClick={() => setViewMode('original')}
        >
          Original
        </Button>
        <Button
          size="small"
          variant={viewMode === 'side-by-side' ? 'contained' : 'outlined'}
          onClick={() => setViewMode('side-by-side')}
          startIcon={<CompareIcon />}
        >
          Compare
        </Button>
        <Button
          size="small"
          variant={viewMode === 'anime' ? 'contained' : 'outlined'}
          onClick={() => setViewMode('anime')}
          color="secondary"
        >
          Anime
        </Button>
      </Box>

      {/* Image Display */}
      <CardContent sx={{ p: 0 }}>
        {viewMode === 'side-by-side' ? (
          <Box
            sx={{
              display: 'flex',
              gap: 2,
              flexDirection: { xs: 'column', sm: 'row' },
            }}
          >
            {/* Original */}
            <Box sx={{ flex: 1, textAlign: 'center' }}>
              <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
                Original
              </Typography>
              <Box
                component="img"
                src={originalUrl}
                alt="Original"
                sx={{
                  width: '100%',
                  maxHeight: 300,
                  objectFit: 'contain',
                  borderRadius: 2,
                  border: '2px solid rgba(124, 77, 255, 0.3)',
                }}
              />
            </Box>
            {/* Anime */}
            <Box sx={{ flex: 1, textAlign: 'center' }}>
              <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
                Anime Style
              </Typography>
              <Box
                component="img"
                src={animeBlobUrl}
                alt="Anime"
                sx={{
                  width: '100%',
                  maxHeight: 300,
                  objectFit: 'contain',
                  borderRadius: 2,
                  border: '2px solid rgba(255, 64, 129, 0.3)',
                }}
              />
            </Box>
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center' }}>
            <Box
              component="img"
              src={viewMode === 'original' ? originalUrl : animeBlobUrl}
              alt={viewMode === 'original' ? 'Original' : 'Anime'}
              sx={{
                maxWidth: '100%',
                maxHeight: 400,
                objectFit: 'contain',
                borderRadius: 2,
                border: `2px solid ${viewMode === 'original' ? 'rgba(124, 77, 255, 0.3)' : 'rgba(255, 64, 129, 0.3)'}`,
              }}
            />
          </Box>
        )}

        {/* Action Buttons */}
        <Box
          sx={{
            display: 'flex',
            gap: 2,
            mt: 3,
            flexDirection: { xs: 'column', sm: 'row' },
            justifyContent: 'center',
          }}
        >
          <Tooltip title="Download Original">
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={() => handleDownload('original')}
              disabled={downloading}
            >
              Download Original
            </Button>
          </Tooltip>
          <Button
            variant="contained"
            color="secondary"
            startIcon={<DownloadIcon />}
            onClick={() => handleDownload('anime')}
            disabled={downloading}
            sx={{
              background: 'linear-gradient(45deg, #ff4081, #ff79b0)',
              '&:hover': {
                background: 'linear-gradient(45deg, #f50057, #ff4081)',
              },
            }}
          >
            Download Anime
          </Button>
          <Button
            variant="outlined"
            color="primary"
            startIcon={<AddPhotoAlternateIcon />}
            onClick={onNewConversion}
          >
            Convert Another
          </Button>
        </Box>

        {/* File Info */}
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: 'block', textAlign: 'center', mt: 2 }}
        >
          {originalFilename}
        </Typography>
      </CardContent>
    </Card>
  );
};

export default ConversionResult;
