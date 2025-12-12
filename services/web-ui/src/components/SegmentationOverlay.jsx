import React from 'react';
import { Box } from '@mui/material';

const SegmentationOverlay = ({
  imageRef,
  maskSrc,
  imageDimensions,
  segmentationVisible
}) => {
 if (!segmentationVisible || !maskSrc) {
    return null;
  }

 return (
    <Box
      sx={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        overflow: 'hidden',
        zIndex: 2,
        opacity: 0.7,
      }}
    >
      <Box
        component="img"
        src={maskSrc}
        alt="Segmentation mask"
        sx={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          objectFit: 'fill',
          mixBlendMode: 'screen',
        }}
      />
    </Box>
  );
};

export default SegmentationOverlay;