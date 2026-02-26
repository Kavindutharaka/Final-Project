import { useState, useEffect, useCallback } from 'react';
import { imageService } from '../services/api';
import { toast } from 'react-toastify';

/**
 * Custom hook for managing the image library
 */
const useLibrary = (initialPage = 1, imagesPerPage = 12) => {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(initialPage);
  const [totalPages, setTotalPages] = useState(1);
  const [totalImages, setTotalImages] = useState(0);
  const [error, setError] = useState(null);

  const fetchImages = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await imageService.getLibrary(page, imagesPerPage);
      const { images: fetchedImages, total, pages } = response.data;

      setImages(fetchedImages || []);
      setTotalImages(total || 0);
      setTotalPages(pages || 1);
    } catch (err) {
      console.error('Failed to fetch library:', err);
      setError('Failed to load your image library');
      setImages([]);
    } finally {
      setLoading(false);
    }
  }, [page, imagesPerPage]);

  useEffect(() => {
    fetchImages();
  }, [fetchImages]);

  const refresh = useCallback(() => {
    fetchImages();
    toast.info('Library refreshed');
  }, [fetchImages]);

  const goToPage = useCallback((newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setPage(newPage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [totalPages]);

  const nextPage = useCallback(() => {
    if (page < totalPages) {
      goToPage(page + 1);
    }
  }, [page, totalPages, goToPage]);

  const prevPage = useCallback(() => {
    if (page > 1) {
      goToPage(page - 1);
    }
  }, [page, goToPage]);

  const deleteImage = useCallback(async (imageId) => {
    try {
      await imageService.deleteImage(imageId);
      toast.success('Image deleted successfully');

      // Refresh the current page or go to previous if this was the last image
      if (images.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        fetchImages();
      }

      return true;
    } catch (err) {
      console.error('Failed to delete image:', err);
      toast.error('Failed to delete image');
      return false;
    }
  }, [images.length, page, fetchImages]);

  return {
    // State
    images,
    loading,
    page,
    totalPages,
    totalImages,
    error,

    // Actions
    refresh,
    goToPage,
    nextPage,
    prevPage,
    deleteImage,
    fetchImages,

    // Computed
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
    isEmpty: !loading && images.length === 0,
  };
};

export default useLibrary;
