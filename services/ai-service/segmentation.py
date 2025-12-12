import os
import json
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
from ultralytics import YOLO
from segment_anything import sam_model_registry, SamPredictor
from typing import List, Dict, Any
import time

_sam_model = None
_sam_predictor = None

def load_sam_model(sam_checkpoint: str = "/app/models/sam_vit_b_01ec64.pth", device: str = "cpu"):
    """
    Загрузите модель SAM один раз и повторно используйте ее для всех запросов сегментации.
    """
    global _sam_model, _sam_predictor
    
    if _sam_model is None or _sam_predictor is None:
        print("Загружаем SAM...")
        _sam_model = sam_model_registry["vit_b"](checkpoint=sam_checkpoint)
        _sam_model.to(device=device)
        _sam_predictor = SamPredictor(_sam_model)
        print("SAM модель загружена")
    
    return _sam_predictor

def create_segmentation_masks(
    session_id: str,
    session_path: str,
    results_path: str,
    sam_checkpoint: str = "/app/models/sam_vit_b_01ec64.pth",
    target_classes: set = {5, 6, 7},
    device: str = "cpu"
) -> Dict[str, Any]:
    """
    Создайте маски сегментации для обнаруженных дефектов в сеансе.
    
    Args:
        session_id: Идентификатор сеанса
        session_path: Путь к каталогу сеанса
        results_path: Путь к результатам.файл json
        sam_checkpoint: Путь к контрольной точке модели SAM
        target_classes: набор идентификаторов классов для сегментации
        устройство: устройство, на котором будет запущен SAM ("cpu" или "cuda").
    
    Returns:
        Словарь с результатами обработки
    """
    session_path = Path(session_path)
    masks_path = session_path / "masks"
    masks_path.mkdir(parents=True, exist_ok=True)
    
    with open(results_path, 'r', encoding='utf-8') as f:
        results = json.load(f)
    
    target_class_names = {"bad_insulator", "damaged_insulator", "nest"}
    
    sam_predictor = load_sam_model(sam_checkpoint, device)
    
    processed_images = 0
    total_defects = 0
    
    for image_filename, detections in results["detections"].items():
        image_path = session_path / image_filename
        mask_path = masks_path / f"{Path(image_filename).stem}_mask.png"
        
        if not image_path.exists():
            print(f"⚠️ Image not found: {image_path}")
            continue
            
        image = cv2.imread(str(image_path))
        if image is None:
            print(f"⚠️ Could not load image: {image_path}")
            continue
        image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        
        sam_predictor.set_image(image_rgb)
        
        H, W = image_rgb.shape[:2]
        combined_mask = np.zeros((H, W), dtype=np.uint8)
        
        target_detections = []
        for detection in detections:
            class_name = detection["class"]
            bbox = detection["bbox"]
            
            if class_name in target_class_names:
                target_detections.append(bbox)
        
        for bbox in target_detections:
            x1, y1, x2, y2 = map(int, bbox)
            input_box = np.array([x1, y1, x2, y2])
            
            try:
                masks, _, _ = sam_predictor.predict(box=input_box, multimask_output=False)
                if len(masks) > 0:
                    mask = masks[0]
                    combined_mask = np.logical_or(combined_mask, mask)
                    total_defects += 1
            except Exception as e:
                print(f"❌ Error segmenting {image_filename}, bbox {input_box}: {e}")
                continue
        
        h, w = combined_mask.shape
        rgba_mask = np.zeros((h, w, 4), dtype=np.uint8)
        rgba_mask[:, :, 0] = combined_mask * 255
        rgba_mask[:, :, 1] = 0
        rgba_mask[:, :, 2] = 0
        rgba_mask[:, :, 3] = combined_mask * 255
        
        cv2.imwrite(str(mask_path), rgba_mask, [cv2.IMWRITE_PNG_COMPRESSION, 9])
        processed_images += 1
        print(f"✅ Mask saved: {mask_path.name}")
    
    return {
        "status": "completed",
        "processed_images": processed_images,
        "total_defects_masked": total_defects,
        "masks_directory": str(masks_path)
    }


def get_class_mapping():
    """
    Возвращает соответствие имен классов идентификаторам на основе модели YOLO.
    Эта функция помогает определить, какие идентификаторы классов соответствуют типам дефектов.
    """
    return {
        "vibration_damper": 0,
        "traverse": 1,
        "polymer_insulator": 2,
        "festoon_insulator": 3,
        "safety_sign+": 4,
        "bad_insulator": 5,
        "nest": 6,
        "damaged_insulator": 7
    }