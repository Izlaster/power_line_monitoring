import React from 'react';
import { Box, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';

const HeaderBar = () => {
  const navigate = useNavigate();

  const handleLogoClick = () => {
    navigate('/');
  };

  return (
    <Box
      sx={{
        backgroundColor: '#111119',
        height: '60px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-start',
        px: { xs: 2, sm: 4, md: 6, lg: 8 },
        width: '100vw',
        marginLeft: 'calc(-50vw + 50%)',
        marginRight: 'calc(-50vw + 50%)',
        boxSizing: 'border-box',
        position: 'relative',
        zIndex: 1000,
        left: 0,
        right: 0
      }}
    >
      {/* Логотип и название */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box
          component="img"
          src="/Icon.svg"
          alt="VisorAI Logo"
          sx={{
            height: 32,
            width: 32,
            cursor: 'pointer',
          }}
          onClick={handleLogoClick}
        />
        <Typography
          variant="h6"
          sx={{
            color: 'white',
            fontFamily: '"Rozha One", serif',
            fontWeight: 'normal',
            fontSize: '32px',
            cursor: 'pointer',
          }}
          onClick={handleLogoClick}
        >
          ЦИТ ИИ
        </Typography>
      </Box>
    </Box>
  );
};

export default HeaderBar;