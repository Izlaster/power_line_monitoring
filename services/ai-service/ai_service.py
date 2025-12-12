from fastapi import FastAPI, File, UploadFile, HTTPException, BackgroundTasks
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import List, Dict, Any
import os
import json
import cv2
import numpy as np
from PIL import Image
import uuid
from pathlib import Path
import asyncio
from concurrent.futures import ThreadPoolExecutor
import time

from inference import YOLOInference
from segmentation import create_segmentation_masks

app = FastAPI(title="Power Line Maintenance AI Service", version="1.0.0")

MODEL_PATH = "/app/models/yolov8s.pt"
print(Path(MODEL_PATH))
inference = YOLOInference(MODEL_PATH, confidence_threshold=0.4)


SESSIONS_DIR = "/app/sessions"

processing_status = {}
segmentation_status = {}
overall_status = {}

class DetectionResult(BaseModel):
    class_name: str
    confidence: float
    bbox: List[float]  # [x1, y1, x2, y2]

class ImageAnalysisResult(BaseModel):
    original_filename: str
    server_filename: str
    detections: List[DetectionResult]

class AnalysisRequest(BaseModel):
    segmentation_enabled: bool = True

class SessionAnalysisResponse(BaseModel):
    session_id: str
    total_images: int
    processed_images: int
    results: List[ImageAnalysisResult]


@app.post("/analyze/{session_id}")
async def analyze_session(session_id: str, request: AnalysisRequest, background_tasks: BackgroundTasks):
    """
    Проанализируйте все изображения в каталоге сессии с помощью YOLOv8
    """
    print(f"Request received for session {session_id} with segmentation_enabled: {request.segmentation_enabled}")
    print(Path(SESSIONS_DIR))
    session_path = Path(SESSIONS_DIR) / session_id

    if not session_path.exists():
        raise HTTPException(status_code=404, detail=f"Session {session_id} not found")
    
    image_files = []
    for ext in [".jpg", ".jpeg", ".png", ".tiff", ".raw"]:
        image_files.extend(session_path.glob(f"*{ext}"))
        image_files.extend(session_path.glob(f"*{ext.upper()}"))
    
    if not image_files:
        raise HTTPException(status_code=40, detail="No image files found in session")
    
    processing_status[session_id] = {
        "total": len(image_files),
        "processed": 0,
        "start_time": time.time(),
        "status": "processing"
    }
    
    if not request.segmentation_enabled:
        segmentation_status[session_id] = {
            "status": "disabled",
            "start_time": time.time(),
            "end_time": time.time()
        }
    
    background_tasks.add_task(process_images_background, session_id, image_files, request.segmentation_enabled)
    
    return JSONResponse(
        content={
            "session_id": session_id,
            "total_images": len(image_files),
            "message": f"Started processing {len(image_files)} images with segmentation {'enabled' if request.segmentation_enabled else 'disabled'}"
        }
    )

@app.post("/segment/{session_id}")
async def segment_session(session_id: str, background_tasks: BackgroundTasks):
    """
    Создание масок сегментации для обнаруженных дефектов в сессии
    """
    session_path = Path(SESSIONS_DIR) / session_id
    results_path = session_path / "results.json"
    
    if not results_path.exists():
        raise HTTPException(status_code=404, detail="Detection results not found. Run analysis first.")
    
    segmentation_status[session_id] = {
        "status": "processing",
        "start_time": time.time()
    }
    
    background_tasks.add_task(process_segmentation_background, session_id, str(session_path), str(results_path))
    
    return JSONResponse(
        content={
            "session_id": session_id,
            "message": "Started segmentation processing"
        }
    )

def process_segmentation_background(session_id: str, session_path: str, results_path: str):
    """
    Сегментация процесса в фоновом режиме
    """
    try:
        if session_id not in segmentation_status:
            segmentation_status[session_id] = {
                "status": "processing",
                "start_time": time.time()
            }
        
        session_path_obj = Path(session_path)
        results_path_obj = Path(results_path)
        
        if not session_path_obj.exists():
            raise Exception(f"Session path does not exist: {session_path}")
        
        if not results_path_obj.exists():
            raise Exception(f"Results file does not exist: {results_path}")
        
        result = create_segmentation_masks(
            session_id=session_id,
            session_path=session_path,
            results_path=results_path
        )
        
        segmentation_status[session_id].update({
            "status": "completed",
            "end_time": time.time(),
            "processed_images": result["processed_images"],
            "total_defects_masked": result["total_defects_masked"],
            "masks_directory": result["masks_directory"]
        })
        
        print(f"✅ Segmentation completed for session {session_id}")
    except Exception as e:
        print(f"❌ Error during segmentation for session {session_id}: {str(e)}")
        if session_id not in segmentation_status:
            segmentation_status[session_id] = {}
        segmentation_status[session_id]["status"] = "error"
        segmentation_status[session_id]["error"] = str(e)
        segmentation_status[session_id]["end_time"] = time.time()

@app.get("/segmentation-status/{session_id}")
async def get_segmentation_status(session_id: str):
    """
    Получение статуса обработки сегментации для сессии
    """
    if session_id in segmentation_status:
        return JSONResponse(content=segmentation_status[session_id])
    else:
        session_path = Path(SESSIONS_DIR) / session_id
        masks_path = session_path / "masks"
        if masks_path.exists():
            return JSONResponse(content={"status": "completed"})
        else:
            raise HTTPException(status_code=404, detail="Segmentation not found for this session")

def process_images_background(session_id: str, image_files: List[Path], segmentation_enabled: bool = True):
    """
    Обрабатывайте изображения в фоновом режиме и сохраняйте результаты в формате JSON
    """
    try:
        session_path = Path(SESSIONS_DIR) / session_id
        results_path = session_path / "results.json"
        
        results = {
            "image_mapping": {},
            "detections": {},
            "processing_info": {
                "session_id": session_id,
                "total_images": len(image_files),
                "start_time": processing_status[session_id]["start_time"],
                "status": "processing"
            }
        }
        
        for idx, image_path in enumerate(image_files):
            try:
                detections = process_single_image(str(image_path))
                
                original_filename = image_path.name
                server_filename = image_path.name
                
                results["image_mapping"][original_filename] = server_filename
                results["detections"][server_filename] = detections
                
                processing_status[session_id]["processed"] = idx + 1
                
            except Exception as e:
                print(f"Error processing {image_path}: {str(e)}")
                continue
        
        processing_status[session_id]["status"] = "completed"
        processing_status[session_id]["end_time"] = time.time()
        results["processing_info"]["status"] = "completed"
        results["processing_info"]["end_time"] = time.time()
        
        with open(results_path, 'w', encoding='utf-8') as f:
            json.dump(results, f, ensure_ascii=False, indent=2)
            
    except Exception as e:
        print(f"❌ Critical error in process_images_background for session {session_id}: {str(e)}")
        if session_id in processing_status:
            processing_status[session_id]["status"] = "error"
            processing_status[session_id]["error"] = str(e)
    
    if segmentation_enabled:
        try:
            from threading import Thread
            def run_segmentation():
                import time
                time.sleep(1)
                if session_id not in segmentation_status:
                    segmentation_status[session_id] = {
                        "status": "processing",
                        "start_time": time.time()
                    }
                process_segmentation_background(session_id, str(session_path), str(results_path))
            
            thread = Thread(target=run_segmentation)
            thread.start()
        except Exception as e:
            print(f"Error starting segmentation after detection: {str(e)}")

def process_single_image(image_path: str) -> List[Dict[str, Any]]:
    """
    Обработайте одно изображение и верните результаты обнаружения
    """
    detections = inference.process_image(image_path)
    
    formatted_detections = []
    for detection in detections:
        formatted_detections.append({
            "class": detection["class"],
            "confidence": detection["confidence"],
            "bbox": detection["bbox"]
        })
    
    return formatted_detections

@app.get("/results/{session_id}")
async def get_results(session_id: str):
    """
    Получите результаты анализа для сессии
    """
    session_path = Path(SESSIONS_DIR) / session_id
    results_path = session_path / "results.json"
    
    if not results_path.exists():
        raise HTTPException(status_code=404, detail="Results not found for this session")
    
    with open(results_path, 'r', encoding='utf-8') as f:
        results = json.load(f)
    
    return JSONResponse(content=results)

@app.get("/status/{session_id}")
async def get_status(session_id: str):
    """
    Получение статуса обработки для сессии
    """
    if session_id in processing_status:
        return JSONResponse(content=processing_status[session_id])
    else:
        session_path = Path(SESSIONS_DIR) / session_id
        results_path = session_path / "results.json"
        if results_path.exists():
            return JSONResponse(content={"status": "completed", "processed": "unknown", "total": "unknown"})
        else:
            raise HTTPException(status_code=404, detail="Session not found")

@app.get("/overall-status/{session_id}")
async def get_overall_status(session_id: str):
    """
    Получение общего статуса обработки для сессии (обнаружение + сегментация)
    """
    if session_id not in overall_status:
        overall_status[session_id] = {
            "status": "pending",
            "detection_status": "pending",
            "segmentation_status": "pending",
            "start_time": None,
            "end_time": None
        }
    
    detection_status = "completed"
    if session_id in processing_status:
        detection_status = processing_status[session_id].get("status", "pending")
    else:
        session_path = Path(SESSIONS_DIR) / session_id
        results_path = session_path / "results.json"
        if results_path.exists():
            detection_status = "completed"
        else:
            detection_status = "pending"
    
    seg_status = "pending"
    if session_id in segmentation_status:
        seg_status = segmentation_status[session_id].get("status", "pending")
    else:
        session_path = Path(SESSIONS_DIR) / session_id
        masks_path = session_path / "masks"
        if masks_path.exists():
            seg_status = "completed"
        else:
            seg_status = "pending"
    
    if detection_status == "pending" and seg_status == "pending":
        overall_status[session_id]["status"] = "pending"
    elif detection_status == "processing":
        if overall_status[session_id]["status"] != "processing":
            overall_status[session_id]["start_time"] = time.time()
            overall_status[session_id]["status"] = "processing"
    elif detection_status == "completed" and (seg_status == "completed" or seg_status == "disabled"):
        overall_status[session_id]["status"] = "completed"
        if overall_status[session_id]["end_time"] is None:
            overall_status[session_id]["end_time"] = time.time()
    else:
        if seg_status != "disabled" and overall_status[session_id]["status"] != "processing":
            overall_status[session_id]["start_time"] = time.time()
            overall_status[session_id]["status"] = "processing"
    
    overall_status[session_id]["detection_status"] = detection_status
    overall_status[session_id]["segmentation_status"] = seg_status
    
    return JSONResponse(content=overall_status[session_id])

@app.get("/health")
async def health_check():
    """
    Статус сессии
    """
    return {"status": "healthy", "model_loaded": True}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=5001)