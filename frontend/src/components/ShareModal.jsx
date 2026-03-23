import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Box,
  Typography,
  CircularProgress,
  IconButton,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import PublicIcon from '@mui/icons-material/Public';
import { toast } from 'react-toastify';
import { feedService } from '../services/api';

const ShareModal = ({ open, onClose, image, onShared }) => {
  const [caption, setCaption] = useState('');
  const [loading, setLoading] = useState(false);

  const handleClose = () => {
    if (loading) return;
    setCaption('');
    onClose();
  };

  const handleShare = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await feedService.createPost(image.id, caption.trim());
      toast.success('Shared to AniVerse!');
      setCaption('');
      onClose();
      if (onShared) onShared(image.id);
    } catch (err) {
      const msg = err?.response?.data?.message || 'Failed to share. Please try again.';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 3,
          background: 'linear-gradient(135deg, #1a0533 0%, #0d1b2a 100%)',
          border: '1px solid rgba(147, 51, 234, 0.3)',
          color: 'white',
        },
      }}
    >
      <DialogTitle
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          pb: 1,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <PublicIcon sx={{ color: '#a855f7' }} />
          <Typography variant="h6" fontWeight={700}>
            Public Share
          </Typography>
        </Box>
        <IconButton onClick={handleClose} size="small" sx={{ color: 'rgba(255,255,255,0.6)' }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ pt: 1 }}>
        {/* Anime image preview */}
        {image?.animeUrl && (
          <Box
            sx={{
              width: '100%',
              borderRadius: 2,
              overflow: 'hidden',
              mb: 2,
              maxHeight: 300,
              display: 'flex',
              justifyContent: 'center',
              background: 'rgba(0,0,0,0.3)',
            }}
          >
            <img
              src={image.animeUrl}
              alt="Anime preview"
              style={{ maxWidth: '100%', maxHeight: 300, objectFit: 'contain' }}
            />
          </Box>
        )}

        <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.5)', mb: 1, fontSize: '0.75rem' }}>
          Only the anime version of your image will be shared publicly.
        </Typography>

        <TextField
          label="Add a caption..."
          multiline
          rows={3}
          fullWidth
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          inputProps={{ maxLength: 500 }}
          disabled={loading}
          sx={{
            '& .MuiOutlinedInput-root': {
              color: 'white',
              '& fieldset': { borderColor: 'rgba(147, 51, 234, 0.4)' },
              '&:hover fieldset': { borderColor: 'rgba(147, 51, 234, 0.7)' },
              '&.Mui-focused fieldset': { borderColor: '#a855f7' },
            },
            '& .MuiInputLabel-root': { color: 'rgba(255,255,255,0.5)' },
            '& .MuiInputLabel-root.Mui-focused': { color: '#a855f7' },
          }}
        />
        <Typography
          variant="caption"
          sx={{ display: 'block', textAlign: 'right', mt: 0.5, color: caption.length > 450 ? '#f97316' : 'rgba(255,255,255,0.4)' }}
        >
          {caption.length}/500
        </Typography>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
        <Button
          onClick={handleClose}
          disabled={loading}
          variant="outlined"
          sx={{
            color: 'rgba(255,255,255,0.7)',
            borderColor: 'rgba(255,255,255,0.2)',
            '&:hover': { borderColor: 'rgba(255,255,255,0.5)' },
          }}
        >
          Cancel
        </Button>
        <Button
          onClick={handleShare}
          disabled={loading}
          variant="contained"
          startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <PublicIcon />}
          sx={{
            background: 'linear-gradient(135deg, #7c3aed, #db2777)',
            '&:hover': { background: 'linear-gradient(135deg, #6d28d9, #be185d)' },
            '&:disabled': { opacity: 0.6 },
            fontWeight: 700,
            px: 3,
          }}
        >
          {loading ? 'Sharing...' : 'Share'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ShareModal;
