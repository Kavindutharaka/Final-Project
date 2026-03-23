import React, { useState } from 'react';
import {
  Card,
  CardContent,
  CardActions,
  Box,
  Typography,
  IconButton,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tooltip,
  Chip,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import DeleteIcon from '@mui/icons-material/Delete';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import CompareIcon from '@mui/icons-material/Compare';
import CloseIcon from '@mui/icons-material/Close';
import ShareIcon from '@mui/icons-material/Share';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { imageService } from '../services/api';
import { toast } from 'react-toastify';
import ShareModal from './ShareModal';

const ImageCard = ({ image, onDelete, onShared }) => {
  const [viewMode, setViewMode] = useState('anime'); // 'original', 'anime', 'compare'
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [isShared, setIsShared] = useState(image.isShared || false);

  const {
    originalUrl,
    animeUrl,
    originalFilename,
    createdAt,
  } = image;

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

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

  const handleDelete = () => {
    setDeleteConfirmOpen(false);
    onDelete?.();
  };

  const handleShared = (imageId) => {
    setIsShared(true);
    if (onShared) onShared(imageId);
  };

  const getCurrentImage = () => {
    return viewMode === 'original' ? originalUrl : animeUrl;
  };

  return (
    <>
      <Card
        sx={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          transition: 'transform 0.3s, box-shadow 0.3s',
          '&:hover': {
            transform: 'translateY(-4px)',
            boxShadow: '0 12px 40px rgba(124, 77, 255, 0.3)',
          },
        }}
      >
        {/* Image Preview */}
        <Box
          sx={{
            position: 'relative',
            paddingTop: '75%', // 4:3 aspect ratio
            overflow: 'hidden',
            cursor: 'pointer',
          }}
          onClick={() => setDialogOpen(true)}
        >
          {viewMode === 'compare' ? (
            <Box
              sx={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                display: 'flex',
              }}
            >
              <Box
                component="img"
                src={originalUrl}
                alt="Original"
                sx={{
                  width: '50%',
                  height: '100%',
                  objectFit: 'cover',
                  borderRight: '2px solid rgba(124, 77, 255, 0.5)',
                }}
              />
              <Box
                component="img"
                src={animeUrl}
                alt="Anime"
                sx={{
                  width: '50%',
                  height: '100%',
                  objectFit: 'cover',
                }}
              />
            </Box>
          ) : (
            <Box
              component="img"
              src={getCurrentImage()}
              alt={viewMode === 'original' ? 'Original' : 'Anime'}
              sx={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                transition: 'transform 0.3s',
                '&:hover': {
                  transform: 'scale(1.05)',
                },
              }}
            />
          )}

          {/* View Mode Badge */}
          <Chip
            label={viewMode === 'compare' ? 'Compare' : viewMode === 'original' ? 'Original' : 'Anime'}
            size="small"
            sx={{
              position: 'absolute',
              top: 8,
              left: 8,
              background: 'rgba(22, 33, 62, 0.9)',
              backdropFilter: 'blur(4px)',
              border: '1px solid rgba(124, 77, 255, 0.3)',
            }}
          />

          {/* Shared badge */}
          {isShared && (
            <Chip
              icon={<CheckCircleIcon sx={{ fontSize: '14px !important', color: '#a855f7 !important' }} />}
              label="Shared"
              size="small"
              sx={{
                position: 'absolute',
                top: 8,
                right: 8,
                background: 'rgba(22, 33, 62, 0.9)',
                backdropFilter: 'blur(4px)',
                border: '1px solid rgba(168,85,247, 0.4)',
                color: '#a855f7',
                fontSize: '0.7rem',
              }}
            />
          )}

          {/* Zoom Icon */}
          <Box
            sx={{
              position: 'absolute',
              bottom: 8,
              right: 8,
              opacity: 0,
              transition: 'opacity 0.3s',
              '.MuiCard-root:hover &': {
                opacity: 1,
              },
            }}
          >
            <IconButton
              size="small"
              sx={{
                background: 'rgba(22, 33, 62, 0.9)',
                '&:hover': { background: 'rgba(124, 77, 255, 0.8)' },
              }}
            >
              <ZoomInIcon fontSize="small" />
            </IconButton>
          </Box>
        </Box>

        {/* Card Content */}
        <CardContent sx={{ flexGrow: 1, pb: 1 }}>
          <Typography
            variant="body2"
            sx={{
              fontWeight: 500,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {originalFilename || 'Untitled'}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {formatDate(createdAt)}
          </Typography>
        </CardContent>

        {/* Card Actions */}
        <CardActions sx={{ justifyContent: 'space-between', px: 2, pb: 2 }}>
          {/* View Toggle Buttons */}
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            <Tooltip title="View Original">
              <IconButton
                size="small"
                onClick={() => setViewMode('original')}
                sx={{
                  background: viewMode === 'original' ? 'rgba(124, 77, 255, 0.3)' : 'transparent',
                }}
              >
                <Typography variant="caption" sx={{ fontSize: 10 }}>O</Typography>
              </IconButton>
            </Tooltip>
            <Tooltip title="View Anime">
              <IconButton
                size="small"
                onClick={() => setViewMode('anime')}
                sx={{
                  background: viewMode === 'anime' ? 'rgba(255, 64, 129, 0.3)' : 'transparent',
                }}
              >
                <Typography variant="caption" sx={{ fontSize: 10 }}>A</Typography>
              </IconButton>
            </Tooltip>
            <Tooltip title="Compare Side by Side">
              <IconButton
                size="small"
                onClick={() => setViewMode('compare')}
                sx={{
                  background: viewMode === 'compare' ? 'rgba(124, 77, 255, 0.3)' : 'transparent',
                }}
              >
                <CompareIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>

          {/* Action Buttons */}
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            {/* Share to AniVerse */}
            <Tooltip title={isShared ? 'Already shared to AniVerse' : 'Share to AniVerse'}>
              <span>
                <IconButton
                  size="small"
                  onClick={() => !isShared && setShareOpen(true)}
                  disabled={isShared}
                  sx={{
                    color: isShared ? 'rgba(168,85,247,0.4)' : 'rgba(168,85,247,0.9)',
                    '&:hover': { color: '#a855f7', background: 'rgba(168,85,247,0.12)' },
                    '&.Mui-disabled': { color: 'rgba(168,85,247,0.3)' },
                  }}
                >
                  <ShareIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Download Anime">
              <IconButton
                size="small"
                onClick={() => handleDownload('anime')}
                disabled={downloading}
                sx={{ color: 'success.main' }}
              >
                <DownloadIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Delete">
              <IconButton
                size="small"
                onClick={() => setDeleteConfirmOpen(true)}
                sx={{ color: 'error.main' }}
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        </CardActions>
      </Card>

      {/* Share Modal */}
      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        image={image}
        onShared={handleShared}
      />

      {/* Full View Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="lg"
        fullWidth
        PaperProps={{
          sx: {
            background: 'rgba(22, 33, 62, 0.98)',
            backdropFilter: 'blur(10px)',
          },
        }}
      >
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6">
            {originalFilename || 'Image Preview'}
          </Typography>
          <IconButton onClick={() => setDialogOpen(false)}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Box
            sx={{
              display: 'flex',
              gap: 2,
              flexDirection: { xs: 'column', md: 'row' },
            }}
          >
            {/* Original */}
            <Box sx={{ flex: 1, textAlign: 'center' }}>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
                Original
              </Typography>
              <Box
                component="img"
                src={originalUrl}
                alt="Original"
                sx={{
                  maxWidth: '100%',
                  maxHeight: '60vh',
                  borderRadius: 2,
                  border: '2px solid rgba(124, 77, 255, 0.3)',
                }}
              />
            </Box>
            {/* Anime */}
            <Box sx={{ flex: 1, textAlign: 'center' }}>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
                Anime Style
              </Typography>
              <Box
                component="img"
                src={animeUrl}
                alt="Anime"
                sx={{
                  maxWidth: '100%',
                  maxHeight: '60vh',
                  borderRadius: 2,
                  border: '2px solid rgba(255, 64, 129, 0.3)',
                }}
              />
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            startIcon={<DownloadIcon />}
            onClick={() => handleDownload('original')}
            disabled={downloading}
          >
            Download Original
          </Button>
          <Button
            variant="contained"
            startIcon={<DownloadIcon />}
            onClick={() => handleDownload('anime')}
            disabled={downloading}
          >
            Download Anime
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        PaperProps={{
          sx: {
            background: 'rgba(22, 33, 62, 0.98)',
            backdropFilter: 'blur(10px)',
          },
        }}
      >
        <DialogTitle>Delete Image?</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete "{originalFilename}"? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleDelete}
            startIcon={<DeleteIcon />}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default ImageCard;
