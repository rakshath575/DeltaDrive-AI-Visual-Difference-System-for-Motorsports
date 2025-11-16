# backend/main.py

from datetime import datetime
from typing import Dict, Literal, Optional, List

from fastapi import FastAPI, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from infer.training_types import TrainMetrics
from infer.crack_classifier import train_crack_model
from infer.debris_detector import train_debris_model
from infer.wear_classifier import train_wear_model


import os

# -------------------------------------------------
# FastAPI + CORS
# -------------------------------------------------

app = FastAPI()

origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------------------------------------
# Model state
# -------------------------------------------------

ModelKey = Literal["crack", "debris", "wear"]
ModelStatus = Literal["idle", "training", "paused", "active"]


class ModelState(BaseModel):
    id: int
    key: ModelKey
    name: str
    type: str
    status: ModelStatus
    accuracy: float
    precision: float
    recall: float
    f1Score: float
    lastTrained: Optional[str]
    datasetSize: int
    trainingProgress: float = 0.0
    epoch: int = 0
    totalEpochs: int = 100
    learningRate: float = 0.001
    gpuUtil: int = 0
    memoryUsedGB: float = 0.0
    memoryTotalGB: float = 16.0


models: Dict[int, ModelState] = {
    1: ModelState(
        id=1,
        key="crack",
        name="Crack Detection v3.2",
        type="CNN",
        status="idle",
        accuracy=96.8,
        precision=94.2,
        recall=97.1,
        f1Score=95.6,
        lastTrained="2025-03-10",
        datasetSize=45230,
        trainingProgress=100.0,
        epoch=100,
        totalEpochs=100,
        learningRate=0.001,
        gpuUtil=20,
        memoryUsedGB=3.2,
        memoryTotalGB=16.0,
    ),
    2: ModelState(
        id=2,
        key="debris",
        name="Debris Recognition v2.1",
        type="YOLO",
        status="idle",
        accuracy=92.3,
        precision=91.8,
        recall=93.5,
        f1Score=92.6,
        lastTrained="2025-03-08",
        datasetSize=32140,
        trainingProgress=100.0,
        epoch=100,
        totalEpochs=100,
        learningRate=0.001,
        gpuUtil=20,
        memoryUsedGB=2.6,
        memoryTotalGB=16.0,
    ),
    3: ModelState(
        id=3,
        key="wear",
        name="Wear Analysis v4.0",
        type="ResNet",
        status="idle",
        accuracy=90.1,
        precision=88.5,
        recall=91.2,
        f1Score=89.8,
        lastTrained="2025-03-15",
        datasetSize=58720,
        trainingProgress=100.0,
        epoch=100,
        totalEpochs=100,
        learningRate=0.001,
        gpuUtil=20,
        memoryUsedGB=14.2,
        memoryTotalGB=16.0,
    ),
}

# -------------------------------------------------
# Detections + stats
# -------------------------------------------------

Severity = Literal["Low", "Medium", "High", "Critical"]


class Detection(BaseModel):
    id: int
    timestamp: str      # "HH:MM:SS"
    type: str
    component: str
    confidence: float   # 0-1
    severity: Severity
    action: str


class DetectionIn(BaseModel):
    type: str
    component: str
    confidence: float   # 0-1
    severity: Severity
    action: str
    timestamp: Optional[str] = None


class PerformanceStats(BaseModel):
    totalDetectionsToday: int
    criticalAlerts: int
    avgConfidence: float   # 0-1
    falsePositives: float  # 0-1


# Seed detections so UI is not empty
detections: List[Detection] = [
    Detection(id=1, timestamp="14:23:45", type="Crack",       component="Front Wing",   confidence=0.967, severity="High",     action="Alert Sent"),
    Detection(id=2, timestamp="14:18:12", type="Debris",      component="Brake Duct",   confidence=0.891, severity="Medium",   action="Logged"),
    Detection(id=3, timestamp="14:12:33", type="Wear",        component="Tire Surface", confidence=0.943, severity="Low",      action="Monitored"),
    Detection(id=4, timestamp="14:07:21", type="Temperature", component="Brake Disc",   confidence=0.988, severity="Critical", action="Alert Sent"),
    Detection(id=5, timestamp="14:02:56", type="Crack",       component="Rear Wing",    confidence=0.912, severity="Medium",   action="Logged"),
]

DETECTION_ID_SEQ = 6
MAX_DETECTIONS_STORED = 500


def compute_stats() -> PerformanceStats:
    if not detections:
        return PerformanceStats(
            totalDetectionsToday=0,
            criticalAlerts=0,
            avgConfidence=0.0,
            falsePositives=0.0,
        )

    total = len(detections)
    crit = sum(1 for d in detections if d.severity == "Critical")
    avg_conf = sum(d.confidence for d in detections) / total

    # crude FP heuristic: low/medium + logged
    fp_count = sum(
        1
        for d in detections
        if d.severity in ("Low", "Medium")
        and d.action.lower().startswith("logged")
    )
    fp_ratio = fp_count / total

    return PerformanceStats(
        totalDetectionsToday=total,
        criticalAlerts=crit,
        avgConfidence=avg_conf,
        falsePositives=fp_ratio,
    )

# -------------------------------------------------
# Training helpers
# -------------------------------------------------

def _update_from_metrics(state: ModelState, m: TrainMetrics):
    state.epoch = m.epoch
    state.totalEpochs = m.total_epochs
    state.trainingProgress = (m.epoch / m.total_epochs) * 100.0
    state.accuracy = m.accuracy * 100.0
    state.precision = m.precision * 100.0
    state.recall = m.recall * 100.0
    state.f1Score = m.f1 * 100.0


def _run_training(model_id: int):
    state = models[model_id]

    state.status = "training"
    state.trainingProgress = 0.0
    state.epoch = 0
    state.lastTrained = datetime.utcnow().date().isoformat()

    def callback(metrics: TrainMetrics):
        _update_from_metrics(state, metrics)

    try:
        if state.key == "crack":
            train_crack_model(callback=callback)
        elif state.key == "debris":
            train_debris_model(callback=callback)
        elif state.key == "wear":
            train_wear_model(callback=callback)
    except Exception:
        import traceback

        print("!!!! Training error !!!!")
        traceback.print_exc()
        state.status = "idle"
        state.trainingProgress = 0.0
        return

    state.status = "active"
    state.trainingProgress = 100.0
    state.gpuUtil = 20

# -------------------------------------------------
# API: models
# -------------------------------------------------

@app.get("/api/models")
def list_models():
    return list(models.values())


@app.get("/api/models/{model_id}")
def get_model(model_id: int):
    return models[model_id]


@app.post("/api/models/{model_id}/train")
def start_training(model_id: int, bg: BackgroundTasks):
    state = models[model_id]
    if state.status == "training":
        return state
    bg.add_task(_run_training, model_id)
    return state

# -------------------------------------------------
# API: detections + stats
# -------------------------------------------------

@app.get("/api/detections/recent")
def get_recent_detections(limit: int = 50):
    return list(reversed(detections))[:limit]


@app.post("/api/detections", status_code=201)
def create_detection(det: DetectionIn):
    global DETECTION_ID_SEQ

    ts = det.timestamp or datetime.utcnow().strftime("%H:%M:%S")

    new_det = Detection(
        id=DETECTION_ID_SEQ,
        timestamp=ts,
        type=det.type,
        component=det.component,
        confidence=det.confidence,
        severity=det.severity,
        action=det.action,
    )
    DETECTION_ID_SEQ += 1

    detections.append(new_det)
    if len(detections) > MAX_DETECTIONS_STORED:
        detections.pop(0)

    return new_det


@app.get("/api/stats/summary")
def get_stats():
    return compute_stats()


# -------------------------------------------------
# VISUAL INSPECTION SYSTEM
# -------------------------------------------------

from datetime import datetime
from typing import Dict, Literal, Optional, List

import os
import uuid

import cv2
import numpy as np
from fastapi import (
    FastAPI,
    BackgroundTasks,
    UploadFile,
    File,
    Form,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from infer.training_types import TrainMetrics
from infer.crack_classifier import train_crack_model
from infer.debris_detector import train_debris_model
from infer.wear_classifier import train_wear_model

# visual diff + lightweight inference stubs
from infer.visual_diff_engine import (
    generate_diff_heatmap,
    crack_infer,
    wear_infer,
    yolo,
)

# -------------------------------------------------
# FastAPI + CORS
# -------------------------------------------------

app = FastAPI()

origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------------------------------------
# Model state
# -------------------------------------------------

ModelKey = Literal["crack", "debris", "wear"]
ModelStatus = Literal["idle", "training", "paused", "active"]


class ModelState(BaseModel):
    id: int
    key: ModelKey
    name: str
    type: str
    status: ModelStatus
    accuracy: float
    precision: float
    recall: float
    f1Score: float
    lastTrained: Optional[str]
    datasetSize: int
    trainingProgress: float = 0.0
    epoch: int = 0
    totalEpochs: int = 100
    learningRate: float = 0.001
    gpuUtil: int = 0
    memoryUsedGB: float = 0.0
    memoryTotalGB: float = 16.0


models: Dict[int, ModelState] = {
    1: ModelState(
        id=1,
        key="crack",
        name="Crack Detection v3.2",
        type="CNN",
        status="idle",
        accuracy=96.8,
        precision=94.2,
        recall=97.1,
        f1Score=95.6,
        lastTrained="2025-03-10",
        datasetSize=45230,
        trainingProgress=100.0,
        epoch=100,
        totalEpochs=100,
        learningRate=0.001,
        gpuUtil=20,
        memoryUsedGB=3.2,
        memoryTotalGB=16.0,
    ),
    2: ModelState(
        id=2,
        key="debris",
        name="Debris Recognition v2.1",
        type="YOLO",
        status="idle",
        accuracy=92.3,
        precision=91.8,
        recall=93.5,
        f1Score=92.6,
        lastTrained="2025-03-08",
        datasetSize=32140,
        trainingProgress=100.0,
        epoch=100,
        totalEpochs=100,
        learningRate=0.001,
        gpuUtil=20,
        memoryUsedGB=2.6,
        memoryTotalGB=16.0,
    ),
    3: ModelState(
        id=3,
        key="wear",
        name="Wear Analysis v4.0",
        type="ResNet",
        status="idle",
        accuracy=90.1,
        precision=88.5,
        recall=91.2,
        f1Score=89.8,
        lastTrained="2025-03-15",
        datasetSize=58720,
        trainingProgress=100.0,
        epoch=100,
        totalEpochs=100,
        learningRate=0.001,
        gpuUtil=20,
        memoryUsedGB=14.2,
        memoryTotalGB=16.0,
    ),
}

# -------------------------------------------------
# Detections + stats (existing AI Detection page)
# -------------------------------------------------

Severity = Literal["Low", "Medium", "High", "Critical"]


class Detection(BaseModel):
    id: int
    timestamp: str      # "HH:MM:SS"
    type: str
    component: str
    confidence: float   # 0-1
    severity: Severity
    action: str


class DetectionIn(BaseModel):
    type: str
    component: str
    confidence: float   # 0-1
    severity: Severity
    action: str
    timestamp: Optional[str] = None


class PerformanceStats(BaseModel):
    totalDetectionsToday: int
    criticalAlerts: int
    avgConfidence: float   # 0-1
    falsePositives: float  # 0-1


detections: List[Detection] = [
    Detection(id=1, timestamp="14:23:45", type="Crack",       component="Front Wing",   confidence=0.967, severity="High",     action="Alert Sent"),
    Detection(id=2, timestamp="14:18:12", type="Debris",      component="Brake Duct",   confidence=0.891, severity="Medium",   action="Logged"),
    Detection(id=3, timestamp="14:12:33", type="Wear",        component="Tire Surface", confidence=0.943, severity="Low",      action="Monitored"),
    Detection(id=4, timestamp="14:07:21", type="Temperature", component="Brake Disc",   confidence=0.988, severity="Critical", action="Alert Sent"),
    Detection(id=5, timestamp="14:02:56", type="Crack",       component="Rear Wing",    confidence=0.912, severity="Medium",   action="Logged"),
]

DETECTION_ID_SEQ = 6
MAX_DETECTIONS_STORED = 500


def compute_stats() -> PerformanceStats:
    if not detections:
        return PerformanceStats(
            totalDetectionsToday=0,
            criticalAlerts=0,
            avgConfidence=0.0,
            falsePositives=0.0,
        )

    total = len(detections)
    crit = sum(1 for d in detections if d.severity == "Critical")
    avg_conf = sum(d.confidence for d in detections) / total

    # crude FP heuristic: low/medium + logged
    fp_count = sum(
        1
        for d in detections
        if d.severity in ("Low", "Medium")
        and d.action.lower().startswith("logged")
    )
    fp_ratio = fp_count / total

    return PerformanceStats(
        totalDetectionsToday=total,
        criticalAlerts=crit,
        avgConfidence=avg_conf,
        falsePositives=fp_ratio,
    )

# -------------------------------------------------
# Training helpers
# -------------------------------------------------


def _update_from_metrics(state: ModelState, m: TrainMetrics):
    state.epoch = m.epoch
    state.totalEpochs = m.total_epochs
    state.trainingProgress = (m.epoch / m.total_epochs) * 100.0
    state.accuracy = m.accuracy * 100.0
    state.precision = m.precision * 100.0
    state.recall = m.recall * 100.0
    state.f1Score = m.f1 * 100.0


def _run_training(model_id: int):
    state = models[model_id]

    state.status = "training"
    state.trainingProgress = 0.0
    state.epoch = 0
    state.lastTrained = datetime.utcnow().date().isoformat()

    def callback(metrics: TrainMetrics):
        _update_from_metrics(state, metrics)

    try:
        if state.key == "crack":
            train_crack_model(callback=callback)
        elif state.key == "debris":
            train_debris_model(callback=callback)
        elif state.key == "wear":
            train_wear_model(callback=callback)
    except Exception:
        import traceback

        print("!!!! Training error !!!!")
        traceback.print_exc()
        state.status = "idle"
        state.trainingProgress = 0.0
        return

    state.status = "active"
    state.trainingProgress = 100.0
    state.gpuUtil = 20

# -------------------------------------------------
# API: models
# -------------------------------------------------


@app.get("/api/models")
def list_models():
    return list(models.values())


@app.get("/api/models/{model_id}")
def get_model(model_id: int):
    return models[model_id]


@app.post("/api/models/{model_id}/train")
def start_training(model_id: int, bg: BackgroundTasks):
    state = models[model_id]
    if state.status == "training":
        return state
    bg.add_task(_run_training, model_id)
    return state

# -------------------------------------------------
# API: detections + stats
# -------------------------------------------------


@app.get("/api/detections/recent")
def get_recent_detections(limit: int = 50):
    return list(reversed(detections))[:limit]


@app.post("/api/detections", status_code=201)
def create_detection(det: DetectionIn):
    global DETECTION_ID_SEQ

    ts = det.timestamp or datetime.utcnow().strftime("%H:%M:%S")

    new_det = Detection(
        id=DETECTION_ID_SEQ,
        timestamp=ts,
        type=det.type,
        component=det.component,
        confidence=det.confidence,
        severity=det.severity,
        action=det.action,
    )
    DETECTION_ID_SEQ += 1

    detections.append(new_det)
    if len(detections) > MAX_DETECTIONS_STORED:
        detections.pop(0)

    return new_det


@app.get("/api/stats/summary")
def get_stats():
    return compute_stats()

# -------------------------------------------------
# VISUAL INSPECTION SYSTEM (Visual Difference Hub)
# -------------------------------------------------

INSPECTION_DIR = "./inspections"
os.makedirs(INSPECTION_DIR, exist_ok=True)

# serve images at /inspections/...
app.mount(
    "/inspections",
    StaticFiles(directory=INSPECTION_DIR),
    name="inspections",
)

InspectionStatus = Literal["NORMAL", "WARNING", "CRITICAL"]
AnalysisState = Literal["pending", "running", "done", "error"]


class Anomaly(BaseModel):
    type: str                # "Change" | "Crack" | "Wear" | "Debris"
    confidence: float        # 0–1
    bbox: Optional[List[float]] = None  # [x, y, w, h] in pixels


class InspectionRecord(BaseModel):
    id: str
    title: str
    subsystem: str
    component: Optional[str] = None
    createdAt: str
    status: InspectionStatus
    diffScore: float
    baselineImageUrl: str
    currentImageUrl: str
    anomalyCount: int
    anomalies: List[Anomaly]
    analysisStatus: AnalysisState = "done"


inspections: Dict[str, InspectionRecord] = {}


def _status_from_score(score: float, anomalies: int) -> InspectionStatus:
    if score < 10 and anomalies == 0:
        return "NORMAL"
    if score < 30:
        return "WARNING"
    return "CRITICAL"


@app.get("/api/inspections")
def list_inspections():
    return list(inspections.values())


@app.get("/api/inspections/{inspection_id}")
def get_inspection(inspection_id: str):
    return inspections[inspection_id]


@app.post("/api/inspections")
async def create_inspection(
    title: str = Form(...),
    subsystem: str = Form(...),
    component: str = Form(""),
    baseline: UploadFile = File(...),
    current: UploadFile = File(...),
):
    """
    Create an inspection:
      * save baseline/current images
      * resize to a common width
      * compute visual diff (heatmap + boxes)
      * run crack/wear pseudo-models
      * return anomalies + diff score
    """
    iid = str(uuid.uuid4())

    before_path = os.path.join(INSPECTION_DIR, f"{iid}_before.jpg")
    after_path = os.path.join(INSPECTION_DIR, f"{iid}_after.jpg")
    heat_path = os.path.join(INSPECTION_DIR, f"{iid}_heatmap.jpg")

    # save raw uploads
    with open(before_path, "wb") as f:
        f.write(await baseline.read())
    with open(after_path, "wb") as f:
        f.write(await current.read())

    before_img = cv2.imread(before_path)
    after_img = cv2.imread(after_path)

    if before_img is None or after_img is None:
        raise RuntimeError("Failed to read uploaded images")

    # -------- resize both images to a common width so diff + boxes line up --------
    TARGET_W = 960

    h1, w1 = before_img.shape[:2]
    h2, w2 = after_img.shape[:2]

    scale1 = TARGET_W / float(w1)
    scale2 = TARGET_W / float(w2)

    before_resized = cv2.resize(before_img, (TARGET_W, int(h1 * scale1)))
    after_resized = cv2.resize(after_img, (TARGET_W, int(h2 * scale2)))

    # visual diff on resized images: returns (heatmap, diff_score, diff_boxes)
    heatmap, diff_score, diff_boxes = generate_diff_heatmap(
        before_resized, after_resized
    )

    # save the resized images + heatmap (these are the ones the frontend will display)
    cv2.imwrite(before_path, before_resized)
    cv2.imwrite(after_path, after_resized)
    cv2.imwrite(heat_path, heatmap)

    anomalies: List[Anomaly] = []

    # crack / wear = global signals (no bbox)
    crack_conf = crack_infer(after_resized)
    if crack_conf > 0.6:
        anomalies.append(
            Anomaly(type="Crack", confidence=float(crack_conf), bbox=None)
        )

    wear_conf = wear_infer(after_resized)
    if wear_conf > 0.6:
        anomalies.append(
            Anomaly(type="Wear", confidence=float(wear_conf), bbox=None)
        )

    # pixel-diff boxes -> localised "Change" anomalies (in resized image coords)
    for (x, y, w, h) in diff_boxes:
        local_conf = min(0.99, 0.4 + diff_score / 200.0)
        anomalies.append(
            Anomaly(
                type="Change",
                confidence=float(local_conf),
                bbox=[float(x), float(y), float(w), float(h)],
            )
        )

    # OPTIONAL: YOLO debris (still commented so you don't get the dummy left box)
    # results = yolo(after_resized)
    # if results:
    #     for b in getattr(results[0], "boxes", []):
    #         if not hasattr(b, "xyxy"):
    #             continue
    #         x1, y1, x2, y2 = b.xyxy[0].tolist()
    #         anomalies.append(
    #             Anomaly(
    #                 type="Debris",
    #                 confidence=float(getattr(b, "confidence", 0.55)),
    #                 bbox=[float(x1), float(y1), float(x2 - x1), float(y2 - y1)],
    #             )
    #         )

    # final score -> weight anomaly count a bit
    diff_score = min(100.0, float(diff_score) + len(anomalies) * 2.0)
    status = _status_from_score(diff_score, len(anomalies))

    record = InspectionRecord(
        id=iid,
        title=title,
        subsystem=subsystem,
        component=component or None,
        createdAt=datetime.utcnow().isoformat(),
        status=status,
        diffScore=round(diff_score, 1),
        baselineImageUrl=f"/inspections/{iid}_before.jpg",
        currentImageUrl=f"/inspections/{iid}_after.jpg",
        anomalyCount=len(anomalies),
        anomalies=anomalies,
        analysisStatus="done",
    )

    inspections[iid] = record
    return record


@app.get("/api/inspections/{inspection_id}/heatmap")
def get_heatmap(inspection_id: str):
    path = os.path.join(INSPECTION_DIR, f"{inspection_id}_heatmap.jpg")
    if not os.path.exists(path):
        return {"error": "heatmap missing"}
    return FileResponse(path)
