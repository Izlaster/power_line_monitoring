import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, Button, LinearProgress, Paper, Grid, Container, CircularProgress, useTheme, FormControlLabel, Switch } from '@mui/material';
import { FileUploadOutlined, ArrowBack, CheckCircle } from '@mui/icons-material';
// import Instructions from "../components/Instructions";

const MainPage = () => {
    const theme = useTheme();
    const [isDragging, setIsDragging] = useState(false);
    const [uploadedFiles, setUploadedFiles] = useState([]);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [sessionId, setSessionId] = useState(null);
    const [isProcessing, setIsProcessing] = useState(false);
    const [detectionStatus, setDetectionStatus] = useState('pending');
    const [segmentationStatus, setSegmentationStatus] = useState('pending');
    const [segmentationEnabled, setSegmentationEnabled] = useState(true);
    const navigate = useNavigate();

    const removeFile = (index) => {
        const newFiles = [...uploadedFiles];
        newFiles.splice(index, 1);
        setUploadedFiles(newFiles);
    };

    const validExtensions = ['.jpg', '.jpeg', '.png', '.tiff', '.raw', '.zip'];

    const getFileExtension = (filename) => {
        const lastDot = filename.lastIndexOf('.');
        if (lastDot === -1) return '';
        return filename.substring(lastDot).toLowerCase();
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);

        const files = Array.from(e.dataTransfer.files);
        const validFiles = files.filter(file =>
            validExtensions.includes(getFileExtension(file.name))
        );

        setUploadedFiles(prevFiles => [...prevFiles, ...validFiles]);
    };

    const handleFileInput = (e) => {
        const files = Array.from(e.target.files);
        const validFiles = files.filter(file =>
            validExtensions.includes(getFileExtension(file.name))
        );

        setUploadedFiles(prevFiles => [...prevFiles, ...validFiles]);
    };

    const getTotalSize = () => {
        return uploadedFiles.reduce((sum, file) => sum + file.size, 0);
    };

    const formatBytes = (bytes) => {
        if (bytes === 0) return '0 Б';
        const k = 1024;
        const sizes = ['Б', 'КБ', 'МБ', 'ГБ'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    const checkProcessingStatus = async (sessionId) => {
        try {
            const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
            const response = await fetch(`${apiUrl}/analysis/${sessionId}/overall-status`);
            const statusData = await response.json();
            
            setDetectionStatus(statusData.detection_status || 'pending');
            setSegmentationStatus(statusData.segmentation_status || 'pending');
            
            const shouldNavigate = !segmentationEnabled
                ? statusData.detection_status === 'completed'
                : statusData.status === 'completed';
            
            if (shouldNavigate) {
                setIsProcessing(false);
                navigate(`/analyze?sessionId=${sessionId}&segmentation=${segmentationEnabled ? 'enabled' : 'disabled'}`);
            } else {
                setTimeout(() => checkProcessingStatus(sessionId), 2000);
            }
        } catch (error) {
            console.error('Error checking processing status:', error);
            setTimeout(() => checkProcessingStatus(sessionId), 2000);
        }
    };

    const handleUpload = async () => {
        if (uploadedFiles.length === 0) return;

        setIsUploading(true);
        setUploadProgress(0);

        const formData = new FormData();
        uploadedFiles.forEach(file => formData.append('files', file));
        formData.append('segmentation', segmentationEnabled ? 'enabled' : 'disabled');

        try {
            const xhr = new XMLHttpRequest();
            
            xhr.upload.addEventListener('progress', (event) => {
                if (event.lengthComputable) {
                    const percentCompleted = Math.round((event.loaded * 100) / event.total);
                    setUploadProgress(percentCompleted);
                }
            });
            
            xhr.addEventListener('load', () => {
                if (xhr.status === 200) {
                    const data = JSON.parse(xhr.responseText);
                    setSessionId(data.sessionId);
                    setIsUploading(false);
                    setIsProcessing(true);
                    checkProcessingStatus(data.sessionId);
                } else {
                    const errorData = JSON.parse(xhr.responseText);
                    throw new Error(errorData.error || 'Ошибка загрузки');
                }
                setIsUploading(false);
            });
            
            xhr.addEventListener('error', () => {
                console.error('Ошибка сети при загрузке файлов');
                alert('Ошибка сети при загрузке файлов. Проверьте подключение к серверу.');
                setIsUploading(false);
            });
            
            xhr.open('POST', `${process.env.REACT_APP_API_URL || 'http://localhost:5000'}/upload`);
            xhr.send(formData);
        } catch (error) {
            console.error('Ошибка:', error);
            alert(error.message);
            setIsUploading(false);
        }
    };

    return (
        <Box sx={{ backgroundColor: '#FFFFFF', minHeight: '100vh', width: '100%', margin: 0, padding: 0, overflow: 'hidden' }}>
            <Box sx={{
                position: 'relative'
            }}>
                <Container maxWidth="md" sx={{ position: 'relative', zIndex: 1, px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 3 }, mx: 'auto' }}>
                    <Box textAlign="center">
                    <Typography variant="h4" gutterBottom fontWeight="bold">
                        ИИ диагностика критических узлов ЛЭП
                    </Typography>
                    <Typography variant="body1" color="textSecondary" gutterBottom>
                        Загрузите фотографии с дрона — ИИ определит повреждения автоматически
                    </Typography>

                    <Paper
                        sx={{
                            p: 4,
                            border: '3px dashed #ccc',
                            borderRadius: 2,
                            backgroundColor: isDragging ? '#e6f2ff' : '#f9f9f9',
                            transition: 'all 0.3s ease'
                        }}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                    >
                        <FileUploadOutlined sx={{ fontSize: 60, color: '#2841A1', mb: 2 }} />
                        <Typography variant="h6" gutterBottom sx={{ color: '#252B42', fontSize: '16px' }}>
                            Перетащите файлы сюда
                        </Typography>
                        <Typography variant="body2" color="#808080" gutterBottom sx={{ fontSize: '14px' }}>
                            или
                        </Typography>
                        <input
                            type="file"
                            multiple
                            accept=".jpg,.jpeg,.png,.tiff,.raw,.zip"
                            style={{ display: 'none' }}
                            onChange={handleFileInput}
                            id="file-input"
                        />
                        <label htmlFor="file-input">
                            <Button
                                variant="contained"
                                component="span"
                                sx={{
                                    mt: 1,
                                    backgroundColor: '#252B42',
                                    borderRadius: '8px',
                                    textTransform: 'none',
                                    fontSize: '14px',
                                    padding: '12px 25px'
                                }}
                            >
                                Выбрать файлы
                            </Button>
                        </label>

                        <Typography variant="body2" color="#808080" sx={{ mt: 2, fontSize: '14px' }}>
                            Поддерживаемые форматы: JPG, JPEG, PNG, TIFF, RAW, ZIP
                        </Typography>
                        <Typography variant="body2" color="#808080" sx={{ mt: 1, fontSize: '14px' }}>
                            Максимальный размер: 10 ГБ
                        </Typography>
                    </Paper>

                    {/* Переключатель сегментации */}
                    <Box sx={{ 
                    mt: 3, 
                    p: 2, 
                    backgroundColor: '#f9f9f9', 
                    borderRadius: 2, 
                    minHeight: '100px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center'
                    }}>
                    {/* Переключатель теперь СВЕРХУ */}
                    <Switch
                        checked={segmentationEnabled}
                        onChange={(e) => setSegmentationEnabled(e.target.checked)}
                        color="primary"
                        sx={{
                        mb: 1, // Отступ снизу для разделения от текста
                        '& .MuiSwitch-switchBase.Mui-checked': {
                            color: '#f44336',
                        },
                        '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': {
                            backgroundColor: '#f44336',
                        },
                        }}
                    />
                    
                    {/* Текст теперь ПОД переключателем */}
                    <Box sx={{ textAlign: 'center' }}>
                        <Typography variant="body1" sx={{ fontWeight: 'medium', mb: 0.5 }}>
                        Сегментация изображений
                        </Typography>
                        <Typography variant="caption" color="textSecondary">
                        {segmentationEnabled
                            ? 'Включена: будут созданы маски сегментации для детального анализа'
                            : 'Отключена: только детекция объектов без сегментации'}
                        </Typography>
                    </Box>
                    </Box>

                    {uploadedFiles.length > 0 && (
                        <Box sx={{ mt: 3 }}>
                            <Typography variant="subtitle1" gutterBottom>
                                Загруженные файлы ({uploadedFiles.length})
                            </Typography>
                            <ul style={{ listStyle: 'none', padding: 0 }}>
                                {uploadedFiles.map((file, index) => (
                                    <li key={index} style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        padding: '8px 0',
                                        borderBottom: '1px solid #eee'
                                    }}>
                                        <Typography variant="body2" sx={{ flexGrow: 1 }}>{file.name} ({formatBytes(file.size)})</Typography>
                                        <Button
                                            onClick={() => removeFile(index)}
                                            sx={{ minWidth: 'auto', color: '#808080' }}
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <line x1="18" y1="6" x2="6" y2="18"></line>
                                                <line x1="6" y1="6" x2="18" y2="18"></line>
                                            </svg>
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                            <Typography variant="body2" color="textSecondary">
                                Общий размер: {formatBytes(getTotalSize())} / 10 ГБ
                            </Typography>
                        </Box>
                    )}

                    {isUploading && (
                        <Box sx={{ mt: 3 }}>
                            <Typography variant="body1">Загрузка...</Typography>
                            <LinearProgress variant="determinate" value={uploadProgress} sx={{ mt: 1 }} />
                            <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
                                {uploadProgress}% загружено
                            </Typography>
                        </Box>
                    )}

                    {/* Статус обработки */}
                    {isProcessing && (
                        <Box sx={{ mt: 3, p: 3, border: '1px solid #e0e0e0', borderRadius: 2 }}>
                            <Typography variant="h6" gutterBottom>
                                Выполняется анализ изображений...
                            </Typography>
                            
                            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                                <CircularProgress size={20} sx={{ mr: 1 }} />
                                <Typography variant="body2">
                                    Детекция: {detectionStatus === 'completed' ? 'Завершена' : detectionStatus === 'processing' ? 'В процессе...' : 'Ожидание'}
                                </Typography>
                                {detectionStatus === 'completed' && <CheckCircle sx={{ ml: 1, color: '#4caf50', fontSize: 20 }} />}
                            </Box>
                            
                            {segmentationEnabled && (
                                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                                    <CircularProgress size={20} sx={{ mr: 1 }} />
                                    <Typography variant="body2">
                                        Сегментация: {segmentationStatus === 'completed' ? 'Завершена' : segmentationStatus === 'processing' ? 'В процессе...' : 'Ожидание'}
                                    </Typography>
                                    {segmentationStatus === 'completed' && <CheckCircle sx={{ ml: 1, color: '#4caf50', fontSize: 20 }} />}
                                </Box>
                            )}
                            
                            <Typography variant="body2" color="textSecondary">
                                Пожалуйста, подождите завершения всех процессов. Вы будете автоматически перенаправлены на страницу анализа.
                            </Typography>
                        </Box>
                    )}

                    <Button
                        variant="contained"
                        color="primary"
                        onClick={handleUpload}
                        disabled={uploadedFiles.length === 0 || isUploading || isProcessing}
                        fullWidth
                        sx={{
                            mt: 3,
                            backgroundColor: '#252B42',
                            borderRadius: '8px',
                            textTransform: 'none',
                            fontSize: '14px',
                            padding: '12px 25px'
                        }}
                    >
                        {isUploading ? 'Загрузка...' : isProcessing ? 'Анализ...' : 'Начать анализ'}
                    </Button>
                </Box>
                {/* <Instructions/> */}
                </Container>
            </Box>
        </Box>
    );
};

export default MainPage;