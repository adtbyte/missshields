import base64
import io
import cv2
import numpy as np
from fastapi import APIRouter, HTTPException
from PIL import Image

from backend.api.schemas import AnalysisRequest, AnalysisResponse
from backend.core.entropy_engine import SpatialEntropyEngine
from backend.core.ccsds_parser import CCSDSPacketInspector
from backend.core.denoiser import WaveletSanitizer
from backend.core.telemetry_fetcher import LiveSatelliteStreamer

router = APIRouter(tags=["miss-shields"])
_engine = SpatialEntropyEngine()
_ccsds = CCSDSPacketInspector()

def _decode_b64(b64_str: str) -> np.ndarray:
    try:
        if "," in b64_str:
            b64_str = b64_str.split(",")[1]
        raw = base64.b64decode(b64_str, validate=True)
        pil_img = Image.open(io.BytesIO(raw)).convert("RGB")
        return cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid payload: {exc}") from exc

def _encode_b64(img: np.ndarray, colorize: bool = True) -> str:
    if colorize:
        img = cv2.applyColorMap(np.clip(img, 0, 255).astype(np.uint8), cv2.COLORMAP_JET)
    elif len(img.shape) == 2:
        img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
        
    _, buf = cv2.imencode(".jpg", img)
    return base64.b64encode(buf.tobytes()).decode("utf-8")

@router.post("/analyze", response_model=AnalysisResponse)
async def analyze_frame(request: AnalysisRequest) -> AnalysisResponse:
    image = _decode_b64(request.image)
    result = _engine.analyze(image)
    
    raw_packet = LiveSatelliteStreamer.fetch_satnogs_ccsds_packet()
    header = _ccsds.parse_header(raw_packet)

    sanitized_b64 = None
    if request.apply_sanitizer:
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        sanitized_gray = WaveletSanitizer.sanitize_frame(gray)
        sanitized_b64 = _encode_b64(sanitized_gray, colorize=False)

    return AnalysisResponse(
        status=result.status.value,
        risk_score=result.risk_score,
        entropy=result.entropy,
        laplacian_var=result.laplacian_var,
        wavelet_energy=result.wavelet_energy,
        terrain_complexity=result.terrain_complexity,
        execution_time_ms=result.execution_time_ms,
        heatmap_base64=_encode_b64(result.heatmap),
        sanitized_base64=sanitized_b64,
        ccsds={
            "apid": header.apid,
            "sequence_count": header.sequence_count,
            "is_valid_crc": header.is_valid_crc,
            "packet_length": header.packet_length
        }
    )

@router.get("/live-feed", response_model=AnalysisResponse)
async def analyze_live_nasa_feed(apply_sanitizer: bool = False) -> AnalysisResponse:
    image = LiveSatelliteStreamer.fetch_nasa_earth_tile()
    result = _engine.analyze(image)
    
    raw_packet = LiveSatelliteStreamer.fetch_satnogs_ccsds_packet()
    header = _ccsds.parse_header(raw_packet)

    sanitized_b64 = None
    if apply_sanitizer:
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        sanitized_gray = WaveletSanitizer.sanitize_frame(gray)
        sanitized_b64 = _encode_b64(sanitized_gray, colorize=False)

    return AnalysisResponse(
        status=result.status.value,
        risk_score=result.risk_score,
        entropy=result.entropy,
        laplacian_var=result.laplacian_var,
        wavelet_energy=result.wavelet_energy,
        terrain_complexity=result.terrain_complexity,
        execution_time_ms=result.execution_time_ms,
        heatmap_base64=_encode_b64(result.heatmap),
        sanitized_base64=sanitized_b64,
        ccsds={
            "apid": header.apid,
            "sequence_count": header.sequence_count,
            "is_valid_crc": header.is_valid_crc,
            "packet_length": header.packet_length
        }
    )