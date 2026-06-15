# Project Structure

SyncVox AI is structured as a monorepo containing both the React frontend and the FastAPI backend.

```text
syncvox-ai/
│
├── backend/                   # Python FastAPI Backend
│   ├── main.py                # Main FastAPI application & API endpoints
│   ├── pipeline.py            # Core AI processing pipeline (Transcription, Translation, TTS)
│   ├── requirements.txt       # Python dependencies
│   ├── uploads/               # Temporary directory for uploaded user videos (gitignored)
│   └── outputs/               # Temporary directory for generated videos/audio (gitignored)
│
├── src/                       # React Frontend Source
│   ├── App.jsx                # Main React application component (UI & State)
│   ├── index.css              # Global styles, Tailwind directives, and custom animations
│   ├── main.jsx               # React DOM entry point
│   └── backup/                # Backups of previous iterations
│
├── public/                    # Static assets
├── index.html                 # HTML template for React
├── package.json               # Node.js dependencies and scripts
├── vite.config.js             # Vite configuration and backend proxy settings
│
├── README.md                  # Project documentation
├── LICENSE                    # MIT License
├── CONTRIBUTING.md            # Guidelines for open source contributors
├── CHANGELOG.md               # Record of changes
└── RELEASE_NOTES_v1.md        # Detailed release notes for v1.0
```

## How It Works

1. **Frontend Request:** The React application (`App.jsx`) handles file uploads and user configuration, communicating with the backend via the Vite proxy (`vite.config.js`).
2. **Backend Processing:** The FastAPI server (`main.py`) receives the request, stores the video in `backend/uploads/`, and initiates an asynchronous processing task.
3. **Pipeline Execution:** `pipeline.py` runs through the extraction, transcription, translation, voice synthesis, and FFmpeg merging steps, saving artifacts to `backend/outputs/`.
4. **Polling:** The frontend polls the backend `/api/status/{session_id}` endpoint until the task completes, then renders the results.
