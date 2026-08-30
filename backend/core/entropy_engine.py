from __future__ import annotations
import time
from collections import deque
from dataclasses import dataclass
from enum import Enum
from typing import Deque, Tuple
import cv2
import numpy as np

class ThreatLevel(str, Enum):
    CLEAN = "CLEAN"
    TRANSIENT_SEU = "TRANSIENT_SEU"
    SUSPICIOUS = "SUSPICIOUS"
    ADVERSARIAL = "ADVERSARIAL_PATCH_ATTACK"

@dataclass
class AnalysisResult:
    status: ThreatLevel
    risk_score: float
    entropy: float
    laplacian_var: float
    wavelet_energy: float
    terrain_complexity: float
    execution_time_ms: float
    heatmap: np.ndarray

class SpatialEntropyEngine:
    def __init__(self, history_len: int = 5) -> None:
        self._history: Deque[float] = deque(maxlen=history_len)

    def analyze(self, image_np: np.ndarray) -> AnalysisResult:
        start = time.perf_counter()
        gray = cv2.cvtColor(image_np, cv2.COLOR_BGR2GRAY) if len(image_np.shape) == 3 else image_np

        entropies, entropy_var = self._patch_entropy(gray)
        lap_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
        hh_energy = self._dwt_hh_energy(gray)
        terrain_c = self._terrain_complexity(gray, entropies)
        
        risk = self._compute_risk(lap_var, entropy_var, hh_energy, terrain_c)
        self._history.append(risk)
        
        status = self._classify(risk)
        heatmap = self._build_heatmap(gray)
        elapsed = (time.perf_counter() - start) * 1000.0

        return AnalysisResult(
            status=status, risk_score=risk, entropy=float(np.mean(entropies)),
            laplacian_var=lap_var, wavelet_energy=hh_energy, terrain_complexity=terrain_c,
            execution_time_ms=elapsed, heatmap=heatmap
        )

    def _patch_entropy(self, gray: np.ndarray) -> Tuple[np.ndarray, float]:
        patches = np.lib.stride_tricks.as_strided(gray, shape=(32, 32, 16, 16), strides=(gray.strides[0]*16, gray.strides[1]*16, gray.strides[0], gray.strides[1]))
        entropies = []
        for row in patches:
            for patch in row:
                hist, _ = np.histogram(patch.ravel(), bins=16, range=(0, 256))
                p = hist / hist.sum()
                p = p[p > 0]
                entropies.append(-np.sum(p * np.log2(p)))
        arr = np.array(entropies, dtype=np.float32)
        return arr, float(np.var(arr))

    def _dwt_hh_energy(self, gray: np.ndarray) -> float:
        hp = np.array([-0.7071, 0.7071], dtype=np.float32)
        tmp = cv2.filter2D(gray.astype(np.float32), -1, hp.reshape(1, -1))
        return float(np.mean(np.square(cv2.filter2D(tmp, -1, hp.reshape(-1, 1)))))

    def _terrain_complexity(self, gray: np.ndarray, patch_e: np.ndarray) -> float:
        edges = cv2.Canny(gray, 50, 150)
        return float(np.clip(1.0 + ((np.count_nonzero(edges)/edges.size) * 2.5) + (np.std(patch_e) * 0.5), 1.0, 3.0))

    def _compute_risk(self, lap: float, ent_var: float, hh: float, tc: float) -> float:
        score = (min(lap/(450.0*tc), 1.0)*35.0) + (min(ent_var/(1.1*tc), 1.0)*30.0) + (min(hh/(180.0*tc), 1.0)*35.0)
        return float(np.clip(score, 0.0, 100.0))

    def _classify(self, risk: float) -> ThreatLevel:
        if risk <= 35.0: return ThreatLevel.CLEAN
        if risk > 65.0:
            return ThreatLevel.TRANSIENT_SEU if sum(1 for r in self._history if r > 65.0) == 1 else ThreatLevel.ADVERSARIAL
        return ThreatLevel.SUSPICIOUS

    def _build_heatmap(self, gray: np.ndarray) -> np.ndarray:
        lap = np.abs(cv2.Laplacian(gray, cv2.CV_32F))
        blurred = cv2.GaussianBlur(lap, (15, 15), 0)
        return cv2.normalize(blurred, None, 0, 255, cv2.NORM_MINMAX).astype(np.uint8)