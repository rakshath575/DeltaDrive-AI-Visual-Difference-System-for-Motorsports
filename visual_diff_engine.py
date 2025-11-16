# infer/visual_diff_engine.py

import os
import random
from typing import List, Tuple

import cv2
import numpy as np

# -------------------------------------------------
# Helpers
# -------------------------------------------------


def _ensure_same_size(
    before: np.ndarray, after: np.ndarray, target_width: int = 960
) -> Tuple[np.ndarray, np.ndarray]:
    """
    Resize both images to the same resolution so that
    heatmap + bounding boxes line up with what the frontend shows.
    """
    if before is None or after is None:
        return before, after

    h1, w1 = before.shape[:2]
    h2, w2 = after.shape[:2]

    # Keep aspect ratio, resize to a common width
    def _resize(img, w_target):
        h, w = img.shape[:2]
        scale = w_target / float(w)
        h_new = int(h * scale)
        return cv2.resize(img, (w_target, h_new), interpolation=cv2.INTER_AREA)

    # First resize each to target width, then to max common height
    b_res = _resize(before, target_width)
    a_res = _resize(after, target_width)

    hb, wb = b_res.shape[:2]
    ha, wa = a_res.shape[:2]

    h_common = min(hb, ha)
    b_res = cv2.resize(b_res, (target_width, h_common), interpolation=cv2.INTER_AREA)
    a_res = cv2.resize(a_res, (target_width, h_common), interpolation=cv2.INTER_AREA)

    return b_res, a_res


def _find_diff_boxes(
    before: np.ndarray, after: np.ndarray
) -> Tuple[List[List[int]], float]:
    """
    Find regions of change between the two images and return
    bounding boxes in pixel coordinates + a difference score (0–100).
    """
    if before is None or after is None:
        return [], 0.0

    before, after = _ensure_same_size(before, after)
    # Absolute pixel difference
    diff = cv2.absdiff(before, after)
    gray = cv2.cvtColor(diff, cv2.COLOR_BGR2GRAY)

    # Normalise + denoise
    norm = cv2.normalize(gray, None, 0, 255, cv2.NORM_MINMAX)
    blur = cv2.GaussianBlur(norm, (5, 5), 0)

    # Binary mask of "changed" pixels
    _, thresh = cv2.threshold(
        blur, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU
    )

    kernel = np.ones((5, 5), np.uint8)
    mask = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel, iterations=2)
    mask = cv2.dilate(mask, kernel, iterations=1)

    contours, _ = cv2.findContours(
        mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
    )

    h, w = mask.shape[:2]
    min_area = 0.003 * w * h  # ignore tiny specks

    boxes: List[List[int]] = []
    for c in contours:
        area = cv2.contourArea(c)
        if area < min_area:
            continue
        x, y, bw, bh = cv2.boundingRect(c)
        boxes.append([int(x), int(y), int(bw), int(bh)])

    # Difference score from mean intensity + number of boxes
    base_score = float(norm.mean()) / 255.0 * 100.0
    score = min(100.0, base_score + len(boxes) * 3.0)

    return boxes, score


# -------------------------------------------------
# Public API
# -------------------------------------------------


def generate_diff_heatmap(
    before: np.ndarray, after: np.ndarray
) -> Tuple[np.ndarray, float, List[List[int]]]:
    """
    Return:
      - heatmap overlay image (BGR)
      - diff_score (0–100)
      - list of [x, y, w, h] boxes where important changes were found
    """
    if before is None or after is None:
        raise ValueError("generate_diff_heatmap: before/after image is None")

    before, after = _ensure_same_size(before, after)

    # Re-use diff logic to get boxes + score
    boxes, score = _find_diff_boxes(before, after)

    diff = cv2.absdiff(before, after)
    gray = cv2.cvtColor(diff, cv2.COLOR_BGR2GRAY)
    norm = cv2.normalize(gray, None, 0, 255, cv2.NORM_MINMAX)

    # Colour heatmap and overlay on AFTER frame
    heat_raw = cv2.applyColorMap(norm, cv2.COLORMAP_JET)
    overlay = cv2.addWeighted(after, 0.6, heat_raw, 0.4, 0)

    # Optionally draw rectangles onto heatmap for debugging
    for (x, y, w, h) in boxes:
        cv2.rectangle(
            overlay,
            (x, y),
            (x + w, y + h),
            (0, 0, 255),
            2,
        )

    return overlay, float(score), boxes


# -------------------------------------------------
# Crack / wear / debris stubs
# -------------------------------------------------

# If you later plug in real models, hook them up here.
# For now these just produce stable-ish pseudo confidences.

def crack_infer(image: np.ndarray) -> float:
    """Pseudo crack confidence 0.3 – 0.9."""
    low, high = 0.3, 0.9
    return random.uniform(low, high)


def wear_infer(image: np.ndarray) -> float:
    """Pseudo wear confidence 0.2 – 0.85."""
    low, high = 0.2, 0.85
    return random.uniform(low, high)


class _DummyBox:
    def __init__(self, x, y, w, h, conf=0.55):
        self._xyxy = np.array([[x, y, x + w, y + h]], dtype=np.float32)
        self.confidence = conf

    @property
    def xyxy(self):
        return self._xyxy


class _DummyResult:
    def __init__(self, w, h):
        # Single box just to keep compatibility; we mostly rely on diff boxes now.
        bw = int(w * 0.2)
        bh = int(h * 0.2)
        x = int(w * 0.25)
        y = int(h * 0.25)
        self.boxes = [_DummyBox(x, y, bw, bh)]


def yolo(image: np.ndarray):
    """
    Placeholder YOLO interface.

    Returns a list with one result object that has a `.boxes` list.
    Real YOLO can be wired in later – your backend only expects
    `results[0].boxes[i].xyxy` & `.confidence`.
    """
    if image is None:
        return []

    h, w = image.shape[:2]
    return [_DummyResult(w, h)]
