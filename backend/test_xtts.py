from TTS.api import TTS
import os

os.environ["COQUI_TOS_AGREED"] = "1"

print("Loading XTTS model...")
tts = TTS(model_name="tts_models/multilingual/multi-dataset/xtts_v2")

# Create a dummy sample.wav if it doesn't exist
if not os.path.exists("sample.wav"):
    import wave
    import struct
    print("Creating dummy sample.wav for testing...")
    with wave.open("sample.wav", "w") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(16000)
        # Write 1 second of silence
        for _ in range(16000):
            f.writeframes(struct.pack('h', 0))

print("Generating speech...")
tts.tts_to_file(
    text="Hola amigo, esto es una prueba.",
    file_path="test.wav",
    speaker_wav="sample.wav",
    language="es"
)

print("DONE")
