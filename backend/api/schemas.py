from __future__ import annotations
from typing import Literal, Optional
from pydantic import BaseModel, Field

class AnalysisRequest(BaseModel):
    image: str = Field(..., description="Base64 encoded frame string")
    mission: str = Field(default="CARTOSAT-3")
    band: str = Field(default="RGB")
    apply_sanitizer: bool = Field(default=False)

class CCSDSStatus(BaseModel):
    apid: int
    sequence_count: int
    is_valid_crc: bool
    packet_length: int

class AnalysisResponse(BaseModel):
    status: Literal["CLEAN", "TRANSIENT_SEU", "SUSPICIOUS", "ADVERSARIAL_PATCH_ATTACK"]
    risk_score: float = Field(ge=0, le=100)
    entropy: float
    laplacian_var: float
    wavelet_energy: float
    terrain_complexity: float
    execution_time_ms: float
    heatmap_base64: str
    sanitized_base64: Optional[str] = None
    ccsds: CCSDSStatus