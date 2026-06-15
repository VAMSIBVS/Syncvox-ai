# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-06-15

### Added
- **Core Translation Pipeline:** Audio extraction, Whisper transcription, MarianMT translation.
- **Voice Generation:** Integration with Edge-TTS for free fallback and placeholder support for premium ElevenLabs TTS.
- **Video Processing:** Timing-preserved audio dubbing and FFmpeg video merging.
- **Frontend UI:** Built a premium, monochrome black-and-white React UI with Framer Motion animations.
- **Language Support:** Added Spanish, French, German, Italian, and Portuguese.
- **Demo Mode:** Added a functional demo mode that bypasses paid API keys.
- **Documentation:** Added README, CONTRIBUTING, PROJECT_STRUCTURE, and RELEASE_NOTES for open source launch.

### Changed
- Re-architected frontend from standard Vite template to a custom SaaS-style dashboard.
- Removed neon glows in favor of a clean, minimalist aesthetic.

### Fixed
- Fixed audio timing mismatches during the FFmpeg merge step.
- Resolved CORS issues between Vite frontend and FastAPI backend during local development.
