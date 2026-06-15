import os
import uuid
from typing import Dict, Any, Optional
from fastapi import FastAPI, UploadFile, File, Form, BackgroundTasks, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel
import shutil
# Import pipeline functionalities
from pipeline import init_session, execute_pipeline, sessions_db

app = FastAPI(title="AI Video Translator & Lip-Sync Backend API")

# Configure CORS so frontend can communicate
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For local development, allow all origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Setup directories
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")
OUTPUTS_DIR = os.path.join(BASE_DIR, "outputs")
os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(OUTPUTS_DIR, exist_ok=True)

from fastapi.staticfiles import StaticFiles
app.mount("/outputs", StaticFiles(directory="outputs"), name="outputs")

class ProcessRequest(BaseModel):
    session_id: str
    target_lang: str = "Spanish"
    voice_id: str = "male"
    openai_key: Optional[str] = ""
    elevenlabs_key: Optional[str] = ""
    replicate_key: Optional[str] = ""
    is_demo: bool = True
    enable_lip_sync: bool = False

@app.get("/api/health")
def health_check():
    return {"status": "healthy", "service": "AI Lip-Sync Translation Engine"}

@app.post("/api/upload")
async def upload_video(file: UploadFile = File(...)):
    # Validate file type
    if not file.filename.lower().endswith(('.mp4', '.mov', '.avi', '.mkv')):
        raise HTTPException(status_code=400, detail="Invalid file type. Please upload a video file (.mp4, .mov, .avi, .mkv).")
    
    # Create session id and save file
    session_id = str(uuid.uuid4())
    file_ext = os.path.splitext(file.filename)[1]
    saved_filename = f"{session_id}_original{file_ext}"
    filepath = os.path.join(UPLOAD_DIR, saved_filename)
    
    try:
        with open(filepath, "wb") as buffer:
            shutil_copy = file.file
            # Read and write chunks
            while True:
                chunk = shutil_copy.read(1024 * 1024)
                if not chunk:
                    break
                buffer.write(chunk)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save video: {str(e)}")
        
    # Initialize pipeline session
    session = init_session(session_id, file.filename, filepath)
    
    return {
        "session_id": session_id,
        "filename": file.filename,
        "status": "uploaded",
        "video_url": f"/api/session/{session_id}/video/original"
    }

@app.post("/api/process")
async def process_video(request: ProcessRequest, background_tasks: BackgroundTasks):
    session_id = request.session_id
    if session_id not in sessions_db:
        raise HTTPException(status_code=404, detail="Session not found.")
        
    session = sessions_db[session_id]
    if session["status"] == "processing":
        return {"status": "processing", "message": "Already processing."}
        
    # Update session language and voice
    session["target_lang"] = request.target_lang
    session["voice_id"] = request.voice_id
    
    api_keys = {
        "openai": request.openai_key,
        "elevenlabs": request.elevenlabs_key,
        "replicate": request.replicate_key
    }
    
    # Run pipeline in FastAPI background task
    background_tasks.add_task(
        execute_pipeline,
        session_id=session_id,
        api_keys=api_keys,
        is_demo=request.is_demo,
        enable_lip_sync=request.enable_lip_sync
    )
    
    return {"status": "started", "session_id": session_id}

@app.get("/api/status/{session_id}")
def get_status(session_id: str):
    if session_id not in sessions_db:
        raise HTTPException(status_code=404, detail="Session not found.")
    return sessions_db[session_id]

@app.get("/api/session/{session_id}/video/{video_type}")
def get_video_stream(session_id: str, video_type: str):
    if session_id not in sessions_db:
        raise HTTPException(status_code=404, detail="Session not found.")
        
    session = sessions_db[session_id]
    
    if video_type == "original":
        path = session["filepath"]
    elif video_type == "dubbed":
        path = session.get("dubbed_video_path")
        if not path or not os.path.exists(path):
            raise HTTPException(status_code=404, detail="Dubbed video not ready or not found.")
    elif video_type == "lipsynced":
        path = session.get("lipsynced_video_path")
        if not path or not os.path.exists(path):
            raise HTTPException(status_code=404, detail="Lip-synced video not ready or not found.")
    else:
        raise HTTPException(status_code=400, detail="Invalid video type requested.")
        
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="Video file does not exist on server.")
        
    # Return video file as streaming response or file response
    # FileResponse handles chunking, HTTP range requests, and mimetype automatically
    return FileResponse(path, media_type="video/mp4", filename=os.path.basename(path))

@app.get("/api/download/{session_id}")
def download_video(session_id: str):
    if session_id not in sessions_db:
        raise HTTPException(status_code=404, detail="Session not found.")
        
    session = sessions_db[session_id]
    
    # Prefer lipsynced if it exists, fallback to dubbed
    path = session.get("lipsynced_video_path") or session.get("dubbed_video_path")
    
    if not path or not os.path.exists(path):
        raise HTTPException(status_code=404, detail="Processed video is not ready for download.")
        
    # Force direct attachment download
    return FileResponse(
        path,
        media_type="application/octet-stream",
        filename=f"translated_{session['filename']}"
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8080, reload=True)
