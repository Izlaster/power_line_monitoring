const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const unzipper = require('unzipper');
const cors = require('cors');
const AIServiceClient = require('./ai_service_client');

const app = express();
const port = 5000;

const aiServiceClient = new AIServiceClient();

app.use(cors({
    origin: ['http://localhost:3000', 'http://localhost'], // ваш фронтенд
    methods: ['GET', 'POST'],
    credentials: true
}));

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const safeName = Date.now() + '-' + Math.random().toString(36).substr(2, 9) + ext;
        cb(null, safeName);
    }
});
const upload = multer({ storage });

const sessionsDir = process.env.NODE_ENV === 'production' ? '/app/sessions' : path.join(__dirname, 'sessions');
const uploadsDir = process.env.NODE_ENV === 'production' ? '/app/uploads' : path.join(__dirname, 'uploads');
if (!fs.existsSync(sessionsDir)) fs.mkdirSync(sessionsDir);
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);

const getFreeSessionId = () => {
    let id = 0;
    while (fs.existsSync(path.join(sessionsDir, String(id)))) id++;
    return id;
};

app.post('/upload', upload.array('files'), async (req, res) => {
    const sessionId = getFreeSessionId();
    const sessionDir = path.join(sessionsDir, String(sessionId));
    fs.mkdirSync(sessionDir);
    fs.openSync(`${sessionDir}/results.json`, 'w');
    
    console.log('Request body:', req.body);
    const segmentationEnabled = req.body.segmentation === 'enabled';
    console.log('Segmentation enabled:', segmentationEnabled);

    const filenameMapping = {};
    const originalToServerNames = new Map();

    const totalSize = req.files.reduce((sum, file) => sum + file.size, 0);
    const MAX_SIZE = 10 * 1024 * 1024 * 1024; // 10 GB

    if (totalSize > MAX_SIZE) {
        req.files.forEach(file => fs.unlinkSync(file.path));
        return res.status(400).json({ error: 'Общий размер файлов не может превышать 10 ГБ' });
    }

    const promises = req.files.map(async (file) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const validExtensions = ['.jpg', '.jpeg', '.png', '.tiff', '.raw', '.zip'];

        if (!validExtensions.includes(ext)) {
            fs.unlinkSync(file.path);
            return;
        }

        if (ext === '.zip') {
            try {
                if (!fs.existsSync(file.path)) {
                    throw new Error(`Файл не найден: ${file.path}`);
                }

                const unzipStream = fs.createReadStream(file.path).pipe(unzipper.Extract({ path: sessionDir }));
                await new Promise((resolve, reject) => {
                    unzipStream.on('finish', resolve);
                    unzipStream.on('error', reject);
                });
                fs.unlinkSync(file.path);
            } catch (e) {
                console.error('Ошибка распаковки ZIP:', e);
                fs.unlinkSync(file.path);
                throw new Error('Невозможно распаковать архив');
            }
        } else {
            const tempName = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}-${file.originalname}`;
            const tempPath = path.join(sessionDir, tempName);
            fs.copyFileSync(file.path, tempPath);
            fs.unlinkSync(file.path);
            
            originalToServerNames.set(tempName, file.originalname);
        }
    });

    await Promise.all(promises);

    const files = fs.readdirSync(sessionDir);
    let serverFileIndex = 0;
    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const ext = path.extname(file).toLowerCase();
        if (['.jpg', '.jpeg', '.png', '.tiff', '.raw'].includes(ext)) {
            const newFileName = `${serverFileIndex}${ext}`;
            const oldPath = path.join(sessionDir, file);
            const newPath = path.join(sessionDir, newFileName);
            
            fs.renameSync(oldPath, newPath);
            
            const originalName = originalToServerNames.get(file) || newFileName;
            filenameMapping[originalName] = newFileName;
            
            serverFileIndex++;
        } else {
            fs.unlinkSync(path.join(sessionDir, file));
        }
    }

    const metadataPath = path.join(sessionDir, 'metadata.json');
    const metadata = {
        filename_mapping: filenameMapping,
        upload_time: new Date().toISOString()
    };
    fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));

    const validFiles = fs.readdirSync(sessionDir)
        .filter(file => {
            const ext = path.extname(file).toLowerCase();
            return ['.jpg', '.jpeg', '.png', '.tiff', '.raw'].includes(ext);
        })
        .map(file => ({
            name: file,
            size: fs.statSync(path.join(sessionDir, file)).size
        }));

    setTimeout(() => {
        console.log(`About to start AI analysis for session ${sessionId} with segmentation ${segmentationEnabled ? 'enabled' : 'disabled'}`);
        aiServiceClient.analyzeSession(sessionId, segmentationEnabled)
        .then(data => {
            console.log(`AI analysis started for session ${sessionId} with segmentation ${segmentationEnabled ? 'enabled' : 'disabled'}:`, data);
        })
        .catch(error => {
            console.error(`Error triggering AI analysis: ${error}`);
        });
    }, 100);

    res.json({ sessionId, totalFiles: validFiles.length });
});

app.get('/sessions/:sessionId/files', (req, res) => {
    const sessionId = req.params.sessionId;
    const sessionDir = path.join(sessionsDir, sessionId);

    if (!fs.existsSync(sessionDir)) {
        return res.status(404).json({ error: 'Сессия не найдена' });
    }

    const files = fs.readdirSync(sessionDir)
        .filter(file => {
            const ext = path.extname(file).toLowerCase();
            return ['.jpg', '.jpeg', '.png', '.tiff', '.raw'].includes(ext);
        })
        .map(file => ({
            name: file,
            size: fs.statSync(path.join(sessionDir, file)).size
        }));

    res.json(files);
});

app.get('/sessions/:sessionId/files/:filename', (req, res) => {
    const sessionId = req.params.sessionId;
    const filename = req.params.filename;
    const filePath = path.join(sessionsDir, sessionId, filename);

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'Файл не найден' });
    }

    res.sendFile(filePath);
});

app.get('/sessions/:sessionId/masks/:filename', (req, res) => {
    const sessionId = req.params.sessionId;
    const filename = req.params.filename;
    const maskPath = path.join(sessionsDir, sessionId, 'masks', filename);

    if (!fs.existsSync(maskPath)) {
        return res.status(404).json({ error: 'Маска не найдена' });
    }

    res.sendFile(maskPath);
});

app.get('/analysis/:sessionId/segmentation-status', async (req, res) => {
    const sessionId = req.params.sessionId;
    
    try {
        const statusData = await aiServiceClient.getSegmentationStatus(sessionId);
        res.json(statusData);
    } catch (error) {
        console.error(`Error getting segmentation status from AI service: ${error}`);
        const sessionDir = path.join(sessionsDir, sessionId);
        const masksDir = path.join(sessionDir, 'masks');
        if (fs.existsSync(masksDir)) {
            res.json({ status: 'completed' });
        } else {
            res.json({ status: 'pending' });
        }
    }
});

app.get('/analysis/:sessionId/results', async (req, res) => {
    const sessionId = req.params.sessionId;
    const sessionDir = path.join(sessionsDir, sessionId);
    const resultsPath = path.join(sessionDir, 'results.json');

    if (fs.existsSync(resultsPath)) {
        const readFile = fs.readFileSync(resultsPath, "utf8");
        if (readFile.length > 2) {
            const results = JSON.parse(fs.readFileSync(resultsPath, 'utf8'));
            return res.json(results);
        }
    }

    try {
        const results = await aiServiceClient.getResults(sessionId);
        return res.json(results);
    } catch (error) {
        console.error(`Error getting results from AI service: ${error}`);
        return res.status(404).json({ error: 'Результаты анализа не найдены' });
    }
});

app.get('/analysis/:sessionId/status', async (req, res) => {
    const sessionId = req.params.sessionId;
    const sessionDir = path.join(sessionsDir, sessionId);
    const resultsPath = path.join(sessionDir, 'results.json');

    if (fs.existsSync(resultsPath)) {
        return res.json({ status: 'completed' });
    }

    try {
        const statusData = await aiServiceClient.getStatus(sessionId);
        res.json(statusData);
    } catch (error) {
        console.error(`Error getting status from AI service: ${error}`);
        res.json({ status: 'processing' });
    }
});

app.get('/analysis/:sessionId/overall-status', async (req, res) => {
    const sessionId = req.params.sessionId;
    
    try {
        const statusData = await aiServiceClient.getOverallStatus(sessionId);
        res.json(statusData);
    } catch (error) {
        console.error(`Error getting overall status from AI service: ${error}`);
        
        const sessionDir = path.join(sessionsDir, sessionId);
        const resultsPath = path.join(sessionDir, 'results.json');
        const masksDir = path.join(sessionDir, 'masks');
        
        let detectionStatus = fs.existsSync(resultsPath) ? 'completed' : 'pending';
        let segmentationStatus = fs.existsSync(masksDir) ? 'completed' : 'pending';
        let overallStatus = 'pending';
        
        if (detectionStatus === 'completed' && segmentationStatus === 'completed') {
            overallStatus = 'completed';
        } else if (detectionStatus === 'completed' || segmentationStatus === 'completed') {
            overallStatus = 'processing';
        }
        
        res.json({
            status: overallStatus,
            detection_status: detectionStatus,
            segmentation_status: segmentationStatus
        });
    }
});

app.listen(port, () => {
    console.log(`Сервер запущен на http://localhost:${port}`);
});