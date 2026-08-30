import cv2
import numpy as np
import pywt

class WaveletSanitizer:
    """
    Sub-10ms 2D Discrete Wavelet Transform (DWT) Denoiser.
    Decomposes frames using biorthogonal wavelets, applies soft-thresholding 
    to high-frequency sub-bands (cH, cV, cD) to strip adversarial noise, 
    and reconstructs the clean payload.
    """

    @staticmethod
    def sanitize_frame(gray_img: np.ndarray, wavelet: str = "bior1.3", level: int = 1) -> np.ndarray:
        if gray_img is None or gray_img.size == 0:
            return gray_img

        # Normalize to float32 [0.0, 1.0]
        img_float = gray_img.astype(np.float32) / 255.0

        # Perform 2D Discrete Wavelet Transform
        coeffs = pywt.wavedec2(img_float, wavelet=wavelet, level=level)
        cA, (cH, cV, cD) = coeffs

        # Estimate noise standard deviation (sigma) using Median Absolute Deviation (MAD) of cD
        sigma = np.median(np.abs(cD)) / 0.6745

        # Calculate Donoho-Johnstone Universal Threshold
        threshold = sigma * np.sqrt(2 * np.log(img_float.size))

        # Apply soft thresholding to high-frequency detail sub-bands
        cH_t = pywt.threshold(cH, value=threshold, mode="soft")
        cV_t = pywt.threshold(cV, value=threshold, mode="soft")
        cD_t = pywt.threshold(cD, value=threshold, mode="soft")

        # Reconstruct image via Inverse 2D DWT
        coeffs_t = [cA, (cH_t, cV_t, cD_t)]
        reconstructed = pywt.waverec2(coeffs_t, wavelet=wavelet)

        # Clip values to valid [0, 255] range and convert back to uint8
        sanitized = np.clip(reconstructed * 255.0, 0, 255).astype(np.uint8)

        # Match dimensions to original input size
        if sanitized.shape != gray_img.shape:
            sanitized = cv2.resize(sanitized, (gray_img.shape[1], gray_img.shape[0]))

        return sanitized