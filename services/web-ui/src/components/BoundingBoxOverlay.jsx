import React from 'react';
import { Box } from '@mui/material';
import { translateClassName } from '../utils/classNames';

const BoundingBoxOverlay = ({
  imageRef,
  objects = [],
 imageDimensions
}) => {
  const calculateBoundingBoxPosition = (bbox) => {
    if (!imageRef.current || !imageDimensions || !bbox) return null;
    
    const img = imageRef.current;
    const originalWidth = imageDimensions.width;
    const originalHeight = imageDimensions.height;
    
    const displayWidth = img.clientWidth;
    const displayHeight = img.clientHeight;
    
    const scaleX = displayWidth / originalWidth;
    const scaleY = displayHeight / originalHeight;
    
    const [x1, y1, x2, y2] = bbox;
    const left = x1 * scaleX;
    const top = y1 * scaleY;
    const width = (x2 - x1) * scaleX;
    const height = (y2 - y1) * scaleY;
    
    return {
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`
    };
  };

  return (
    <Box
      sx={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        overflow: 'visible',
        zIndex: 2
      }}
    >
      {objects.map((obj) => {
        if (!obj.showBoundingBox || !obj.bbox) return null;
        
        const bboxStyle = calculateBoundingBoxPosition(obj.bbox);
        if (!bboxStyle) return null;
        
        return (
          <Box
            key={obj.id}
            sx={{
              position: 'absolute',
              border: '2px solid',
              borderColor: (theme) => {
                if (obj.criticality >= 5) return '#f44336';
                if (obj.criticality >= 2) return '#ff9800';
                return '#4caf50';
              },
              boxSizing: 'border-box',
              ...bboxStyle,
            }}
          >
            {/* Метка для ограничивающего прямоугольника */}
            <Box
              sx={{
                position: 'absolute',
                top: '-18px',
                left: '0px',
                backgroundColor: (theme) => {
                  if (obj.criticality >= 5) return '#f44336';
                  if (obj.criticality >= 2) return '#ff9800';
                  return '#4caf50';
                },
                color: 'white',
                fontSize: '10px',
                padding: '1px 4px',
                borderRadius: '2px',
              }}
            >
              {translateClassName(obj.class)}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
};

export default BoundingBoxOverlay;