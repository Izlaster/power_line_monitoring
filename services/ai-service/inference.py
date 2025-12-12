from ultralytics import YOLO
import cv2
import numpy as np
from PIL import Image
from typing import List, Dict, Any
import os

class YOLOInference:
    def __init__(self, model_path: str, confidence_threshold: float = 0.4):
        """
        Инициализируем класс логического вывода YOLO
        
        Args:
            model_path: путь к файлу модели YOLO
            confidence_threshold: Минимальная вероятность обнаружения (по умолчанию 0,4)
        """
        self.model = YOLO(model_path)
        self.confidence_threshold = confidence_threshold
    
    def process_image(self, image_path: str) -> List[Dict[str, Any]]:
        """
        Обработайте одно изображение и верните результаты обнаружения
        
        Returns:
            image_path: Путь к файлу изображения
            
        Returns:
            Список результатов обнаружения, каждый из которых содержит класс, достоверность и bbox
        """
        results = self.model(image_path)
        
        detections = []
        
        for result in results:
            boxes = result.boxes
            if boxes is not None:
                for box in boxes:
                    x1, y1, x2, y2 = box.xyxy[0].tolist()
                    
                    conf = float(box.conf[0])
                    
                    cls = int(box.cls[0])
                    class_name = self.model.names[cls]
                    
                    if conf >= self.confidence_threshold:
                        detection = {
                            "class": class_name,
                            "confidence": conf,
                            "bbox": [x1, y1, x2, y2]
                        }
                        detections.append(detection)
        
        return detections
    
    def process_image_from_array(self, image_array: np.ndarray) -> List[Dict[str, Any]]:
        """
        Обработайте изображение из массива numpy и верните результаты обнаружения
        
        Args:
            image_array: Изображение в виде массива numpy (формат BGR из OpenCV)
            
        Returns:
            Список результатов обнаружения
        """
        results = self.model(image_array)
        
        detections = []
        
        for result in results:
            boxes = result.boxes
            if boxes is not None:
                for box in boxes:
                    x1, y1, x2, y2 = box.xyxy[0].tolist()
                    
                    conf = float(box.conf[0])
                    
                    cls = int(box.cls[0])
                    class_name = self.model.names[cls]
                    
                    if conf >= self.confidence_threshold:
                        detection = {
                            "class": class_name,
                            "confidence": conf,
                            "bbox": [x1, y1, x2, y2]
                        }
                        detections.append(detection)
        
        return detections

    def get_model_classes(self) -> List[str]:
        """
        Получите список классов, которые может обнаружить модель
        
        Returns:
            Список имен классов
        """
        return list(self.model.names.values())
    
    def draw_bounding_boxes(self, image_path: str, output_path: str = None) -> np.ndarray:
        """
        Нарисуйте ограничивающие рамки на изображении и верните результат
        
        Args:
            image_path: Путь к входному изображению
            output_path: Необязательный путь для сохранения аннотированного изображения
            
        Returns:
            Изображение с нарисованными ограничивающими рамками
        """
        image = cv2.imread(image_path)
        
        detections = self.process_image(image_path)
        
        for detection in detections:
            x1, y1, x2, y2 = map(int, detection['bbox'])
            confidence = detection['confidence']
            class_name = detection['class']
            
            cv2.rectangle(image, (x1, y1), (x2, y2), (0, 255, 0), 2)
            
            label = f"{class_name}: {confidence:.2f}"
            cv2.putText(image, label, (x1, y1 - 10), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 2)
        
        if output_path:
            cv2.imwrite(output_path, image)
        
        return image