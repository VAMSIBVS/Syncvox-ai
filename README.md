# SyncVox AI

[![Python](https://img.shields.io/badge/Python-3.10+-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-green.svg)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18.0+-61DAFB.svg)](https://reactjs.org/)
[![FFmpeg](https://img.shields.io/badge/FFmpeg-Ready-orange.svg)](https://ffmpeg.org/)
[![AI Translation](https://img.shields.io/badge/AI-Translation-purple.svg)]()
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

**AI Video Translation & Voice Dubbing Platform with Multi-Language Support, Neural Voices, and Optional Lip Sync.**

SyncVox AI is an AI-powered video translation and dubbing platform supporting multilingual speech translation, neural voice synthesis, timing-preserved audio alignment, and optional AI lip-sync.

---

## 🌟 Features

* **Video Upload:** Seamlessly upload MP4, MOV, or AVI files.
* **Whisper Transcription:** Highly accurate audio extraction and speech-to-text.
* **MarianMT Translation:** Fast and precise machine translation models.
* **Multi-language Support:** Translate to Spanish, French, German, Italian, and Portuguese.
* **Neural Voices:** Select between high-quality Male and Female voices.
* **Edge-TTS Integration:** Built-in free tier for voice generation.
* **Timing-Preserved Dubbing:** Keeps translated audio aligned with the original video length.
* **FFmpeg Audio Merging:** Flawlessly stitches generated audio back into the video.
* **Side-by-Side Preview:** Instantly compare the original English video with the newly dubbed version.
* **Modern Web UI:** Premium, minimal black-and-white React frontend with Framer Motion animations.
* **Demo Mode:** Out-of-the-box working mode without requiring paid API keys.

---

## 📸 Screenshots

*(Placeholders for screenshots)*

<div align="center">
  <img src="https://via.placeholder.com/800x450/111111/FFFFFF?text=SyncVox+AI+Upload+Dashboard" alt="Upload Dashboard" width="45%" />
  <img src="https://via.placeholder.com/800x450/111111/FFFFFF?text=Processing+Pipeline" alt="Processing Pipeline" width="45%" />
  <br/>
  <img src="https://via.placeholder.com/800x450/111111/FFFFFF?text=Results+&+Video+Preview" alt="Results Preview" width="60%" />
</div>

---

## 🚀 Installation Guide

### Prerequisites
- **Python 3.10+**
- **Node.js 18+**
- **FFmpeg** installed and added to your system PATH.

### 1. Backend Setup

Navigate to the `backend` directory and set up the Python environment:

```bash
cd backend
python -m venv .venv

# Activate the virtual environment:
# On Windows:
.venv\Scripts\activate
# On macOS/Linux:
source .venv/bin/activate

# Install dependencies:
pip install -r requirements.txt
```

### 2. Frontend Setup

Navigate back to the root directory and set up the React frontend:

```bash
# In the project root (where package.json is located)
npm install
```

---

## 💻 Running the Project

You will need two terminal windows open to run the backend and frontend simultaneously.

**Terminal 1 (Backend):**
```bash
cd backend
# Make sure your virtual environment is active
uvicorn main:app --reload --port 8000
```

**Terminal 2 (Frontend):**
```bash
# In the project root
npm run dev
```

Open your browser and navigate to `http://localhost:5173`.

---

## 🔑 Environment Variables & API Keys

SyncVox AI features a dynamic API key system built into the frontend interface. You do not need to hardcode `.env` files for the core translation if you use the UI.

If you choose to use **Live AI Mode**, you can provide the following keys in the UI settings:
- `OpenAI API Key` (for advanced Whisper / GPT-4 translation)
- `ElevenLabs API Key` (for premium voice cloning)
- `Replicate Token` (for MuseTalk lip-sync generation)

Keys are safely stored in your browser's `localStorage` and sent directly to the backend.

### ⚡ Demo Mode
By default, SyncVox AI runs in **Demo Mode**. This utilizes completely free, local/open-source fallback models (like `gTTS` and `Edge-TTS`) so you can test the entire pipeline without spending a dime on API credits.

---

## 🌍 Supported Languages

- English (Source) -> Spanish (Español)
- English (Source) -> French (Français)
- English (Source) -> German (Deutsch)
- English (Source) -> Italian (Italiano)
- English (Source) -> Portuguese (Português)

---

## 🏗 Architecture Overview

**Frontend:**
- **React + Vite** for blazing fast UI rendering.
- **Tailwind CSS** for the premium monochrome aesthetic.
- **Framer Motion** for spring-physics animations.
- Polls the backend session endpoint to update progress steps in real-time.

**Backend:**
- **FastAPI** for asynchronous, high-performance API endpoints.
- **Pipeline Architecture:** Extracts audio -> Transcribes -> Translates -> Generates Voice -> Adjusts Tempo -> Merges via FFmpeg.
- Handles local file management safely within `uploads/` and `outputs/` directories.

---

## 🗺 Roadmap & Future Lip Sync Support

**Current Working Features:**
- [x] Video Upload & Validation
- [x] Whisper Transcription
- [x] MarianMT Translation
- [x] Neural Voices & Edge-TTS Integration
- [x] Timing-Preserved Dubbing via FFmpeg
- [x] Side-by-Side Video Preview
- [x] Modern Web UI & Demo Mode

**Known Future Features:**
- [ ] **MuseTalk Lip Sync:** True visual lip-sync adjustments based on translated audio.
- [ ] Premium Voice Cloning (ElevenLabs Deep Clone)
- [ ] Batch Processing
- [ ] API Access for external developers
- [ ] Cloud Deployment guides (AWS, GCP, Vercel)

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

Developed by [VAMSIBVS](https://github.com/VAMSIBVS).
