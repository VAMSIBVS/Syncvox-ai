# Release Notes - Version 1.0.0

**Release Date:** June 15, 2026

We are thrilled to announce the official `v1.0.0` release of **SyncVox AI**! 

SyncVox AI is designed to make video translation and voice dubbing accessible, fast, and highly accurate. This release marks our transition to a fully functional open-source platform.

## What's New in v1.0.0

### 🚀 Core Processing Pipeline
- **Accurate Transcription:** Integrated Whisper for high-accuracy speech-to-text.
- **Fast Translation:** Utilizing MarianMT for rapid multi-language translations (Spanish, French, German, Italian, Portuguese).
- **Audio Alignment:** Implemented a timing-preservation system that stretches or compresses translated audio to precisely match the original speaker's timing.
- **FFmpeg Integration:** Automated extraction and merging of audio and video tracks without quality loss.

### 🎨 Premium User Interface
- **Minimalist Aesthetic:** A sleek, black-and-white dark theme designed for professional SaaS use.
- **Interactive Dashboard:** Real-time progress polling, drag-and-drop uploads, and dynamic configuration drawers.
- **Side-by-Side Preview:** Instantly compare the original video with the newly generated dubbed version.

### ⚡ Demo Mode & API Flexibility
- **Zero-Setup Demo:** Run the entire pipeline out of the box using free fallback models (`Edge-TTS`).
- **Live AI Integration:** Securely input your own API keys (OpenAI, ElevenLabs, Replicate) via the UI to unlock premium voices and lip-sync capabilities.

## Future Outlook
As we look beyond v1.0.0, our primary focus will be finalizing the **MuseTalk AI Lip Sync** integration to visually match the speaker's mouth movements to the new translated audio, as well as adding batch processing capabilities.

Thank you for supporting SyncVox AI. We welcome contributions, feedback, and pull requests on GitHub!
