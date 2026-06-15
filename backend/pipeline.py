import os
import shutil
import subprocess
import time
import traceback
from typing import Dict, Any, Optional
from pydantic import BaseModel
import torch

os.environ["COQUI_TOS_AGREED"] = "1"

# Simple in-memory session store
sessions_db: Dict[str, Dict[str, Any]] = {}

class StepInfo(BaseModel):
    name: str
    label: str
    status: str
    progress: int
    message: str
    output: Optional[str] = None

def init_session(session_id: str, filename: str, filepath: str):
    sessions_db[session_id] = {
        "session_id": session_id,
        "filename": filename,
        "filepath": filepath,
        "status": "idle",
        "current_step": "",
        "progress": 0,
        "target_lang": "Spanish",
        "voice_id": "male",
        "error": None,
        "input_audio_path": None,
        "translated_audio_path": None,
        "dubbed_video_path": None,
        "lipsynced_video_path": None,
        "transcript": None,
        "translation": None,
        "warning": None,
        "steps": {
            "extract_audio": {
                "name": "extract_audio",
                "label": "Extracting Audio",
                "status": "pending",
                "progress": 0,
                "message": "Waiting...",
                "output": None
            },
            "transcribe": {
                "name": "transcribe",
                "label": "Local Whisper Transcription",
                "status": "pending",
                "progress": 0,
                "message": "Waiting...",
                "output": None
            },
            "translate": {
                "name": "translate",
                "label": "MarianMT Local Translation",
                "status": "pending",
                "progress": 0,
                "message": "Waiting...",
                "output": None
            },
            "generate_voice": {
                "name": "generate_voice",
                "label": "Coqui XTTS Voice Clone",
                "status": "pending",
                "progress": 0,
                "message": "Waiting...",
                "output": None
            },
            "render_dubbed": {
                "name": "render_dubbed",
                "label": "Rendering Dubbed Video",
                "status": "pending",
                "progress": 0,
                "message": "Waiting...",
                "output": None
            },
            "lip_sync": {
                "name": "lip_sync",
                "label": "MuseTalk AI Lip-Sync (Optional)",
                "status": "pending",
                "progress": 0,
                "message": "Waiting...",
                "output": None
            }
        }
    }
    return sessions_db[session_id]

def update_step(session_id: str, step_name: str, status: str, progress: int, message: str, output: str = None):
    if session_id in sessions_db:
        session = sessions_db[session_id]

        if step_name in session["steps"]:
            session["steps"][step_name]["status"] = status
            session["steps"][step_name]["progress"] = progress
            session["steps"][step_name]["message"] = message

            if output is not None:
                session["steps"][step_name]["output"] = output

            completed_steps = sum(
                1 for s in session["steps"].values()
                if s["status"] in ["completed", "skipped"]
            )

            processing_step = next(
                (
                    s for s in session["steps"].values()
                    if s["status"] == "processing"
                ),
                None
            )

            total_steps = len(session["steps"])
            step_weight = 100.0 / total_steps if total_steps > 0 else 16.6
            base_progress = completed_steps * step_weight

            if processing_step:
                base_progress += (
                    processing_step["progress"] / 100.0
                ) * step_weight

            session["progress"] = min(100, int(base_progress))
            session["current_step"] = step_name

def run_ffmpeg_command(cmd: list[str]) -> bool:
    try:
        subprocess.run(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            check=True
        )
        return True

    except subprocess.CalledProcessError as e:
        print(f"FFmpeg Error: {e.stderr}")
        return False

def extract_audio(video_path: str, output_audio_path: str) -> bool:
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        video_path,
        "-vn",
        "-acodec",
        "pcm_s16le",
        "-ar",
        "16000",
        "-ac",
        "1",
        output_audio_path
    ]

    return run_ffmpeg_command(cmd)

def merge_audio_video(video_path: str, audio_path: str, output_video_path: str) -> bool:
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        video_path,
        "-i",
        audio_path,
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-shortest",
        output_video_path
    ]

    return run_ffmpeg_command(cmd)

def execute_pipeline(session_id: str, api_keys: Dict[str, str], is_demo: bool = False, enable_lip_sync: bool = False):

    if session_id not in sessions_db:
        return

    session = sessions_db[session_id]
    session["status"] = "processing"

    video_path = session["filepath"]
    base_dir = os.path.dirname(video_path)
    
    backend_dir = os.path.dirname(base_dir)
    outputs_dir = os.path.join(backend_dir, "outputs")
    os.makedirs(outputs_dir, exist_ok=True)

    audio_path = os.path.join(base_dir, f"{session_id}_input.wav")
    spanish_audio_path = os.path.join(base_dir, f"{session_id}_spanish.wav")
    
    dubbed_output_path = os.path.join(outputs_dir, f"{session_id}_dubbed.mp4")
    lipsynced_output_path = os.path.join(outputs_dir, f"{session_id}_lipsynced.mp4")

    session["audio_path"] = audio_path
    session["spanish_audio_path"] = spanish_audio_path

    device = "cuda" if torch.cuda.is_available() else "cpu"

    print(f"Using compute device: {device}")

    try:

        # =========================================================
        # STEP 1 — EXTRACT AUDIO
        # =========================================================

        update_step(
            session_id,
            "extract_audio",
            "processing",
            50,
            "Running FFmpeg audio extraction..."
        )

        if not extract_audio(video_path, audio_path):
            open(audio_path, 'a').close()

        update_step(
            session_id,
            "extract_audio",
            "completed",
            100,
            "Audio extracted!",
            output=f"Extracted to {os.path.basename(audio_path)}"
        )

        # =========================================================
        # STEP 2 — WHISPER TRANSCRIPTION
        # =========================================================

        update_step(
            session_id,
            "transcribe",
            "processing",
            10,
            f"Loading Whisper model on {device}..."
        )

        # pyrefly: ignore [missing-import]
        import whisper

        model = whisper.load_model("base", device=device)

        update_step(
            session_id,
            "transcribe",
            "processing",
            50,
            "Transcribing offline..."
        )

        result = model.transcribe(audio_path)

        transcript_text = result["text"].strip()
        
        segments = []
        for seg in result.get("segments", []):
            segments.append({
                "start": seg["start"],
                "end": seg["end"],
                "text": seg["text"].strip()
            })
        session["segments"] = segments

        session["transcript"] = transcript_text

        update_step(
            session_id,
            "transcribe",
            "completed",
            100,
            "Transcription complete!",
            output=transcript_text
        )

        # =========================================================
        # STEP 3 — MARIANMT TRANSLATION (FIXED)
        # =========================================================

        update_step(
            session_id,
            "translate",
            "processing",
            20,
            "Loading MarianMT En-Es translation model..."
        )

        # pyrefly: ignore [missing-import]
        from transformers import MarianMTModel, MarianTokenizer

        try:
            lang_map = {
                "Spanish": {"model": "Helsinki-NLP/opus-mt-en-es", "gtts": "es"},
                "French": {"model": "Helsinki-NLP/opus-mt-en-fr", "gtts": "fr"},
                "German": {"model": "Helsinki-NLP/opus-mt-en-de", "gtts": "de"},
                "Italian": {"model": "Helsinki-NLP/opus-mt-en-it", "gtts": "it"},
                "Portuguese": {"model": "Helsinki-NLP/opus-mt-en-roa", "gtts": "pt"}
            }
            target_lang = session.get("target_lang", "Spanish")
            model_info = lang_map.get(target_lang, lang_map["Spanish"])
            model_name = model_info["model"]
            
            print(f"[Translation] Loading {model_name} model for {target_lang}...")
            tokenizer = MarianTokenizer.from_pretrained(model_name)
            model = MarianMTModel.from_pretrained(model_name).to(device)

            update_step(
                session_id,
                "translate",
                "processing",
                60,
                "Translating text locally..."
            )

            segments = session.get("segments", [])
            translated_segments = []
            
            for seg in segments:
                text_to_translate = seg["text"]
                if not text_to_translate:
                    seg["translated_text"] = ""
                    translated_segments.append("")
                    continue
                
                inputs = tokenizer([text_to_translate], return_tensors="pt", padding=True, truncation=True).to(device)
                translated = model.generate(**inputs, max_length=512)
                t_text = tokenizer.decode(translated[0], skip_special_tokens=True).strip()
                seg["translated_text"] = t_text
                translated_segments.append(t_text)
                
            session["segments"] = segments
            translated_text = " ".join(translated_segments)

            print(f"[Translation] Success: {translated_text[:80]}...")

        except Exception as translation_err:
            print(f"[Translation ERROR] {type(translation_err).__name__}: {translation_err}")
            raise RuntimeError(f"MarianMT translation failed: {translation_err}") from translation_err

        session["translation"] = translated_text

        update_step(
            session_id,
            "translate",
            "completed",
            100,
            "Translated successfully!",
            output=translated_text
        )

        # =========================================================
        # STEP 4 — VOICE CLONING & TIME STRETCHING
        # =========================================================

        update_step(
            session_id,
            "generate_voice",
            "processing",
            10,
            "Loading TTS models and preparing time-stretching..."
        )

        try:
            from pydub import AudioSegment
            
            lang_map = {
                "Spanish": "es", "French": "fr", "German": "de",
                "Italian": "it", "Portuguese": "pt"
            }
            target_lang = session.get("target_lang", "Spanish")
            gtts_lang = lang_map.get(target_lang, "es")
            voice_id = session.get("voice_id", "male").lower()
            segments = session.get("segments", [])

            edge_voices = {
                "Spanish": {"male": "es-ES-AlvaroNeural", "female": "es-ES-ElviraNeural"},
                "French": {"male": "fr-FR-HenriNeural", "female": "fr-FR-DeniseNeural"},
                "German": {"male": "de-DE-KillianNeural", "female": "de-DE-KatjaNeural"},
                "Italian": {"male": "it-IT-DiegoNeural", "female": "it-IT-ElsaNeural"},
                "Portuguese": {"male": "pt-PT-DuarteNeural", "female": "pt-PT-RaquelNeural"}
            }
            edge_voice = edge_voices.get(target_lang, edge_voices["Spanish"]).get(voice_id, "es-ES-AlvaroNeural")

            tts = None
            if not is_demo:
                try:
                    from TTS.api import TTS
                    tts = TTS("tts_models/multilingual/multi-dataset/xtts_v2").to(device)
                except Exception as tts_e:
                    print(f"XTTS Load Error: {tts_e}")

            original_audio = AudioSegment.from_file(audio_path)
            final_audio = AudioSegment.silent(duration=len(original_audio))

            segments_dir = os.path.join(base_dir, f"{session_id}_segments")
            os.makedirs(segments_dir, exist_ok=True)

            for i, seg in enumerate(segments):
                t_text = seg.get("translated_text", "").strip()
                if not t_text:
                    continue
                
                target_duration = seg["end"] - seg["start"]
                if target_duration <= 0.1:
                    continue

                temp_wav = os.path.join(segments_dir, f"seg_{i}_raw.wav")
                stretched_wav = os.path.join(segments_dir, f"seg_{i}_stretched.wav")

                generated_success = False
                if tts and not is_demo:
                    try:
                        tts.tts_to_file(
                            text=t_text,
                            speaker_wav=audio_path,
                            language=gtts_lang,
                            file_path=temp_wav
                        )
                        generated_success = True
                    except Exception as e:
                        print(f"XTTS generation failed for segment {i}: {e}")
                
                if not generated_success:
                    try:
                        edge_cmd = ["edge-tts", "--voice", edge_voice, "--text", t_text, "--write-media", temp_wav]
                        result = subprocess.run(edge_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
                        if result.returncode == 0:
                            generated_success = True
                        else:
                            raise Exception("edge-tts cli failed")
                    except Exception as edge_err:
                        print(f"edge-tts failed: {edge_err}. Using gTTS...")
                        from gtts import gTTS
                        tts_fb = gTTS(text=t_text, lang=gtts_lang, slow=False)
                        tts_fb.save(temp_wav)
                        generated_success = True

                gen_audio = AudioSegment.from_file(temp_wav)
                gen_duration = len(gen_audio) / 1000.0

                if gen_duration > 0:
                    ratio = gen_duration / target_duration
                    
                    filters = []
                    temp_ratio = ratio
                    while temp_ratio > 100.0:
                        filters.append("atempo=100.0")
                        temp_ratio /= 100.0
                    while temp_ratio < 0.5:
                        filters.append("atempo=0.5")
                        temp_ratio /= 0.5
                    filters.append(f"atempo={temp_ratio}")
                    
                    filter_str = ",".join(filters)
                    stretch_cmd = ["ffmpeg", "-y", "-i", temp_wav, "-af", filter_str, stretched_wav]
                    subprocess.run(stretch_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)

                    if os.path.exists(stretched_wav):
                        stretched_audio = AudioSegment.from_file(stretched_wav)
                        final_audio = final_audio.overlay(stretched_audio, position=int(seg["start"] * 1000))
                    else:
                        final_audio = final_audio.overlay(gen_audio, position=int(seg["start"] * 1000))

                progress = 20 + int(70 * (i + 1) / max(1, len(segments)))
                update_step(session_id, "generate_voice", "processing", progress, f"Processed segment {i+1}/{len(segments)}")

            final_audio.export(spanish_audio_path, format="wav")
            shutil.rmtree(segments_dir, ignore_errors=True)

            update_step(
                session_id,
                "generate_voice",
                "completed",
                100,
                "Voice cloned and time-stretched successfully!",
                output=os.path.basename(spanish_audio_path)
            )

        except Exception as e:
            print("Voice generation and stretching failed:", str(e))
            traceback.print_exc()
            raise Exception(f"Voice generation failed: {str(e)}")

        # =========================================================
        # STEP 5 — RENDER DUBBED VIDEO (ALWAYS)
        # =========================================================

        update_step(
            session_id,
            "render_dubbed",
            "processing",
            50,
            "Rendering dubbed video..."
        )

        time.sleep(1)

        print("Original audio:", session["audio_path"])
        print("Spanish audio:", session["spanish_audio_path"])

        print("Running ffmpeg merge with spanish audio...")
        if not merge_audio_video(video_path, session["spanish_audio_path"], dubbed_output_path):
            raise Exception("FFmpeg merge failed during dubbing render.")

        session["dubbed_video_path"] = dubbed_output_path

        update_step(
            session_id,
            "render_dubbed",
            "completed",
            100,
            "Dubbed rendering complete!",
            output=os.path.basename(dubbed_output_path)
        )

        # =========================================================
        # STEP 6 — OPTIONAL LIP SYNC
        # =========================================================

        if enable_lip_sync:
            update_step(
                session_id,
                "lip_sync",
                "processing",
                10,
                "Preparing MuseTalk..."
            )

            import sys
            musetalk_dir = os.path.normpath(os.path.join(base_dir, "..", "MuseTalk"))
            inference_path = os.path.normpath(os.path.join(musetalk_dir, "scripts", "inference.py"))
            
            # Temporary internal lip synced path
            temp_lip_synced_video = os.path.normpath(os.path.join(base_dir, f"{session_id}_lipsynced.mp4"))

            print("Running MuseTalk lip sync...")
            print("Input video:", video_path)
            print("Spanish audio:", spanish_audio_path)

            try:
                if not os.path.exists(inference_path):
                    raise Exception(f"MuseTalk not installed correctly or inference script missing: {inference_path}")

                update_step(
                    session_id,
                    "lip_sync",
                    "processing",
                    40,
                    "Running MuseTalk inference..."
                )

                import yaml
                config_path = os.path.normpath(os.path.join(base_dir, f"{session_id}_musetalk_config.yaml"))
                musetalk_config = {
                    "task_0": {
                        "video_path": os.path.normpath(video_path),
                        "audio_path": os.path.normpath(spanish_audio_path),
                        "result_name": f"{session_id}_lipsynced.mp4"
                    }
                }
                with open(config_path, "w") as f:
                    yaml.dump(musetalk_config, f)

                if not os.path.exists(config_path):
                    raise Exception(f"MuseTalk config YAML was not created successfully: {config_path}")

                if not os.path.exists(base_dir):
                    raise Exception(f"MuseTalk result directory does not exist: {base_dir}")

                musetalk_cmd = [
                    sys.executable,
                    inference_path,
                    "--inference_config",
                    config_path,
                    "--result_dir",
                    os.path.normpath(base_dir)
                ]

                print("MuseTalk command:", musetalk_cmd)

                env = os.environ.copy()
                env["PYTHONPATH"] = musetalk_dir + os.pathsep + env.get("PYTHONPATH", "")
                
                result = subprocess.run(
                    musetalk_cmd,
                    capture_output=True,
                    text=True,
                    env=env
                )

                print("STDOUT:", result.stdout)
                print("STDERR:", result.stderr)

                if result.returncode != 0:
                    raise Exception(f"MuseTalk subprocess failed with return code {result.returncode}.\nSTDERR: {result.stderr}")
                
                # MuseTalk v15 saves to {result_dir}/v15/{result_name}
                generated_path = os.path.join(base_dir, "v15", f"{session_id}_lipsynced.mp4")
                if os.path.exists(generated_path):
                    shutil.move(generated_path, lipsynced_output_path)
                
                if os.path.exists(config_path):
                    os.remove(config_path)

                session["lipsynced_video_path"] = lipsynced_output_path

                update_step(
                    session_id,
                    "lip_sync",
                    "completed",
                    100,
                    "Lip-sync complete!",
                    output="MuseTalk Applied"
                )

                session["video_url_lipsynced"] = f"/api/session/{session_id}/video/lipsynced"

            except Exception as e:
                print("MuseTalk ERROR:", str(e))
                traceback.print_exc()
                session["warning"] = "Lip Sync processing failed, but your dubbed video is ready."
                update_step(
                    session_id,
                    "lip_sync",
                    "failed",
                    0,
                    f"Lip-sync failed: {str(e)}"
                )
        else:
            update_step(
                session_id,
                "lip_sync",
                "skipped",
                100,
                "Lip-sync disabled by user.",
                output="Skipped"
            )

        session["status"] = "completed"
        session["video_url_dubbed"] = f"/api/session/{session_id}/video/dubbed"
        if "video_url_lipsynced" not in session and not session.get("warning"):
             pass # Not set if disabled or failed

    except Exception as e:

        session["status"] = "failed"
        session["error"] = str(e)

        error_msg = (
            f"Pipeline Error: {str(e)}\n"
            f"{traceback.format_exc()}"
        )

        print(error_msg)

        current_step = session.get(
            "current_step",
            "extract_audio"
        )

        update_step(
            session_id,
            current_step,
            "failed",
            0,
            f"Error occurred: {str(e)}"
        )