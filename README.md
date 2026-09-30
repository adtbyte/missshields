# Miss Shields

Miss Shields is a research prototype for image-frame analysis, risk scoring, and a small React dashboard. It combines local image statistics with optional NASA GIBS imagery and SatNOGS telemetry requests.

> **Prototype notice:** This project has not been validated for satellite operations, flight use, or safety-critical decisions. The repository does not include a reproducible benchmark dataset or benchmark procedure, so latency, detection-rate, and false-alarm claims should not be interpreted as measured results.

## What it currently does

- Accepts a 512 × 512 image frame through the API and calculates an SSPI-style score from patch entropy variance, Laplacian variance, a high-pass filter response, and an edge-density adjustment.
- Labels frames `CLEAN`, `SUSPICIOUS`, `TRANSIENT_SEU`, or `ADVERSARIAL_PATCH_ATTACK` using fixed thresholds and a short in-process history of risk scores.
- Can optionally apply a one-level PyWavelets denoising pass to the image.
- Exposes a live-feed endpoint that requests a configured NASA GIBS tile and SatNOGS telemetry. If the imagery request fails, the backend returns a synthetic fallback image.
- Provides a React/Vite dashboard with generated test frames, analysis results, a risk chart, and audit entries.

These are prototype heuristics, not validated adversarial-attack or radiation-event detectors. The risk label `TRANSIENT_SEU` is inferred from a single high score in the recent process history; it does not establish that radiation caused the event.

## Implementation notes and limitations

- The analyzer's patch extraction is configured for a 512 × 512 frame divided into 16 × 16 patches. Use square 512 × 512 inputs.
- The value reported as wavelet energy is currently calculated with separable OpenCV high-pass filters; it is not produced by a Discrete Wavelet Transform.
- Terrain complexity uses Canny edge density and the standard deviation of patch entropies to adjust the score. These constants are hand-set and have not been calibrated against a labeled dataset.
- The wavelet sanitizer uses `bior1.3` by default, applies soft thresholding to detail coefficients, and is optional.
- The CCSDS parser extracts primary-header fields, but its `is_valid_crc` value is only a nonzero-CRC32 heuristic. It does not perform standards-compliant packet CRC validation. Treat the displayed telemetry fields as illustrative until the parser is corrected and tested against valid packets.
- The NASA GIBS URL in the current implementation contains a fixed date, so it is not necessarily a current/live image. The endpoint can also return a synthetic placeholder when a request fails.
- Metrics shown in the dashboard are not benchmark results; some dashboard counters start with demo values.

## Risk-score calculation

The current implementation computes the score as a weighted sum of three capped terms. Here, $V_H$ is the variance of patch entropies, $V_L$ is the variance of the Laplacian response, $E_{HP}$ is the high-pass filter response energy, and $T_c$ is the terrain-complexity adjustment.

$$
S = \operatorname{clip}\left(
35\min\left(\frac{V_L}{450T_c}, 1\right)
+ 30\min\left(\frac{V_H}{1.1T_c}, 1\right)
+ 35\min\left(\frac{E_{HP}}{180T_c}, 1\right),
0, 100
\right)
$$

The terrain adjustment is calculated from edge density $\rho_{edge}$ and the standard deviation of patch entropy $\sigma_H$:

$$
T_c = \operatorname{clip}\left(1 + 2.5\rho_{edge} + 0.5\sigma_H, 1, 3\right)
$$

These equations describe the code's current scoring heuristic; they do not imply a validated physical or security model.

## Repository layout

```text
missshields/
├── backend/
│   ├── api/
│   │   ├── routes.py
│   │   └── schemas.py
│   ├── core/
│   │   ├── ccsds_parser.py
│   │   ├── denoiser.py
│   │   ├── entropy_engine.py
│   │   └── telemetry_fetcher.py
│   └── main.py
├── frontend/
│   ├── src/
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
├── pyproject.toml
├── run_server.py
└── README.md
```

## Requirements

- Python 3.10 or newer
- Node.js 18 or newer and npm

The Python project metadata does not currently declare all imported runtime packages. Install the project dependencies and the additional `requests` and `PyWavelets` packages explicitly.

## Run locally

### Backend

From the repository root, create and activate a virtual environment, then install the packages and start the API:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -e . requests PyWavelets
python run_server.py
```

On macOS or Linux, activate the environment with:

```bash
source .venv/bin/activate
```

The API listens on `http://127.0.0.1:8001`. Interactive API documentation is available at `http://127.0.0.1:8001/docs`.

### Frontend

In a second terminal, from the repository root:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The frontend is configured to call the backend at `http://127.0.0.1:8001/api/v1`.

## API endpoints

The backend mounts these routes under `/api/v1`:

- `POST /api/v1/analyze` — analyze a base64-encoded image. Set `apply_sanitizer` to `true` to include the optional sanitized image in the response.
- `GET /api/v1/live-feed` — request the configured GIBS tile and telemetry source, then analyze the returned or fallback image. The optional `apply_sanitizer=true` query parameter enables sanitization.

## References

The following publications provide background for some of the techniques explored by this prototype; their inclusion does not indicate compliance or validation:

1. Consultative Committee for Space Data Systems (CCSDS), *Space Packet Protocol*, CCSDS Recommended Standard 133.0-B-2, June 2020.
2. I. Goodfellow, J. Shlens, and C. Szegedy, “Explaining and harnessing adversarial examples,” in *Proc. International Conference on Learning Representations (ICLR)*, 2015.
3. A. Madry et al., “Towards deep learning models resistant to adversarial attacks,” in *Proc. International Conference on Learning Representations (ICLR)*, 2018.
4. S. Mallat, *A Wavelet Tour of Signal Processing: The Sparse Way*, 3rd ed. Academic Press, 2008.
5. C. E. Shannon, “A mathematical theory of communication,” *Bell System Technical Journal*, vol. 27, no. 3, pp. 379–423, July 1948.
6. D. L. Donoho and I. M. Johnstone, “Ideal spatial adaptation by wavelet shrinkage,” *Biometrika*, vol. 81, no. 3, pp. 425–455, 1994.
