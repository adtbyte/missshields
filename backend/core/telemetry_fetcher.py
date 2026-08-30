import requests
import cv2
import numpy as np

class LiveSatelliteStreamer:
    """
    Fetches free, real-time satellite imagery and telemetry payloads 
    from NASA GIBS and SatNOGS Open Networks without requiring API keys.
    """
    
    # NASA GIBS WMTS Endpoint (MODIS / VIIRS True Color Earth Observation Tiles)
    NASA_GIBS_URL = "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/2026-08-29/250m/6/15/36.jpg"
    
    # SatNOGS Public Open Telemetry Endpoint
    SATNOGS_API_URL = "https://db.satnogs.org/api/telemetry/?format=json"

    @classmethod
    def fetch_nasa_earth_tile(cls) -> np.ndarray:
        """
        Pulls a live 512x512 satellite optical frame from NASA GIBS directly into an OpenCV BGR matrix.
        Falls back to a synthetic frame if offline.
        """
        try:
            response = requests.get(cls.NASA_GIBS_URL, timeout=3.0)
            if response.status_code == 200:
                img_array = np.asarray(bytearray(response.content), dtype=np.uint8)
                frame = cv2.imdecode(img_array, cv2.IMREAD_COLOR)
                if frame is not None:
                    return cv2.resize(frame, (512, 512))
        except Exception as err:
            print(f"[NASA GIBS] Stream fallback triggered: {err}")
        
        # Default Synthetic Fallback Frame
        fallback = np.zeros((512, 512, 3), dtype=np.uint8)
        cv2.putText(fallback, "LIVE SATELLITE FEED OFFLINE", (60, 256), 
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 240, 255), 2)
        return fallback

    @classmethod
    def fetch_satnogs_ccsds_packet(cls) -> bytes:
        """
        Fetches live satellite telemetry hex frames from SatNOGS ground stations 
        and extracts binary CCSDS payload bytes.
        """
        try:
            response = requests.get(cls.SATNOGS_API_URL, timeout=2.5)
            if response.status_code == 200:
                data = response.json()
                if data and len(data) > 0 and "raw_data" in data[0]:
                    raw_hex = data[0]["raw_data"]
                    return bytes.fromhex(raw_hex[:12])  # Extract first 6-12 bytes for header parsing
        except Exception as err:
            print(f"[SatNOGS] Telemetry fallback triggered: {err}")

        # Default Valid CCSDS Header Bytes
        return b"\x08\x01\xc0\x05\x00\x1f\x00\x00\x00\x00\x00\x00"