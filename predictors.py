# infer/predictors.py
from pathlib import Path
from threading import Thread
from typing import Literal, Dict, Any

import torch
from ultralytics import YOLO

from .crack_classifier import train_crack_model, MODEL_PATH as CRACK_WEIGHTS
from .wear_classifier import train_wear_model, MODEL_PATH as WEAR_WEIGHTS
from .debris_detector import train_debris_model

BASE_DIR = Path(__file__).resolve().parents[1]
MODELS_DIR = BASE_DIR / "models"

ModelId = Literal["crack", "debris", "wear"]


class ModelHub:
    def __init__(self):
        self.models: Dict[ModelId, Any] = {}
        self.training_status: Dict[ModelId, Dict[str, Any]] = {
            "crack": {"status": "idle"},
            "debris": {"status": "idle"},
            "wear": {"status": "idle"},
        }

    # ---------- Load already-trained models for inference ----------
    def load(self):
        print("[Hub] Loading trained models...")

        # Crack model (ResNet classifier)
        if CRACK_WEIGHTS.exists():
            crack_ckpt = torch.load(CRACK_WEIGHTS, map_location="cpu")
            # For real inference you’d reconstruct the same model arch and load state_dict;
            # here we just remember path:
            self.models["crack"] = {"weights": CRACK_WEIGHTS, "meta": crack_ckpt.get("num_classes")}
        else:
            print(f"[Hub] Crack weights not found at {CRACK_WEIGHTS}")

        # Wear model
        wear_weights = MODELS_DIR / "wear_analysis" / "wear_resnet.pt"
        if wear_weights.exists():
            wear_ckpt = torch.load(wear_weights, map_location="cpu")
            self.models["wear"] = {"weights": wear_weights, "meta": wear_ckpt.get("num_classes")}
        else:
            print(f"[Hub] Wear weights not found at {wear_weights}")

        # Debris model (YOLO)
        debris_best = MODELS_DIR / "debris_recognition" / "exp" / "weights" / "best.pt"
        if debris_best.exists():
            self.models["debris"] = YOLO(str(debris_best))
        else:
            print(f"[Hub] Debris weights not found at {debris_best}")

        print("[Hub] Load complete.")
        return True

    # ---------- Simple background training runners ----------
    def _set_status(self, model: ModelId, status: str):
        self.training_status[model]["status"] = status

    def start_training(self, model: ModelId):
        if self.training_status[model]["status"] == "training":
            return  # already running

        self._set_status(model, "training")

        def _run():
            try:
                if model == "crack":
                    path = train_crack_model()
                    self.models["crack"] = {"weights": path}
                elif model == "wear":
                    path = train_wear_model()
                    self.models["wear"] = {"weights": path}
                elif model == "debris":
                    path = train_debris_model()
                    self.models["debris"] = YOLO(str(path))

                self._set_status(model, "completed")
            except Exception as e:
                self.training_status[model]["status"] = f"error: {e}"

        Thread(target=_run, daemon=True).start()

    def get_status(self, model: ModelId):
        return self.training_status[model]
