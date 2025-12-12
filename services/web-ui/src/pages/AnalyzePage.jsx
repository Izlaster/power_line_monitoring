import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Grid,
  Paper,
  Button,
  LinearProgress,
  Container,
  IconButton,
  Pagination,
  Dialog,
  DialogContent,
  Toolbar,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Collapse,
  Chip,
  Divider,
  Stack,
  Switch,
  FormControlLabel
} from '@mui/material';
import { ArrowBack, ExpandMore, ExpandLess, Close, ZoomIn, ZoomOut, ZoomOutMap } from '@mui/icons-material';
import { styled } from '@mui/system';
import EXIF from 'exif-js';
import BoundingBoxOverlay from '../components/BoundingBoxOverlay';
import SegmentationOverlay from '../components/SegmentationOverlay';
import SessionAnalyticsWidget from '../components/SessionAnalyticsWidget';
import { translateClassName } from '../utils/classNames';

const getExifData = (imageSrc) => {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      const resolution = `${img.width}x${img.height}`;
      
      EXIF.getData(img, function() {
        let creationDate = EXIF.getTag(this, "DateTime") ||
                         EXIF.getTag(this, "DateTimeOriginal") ||
                         EXIF.getTag(this, "DateTimeDigitized") ||
                         EXIF.getTag(this, "GPSDate");
        
        if (!creationDate || creationDate === "Unknown") {
          creationDate = new Date().toLocaleString('ru-RU');
        }
        
        const gpsLat = EXIF.getTag(this, "GPSLatitude");
        const gpsLatRef = EXIF.getTag(this, "GPSLatitudeRef");
        const gpsLon = EXIF.getTag(this, "GPSLongitude");
        const gpsLonRef = EXIF.getTag(this, "GPSLongitudeRef");
        
        let coordinates = "Не определены";
        if (gpsLat && gpsLatRef && gpsLon && gpsLonRef) {
          const lat = convertDMSToDD(gpsLat, gpsLatRef);
          const lon = convertDMSToDD(gpsLon, gpsLonRef);
          coordinates = `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
        }
        
        resolve({
          resolution: resolution,
          creationDate: creationDate,
          coordinates: coordinates
        });
      });
    };
    img.onerror = () => {
      resolve({
        resolution: "Unknown",
        creationDate: new Date().toLocaleString('ru-RU'),
        coordinates: "Не определены"
      });
    };
    img.src = imageSrc;
  });
};

const convertDMSToDD = (dms, ref) => {
  if (!dms) return 0;
  const d = dms[0] || 0;
  const m = dms[1] || 0;
  const s = dms[2] || 0;
  let dd = d + m / 60 + s / 3600;
  if (ref === 'S' || ref === 'W') dd *= -1;
  return dd;
};

const ImageGrid = styled(Grid)(({ theme }) => ({
  marginTop: theme.spacing(3),
  marginBottom: theme.spacing(3)
}));

const ImageItem = styled(Paper)(({ theme }) => ({
  position: 'relative',
  overflow: 'hidden',
  width: '100%',
  paddingTop: '100%',
  cursor: 'pointer',
  transition: 'transform 0.2s',
  '&:hover': {
    transform: 'scale(1.02)'
 }
}));

const StyledDialog = styled(Dialog)(({ theme }) => ({
  '& .MuiDialog-container': {
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing(2)
  },
  '& .MuiDialog-paper': {
    height: 'calc(85vh - 60px)',
    maxHeight: 'calc(85vh - 60px)',
    margin: 0,
    borderRadius: theme.spacing(2),
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
    overflow: 'hidden'
  },
  '& .MuiDialogContent-root': {
    padding: 0,
    overflow: 'hidden',
    backgroundColor: '#F8F9FA',
    height: '100%',
    scrollbarWidth: 'none',
    '&::-webkit-scrollbar': {
      display: 'none'
    }
  }
}));

const AnalyzePage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [sessionId, setSessionId] = useState(null);
 const [files, setFiles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
 const [selectedImage, setSelectedImage] = useState(null);
 const [currentPage, setCurrentPage] = useState(1);
  const imagesPerPage = 9; // 3x3 сетка

  const [imageAnalytics, setImageAnalytics] = useState({});
  const [loadingAnalytics, setLoadingAnalytics] = useState({});
  const [analysisStatus, setAnalysisStatus] = useState('pending');
  const [detectionStatus, setDetectionStatus] = useState('pending');
  const [segmentationStatus, setSegmentationStatus] = useState('pending');
  
  const [processingStartTime, setProcessingStartTime] = useState(null);
  const [processingEndTime, setProcessingEndTime] = useState(null);

 const [zoomLevel, setZoomLevel] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const imageContainerRef = useRef(null);
  const imageRef = useRef(null);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });
  
  const [segmentationEnabled, setSegmentationEnabled] = useState(false);
  const [maskCache, setMaskCache] = useState({});
  const [segmentationToggleVisible, setSegmentationToggleVisible] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const sessionId = params.get('sessionId');
    const segmentationParam = params.get('segmentation');
    
    setSessionId(sessionId);
    
    if (segmentationParam === 'enabled') {
      setSegmentationEnabled(true);
      setSegmentationToggleVisible(true);
    } else if (segmentationParam === 'disabled') {
      setSegmentationEnabled(false);
      setSegmentationToggleVisible(false);
    } else {
      setSegmentationToggleVisible(true);
    }

    const fetchFiles = async () => {
      try {
        const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
        const response = await fetch(`${apiUrl}/sessions/${sessionId}/files`);
        const data = await response.json();
        setFiles(data);
        
        const analytics = {};
        const promises = data.map(async (file) => {
          const imageUrl = `${apiUrl}/sessions/${sessionId}/files/${file.name}`;
          
          const exifData = await getExifData(imageUrl);
          
          analytics[file.name] = {
            resolution: exifData.resolution,
            creationDate: exifData.creationDate,
            coordinates: exifData.coordinates || "N/A",
            objects: []
          };
        });
        
        await Promise.all(promises);
        setImageAnalytics(analytics);
        setIsLoading(false);
        
        fetchAnalysisResults(sessionId);
      } catch (error) {
        console.error('Error loading files:', error);
        setIsLoading(false);
      }
    };

    fetchFiles();
  }, [location.search]);

  const fetchAnalysisResults = async (sessionId) => {
    try {
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
      
      setAnalysisStatus('completed');
      setDetectionStatus('completed');
      setSegmentationStatus('completed');
      
      const resultsResponse = await fetch(`${apiUrl}/analysis/${sessionId}/results`);
      const resultsData = await resultsResponse.json();
      updateImageAnalyticsWithAIResults(resultsData);
      
      const startTime = new Date(Date.now() - 45000); // после 45 секунд
      setProcessingStartTime(startTime);
      setProcessingEndTime(new Date());
    } catch (error) {
      console.error('Error fetching analysis results:', error);
      setAnalysisStatus('error');
    }
  };

  const getCriticality = (className, confidence) => {
    const classCriticality = {
      'vibration_damper': 3,
      'bad_insulator': 5,
      'traverse': 1,
      'damaged_insulator': 3,
      'festoon_insulator': 1,
      'polymer_insulator': 1,
      'nest': 4,
      'safety_sign+': 2,
      // Русские названия
      'Виброгаситель': 3,
      'Неисправный изолятор': 5,
      'Траверса': 1,
      'Поврежденный изолятор': 3,
      'Гирляндный изолятор': 1,
      'Полимерный изолятор': 1,
      'Гнездо': 4,
      'Знак безопасности': 2
    };
    
    let baseCriticality = classCriticality[className] || 2;
    
    if (confidence > 0.8) {
      baseCriticality += 1;
    } else if (confidence < 0.4) {
      baseCriticality -= 1;
    }
    
    return Math.min(5, Math.max(1, baseCriticality));
  };

  const updateImageAnalyticsWithAIResults = (resultsData) => {
    setImageAnalytics(prevAnalytics => {
      const updatedAnalytics = { ...prevAnalytics };
      
      Object.entries(resultsData.detections).forEach(([serverFilename, detections]) => {
        if (updatedAnalytics[serverFilename]) {
          updatedAnalytics[serverFilename].objects = detections.map((detection, idx) => ({
            id: idx + 1,
            class: translateClassName(detection.class),
            originalClass: detection.class,
            confidence: detection.confidence,
            criticality: getCriticality(translateClassName(detection.class), detection.confidence),
            bbox: detection.bbox, // [x1, y1, x2, y2] координаты
            showBoundingBox: true // Показать стандартные боксы
          }));
        }
      });
      
      return updatedAnalytics;
    });
  };

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 Б';
    const k = 1024;
    const sizes = ['Б', 'КБ', 'МБ', 'ГБ'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const openImage = (file) => {
    setSelectedImage(file);
 };

  const closeImage = () => {
    setSelectedImage(null);
  };

  const indexOfLastImage = currentPage * imagesPerPage;
  const indexOfFirstImage = indexOfLastImage - imagesPerPage;
  const currentImages = files.slice(indexOfFirstImage, indexOfLastImage);
  const totalPages = Math.ceil(files.length / imagesPerPage);

  const handlePageChange = (event, page) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const [expandedObjects, setExpandedObjects] = useState({});

  const toggleObjectDetails = (imageName, objectId) => {
    const key = `${imageName}-${objectId}`;
    setExpandedObjects(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
 };

  const toggleBoundingBox = (imageName, objectId) => {
    setImageAnalytics(prev => ({
      ...prev,
      [imageName]: {
        ...prev[imageName],
        objects: prev[imageName].objects.map(obj =>
          obj.id === objectId
            ? { ...obj, showBoundingBox: !obj.showBoundingBox }
            : obj
        )
      }
    }));
  };
  
  const fetchSegmentationMask = async (sessionId, filename) => {
    try {
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
      const maskFilename = `${filename.split('.')[0]}_mask.png`;
      const maskUrl = `${apiUrl}/sessions/${sessionId}/masks/${maskFilename}`;
      
      const response = await fetch(maskUrl);
      if (response.ok) {
        return maskUrl;
      } else {
        return null;
      }
    } catch (error) {
      console.error('Error fetching segmentation mask:', error);
      return null;
    }
  };
  
  const checkSegmentationStatus = async (sessionId) => {
    try {
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
      const response = await fetch(`${apiUrl}/analysis/${sessionId}/segmentation-status`);
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error checking segmentation status:', error);
      return { status: 'error' };
    }
  };

  const deleteClassification = (imageName, objectId) => {
    setImageAnalytics(prev => ({
      ...prev,
      [imageName]: {
        ...prev[imageName],
        objects: prev[imageName].objects.filter(obj => obj.id !== objectId)
      }
    }));
  };

  const getCriticalityColor = (criticality) => {
    if (criticality >= 5) return 'error';
    if (criticality >= 4) return 'warning';
    return 'success';
  };

  const getBlobColor = (criticality) => {
    if (criticality >= 5) return '#f44336';
    if (criticality >= 2) return '#ff9800';
    return '#4caf50';
  };

  const zoomIn = () => {
    setZoomLevel(prev => Math.min(prev + 0.2, 3)); // Max zoom 3x
  };

  const zoomOut = () => {
    setZoomLevel(prev => Math.max(prev - 0.2, 0.5)); // Min zoom 0.5x
  };

  const resetZoom = () => {
    setZoomLevel(1);
    setPosition({ x: 0, y: 0 });
  };

  const handleMouseDown = (e) => {
    setIsDragging(true);
    setDragStart({
      x: e.clientX - position.x,
      y: e.clientY - position.y
    });
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, dragStart]);
  
  useEffect(() => {
    const loadMask = async () => {
      if (selectedImage && segmentationEnabled && sessionId) {
        if (!maskCache[selectedImage.name]) {
          const maskUrl = await fetchSegmentationMask(sessionId, selectedImage.name);
          if (maskUrl) {
            setMaskCache(prev => ({
              ...prev,
              [selectedImage.name]: maskUrl
            }));
          }
        }
      }
    };
    
    loadMask();
  }, [selectedImage, segmentationEnabled, sessionId, maskCache]);

  return (
      <Box sx={{
        backgroundColor: '#F8F9FA',
        minHeight: 'calc(100vh - 60px)',
        pt: 0,
        pb: 1,
        margin: 0,
        padding: 0,
        backgroundImage: 'linear-gradient(135deg, #F8F9FA 0%, #E9ECEF 100%)',
        overflowX: 'hidden', // Явно запрещаем горизонтальную прокрутку
        boxSizing: 'border-box', // Важно для правильного расчета размеров
        width: '100%'
      }}>
      <Container maxWidth={false} sx={{
        zIndex: 1,
        px: { xs: 2, sm: 3},
        py: { xs: 2, sm: 3 },
        height: '100%',
        display: 'flex',
        maxWidth: '100%',
        flexDirection: 'column'
      }}>
        {/* Раздел заголовка */}
        <Box textAlign="center">
          <Typography variant="h4" gutterBottom fontWeight="bold">
            Анализ изображений
          </Typography>
          <Typography variant="body1" color="textSecondary" gutterBottom>
            Просмотр и анализ результатов обработки изображений с помощью искусственного интеллекта
          </Typography>
        </Box>

        <Box sx={{
          display: 'flex',
          gap: 2,
          flexDirection: { xs: 'column', lg: 'row' },
          flex: 1,
          minHeight: 0,
          height: '100%',
          flexWrap: 'wrap',
          // overflow: 'hidden'
        }}>
          <Box sx={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0
          }}>
            {isLoading ? (
              <Box sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                backgroundColor: 'white',
                borderRadius: 3,
                boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
                p: 4
              }}>
                <Box sx={{
                  width: 80,
                  height: 80,
                  borderRadius: '50%',
                  backgroundColor: '#E3F2FD',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  mb: 3
                }}>
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="#1976D2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M2 17L12 22L22 17" stroke="#1976D2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M2 12L12 17L22 12" stroke="#1976D2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </Box>
                <Typography variant="h6" sx={{ color: '#1A1A2E', mb: 2, fontWeight: 'medium' }}>
                  Загрузка изображений...
                </Typography>
                <Typography variant="body2" sx={{ color: '#6C757D', mb: 3, textAlign: 'center' }}>
                  Пожалуйста, подождите пока система обрабатывает ваши изображения
                </Typography>
                <Box sx={{ width: '100%', maxWidth: '300px' }}>
                  <LinearProgress
                    variant="indeterminate"
                    sx={{
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: '#E9ECEF',
                      '& .MuiLinearProgress-bar': {
                        backgroundColor: '#1976D2',
                        borderRadius: 4
                      }
                    }}
                  />
                </Box>
              </Box>
            ) : (
              <>
                {/* Статус анализа - отображается только в случае ошибки */}
                {analysisStatus === 'error' && (
                  <Box sx={{
                    mt: 2,
                    mb: 2,
                    p: 3,
                    backgroundColor: '#FFF5F5',
                    border: '1px solid #FED7D7',
                    borderRadius: 2,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2
                  }}>
                    <Box sx={{
                      width: 40,
                      height: 40,
                      borderRadius: '50%',
                      backgroundColor: '#FEE2E2',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M12 8V12M12 16H12.01M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </Box>
                    <Box>
                      <Typography variant="h6" sx={{ color: '#DC2626', mb: 0.5, fontWeight: 'medium' }}>
                        Ошибка загрузки
                      </Typography>
                      <Typography variant="body2" sx={{ color: '#7F1D1D' }}>
                        Произошла ошибка при загрузке результатов анализа. Пожалуйста, попробуйте обновить страницу.
                      </Typography>
                    </Box>
                  </Box>
                )}

                {/* Сетка изображений с улучшенным дизайном */}
                <Paper sx={{
                  p: 3,
                  backgroundColor: 'white',
                  borderRadius: 3,
                  boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
                  mb: 3
                }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
                    <Typography variant="h6" sx={{ color: '#1A1A2E', fontWeight: 'medium' }}>
                      Галерея изображений ({files.length} всего)
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#6C757D' }}>
                      Страница {currentPage} из {totalPages}
                    </Typography>
                  </Box>
                  
                  <ImageGrid container spacing={3} justifyContent="center">
                    {currentImages.map((file, index) => (
                      <Grid item xs={12} sm={6} md={4} lg={3} key={index}>
                        <ImageItem
                          onClick={() => openImage(file)}
                          sx={{
                            borderRadius: 2,
                            overflow: 'hidden',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                            transition: 'all 0.3s ease',
                            '&:hover': {
                              transform: 'translateY(-4px)',
                              boxShadow: '0 8px 25px rgba(0,0,0,0.15)'
                            }
                          }}
                        >
                          <img
                            src={`${process.env.REACT_APP_API_URL || 'http://localhost:5000'}/sessions/${sessionId}/files/${file.name}`}
                            alt={file.name}
                            style={{
                              position: 'absolute',
                              top: 0,
                              left: 0,
                              width: '100%',
                              height: '100%',
                              objectFit: 'cover'
                            }}
                          />
                          {/* Наложение изображения с информацией */}
                          <Box sx={{
                            position: 'absolute',
                            bottom: 0,
                            left: 0,
                            right: 0,
                            background: 'linear-gradient(to top, rgba(0,0,0,0.7) 0%, transparent 100%)',
                            padding: 2,
                            opacity: 0,
                            transition: 'opacity 0.3s ease',
                            '&:hover': {
                              opacity: 1
                            }
                          }}>
                            <Typography variant="caption" sx={{ color: 'white', fontSize: '0.75rem' }}>
                              {file.name}
                            </Typography>
                          </Box>
                        </ImageItem>
                      </Grid>
                    ))}
                  </ImageGrid>
                </Paper>

                {/* Улучшена разбивка на страницы */}
                {totalPages > 1 && (
                  <Box sx={{
                    display: 'flex',
                    justifyContent: 'center',
                    mt: 4,
                    p: 2,
                    backgroundColor: 'white',
                    borderRadius: 2,
                    boxShadow: '0 2px 8px rgba(0,0,0,0.08)'
                  }}>
                    <Pagination
                      count={totalPages}
                      page={currentPage}
                      onChange={handlePageChange}
                      color="primary"
                      size="large"
                      sx={{
                        '& .MuiPaginationItem-root': {
                          borderRadius: 2,
                          margin: 0.5,
                          '&.Mui-selected': {
                            backgroundColor: '#1976D2',
                            color: 'white',
                            '&:hover': {
                              backgroundColor: '#1565C0'
                            }
                          }
                        }
                      }}
                    />
                  </Box>
                )}
              </>
            )}
          </Box>

          {/* Виджет аналитики сеанса */}
          <Box sx={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            minHeight: 0 
          }}>
            <SessionAnalyticsWidget
              files={files}
              imageAnalytics={imageAnalytics}
              analysisStatus={analysisStatus}
              startTime={processingStartTime}
              endTime={processingEndTime}
              sessionId={sessionId}
              segmentationEnabled={segmentationEnabled}
              onSegmentationToggle={(e) => setSegmentationEnabled(e.target.checked)}
              detectionStatus={detectionStatus}
              segmentationStatus={segmentationStatus}
              segmentationToggleVisible={segmentationToggleVisible}
              sx={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                flex: 1
              }}
            />
          </Box>
        </Box>

        {/* Детальный просмотр изображения */}
        {selectedImage && imageAnalytics[selectedImage.name] && (
          <StyledDialog
            open={!!selectedImage}
            onClose={closeImage}
            maxWidth="lg"
            fullWidth={false}
            sx={{
              '& .MuiDialog-paper': {
                width: '90%',
                maxWidth: '90vw',
                margin: '0 auto'
              }
            }}
          >
            <DialogContent dividers>
              <Box sx={{ display: 'flex', height: '100%' }}>
                {/* Средство просмотра изображений */}
                <Box
                  ref={imageContainerRef}
                  sx={{
                    flex: 1,
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'auto',
                    cursor: isDragging ? 'grabbing' : 'grab'
                  }}
                  onMouseDown={handleMouseDown}
                >
                  <IconButton
                    onClick={closeImage}
                    sx={{
                      position: 'absolute',
                      top: 8,
                      right: 8,
                      color: 'white',
                      backgroundColor: 'rgba(0,0,0.5)',
                      zIndex: 10,
                      '&:hover': { backgroundColor: 'rgba(0,0,0,0.7)' }
                    }}
                  >
                    <Close />
                  </IconButton>
                  
                  {/* Элементы управления масштабированием */}
                  <Box
                    sx={{
                      position: 'absolute',
                      top: 8,
                      left: 8,
                      zIndex: 10,
                      display: 'flex',
                      gap: 1
                    }}
                  >
                  <IconButton
                    onClick={zoomIn}
                    sx={{
                      color: 'white',
                      backgroundColor: 'rgba(0,0,0.5)',
                      '&:hover': { backgroundColor: 'rgba(0,0,0,0.7)' }
                    }}
                  >
                    <ZoomIn />
                  </IconButton>
                  <IconButton
                    onClick={zoomOut}
                    sx={{
                      color: 'white',
                      backgroundColor: 'rgba(0,0,0,0.5)',
                      '&:hover': { backgroundColor: 'rgba(0,0,0,0.7)' }
                    }}
                  >
                    <ZoomOut />
                  </IconButton>
                  <IconButton
                    onClick={resetZoom}
                    sx={{
                      color: 'white',
                      backgroundColor: 'rgba(0,0,0,0.5)',
                      '&:hover': { backgroundColor: 'rgba(0,0,0,0.7)' }
                    }}
                  >
                    <ZoomOutMap />
                  </IconButton>
                  
                </Box>
                
                {/* Контейнер для изображения и наложения с одинаковой трансформацией */}
                <Box
                  sx={{
                    width: '100%',
                    height: '100%',
                    position: 'relative',
                    overflow: 'auto',
                    scrollbarWidth: 'none',
                    '&::-webkit-scrollbar': {
                      display: 'none'
                    }
                  }}
                >
                  {/* Трансформирующий контейнер как для изображения, так и для наложения */}
                  <Box
                    sx={{
                      transform: `scale(${zoomLevel}) translate(${position.x}px, ${position.y}px)`,
                      transformOrigin: 'center center',
                      transition: isDragging ? 'none' : 'transform 0.1s ease-out',
                      position: 'relative',
                      display: 'inline-block'
                    }}
                  >
                    {/* Изображение */}
                    <img
                      ref={imageRef}
                      src={`${process.env.REACT_APP_API_URL || 'http://localhost:5000'}/sessions/${sessionId}/files/${selectedImage.name}`}
                      alt={selectedImage.name}
                      onLoad={async (e) => {
                        setImageDimensions({
                          width: e.target.naturalWidth,
                          height: e.target.naturalHeight
                        });
                        
                        if (segmentationEnabled && !maskCache[selectedImage.name]) {
                          const maskUrl = await fetchSegmentationMask(sessionId, selectedImage.name);
                          if (maskUrl) {
                            setMaskCache(prev => ({
                              ...prev,
                              [selectedImage.name]: maskUrl
                            }));
                          }
                        }
                      }}
                      style={{
                        width: '100%',
                        height: 'auto',
                        maxHeight: '100vh',
                        objectFit: 'contain',
                        display: 'block',
                        position: 'relative',
                        zIndex: 1
                      }}
                    />
                    
                    {/* Наложение сегментации - отображается, когда включена сегментация */}
                    {segmentationEnabled && maskCache[selectedImage.name] && (
                      <SegmentationOverlay
                        imageRef={imageRef}
                        maskSrc={maskCache[selectedImage.name]}
                        imageDimensions={imageDimensions}
                        segmentationVisible={segmentationEnabled}
                      />
                    )}
                    
                    {/* Наложение ограничивающего прямоугольника - скрыто, когда включена сегментация */}
                    {!segmentationEnabled && imageAnalytics[selectedImage.name] && imageAnalytics[selectedImage.name].objects && (
                      <Box
                        sx={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          width: '100%',
                          height: '100%',
                          zIndex: 2
                        }}
                      >
                        <BoundingBoxOverlay
                          imageRef={imageRef}
                          objects={imageAnalytics[selectedImage.name].objects}
                          imageDimensions={imageDimensions}
                        />
                      </Box>
                    )}
                  </Box>
                </Box>
              </Box>

              {/* Аналитическая панель */}
              <Box sx={{
                width: '320px',
                padding: 3,
                overflowY: 'auto',
                overflowX: 'hidden',
                backgroundColor: '#F8F9FA',
                borderLeft: '1px solid #E9ECEF',
                scrollbarWidth: 'none',
                '&::-webkit-scrollbar': {
                  display: 'none'
                }
              }}>
                <Box sx={{ mb: 3 }}>
                  <Typography variant="h6" sx={{
                    fontWeight: 'bold',
                    color: '#1A1A2E',
                    mb: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1
                  }}>
                    <Box sx={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      backgroundColor: '#1976D2'
                    }} />
                    Аналитика изображения
                  </Typography>
                  <Typography variant="body2" sx={{ color: '#6C757D' }}>
                    {selectedImage.name}
                  </Typography>
                </Box>

                {/* Файловый блок данных */}
                <Paper sx={{
                  padding: 3,
                  marginBottom: 3,
                  borderRadius: 2,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                  backgroundColor: 'white'
                }}>
                  <Typography variant="subtitle1" sx={{
                    fontWeight: 'medium',
                    color: '#1A1A2E',
                    mb: 2,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1
                  }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M4 6H20M4 12H20M4 18H20" stroke="#6C757D" strokeWidth="2" strokeLinecap="round"/>
                    </svg>
                    Данные файла
                  </Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box>
                      <Typography variant="body2" sx={{ color: '#6C757D', mb: 0.5 }}>
                        Разрешение
                      </Typography>
                      <Typography variant="body1" sx={{ fontWeight: 'medium', color: '#1A1A2E' }}>
                        {imageAnalytics[selectedImage.name].resolution}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="body2" sx={{ color: '#6C757D', mb: 0.5 }}>
                        Дата создания
                      </Typography>
                      <Typography variant="body1" sx={{ fontWeight: 'medium', color: '#1A1A2E' }}>
                        {imageAnalytics[selectedImage.name].creationDate}
                      </Typography>
                    </Box>
                  </Box>
                </Paper>

                {/* Блок найденных объектов */}
                <Paper sx={{
                  padding: 3,
                  borderRadius: 2,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                  backgroundColor: 'white'
                }}>
                  <Typography variant="subtitle1" sx={{
                    fontWeight: 'medium',
                    color: '#1A1A2E',
                    mb: 2,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1
                  }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M9 20L3 17V4L9 7M15 20L21 17V4L15 7M9 7L15 4M9 7L15 10" stroke="#6C757D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    Найденные объекты ({imageAnalytics[selectedImage.name].objects.length})
                  </Typography>
                  <List sx={{ py: 0 }}>
                    {imageAnalytics[selectedImage.name].objects.map((obj) => {
                      const key = `${selectedImage.name}-${obj.id}`;
                      const isExpanded = expandedObjects[key] || false;
                      
                      return (
                        <React.Fragment key={obj.id}>
                          <Paper
                            sx={{
                              mb: 2,
                              borderRadius: 2,
                              overflow: 'hidden',
                              transition: 'all 0.2s ease',
                              border: `1px solid ${getBlobColor(obj.criticality)}20`,
                              '&:hover': {
                                boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                              }
                            }}
                          >
                            <Box
                              sx={{
                                display: 'flex',
                                alignItems: 'center',
                                p: 2,
                                cursor: 'pointer',
                                backgroundColor: isExpanded ? `${getBlobColor(obj.criticality)}10` : 'transparent'
                              }}
                              onClick={() => toggleObjectDetails(selectedImage.name, obj.id)}
                            >
                              <Box sx={{
                                display: 'flex',
                                alignItems: 'center',
                                flex: 1,
                                gap: 2
                              }}>
                                <Box
                                  sx={{
                                    width: 12,
                                    height: 12,
                                    borderRadius: '50%',
                                    backgroundColor: getBlobColor(obj.criticality),
                                    flexShrink: 0
                                  }}
                                />
                                <Box sx={{ flex: 1 }}>
                                  <Typography variant="body1" sx={{
                                    fontWeight: 'medium',
                                    color: '#1A1A2E',
                                    fontSize: '0.9rem'
                                  }}>
                                    {translateClassName(obj.class)}
                                  </Typography>
                                  <Typography variant="caption" sx={{
                                    color: '#6C757D',
                                    display: 'block'
                                  }}>
                                    Уверенность: {(obj.confidence * 100).toFixed(1)}%
                                  </Typography>
                                </Box>
                              </Box>
                              <IconButton
                                size="small"
                                sx={{
                                  color: '#6C757D',
                                  transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                                  transition: 'transform 0.2s ease'
                                }}
                              >
                                <ExpandMore fontSize="small" />
                              </IconButton>
                            </Box>
                            
                            <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                              <Box sx={{
                                p: 2,
                                pt: 0,
                                backgroundColor: '#F8F9FA',
                                borderTop: '1px solid #E9ECEF'
                              }}>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Typography variant="body2" sx={{ color: '#6C757D' }}>
                                      Уверенность
                                    </Typography>
                                    <Typography variant="body2" sx={{
                                      fontWeight: 'medium',
                                      color: '#1A1A2E'
                                    }}>
                                      {(obj.confidence * 100).toFixed(1)}%
                                    </Typography>
                                  </Box>
                                  
                                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Typography variant="body2" sx={{ color: '#6C757D' }}>
                                      Критичность
                                    </Typography>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                      <Box
                                        sx={{
                                          width: 8,
                                          height: 8,
                                          borderRadius: '50%',
                                          backgroundColor: getBlobColor(obj.criticality)
                                        }}
                                      />
                                      <Typography variant="body2" sx={{
                                        fontWeight: 'medium',
                                        color: '#1A1A2E'
                                      }}>
                                        {obj.criticality}/5
                                      </Typography>
                                    </Box>
                                  </Box>
                                  
                                  <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
                                    <Button
                                      size="small"
                                      variant={obj.showBoundingBox ? "contained" : "outlined"}
                                      onClick={() => toggleBoundingBox(selectedImage.name, obj.id)}
                                      sx={{
                                        borderRadius: 1.5,
                                        textTransform: 'none',
                                        fontSize: '0.75rem',
                                        px: 2
                                      }}
                                    >
                                      {obj.showBoundingBox ? 'Скрыть' : 'Показать'} рамку
                                    </Button>
                                    <Button
                                      size="small"
                                      color="error"
                                      variant="outlined"
                                      onClick={() => deleteClassification(selectedImage.name, obj.id)}
                                      sx={{
                                        borderRadius: 1.5,
                                        textTransform: 'none',
                                        fontSize: '0.75rem',
                                        px: 2
                                      }}
                                    >
                                      Удалить
                                    </Button>
                                  </Box>
                                </Box>
                              </Box>
                            </Collapse>
                          </Paper>
                        </React.Fragment>
                      );
                    })}
                  </List>
                </Paper>
              </Box>
            </Box>
          </DialogContent>
        </StyledDialog>
      )}
    </Container>
  </Box>
  );
};

export default AnalyzePage;
