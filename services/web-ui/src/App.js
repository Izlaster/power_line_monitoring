import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { Box } from '@mui/material';
import HeaderBar from './components/HeaderBar';
import MainPage from './pages/MainPage';
import AnalyzePage from './pages/AnalyzePage';

function App() {
    return (
        <Box sx={{
            margin: 0,
            padding: 0,
            width: '100vw',
            minWidth: '100vw',
            maxWidth: '100vw',
            overflow: 'hidden',
            border: 'none',
            outline: 'none',
            position: 'relative',
            left: 0,
            right: 0
        }}>
            <HeaderBar />
            <Routes>
                <Route path="/" element={<MainPage />} />
                <Route path="/analyze" element={<AnalyzePage />} />
            </Routes>
        </Box>
    );
}

export default App;