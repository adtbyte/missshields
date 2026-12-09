# Miss Shields

### Intelligent Satellite Image Analysis & Experimental Cyber-Threat Detection

Miss Shields is a research prototype designed to explore satellite image-frame analysis, anomaly scoring, and telemetry inspection through a unified backend and interactive dashboard.

The project combines computer vision, spatial entropy analysis, image denoising, CCSDS packet-header inspection, and optional external satellite data sources to investigate potential anomalies in satellite imagery.

> [!WARNING]
> **Research prototype — not flight-certified or safety-critical.**
>
> Miss Shields is an experimental project. Its heuristic scoring system and anomaly classifications have not been validated against a labeled satellite-image dataset or operational satellite telemetry. It must not be used for spacecraft control, mission-critical decisions, or autonomous threat interception.

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [System Architecture](#system-architecture)
- [How It Works](#how-it-works)
- [Risk Scoring Methodology](#risk-scoring-methodology)
- [Detection Categories](#detection-categories)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Running the Application](#running-the-application)
- [API Documentation](#api-documentation)
- [API Examples](#api-examples)
- [Configuration and Data Sources](#configuration-and-data-sources)
- [Current Limitations](#current-limitations)
- [Testing and Validation](#testing-and-validation)
- [Contributing](#contributing)
- [Future Improvements](#future-improvements)
- [References](#references)
- [License](#license)

---

## Overview

Satellite imagery is increasingly important for earth observation, environmental monitoring, infrastructure analysis, and scientific research.

However, image corruption, transient errors, unusual spatial patterns, and unexpected telemetry values can complicate the interpretation of satellite data.

Miss Shields explores a lightweight approach to analyzing these patterns.

The system currently:

1. Accepts satellite image frames through a REST API.
2. Extracts spatial and statistical image features.
3. Calculates an experimental risk score.
4. Classifies the frame using predefined thresholds and recent score history.
5. Generates a visual heatmap for inspection.
6. Optionally applies wavelet-based image denoising.
7. Retrieves external imagery and telemetry through configured data sources.
8. Displays analysis results through a React dashboard.

The objective is to provide an extensible foundation for experimenting with satellite image analysis and telemetry inspection.

## Key Features

### 1. Spatial Image Analysis

- Patch-based image entropy analysis.
- Laplacian variance calculation.
- High-pass filter response analysis.
- Edge-density estimation.
- Terrain-complexity adjustment.
- Experimental risk scoring.

### 2. Anomaly Classification

The analyzer assigns one of four experimental classifications:

- `CLEAN`
- `SUSPICIOUS`
- `TRANSIENT_SEU`
- `ADVERSARIAL_PATCH_ATTACK`

Classification is based on heuristic thresholds and short-term in-process risk-score history.

### 3. Image Heatmap Generation

The backend generates a heatmap representation of the analyzed frame to help visualize spatial variations.

### 4. Optional Image Sanitization

The application supports an optional denoising pipeline using PyWavelets.

The sanitizer uses a one-level wavelet decomposition with soft thresholding of detail coefficients.

### 5. Satellite Imagery Integration

The application includes an integration with NASA GIBS imagery.

When the imagery request fails, the current implementation can return a synthetic fallback image.

### 6. Telemetry Inspection

The telemetry component includes SatNOGS requests and a CCSDS primary-header parser.

The parser extracts fields such as:

- Application Process Identifier (APID)
- Sequence count
- Packet length
- Experimental CRC indicator

**Note:** The current CRC indicator is not standards-compliant packet CRC validation.

### 7. Interactive Dashboard

The React dashboard provides:

- Image-frame analysis.
- Generated test frames.
- Risk-score visualization.
- Analysis metrics.
- Audit entries.
- Heatmap visualization.

---

## System Architecture

Miss Shields follows a modular architecture separating image processing, API operations, external data retrieval, and frontend visualization.

```mermaid
flowchart TD
    A[Satellite Image Frame] --> B[FastAPI Backend]
    C[Generated Test Frame] --> B
    D[NASA GIBS Imagery] --> B

    B --> E[Image Decoder]
    E --> F[Spatial Entropy Engine]

    F --> G[Entropy Analysis]
    F --> H[Laplacian Variance]
    F --> I[High-Pass Response]
    F --> J[Edge Density]

    G --> K[Risk Score Calculation]
    H --> K
    I --> K
    J --> K

    K --> L[Experimental Classification]
    L --> M[Heatmap Generation]

    B --> N[SatNOGS Telemetry]
    N --> O[CCSDS Header Inspector]

    E --> P[Optional Image Sanitizer]

    M --> Q[API Response]
    O --> Q
    P --> Q

    Q --> R[React Dashboard]
```

### Backend Components

| Component | Responsibility |
|---|---|
| FastAPI | REST API and request handling |
| SpatialEntropyEngine | Image feature extraction and risk scoring |
| CCSDSPacketInspector | CCSDS primary-header parsing |
| WaveletSanitizer | Optional image denoising |
| LiveSatelliteStreamer | External imagery and telemetry requests |

### Frontend Components

The frontend is implemented using React and Vite.

It communicates with the backend through HTTP requests and presents the analysis results through an interactive dashboard.

---

## How It Works

### Step 1: Image Input

The backend accepts an image encoded as a Base64 string.

The image is decoded using Pillow and converted into an OpenCV-compatible representation.

The current entropy-engine implementation is configured for square 512 × 512 image frames.

### Step 2: Feature Extraction

The spatial entropy engine calculates several image characteristics:

**Spatial entropy variance**

Measures variation in local information content across image patches.

**Laplacian variance**

Measures high-frequency intensity changes and can provide an indication of image sharpness and local structural variation.

**High-pass response energy**

Measures the response of high-pass image filters.

**Terrain complexity**

Adjusts the experimental scoring calculation using edge density and entropy variation.

### Step 3: Risk Score Calculation

The extracted features are combined into a heuristic score between 0 and 100.

### Step 4: Classification

The score is evaluated against predefined thresholds and recent in-process history.

The resulting classification is returned to the frontend.

### Step 5: Visualization

The backend generates a heatmap and returns the calculated metrics to the React dashboard.

### Step 6: Optional Sanitization

When requested, the image passes through the optional wavelet denoising pipeline.

The sanitized image is encoded as Base64 and included in the API response.

---

## Risk Scoring Methodology

The current implementation calculates an experimental score using three weighted feature terms and a terrain-complexity adjustment.

The scoring function is:

\[
S = \operatorname{clip}\left(
35\min\left(\frac{V_L}{450T_c},1\right)
+
30\min\left(\frac{V_H}{1.1T_c},1\right)
+
35\min\left(\frac{E_{HP}}{180T_c},1\right),
0,100
\right)
\]

Where:

| Variable | Description |
|---|---|
| \(S\) | Final experimental risk score |
| \(V_L\) | Variance of the Laplacian response |
| \(V_H\) | Variance of patch entropy |
| \(E_{HP}\) | High-pass filter response energy |
| \(T_c\) | Terrain-complexity adjustment |

The terrain-complexity adjustment is calculated as:

\[
T_c = \operatorname{clip}
\left(1+2.5\rho_{edge}+0.5\sigma_H,1,3\right)
\]

Where:

- \(\rho_{edge}\) represents Canny edge density.
- \(\sigma_H\) represents the standard deviation of patch entropy.

The final score is bounded between 0 and 100.

**Important:** These equations describe the current implementation, not a scientifically validated satellite threat-detection model. The constants are experimental and have not been calibrated against a labeled dataset.

---

## Detection Categories

The analyzer currently exposes four classification labels.

| Classification | Description |
|---|---|
| `CLEAN` | Frame falls within the implementation's normal scoring thresholds. |
| `SUSPICIOUS` | Frame exceeds a configured anomaly threshold. |
| `TRANSIENT_SEU` | Experimental classification based on a high score in recent process history. |
| `ADVERSARIAL_PATCH_ATTACK` | Experimental classification for suspicious spatial patterns. |

These labels should be interpreted as heuristic outputs rather than confirmed physical events or cyberattacks.

In particular, a `TRANSIENT_SEU` classification does not establish that radiation caused an anomaly.

---

## Technology Stack

### Backend

- Python 3.10+
- FastAPI
- Uvicorn
- OpenCV
- NumPy
- Pillow
- Pydantic
- PyWavelets
- Requests

### Frontend

- React 18
- Vite
- JavaScript
- Tailwind CSS
- Recharts
- Axios
- Lucide React

### External Data Sources

- NASA GIBS
- SatNOGS

---

## Project Structure

```text
missshields/
│
├── backend/
│   ├── api/
│   │   ├── routes.py
│   │   └── schemas.py
│   │
│   ├── core/
│   │   ├── ccsds_parser.py
│   │   ├── denoiser.py
│   │   ├── entropy_engine.py
│   │   └── telemetry_fetcher.py
│   │
│   └── main.py
│
├── frontend/
│   ├── src/
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
│
├── pyproject.toml
├── run_server.py
├── .gitignore
└── README.md
```

---

## Prerequisites

Ensure the following are installed:

| Requirement | Version |
|---|---|
| Python | 3.10 or newer |
| Node.js | 18 or newer |
| npm | Compatible with installed Node.js |
| Git | Latest stable version |

---

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/adtbyte/missshields.git
```

Navigate into the project:

```bash
cd missshields
```

### 2. Create a Python virtual environment

**Windows:**

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
```

**Linux/macOS:**

```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 3. Install backend dependencies

Install the project and its declared dependencies:

```bash
python -m pip install -e .
```

Install the additional runtime packages currently imported by the backend:

```bash
python -m pip install requests PyWavelets
```

### 4. Install frontend dependencies

```bash
cd frontend
npm install
```

Return to the repository root when installation is complete:

```bash
cd ..
```

---

## Running the Application

The backend and frontend run independently.

### Start the backend

From the repository root:

```bash
python run_server.py
```

The API is available at:

```text
http://127.0.0.1:8001
```

Interactive API documentation:

```text
http://127.0.0.1:8001/docs
```

### Start the frontend

Open a second terminal:

```bash
cd frontend
npm run dev
```

The Vite development server is available at:

```text
http://localhost:5173
```

The frontend is configured to communicate with:

```text
http://127.0.0.1:8001/api/v1
```

---

## API Documentation

All application endpoints are mounted under:

```text
/api/v1
```

### 1. Analyze Image Frame

**Endpoint**

```http
POST /api/v1/analyze
```

Accepts a Base64-encoded image and returns analysis results.

**Request body**

| Parameter | Type | Default | Description |
|---|---|---|---|
| `image` | String | Required | Base64-encoded image |
| `mission` | String | CARTOSAT-3 | Mission identifier |
| `band` | String | RGB | Image band identifier |
| `apply_sanitizer` | Boolean | false | Enable optional image sanitization |

**Response fields**

| Field | Description |
|---|---|
| `status` | Experimental classification |
| `risk_score` | Score between 0 and 100 |
| `entropy` | Entropy metric |
| `laplacian_var` | Laplacian variance |
| `wavelet_energy` | High-pass response energy |
| `terrain_complexity` | Terrain adjustment |
| `execution_time_ms` | Reported analysis execution time |
| `heatmap_base64` | Encoded heatmap |
| `sanitized_base64` | Optional sanitized image |
| `ccsds` | Extracted telemetry header information |

### 2. Live Satellite Feed

**Endpoint**

```http
GET /api/v1/live-feed
```

Requests the configured NASA GIBS imagery source and SatNOGS telemetry source, then analyzes the retrieved or fallback image.

Optional query parameter:

```text
apply_sanitizer=true
```

Example:

```http
GET /api/v1/live-feed?apply_sanitizer=true
```

The current implementation uses a fixed imagery date. Therefore, this endpoint should not be assumed to provide real-time imagery.

---

## API Examples

### Analyze a Base64 image

```bash
curl -X POST http://127.0.0.1:8001/api/v1/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "image": "<BASE64_IMAGE_DATA>",
    "mission": "CARTOSAT-3",
    "band": "RGB",
    "apply_sanitizer": false
  }'
```

Replace `<BASE64_IMAGE_DATA>` with a valid Base64-encoded image.

### Enable sanitization

```bash
curl -X POST http://127.0.0.1:8001/api/v1/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "image": "<BASE64_IMAGE_DATA>",
    "mission": "CARTOSAT-3",
    "band": "RGB",
    "apply_sanitizer": true
  }'
```

### Request live feed analysis

```bash
curl "http://127.0.0.1:8001/api/v1/live-feed"
```

### Request live feed with sanitization

```bash
curl "http://127.0.0.1:8001/api/v1/live-feed?apply_sanitizer=true"
```

---

## Configuration and Data Sources

### NASA GIBS

The imagery integration retrieves satellite imagery through NASA's Global Imagery Browse Services (GIBS).

Current implementation considerations:

- The imagery URL contains a fixed date.
- Imagery availability depends on the requested layer and date.
- Failed imagery requests may return a synthetic fallback image.

NASA GIBS documentation:

https://nasa-gibs.github.io/gibs-api-docs/

### SatNOGS

The telemetry integration uses SatNOGS-related requests to retrieve illustrative telemetry data.

The CCSDS parser extracts primary-header fields.

The current CRC indicator is a heuristic and must not be treated as verified packet integrity.

SatNOGS:

https://satnogs.org/

### External Service Availability

The live-feed endpoint depends on external services and network connectivity.

A successful API response does not necessarily mean that genuine live satellite imagery or validated telemetry was retrieved. Check the returned data and source availability before interpreting results.

---

## Current Limitations

Miss Shields is an evolving research prototype. The following limitations are important when using or extending the project.

### Image Processing

- The entropy engine is configured for 512 × 512 image frames.
- Patch extraction uses fixed dimensions.
- Input dimension validation should be strengthened.
- Scoring thresholds are manually selected.
- No labeled benchmark dataset is currently included.

### Risk Classification

- Classification relies on heuristic thresholds.
- The transient-event classification uses short-term process history.
- The adversarial classification is not supported by a validated adversarial-attack detection model.
- No measured detection accuracy or false-positive rate is currently established.

### Wavelet Processing

- The optional sanitizer uses PyWavelets.
- The reported `wavelet_energy` metric currently comes from OpenCV high-pass filtering, not a discrete wavelet transform.

### CCSDS Parsing

- Primary-header fields are extracted.
- CRC validation is not standards-compliant.
- The parser requires further validation against known-good and corrupted packet samples.

### External Data Sources

- The GIBS integration uses a fixed date.
- Synthetic fallback imagery may be returned when retrieval fails.
- External telemetry retrieval may fail because of network or service availability.

### Dashboard Metrics

- Some dashboard counters use demonstration values.
- Dashboard metrics should not be interpreted as independently measured operational performance.

---

## Testing and Validation

Testing is an important part of making the prototype more reliable.

Recommended validation areas include:

### Image Processing Tests

- Valid 512 × 512 image.
- Unsupported image dimensions.
- Non-square images.
- Empty or malformed image inputs.
- Different image intensity distributions.
- Constant and noisy image frames.

### Entropy Engine Tests

- Patch extraction behavior.
- Entropy calculation.
- Laplacian variance.
- High-pass response.
- Risk-score bounds.
- Classification threshold boundaries.

### CCSDS Parser Tests

- Valid primary headers.
- Incomplete headers.
- Invalid packet lengths.
- Different APIDs.
- Sequence-count extraction.
- Valid and corrupted CRC test vectors once the CRC convention is implemented.

### API Tests

- Valid Base64 image.
- Invalid Base64 input.
- Missing required request fields.
- Sanitizer enabled and disabled.
- External service failures.
- Response schema validation.

Before submitting a contribution, verify that the relevant tests pass and that the fix does not break existing behavior.

---

## Contributing

Contributions are welcome, particularly improvements to image processing, parser correctness, input validation, testing, and external data-source reliability.

### Contribution Workflow

1. Fork the repository.
2. Clone your fork.
3. Create a dedicated feature or bug-fix branch.
4. Reproduce the issue before changing the implementation.
5. Implement a focused fix.
6. Add regression tests.
7. Run the relevant tests.
8. Submit a pull request with a clear explanation.

### Create a branch

```bash
git checkout -b fix/image-validation
```

### Commit changes

```bash
git add .
git commit -m "fix: validate image dimensions before patch extraction"
```

### Push your branch

```bash
git push origin fix/image-validation
```

Then open a pull request against the upstream `main` branch.

### Good First Contributions

Potential areas for improvement include:

- Input validation for image dimensions.
- Safer patch extraction.
- Correct CCSDS CRC verification.
- Improved telemetry parsing tests.
- Configurable NASA GIBS imagery dates.
- Better external-service error handling.
- Dependency management.
- Automated backend tests.
- Frontend handling of API errors.
- Documentation improvements.

Please keep pull requests focused and include tests demonstrating the expected behavior.

---

## Future Improvements

Potential development directions include:

- Configurable image dimensions and patch sizes.
- Standards-compliant CCSDS packet validation.
- More robust telemetry parsing.
- Configurable satellite imagery dates and layers.
- Dataset-driven risk-score calibration.
- Reproducible evaluation benchmarks.
- Improved anomaly classification.
- Structured logging and monitoring.
- Automated unit and integration testing.
- Better separation between real imagery and synthetic fallback data.
- More detailed dashboard audit information.

These are proposed development directions, not currently implemented capabilities.

---

## References

The following publications provide background for techniques explored in this project.

1. Consultative Committee for Space Data Systems (CCSDS). *Space Packet Protocol*, CCSDS Recommended Standard 133.0-B-2, June 2020.

2. Goodfellow, I., Shlens, J., and Szegedy, C. "Explaining and Harnessing Adversarial Examples." International Conference on Learning Representations (ICLR), 2015.

3. Madry, A., et al. "Towards Deep Learning Models Resistant to Adversarial Attacks." International Conference on Learning Representations (ICLR), 2018.

4. Mallat, S. *A Wavelet Tour of Signal Processing: The Sparse Way*. 3rd Edition, Academic Press, 2008.

5. Shannon, C. E. "A Mathematical Theory of Communication." Bell System Technical Journal, 27(3), 379–423, 1948.

6. Donoho, D. L., and Johnstone, I. M. "Ideal Spatial Adaptation by Wavelet Shrinkage." Biometrika, 81(3), 425–455, 1994.

### Technical Documentation

- [FastAPI](https://fastapi.tiangolo.com/)
- [OpenCV](https://docs.opencv.org/)
- [NumPy](https://numpy.org/doc/)
- [PyWavelets](https://pywavelets.readthedocs.io/)
- [React](https://react.dev/)
- [Vite](https://vite.dev/)
- [NASA GIBS](https://nasa-gibs.github.io/gibs-api-docs/)
- [SatNOGS](https://satnogs.org/)

---

## License

No license is currently specified in this repository.

Until a license is added by the repository owner, reuse, modification, and redistribution permissions should not be assumed.

---

**Miss Shields**  
*Exploring intelligent satellite image analysis and experimental anomaly detection.*
