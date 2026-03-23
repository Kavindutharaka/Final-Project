import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Container,
  Typography,
  Grid,
  Card,
  CardContent,
  Pagination,
  Skeleton,
  Button,
  Chip,
  InputAdornment,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import RefreshIcon from '@mui/icons-material/Refresh';
import PhotoLibraryIcon from '@mui/icons-material/PhotoLibrary';
import ImageCard from '../components/ImageCard';
import { imageService } from '../services/api';
import { toast } from 'react-toastify';

const Library = () => {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalImages, setTotalImages] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const imagesPerPage = 12;

  const fetchImages = useCallback(async () => {
    setLoading(true);
    try {
      const response = await imageService.getLibrary(page, imagesPerPage);
      const { images: fetchedImages, total, pages } = response.data.data;
      setImages(fetchedImages || []);
      setTotalImages(total || 0);
      setTotalPages(pages || 1);
    } catch (error) {
      console.error('Failed to fetch library:', error);
      toast.error('Failed to load your image library');
      setImages([]);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    fetchImages();
  }, [fetchImages]);

  const handlePageChange = (event, value) => {
    setPage(value);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRefresh = () => {
    fetchImages();
    toast.info('Library refreshed');
  };

  const handleDeleteImage = async (imageId) => {
    try {
      await imageService.deleteImage(imageId);
      toast.success('Image deleted successfully');
      // Refresh the current page or go to previous if this was the last image
      if (images.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        fetchImages();
      }
    } catch (error) {
      console.error('Failed to delete image:', error);
      toast.error('Failed to delete image');
    }
  };

  // Filter and sort images (client-side for now)
  // TODO: Move filtering/sorting to backend API
  const filteredImages = images
    .filter((img) =>
      searchQuery
        ? img.originalFilename?.toLowerCase().includes(searchQuery.toLowerCase())
        : true
    )
    .sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return new Date(a.createdAt) - new Date(b.createdAt);
        case 'newest':
        default:
          return new Date(b.createdAt) - new Date(a.createdAt);
      }
    });

  const renderSkeletons = () => (
    <>
      {[...Array(6)].map((_, index) => (
        <Grid item xs={12} sm={6} md={4} key={index}>
          <Card>
            <Skeleton variant="rectangular" height={200} />
            <CardContent>
              <Skeleton variant="text" width="60%" />
              <Skeleton variant="text" width="40%" />
            </CardContent>
          </Card>
        </Grid>
      ))}
    </>
  );

  const renderEmptyState = () => (
    <Box
      sx={{
        textAlign: 'center',
        py: 8,
        px: 2,
      }}
    >
      <PhotoLibraryIcon
        sx={{
          fontSize: 80,
          color: 'primary.main',
          opacity: 0.5,
          mb: 2,
        }}
      />
      <Typography variant="h5" sx={{ mb: 1, fontWeight: 600 }}>
        Your Library is Empty
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
        Start by uploading and converting your first image!
      </Typography>
      <Button
        variant="contained"
        color="primary"
        href="/dashboard"
        sx={{ px: 4 }}
      >
        Go to Dashboard
      </Button>
    </Box>
  );

  return (
    <Box
      sx={{
        minHeight: 'calc(100vh - 64px)',
        pt: 4,
        pb: 6,
      }}
    >
      <Container maxWidth="lg">
        {/* Header */}
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row' },
            justifyContent: 'space-between',
            alignItems: { xs: 'flex-start', md: 'center' },
            mb: 4,
            gap: 2,
          }}
        >
          <Box>
            <Typography
              variant="h4"
              component="h1"
              sx={{
                fontWeight: 700,
                background: 'linear-gradient(45deg, #7c4dff, #ff4081)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Your Library
            </Typography>
            <Typography variant="body1" color="text.secondary">
              {totalImages} {totalImages === 1 ? 'image' : 'images'} in your collection
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Chip
              label={`Page ${page} of ${totalPages}`}
              variant="outlined"
              sx={{ borderColor: 'primary.main' }}
            />
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={handleRefresh}
              disabled={loading}
            >
              Refresh
            </Button>
          </Box>
        </Box>

        {/* Filters */}
        <Card sx={{ p: 2, mb: 4 }}>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                placeholder="Search by filename..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon color="action" />
                    </InputAdornment>
                  ),
                }}
                size="small"
              />
            </Grid>
            <Grid item xs={12} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>Sort By</InputLabel>
                <Select
                  value={sortBy}
                  label="Sort By"
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <MenuItem value="newest">Newest First</MenuItem>
                  <MenuItem value="oldest">Oldest First</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={3}>
              {/* TODO: Add filter by date range */}
              {/* TODO: Add filter by conversion style */}
            </Grid>
          </Grid>
        </Card>

        {/* Image Grid */}
        {loading ? (
          <Grid container spacing={3}>
            {renderSkeletons()}
          </Grid>
        ) : filteredImages.length === 0 ? (
          renderEmptyState()
        ) : (
          <>
            <Grid container spacing={3}>
              {filteredImages.map((image) => (
                <Grid item xs={12} sm={6} md={4} key={image._id || image.id}>
                  <ImageCard
                    image={image}
                    onDelete={() => handleDeleteImage(image._id || image.id)}
                    onShared={(sharedId) => {
                      setImages((prev) =>
                        prev.map((img) =>
                          (img._id || img.id) === sharedId || img.id === sharedId
                            ? { ...img, isShared: true }
                            : img
                        )
                      );
                    }}
                  />
                </Grid>
              ))}
            </Grid>

            {/* Pagination */}
            {totalPages > 1 && (
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'center',
                  mt: 4,
                }}
              >
                <Pagination
                  count={totalPages}
                  page={page}
                  onChange={handlePageChange}
                  color="primary"
                  size="large"
                  showFirstButton
                  showLastButton
                  sx={{
                    '& .MuiPaginationItem-root': {
                      color: 'white',
                      borderColor: 'rgba(124, 77, 255, 0.5)',
                    },
                    '& .Mui-selected': {
                      background: 'linear-gradient(45deg, #7c4dff, #ff4081) !important',
                    },
                  }}
                />
              </Box>
            )}
          </>
        )}
      </Container>
    </Box>
  );
};

export default Library;
