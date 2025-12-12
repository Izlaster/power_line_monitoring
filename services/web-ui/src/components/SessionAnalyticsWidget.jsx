import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  IconButton,
  Collapse,
  Divider,
  TextField,
  Button,
  Chip,
  InputAdornment,
  Switch,
  FormControlLabel
} from '@mui/material';
import {
  ExpandMore,
  ExpandLess,
  Edit as EditIcon,
  AccountCircleOutlined,
  HelpOutlineOutlined,
  BorderAllOutlined,
  LibraryBooksOutlined,
  Bolt as BoltIcon
} from '@mui/icons-material';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid, LabelList } from 'recharts';
import { translateClassName } from '../utils/classNames';

const SessionAnalyticsWidget = ({ files, imageAnalytics, analysisStatus, startTime, endTime, sessionId, segmentationEnabled, onSegmentationToggle, detectionStatus, segmentationStatus, segmentationToggleVisible = true }) => {
  const [expandedBlocks, setExpandedBlocks] = useState({
    sessionInfo: true,
    criticality: true,
    objectTypes: true,
    detectionConfidence: true
  });

  const [sessionName, setSessionName] = useState('Сессия анализа');
  const [isEditingName, setIsEditingName] = useState(false);
  const [uploadTime, setUploadTime] = useState(null);

  useEffect(() => {
    const fetchUploadTime = async () => {
      if (sessionId) {
        try {
          const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
          const response = await fetch(`${apiUrl}/sessions/${sessionId}/files/metadata.json`);
          if (response.ok) {
            const metadata = await response.json();
            setUploadTime(metadata.upload_time || null);
          } else {
            setUploadTime(new Date().toISOString());
          }
        } catch (error) {
          console.error('Error fetching upload time:', error);
          setUploadTime(new Date().toISOString());
        }
      }
    };

    fetchUploadTime();
  }, [sessionId]);

  const toggleBlock = (blockName) => {
    setExpandedBlocks(prev => ({
      ...prev,
      [blockName]: !prev[blockName]
    }));
  };

  const calculateSessionStats = () => {
    if (!imageAnalytics) return {
      totalImages: 0,
      totalObjects: 0,
      totalDefects: 0,
      totalFileSize: 0
    };

    const totalImages = files.length;
    let totalObjects = 0;
    let totalDefects = 0;
    let totalFileSize = 0;

    Object.values(imageAnalytics).forEach(imageData => {
      if (imageData && imageData.objects) {
        totalObjects += imageData.objects.length;
        
        imageData.objects.forEach(obj => {
          if (obj.criticality >= 4) {
            totalDefects++;
          }
        });
      }
    });

    files.forEach(file => {
      totalFileSize += file.size || 0;
    });

    return {
      totalImages,
      totalObjects,
      totalDefects,
      totalFileSize
    };
  };

  const getCriticalityDistribution = () => {
    if (!imageAnalytics) return [];

    const criticalityCount = {
      'Низкая': 0,
      'Средняя': 0,
      'Высокая': 0
    };

    Object.values(imageAnalytics).forEach(imageData => {
      if (imageData && imageData.objects) {
        imageData.objects.forEach(obj => {
          if (obj.criticality >= 1 && obj.criticality <= 2) {
            criticalityCount['Низкая']++;
          } else if (obj.criticality >= 3 && obj.criticality <= 4) {
            criticalityCount['Средняя']++;
          } else if (obj.criticality >= 5) {
            criticalityCount['Высокая']++;
          }
        });
      }
    });

    return [
      { name: 'Низкая', value: criticalityCount['Низкая'], color: '#4caf50' },
      { name: 'Средняя', value: criticalityCount['Средняя'], color: '#ff9800' },
      { name: 'Высокая', value: criticalityCount['Высокая'], color: '#f44336' }
    ];
  };
  
  const getObjectTypesDistribution = () => {
    if (!imageAnalytics) return [];
    
    const typeCount = {};
    
    Object.values(imageAnalytics).forEach(imageData => {
      if (imageData && imageData.objects) {
        imageData.objects.forEach(obj => {
          const className = translateClassName(obj.class) || 'Неизвестный класс';
          
          if (typeCount[className]) {
            typeCount[className]++;
          } else {
            typeCount[className] = 1;
          }
        });
      }
    });
    
    return Object.entries(typeCount).map(([className, count]) => ({
      name: className,
      count: count
    }));
  };

  const getConfidenceDistribution = () => {
    if (!imageAnalytics) return { high: 0, medium: 0, low: 0 };
    
    let high = 0;
    let medium = 0;
    let low = 0;
    
    Object.values(imageAnalytics).forEach(imageData => {
      if (imageData && imageData.objects) {
        imageData.objects.forEach(obj => {
          if (obj.confidence > 0.7) {
            high++;
          } else if (obj.confidence > 0.5) {
            medium++;
          } else {
            low++;
          }
        });
      }
    });
    
    return { high, medium, low };
  };

  const { totalImages, totalObjects, totalDefects, totalFileSize } = calculateSessionStats();
  const criticalityData = getCriticalityDistribution();
  const objectTypesData = getObjectTypesDistribution();
  const confidenceData = getConfidenceDistribution();

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 Б';
    const k = 1024;
    const sizes = ['Б', 'КБ', 'МБ', 'ГБ'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDuration = (start, end) => {
    if (!start || !end) return '00:00:00';
    
    const duration = new Date(end - start);
    const hours = duration.getUTCHours();
    const minutes = duration.getUTCMinutes();
    const seconds = duration.getUTCSeconds();
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    } else {
      return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }
  };

  const formatDate = (date) => {
    if (!date) return 'Неизвестно';
    return new Date(date).toLocaleString('ru-RU');
  };

  return (
    <Box sx={{
      width: '350px',
      height: '100%',
      ml: 2,
      display: 'flex',
      flexDirection: 'column',
      minHeight: 0
    }}>
      <Box sx={{
        flex: 1,
        overflowY: 'auto',
        pr: 0.5,
        scrollbarWidth: 'thin',
        '&::-webkit-scrollbar': {
          width: '6px',
          display: 'block'
        },
        '&::-webkit-scrollbar-track': {
          background: '#f1f1f1',
          borderRadius: '3px'
        },
        '&::-webkit-scrollbar-thumb': {
          background: '#c1c1c1',
          borderRadius: '3px',
          '&:hover': {
            background: '#a8a8a8'
          }
        }
      }}>
        <Paper
          sx={{
            mb: 1,
            borderRadius: '12px',
            overflow: 'hidden',
            backgroundColor: 'white'
          }}
        >
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            p: 2,
            backgroundColor: '#f8f9fa',
            cursor: 'pointer',
            borderRadius: 1,
            transition: 'all 0.2s ease',
            '&:hover': {
              backgroundColor: '#e9ecef'
            }
          }}
          onClick={() => toggleBlock('sessionInfo')}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box sx={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              backgroundColor: '#1976D2'
            }} />
            <Typography variant="h6" sx={{
              fontSize: '0.95rem',
              fontWeight: '600',
              color: '#1A1A2E',
              letterSpacing: '0.01em'
            }}>
              О сессии
            </Typography>
          </Box>
          <IconButton size="small">
            {expandedBlocks.sessionInfo ? <ExpandLess /> : <ExpandMore />}
          </IconButton>
        </Box>
        
        <Collapse in={expandedBlocks.sessionInfo}>
          <Box p={2}>
            {/* Редактируемое поле имени сеанса */}
            <Box sx={{ mb: 1.5 }}>
              <Box sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                mb: 1,
                pb: 1,
                borderBottom: '1px solid #e9ecef'
              }}>
                <Typography variant="subtitle2" sx={{
                  fontSize: '0.9rem',
                  fontWeight: '600',
                  color: '#1A1A2E',
                  letterSpacing: '0.01em'
                }}>
                  Название сессии
                </Typography>
                <IconButton
                  size="small"
                  onClick={() => setIsEditingName(!isEditingName)}
                  sx={{
                    color: '#6C757D',
                    '&:hover': {
                      backgroundColor: 'rgba(25, 118, 210, 0.04)'
                    }
                  }}
                >
                  <EditIcon fontSize="small" />
                </IconButton>
              </Box>
            
            {isEditingName ? (
              <TextField
                fullWidth
                value={sessionName}
                onChange={(e) => setSessionName(e.target.value)}
                onBlur={() => setIsEditingName(false)}
                size="small"
                autoFocus
                sx={{
                  fontSize: '0.9rem',
                  '& .MuiInput-input': {
                    fontSize: '0.9rem'
                  }
                }}
              />
            ) : (
              <Typography
                variant="body1"
                sx={{
                  fontSize: '0.95rem',
                  color: '#495057',
                  pl: 1,
                  py: 0.5,
                  backgroundColor: '#f8f9fa',
                  borderRadius: 1
                }}
              >
                {sessionName}
              </Typography>
            )}
          </Box>
            
            <Divider sx={{ my: 1 }} />
            
            <List dense>
              {/* Переключатель сегментации - отображается только в том случае, если переключатель виден */}
              {segmentationToggleVisible && (
                <ListItem sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <ListItemIcon sx={{ minWidth: '30px', marginRight: 1 }}>
                    <Box
                      sx={{
                        width: 16,
                        height: 16,
                        borderRadius: '50%',
                        backgroundColor: segmentationEnabled ? '#f44336' : '#ccc',
                      }}
                    />
                  </ListItemIcon>
                  <ListItemText primary="Сегментация" sx={{ flex: '0 0 auto' }} />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={segmentationEnabled || false}
                        onChange={onSegmentationToggle}
                        color="primary"
                        sx={{
                          '& .MuiSwitch-switchBase.Mui-checked': {
                            color: '#f44336',
                          },
                          '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': {
                            backgroundColor: '#f44336',
                          },
                        }}
                      />
                    }
                    label={segmentationEnabled ? "Вкл" : "Выкл"}
                    sx={{ mr: 0, flex: '0 0 auto' }}
                  />
                </ListItem>
              )}
              
              <Divider variant="fullWidth" component="li" />
              
              {/* Дата загрузки */}
              <ListItem>
                <ListItemIcon sx={{ minWidth: '30px', marginRight: 1 }}>
                  <AccountCircleOutlined fontSize="small" />
                </ListItemIcon>
                <ListItemText
                  primary="Дата загрузки"
                  secondary={formatDate(uploadTime)}
                />
              </ListItem>
              
              <Divider variant="fullWidth" component="li" />
              
              {/* Размер файла */}
              <ListItem>
                <ListItemIcon sx={{ minWidth: '30px', marginRight: 1 }}>
                  <HelpOutlineOutlined fontSize="small" />
                </ListItemIcon>
                <ListItemText
                  primary="Размер файлов"
                  secondary={formatBytes(totalFileSize)}
                />
              </ListItem>
              
              <Divider variant="fullWidth" component="li" />
              
              {/* Количество изображений */}
              <ListItem>
                <ListItemIcon sx={{ minWidth: '30px', marginRight: 1 }}>
                  <BorderAllOutlined fontSize="small" />
                </ListItemIcon>
                <ListItemText
                  primary="Всего изображений"
                  secondary={totalImages}
                />
              </ListItem>
              
              <Divider variant="fullWidth" component="li" />
              
              {/* Найденные объекты */}
              <ListItem>
                <ListItemIcon sx={{ minWidth: '30px', marginRight: 1 }}>
                  <BorderAllOutlined fontSize="small" />
                </ListItemIcon>
                <ListItemText
                  primary="Найдено объектов"
                  secondary={totalObjects}
                />
              </ListItem>
              
              <Divider variant="fullWidth" component="li" />
              
              {/* Обнаруженные дефекты */}
              <ListItem>
                <ListItemIcon sx={{ minWidth: '30px', marginRight: 1 }}>
                  <BorderAllOutlined fontSize="small" />
                </ListItemIcon>
                <ListItemText
                  primary="Выявлено дефектов"
                  secondary={totalDefects}
                />
              </ListItem>
              
              <Divider variant="fullWidth" component="li" />
              
              {/* Время обработки */}
              <ListItem>
                <ListItemIcon sx={{ minWidth: '30px', marginRight: 1 }}>
                  <LibraryBooksOutlined fontSize="small" />
                </ListItemIcon>
                <ListItemText
                  primary="Время обработки"
                  secondary={formatDuration(startTime, endTime)}
                />
              </ListItem>
              
              <Divider variant="fullWidth" component="li" />
              
              {/* Статус обнаружения */}
              <ListItem>
                <ListItemIcon sx={{ minWidth: '30px', marginRight: 1 }}>
                  <Box
                    sx={{
                      width: 16,
                      height: 16,
                      borderRadius: '50%',
                      backgroundColor: detectionStatus === 'completed' ? '#4caf50' : detectionStatus === 'processing' ? '#ff9800' : '#ccc',
                    }}
                  />
                </ListItemIcon>
                <ListItemText
                  primary="Детекция"
                  secondary={detectionStatus === 'completed' ? 'Завершена' : detectionStatus === 'processing' ? 'В процессе...' : 'Ожидание'}
                />
              </ListItem>
              
              <Divider variant="fullWidth" component="li" />
              
              {/* Статус сегментации - отображается только в том случае, если сегментация была включена. */}
              {segmentationEnabled && (
                <ListItem>
                  <ListItemIcon sx={{ minWidth: '30px', marginRight: 1 }}>
                    <Box
                      sx={{
                        width: 16,
                        height: 16,
                        borderRadius: '50%',
                        backgroundColor: segmentationStatus === 'completed' ? '#4caf50' : segmentationStatus === 'processing' ? '#ff9800' : '#ccc',
                      }}
                    />
                  </ListItemIcon>
                  <ListItemText
                    primary="Сегментация"
                    secondary={segmentationStatus === 'completed' ? 'Завершена' : segmentationStatus === 'processing' ? 'В процессе...' : 'Ожидание'}
                  />
                </ListItem>
              )}
            </List>
          </Box>
        </Collapse>
      </Paper>

      {/* Блок объектов критичности */}
      <Paper 
        sx={{ 
          mb: 2, 
          borderRadius: '16px',
          overflow: 'hidden',
          backgroundColor: 'white'
        }}
      >
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            p: 2,
            backgroundColor: '#f5f5f5',
            cursor: 'pointer'
          }}
          onClick={() => toggleBlock('criticality')}
        >
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Box
              sx={{
                width: 24,
                height: 24,
                borderRadius: '4px',
                backgroundColor: '#ED676A',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                mr: 1
              }}
            >
              <BoltIcon fontSize="small" sx={{ color: 'white' }} />
            </Box>
            <Typography variant="h6">Критичность объектов</Typography>
          </Box>
          <IconButton size="small">
            {expandedBlocks.criticality ? <ExpandLess /> : <ExpandMore />}
          </IconButton>
        </Box>
        
        <Collapse in={expandedBlocks.criticality}>
          <Box p={2}>
            <List dense>
              {/* Низкая критичность */}
              <ListItem>
                <ListItemIcon sx={{ minWidth: '30px', marginRight: 1 }}>
                  <Box
                    sx={{
                      width: 16,
                      height: 16,
                      borderRadius: '50%',
                      backgroundColor: '#4caf50',
                    }}
                  />
                </ListItemIcon>
                <ListItemText 
                  primary={`Низкая: ${criticalityData[0]?.value || 0} объектов`} 
                />
              </ListItem>
              
              <Divider variant="fullWidth" component="li" />
              
              {/* Средняя критичность */}
              <ListItem>
                <ListItemIcon sx={{ minWidth: '30px', marginRight: 1 }}>
                  <Box
                    sx={{
                      width: 16,
                      height: 16,
                      borderRadius: '50%',
                      backgroundColor: '#ff9800',
                    }}
                  />
                </ListItemIcon>
                <ListItemText 
                  primary={`Средняя: ${criticalityData[1]?.value || 0} объектов`} 
                />
              </ListItem>
              
              <Divider variant="fullWidth" component="li" />
              
              {/* Высокая критичность */}
              <ListItem>
                <ListItemIcon sx={{ minWidth: '30px', marginRight: 1 }}>
                  <Box
                    sx={{
                      width: 16,
                      height: 16,
                      borderRadius: '50%',
                      backgroundColor: '#f44336',
                    }}
                  />
                </ListItemIcon>
                <ListItemText 
                  primary={`Высокая: ${criticalityData[2]?.value || 0} объектов`} 
                />
              </ListItem>

              <Divider variant="fullWidth" component="li" />
            </List>
            
            {/* Общее количество объектов и круговая диаграмма */}
            <Box sx={{ mt: 2 }}>
              <Typography variant="body2" sx={{ mb: 1 }}>
                Всего объектов: {totalObjects}
              </Typography>
              <Box sx={{ height: 200 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={criticalityData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {criticalityData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => [value, 'Количество']} />
                  </PieChart>
                </ResponsiveContainer>
              </Box>
            </Box>
          </Box>
        </Collapse>
      </Paper>
      
      {/* Блок типов объектов */}
      <Paper
        sx={{
          mb: 2,
          borderRadius: '16px',
          overflow: 'hidden',
          backgroundColor: 'white'
        }}
      >
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            p: 2,
            backgroundColor: '#f5f5f5',
            cursor: 'pointer'
          }}
          onClick={() => toggleBlock('objectTypes')}
        >
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Box
              sx={{
                width: 24,
                height: 24,
                borderRadius: '4px',
                backgroundColor: '#3E88F7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                mr: 1
              }}
            >
              <BoltIcon fontSize="small" sx={{ color: 'white' }} />
            </Box>
            <Typography variant="h6">Типы объектов</Typography>
          </Box>
          <IconButton size="small">
            {expandedBlocks.objectTypes ? <ExpandLess /> : <ExpandMore />}
          </IconButton>
        </Box>
        
        <Collapse in={expandedBlocks.objectTypes}>
          <Box p={2}>
            <Box sx={{ height: 200 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={objectTypesData}
                  margin={{ top: 5, right: 30, left: 80, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis type="category" dataKey="name" />
                  <Tooltip formatter={(value) => [value, 'Количество']} />
                  <Bar dataKey="count" fill="#3E88F7" >
                    <LabelList dataKey="count" position="right" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Box>
            
            <Typography variant="body2" sx={{ mt: 2 }}>
              Всего объектов: {totalObjects}
            </Typography>
          </Box>
        </Collapse>
      </Paper>
      
      {/* Доверительный блок обнаружения */}
      <Paper
        sx={{
          mb: 2,
          borderRadius: '16px',
          overflow: 'hidden',
          backgroundColor: 'white'
        }}
      >
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            p: 2,
            backgroundColor: '#f5f5f5',
            cursor: 'pointer'
          }}
          onClick={() => toggleBlock('detectionConfidence')}
        >
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Box
              sx={{
                width: 24,
                height: 24,
                borderRadius: '4px',
                backgroundColor: '#51AB7C',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                mr: 1
              }}
            >
              <BoltIcon fontSize="small" sx={{ color: 'white' }} />
            </Box>
            <Typography variant="h6">Уверенность детекции</Typography>
          </Box>
          <IconButton size="small">
            {expandedBlocks.detectionConfidence ? <ExpandLess /> : <ExpandMore />}
          </IconButton>
        </Box>
        
        <Collapse in={expandedBlocks.detectionConfidence}>
          <Box p={2}>
            <List dense>
              {/* Высокая степень доверия */}
              <ListItem>
                <ListItemIcon sx={{ minWidth: '30px', marginRight: 1 }}>
                  <Box
                    sx={{
                      width: 16,
                      height: 16,
                      borderRadius: '50%',
                      backgroundColor: '#4caf50',
                    }}
                  />
                </ListItemIcon>
                <ListItemText
                  primary={`Высокая (> 70%): ${confidenceData.high} объектов`}
                />
              </ListItem>
              
              <Divider variant="fullWidth" component="li" />
              
              {/* Средняя степень уверенности */}
              <ListItem>
                <ListItemIcon sx={{ minWidth: '30px', marginRight: 1 }}>
                  <Box
                    sx={{
                      width: 16,
                      height: 16,
                      borderRadius: '50%',
                      backgroundColor: '#ff9800',
                    }}
                  />
                </ListItemIcon>
                <ListItemText
                  primary={`Средняя (≤ 70%): ${confidenceData.medium} объектов`}
                />
              </ListItem>
              
              <Divider variant="fullWidth" component="li" />
              
              {/* Низкий уровень доверия */}
              <ListItem>
                <ListItemIcon sx={{ minWidth: '30px', marginRight: 1 }}>
                  <Box
                    sx={{
                      width: 16,
                      height: 16,
                      borderRadius: '50%',
                      backgroundColor: '#f44336',
                    }}
                  />
                </ListItemIcon>
                <ListItemText
                  primary={`Низкая (< 50%): ${confidenceData.low} объектов`}
                />
              </ListItem>
            </List>
          </Box>
        </Collapse>
      </Paper>
      
     </Box>
    </Box>
  );
};

export default SessionAnalyticsWidget;