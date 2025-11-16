# infer/training_types.py

from dataclasses import dataclass
from typing import Callable, Optional


@dataclass
class TrainMetrics:
    """
    Per-epoch training metrics that are sent to the FastAPI server.
    All values for accuracy/precision/recall/f1 are in [0, 1].
    """
    epoch: int
    total_epochs: int
    train_loss: float
    val_loss: float
    accuracy: float
    precision: float
    recall: float
    f1: float


# Callback type used by the trainers
ProgressCallback = Optional[Callable[[TrainMetrics], None]]
