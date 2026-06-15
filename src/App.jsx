import React, { useState, useEffect, useRef } from 'react'
import { 
  Upload, 
  Settings, 
  Volume2, 
  Languages, 
  Play, 
  CheckCircle2, 
  XCircle, 
  ArrowRight, 
  Video, 
  Sliders, 
  Download, 
  RefreshCw,
  Clock,
  Sparkles,
  ChevronRight,
  ShieldCheck,
  Zap,
  Flame,
  FileVideo,
  Mic,
  Globe,
  Wand2,
  Film,
  Layers,
  X,
  ChevronDown,
  AlertTriangle
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import confetti from 'canvas-confetti'

const LANGUAGES = [
  { code: 'Spanish', name: 'Spanish (Español)', native: 'Español', flag: '🇪🇸' },
  { code: 'French', name: 'French (Français)', native: 'Français', flag: '🇫🇷' },
  { code: 'German', name: 'German (Deutsch)', native: 'Deutsch', flag: '🇩🇪' },
  { code: 'Italian', name: 'Italian (Italiano)', native: 'Italiano', flag: '🇮🇹' },
  { code: 'Portuguese', name: 'Portuguese (Português)', native: 'Português', flag: '🇵🇹' }
]

const backend_url = 'http://127.0.0.1:8000'

/* ────── Step icon mapping ────── */
const STEP_ICONS = {
  extract_audio: Mic,
  transcribe: FileVideo,
  translate: Globe,
  generate_voice: Volume2,
  render_dubbed: Film,
  lip_sync: Wand2
}

/* ────── Framer Motion Variants ────── */
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.1 }
  }
}

const itemVariants = {
  hidden: { opacity: 0, y: 16, scale: 0.98 },
  visible: { 
    opacity: 1, y: 0, scale: 1,
    transition: { type: 'spring', stiffness: 300, damping: 24 }
  }
}

const fadeSlide = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -12 },
  transition: { type: 'spring', stiffness: 260, damping: 20 }
}

const scaleIn = {
  initial: { opacity: 0, scale: 0.92 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.92 },
  transition: { type: 'spring', stiffness: 300, damping: 25 }
}

/* ────── Circular Progress Ring ────── */
function ProgressRing({ progress, size = 52, stroke = 4 }) {
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (progress / 100) * circumference

  return (
    <svg width={size} height={size} className="transform -rotate-90">
      <defs>
        <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="50%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        className="progress-ring-bg"
        strokeWidth={stroke}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        className="progress-ring-fill"
        strokeWidth={stroke}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
      />
    </svg>
  )
}

/* ════════════════════════════════════════════
   Main Application Component
   ════════════════════════════════════════════ */

function App() {
  // Application State — IDENTICAL to original
  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [sessionId, setSessionId] = useState(null)
  const [status, setStatus] = useState('idle') // 'idle', 'processing', 'completed', 'failed'
  const [pipelineProgress, setPipelineProgress] = useState(0)
  
  // Pipeline steps state — IDENTICAL
  const [steps, setSteps] = useState({
    extract_audio: { status: 'pending', progress: 0, message: 'Waiting...', label: 'Audio Extraction' },
    transcribe: { status: 'pending', progress: 0, message: 'Waiting...', label: 'Whisper Transcription' },
    translate: { status: 'pending', progress: 0, message: 'Waiting...', label: 'GPT-4 Translation' },
    generate_voice: { status: 'pending', progress: 0, message: 'Waiting...', label: 'Voice Cloning (TTS)' },
    render_dubbed: { status: 'pending', progress: 0, message: 'Waiting...', label: 'Rendering Dubbed Video' },
    lip_sync: { status: 'pending', progress: 0, message: 'Waiting...', label: 'AI Lip-Sync (Optional)' }
  })

  // Transcripts & Translations — IDENTICAL
  const [transcript, setTranscript] = useState('')
  const [translation, setTranslation] = useState('')
  const [audioUrls, setAudioUrls] = useState({ original: '', translated: '' })
  
  // Video URLs — IDENTICAL
  const [originalVideoUrl, setOriginalVideoUrl] = useState('')
  const [translatedVideoUrl, setTranslatedVideoUrl] = useState('')
  const [lipSyncedVideoUrl, setLipSyncedVideoUrl] = useState('')

  // Configurations — IDENTICAL
  const [targetLang, setTargetLang] = useState('Spanish')
  const [voiceId, setVoiceId] = useState('male')
  const [enableLipSync, setEnableLipSync] = useState(false)
  const [isDemo, setIsDemo] = useState(true)
  const [apiKeys, setApiKeys] = useState({
    openai: localStorage.getItem('api_openai') || '',
    elevenlabs: localStorage.getItem('api_elevenlabs') || '',
    replicate: localStorage.getItem('api_replicate') || ''
  })
  
  // UI States — IDENTICAL
  const [showKeysDrawer, setShowKeysDrawer] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [activeTab, setActiveTab] = useState('pipeline') // 'pipeline' | 'results'
  const [errorMsg, setErrorMsg] = useState('')
  const [warningMsg, setWarningMsg] = useState('')

  const fileInputRef = useRef(null)
  const pollIntervalRef = useRef(null)

  // ═══ BUSINESS LOGIC — 100% IDENTICAL TO ORIGINAL ═══

  const handleSaveKeys = (e) => {
    e.preventDefault()
    localStorage.setItem('api_openai', apiKeys.openai)
    localStorage.setItem('api_elevenlabs', apiKeys.elevenlabs)
    localStorage.setItem('api_replicate', apiKeys.replicate)
    setShowKeysDrawer(false)
    
    if (apiKeys.openai || apiKeys.elevenlabs || apiKeys.replicate) {
      setIsDemo(false)
    }
  }

  const triggerFileDialog = () => {
    if (status === 'processing') return
    fileInputRef.current.click()
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    if (status === 'processing') return
    setIsDragging(true)
  }

  const handleDragLeave = () => {
    setIsDragging(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    if (status === 'processing') return
    
    const files = e.dataTransfer.files
    if (files.length > 0) {
      handleFileSelected(files[0])
    }
  }

  const onFileChange = (e) => {
    const files = e.target.files
    if (files.length > 0) {
      handleFileSelected(files[0])
    }
  }

  const handleFileSelected = (selectedFile) => {
    if (!selectedFile.type.startsWith('video/')) {
      alert('Please upload a valid video file (MP4, QuickTime, AVI, etc.)')
      return
    }
    setFile(selectedFile)
    resetState()
    
    const localUrl = URL.createObjectURL(selectedFile)
    setOriginalVideoUrl(localUrl)
  }

  const resetState = () => {
    setSessionId(null)
    setStatus('idle')
    setPipelineProgress(0)
    setTranscript('')
    setTranslation('')
    setTranslatedVideoUrl('')
    setLipSyncedVideoUrl('')
    setErrorMsg('')
    setWarningMsg('')
    setSteps({
      extract_audio: { status: 'pending', progress: 0, message: 'Waiting...', label: 'Audio Extraction' },
      transcribe: { status: 'pending', progress: 0, message: 'Waiting...', label: 'Whisper Transcription' },
      translate: { status: 'pending', progress: 0, message: 'Waiting...', label: 'GPT-4 Translation' },
      generate_voice: { status: 'pending', progress: 0, message: 'Waiting...', label: 'Voice Cloning (TTS)' },
      render_dubbed: { status: 'pending', progress: 0, message: 'Waiting...', label: 'Rendering Dubbed Video' },
      lip_sync: { status: 'pending', progress: 0, message: 'Waiting...', label: 'AI Lip-Sync (Optional)' }
    })
    
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current)
    }
  }

  const handleUploadAndProcess = async () => {
    if (!file) return
    
    setUploading(true)
    setUploadProgress(15)
    setErrorMsg('')

    const formData = new FormData()
    formData.append('file', file)

    try {
      setUploadProgress(45)
      const uploadResponse = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      })

      if (!uploadResponse.ok) {
        const errorData = await uploadResponse.json()
        throw new Error(errorData.detail || 'Failed to upload video.')
      }

      const uploadData = await uploadResponse.json()
      setSessionId(uploadData.session_id)
      setUploadProgress(100)
      setUploading(false)
      
      triggerProcessing(uploadData.session_id)

    } catch (err) {
      console.error(err)
      setErrorMsg(err.message || 'Error occurred during upload.')
      setUploading(false)
      setUploadProgress(0)
    }
  }

  const triggerProcessing = async (sid) => {
    setStatus('processing')
    setActiveTab('pipeline')
    
    try {
      const response = await fetch('/api/process', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          session_id: sid,
          target_lang: targetLang,
          voice_id: voiceId,
          openai_key: apiKeys.openai,
          elevenlabs_key: apiKeys.elevenlabs,
          replicate_key: apiKeys.replicate,
          is_demo: isDemo,
          enable_lip_sync: enableLipSync
        })
      })

      if (!response.ok) {
        const errData = await response.json()
        throw new Error(errData.detail || 'Failed to start AI translation pipeline.')
      }

      startStatusPolling(sid)

    } catch (err) {
      console.error(err)
      setErrorMsg(err.message || 'Error running translation pipeline.')
      setStatus('failed')
    }
  }

  const startStatusPolling = (sid) => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current)
    }

    pollIntervalRef.current = setInterval(async () => {
      try {
        const response = await fetch(`/api/status/${sid}`)
        if (!response.ok) {
          throw new Error('Failed to retrieve processing status.')
        }

        const data = await response.json()
        
        setSteps(data.steps)
        setPipelineProgress(data.progress)
        setStatus(data.status)
        
        if (data.transcript) setTranscript(data.transcript)
        if (data.translation) setTranslation(data.translation)

        if (data.status === 'completed') {
          clearInterval(pollIntervalRef.current)
          setTranslatedVideoUrl(backend_url + data.video_url_dubbed)
          if (data.video_url_lipsynced) {
            setLipSyncedVideoUrl(backend_url + data.video_url_lipsynced)
          }
          if (data.warning) {
            setWarningMsg(data.warning)
          }
          setActiveTab('results')
          
          confetti({
            particleCount: 150,
            spread: 80,
            origin: { y: 0.6 },
            colors: ['#6366f1', '#a855f7', '#10b981', '#3b82f6']
          })
        }

        if (data.status === 'failed') {
          clearInterval(pollIntervalRef.current)
          setErrorMsg(data.error || 'The video translation pipeline failed.')
        }

      } catch (err) {
        console.error("Polling error:", err)
      }
    }, 1000)
  }

  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current)
      }
    }
  }, [])

  // ═══ END BUSINESS LOGIC ═══

  const selectedLang = LANGUAGES.find(l => l.code === targetLang)

  return (
    <div className="relative min-h-screen grid-bg overflow-hidden flex flex-col noise-overlay">
      {/* ═══ Ambient Background Orbs ═══ */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute top-[-15%] left-[-8%] w-[500px] h-[500px] bg-indigo-600/8 rounded-full filter blur-[140px] animate-orb-drift" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[550px] h-[550px] bg-violet-600/6 rounded-full filter blur-[160px] animate-orb-drift" style={{ animationDelay: '-7s' }} />
        <div className="absolute top-[40%] left-[60%] w-[300px] h-[300px] bg-cyan-500/4 rounded-full filter blur-[120px] animate-orb-drift" style={{ animationDelay: '-14s' }} />
      </div>

      {/* ═══ Animated Gradient Accent Bar (top of page) ═══ */}
      <div className="gradient-accent-bar w-full fixed top-0 z-50" />

      {/* ═══ Header ═══ */}
      <motion.header 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
        className="relative z-20 glass-panel border-b border-white/[0.03] sticky top-[3px] px-5 md:px-8 py-3.5 flex items-center justify-between"
      >
        <div className="flex items-center gap-3.5">
          <motion.div 
            whileHover={{ scale: 1.08, rotate: 5 }}
            whileTap={{ scale: 0.95 }}
            className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 via-violet-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/20"
          >
            <Sparkles className="w-5 h-5 text-white animate-spin-slow" />
          </motion.div>
          <div>
            <h1 className="text-lg font-bold tracking-tight bg-gradient-to-r from-white via-slate-200 to-indigo-300 bg-clip-text text-transparent m-0 flex items-center gap-2">
              SyncVox AI 
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gradient-to-r from-indigo-500/15 to-violet-500/15 border border-indigo-500/20 text-indigo-400 tracking-wider uppercase">
                Beta
              </span>
            </h1>
            <p className="text-[11px] text-slate-500 tracking-wide">AI Video Translation & Realistic Lip-Sync</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Mode Indicator Pill */}
          <motion.div 
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => setIsDemo(!isDemo)}
            className={`cursor-pointer hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-xl border text-[11px] font-semibold transition-all duration-300 ${
              isDemo 
                ? 'bg-amber-500/8 border-amber-500/15 text-amber-400/90 hover:bg-amber-500/12' 
                : 'bg-emerald-500/8 border-emerald-500/15 text-emerald-400/90 hover:bg-emerald-500/12'
            }`}
          >
            <Zap className={`w-3.5 h-3.5 ${isDemo ? '' : 'fill-emerald-400 text-emerald-400'}`} />
            <span>{isDemo ? 'Demo Mode' : 'Live AI'}</span>
          </motion.div>

          {/* API Config Button */}
          <motion.button 
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => setShowKeysDrawer(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] hover:border-white/[0.1] hover:bg-white/[0.05] rounded-xl text-[11px] font-semibold text-slate-300 transition-all duration-300 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">API Keys</span>
          </motion.button>
        </div>
      </motion.header>

      {/* ═══ Main Layout ═══ */}
      <main className="relative z-10 flex-1 max-w-[1400px] w-full mx-auto p-4 md:p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
        
        {/* ═══ LEFT COLUMN: Upload & Configure ═══ */}
        <motion.section 
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="lg:col-span-4 flex flex-col gap-5"
        >
          
          {/* ──── Upload Panel ──── */}
          <motion.div variants={itemVariants} className="glass-panel glass-panel-hover rounded-2xl p-5 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-[0.15em] flex items-center gap-2">
                <div className="w-5 h-5 rounded-md bg-indigo-500/10 flex items-center justify-center">
                  <Video className="w-3 h-3 text-indigo-400" />
                </div>
                Source Video
              </h2>
              {file && (
                <span className="text-[10px] text-emerald-400/80 bg-emerald-500/8 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Ready
                </span>
              )}
            </div>
            
            {/* Drag-Drop Zone */}
            <motion.div 
              onClick={triggerFileDialog}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              whileHover={{ scale: status === 'processing' ? 1 : 1.01 }}
              whileTap={{ scale: status === 'processing' ? 1 : 0.99 }}
              className={`upload-zone relative cursor-pointer border-2 border-dashed rounded-xl flex flex-col items-center justify-center p-7 text-center transition-all duration-400 ${
                isDragging 
                  ? 'border-indigo-500/60 bg-indigo-500/8 scale-[0.99]' 
                  : file 
                    ? 'border-indigo-500/20 bg-indigo-950/10' 
                    : 'border-white/[0.06] hover:border-white/[0.12] bg-white/[0.01]'
              }`}
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={onFileChange} 
                className="hidden" 
                accept="video/*" 
              />
              
              <AnimatePresence mode="wait">
                {file ? (
                  <motion.div 
                    key="file-selected"
                    {...fadeSlide}
                    className="w-full flex flex-col items-center"
                  >
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-indigo-500/15 to-violet-500/15 flex items-center justify-center mb-3 border border-indigo-500/10">
                      <CheckCircle2 className="w-5 h-5 text-indigo-400" />
                    </div>
                    <p className="text-[11px] font-semibold text-slate-200 truncate max-w-[200px] mb-0.5">{file.name}</p>
                    <p className="text-[10px] text-slate-500 font-medium">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                    <span className="mt-3 text-[10px] text-indigo-400/80 bg-indigo-500/8 px-3 py-1 rounded-full hover:bg-indigo-500/15 transition-all font-bold uppercase tracking-wider">
                      Change Video
                    </span>
                  </motion.div>
                ) : (
                  <motion.div 
                    key="no-file"
                    {...fadeSlide}
                    className="flex flex-col items-center"
                  >
                    <div className="w-12 h-12 rounded-xl bg-white/[0.03] border border-white/[0.05] flex items-center justify-center mb-4 transition-all">
                      <Upload className="w-5 h-5 text-slate-500" />
                    </div>
                    <p className="text-sm font-semibold text-slate-300 mb-1">Drop your video here</p>
                    <p className="text-[11px] text-slate-500 mb-3">MP4, MOV, or AVI up to 50MB</p>
                    <span className="text-[10px] px-3 py-1 rounded-lg bg-white/[0.04] border border-white/[0.06] text-slate-400 font-medium">
                      or click to browse
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            {/* Video Preview */}
            <AnimatePresence>
              {file && originalVideoUrl && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
                  className="mt-4"
                >
                  <div className="video-container bg-black/40 border border-white/[0.04] aspect-video relative">
                    <video src={originalVideoUrl} controls className="w-full h-full object-cover relative z-[1]" />
                    <span className="absolute top-2.5 left-2.5 z-[2] text-[9px] bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-lg text-slate-300 border border-white/[0.06] font-semibold tracking-wide">
                      Original English
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* ──── Pipeline Settings Panel ──── */}
          <motion.div variants={itemVariants} className="glass-panel glass-panel-hover rounded-2xl p-5 flex flex-col">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-[0.15em] mb-5 flex items-center gap-2">
              <div className="w-5 h-5 rounded-md bg-violet-500/10 flex items-center justify-center">
                <Sliders className="w-3 h-3 text-violet-400" />
              </div>
              Pipeline Settings
            </h2>

            {/* Target Language */}
            <div className="mb-4">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.15em] block mb-2">Target Language</label>
              <div className="relative">
                <select 
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  disabled={status === 'processing'}
                  className="w-full bg-white/[0.03] border border-white/[0.06] focus:border-indigo-500/50 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none transition-all cursor-pointer appearance-none hover:bg-white/[0.05] font-medium"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.flag} {lang.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-3 w-3.5 h-3.5 text-slate-500 pointer-events-none" />
              </div>
            </div>

            {/* Voice Selection */}
            <div className="mb-5">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.15em] block mb-2">Voice Clone</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'male', label: 'Adam', desc: 'Male' },
                  { id: 'female', label: 'Rachel', desc: 'Female' }
                ].map(voice => (
                  <motion.button 
                    key={voice.id}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setVoiceId(voice.id)}
                    disabled={status === 'processing'}
                    className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-[11px] font-semibold cursor-pointer transition-all duration-300 ${
                      voiceId === voice.id 
                        ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400 shadow-inner shadow-indigo-500/5' 
                        : 'bg-white/[0.02] border-white/[0.05] text-slate-400 hover:border-white/[0.1] hover:bg-white/[0.04]'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{voice.label} ({voice.desc})</span>
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Mode Switch Panel */}
            <div className="mb-4 p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.04] flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-300">Engine Mode</span>
                <motion.button 
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setIsDemo(!isDemo)}
                  className={`text-[9px] px-2.5 py-1 rounded-full font-bold cursor-pointer transition-all duration-300 uppercase tracking-wider ${
                    isDemo ? 'bg-amber-500/15 text-amber-400 border border-amber-500/15' : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/15'
                  }`}
                >
                  {isDemo ? 'Demo' : 'Live AI'}
                </motion.button>
              </div>
              <p className="text-[10px] text-slate-500 leading-relaxed">
                {isDemo 
                  ? 'Free gTTS fallback — zero setup required.' 
                  : 'OpenAI Whisper + GPT, ElevenLabs, Replicate cloud.'}
              </p>
            </div>

            {/* Lip Sync Toggle */}
            <div className="mb-5 flex items-center justify-between p-3.5 bg-white/[0.02] border border-white/[0.04] rounded-xl">
              <div className="flex flex-col">
                <span className="text-[11px] font-bold text-slate-300">AI Lip Sync</span>
                <span className="text-[9px] text-slate-500 mt-0.5">MuseTalk post-processing</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  className="sr-only peer" 
                  checked={enableLipSync}
                  onChange={() => setEnableLipSync(!enableLipSync)}
                  disabled={status === 'processing'}
                />
                <div className="w-10 h-[22px] bg-white/[0.06] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-slate-400 after:border-slate-400 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-500/60 peer-checked:after:bg-white" />
              </label>
            </div>

            {/* Process Button */}
            <motion.button 
              whileHover={file && status !== 'processing' && !uploading ? { scale: 1.02, y: -1 } : {}}
              whileTap={file && status !== 'processing' && !uploading ? { scale: 0.98 } : {}}
              onClick={handleUploadAndProcess}
              disabled={!file || status === 'processing' || uploading}
              className={`btn-primary w-full py-3.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2.5 transition-all duration-300 cursor-pointer ${
                !file 
                  ? 'bg-white/[0.04] border border-white/[0.06] text-slate-600 cursor-not-allowed' 
                  : status === 'processing' 
                    ? 'bg-indigo-600/15 border border-indigo-500/20 text-indigo-400'
                    : 'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-lg shadow-indigo-500/20'
              }`}
            >
              {uploading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Uploading ({uploadProgress}%)</span>
                </>
              ) : status === 'processing' ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Processing… ({pipelineProgress}%)</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Translate & Lip-Sync</span>
                </>
              )}
            </motion.button>

            {/* Error Message */}
            <AnimatePresence>
              {errorMsg && (
                <motion.div 
                  {...fadeSlide}
                  className="mt-4 p-3.5 rounded-xl bg-rose-500/8 border border-rose-500/15 flex gap-2.5 text-rose-400 text-xs"
                >
                  <XCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <p className="font-medium">{errorMsg}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

        </motion.section>

        {/* ═══ RIGHT COLUMN: Pipeline / Results ═══ */}
        <motion.section 
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}
          className="lg:col-span-8 flex flex-col gap-5"
        >
          
          {/* ──── Tab Navigation ──── */}
          <div className="flex bg-white/[0.02] border border-white/[0.04] rounded-xl p-1 self-start">
            {[
              { key: 'pipeline', icon: RefreshCw, label: 'Processing', spinning: status === 'processing' },
              { key: 'results', icon: Video, label: 'Results', disabled: !translatedVideoUrl }
            ].map(tab => (
              <motion.button
                key={tab.key}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  if (tab.key === 'results' && !translatedVideoUrl) return
                  setActiveTab(tab.key)
                }}
                disabled={tab.disabled}
                className={`relative px-5 py-2.5 rounded-lg text-[11px] font-bold flex items-center gap-2 cursor-pointer transition-all duration-300 ${
                  tab.disabled 
                    ? 'opacity-30 cursor-not-allowed' 
                    : activeTab === tab.key 
                      ? 'text-white' 
                      : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {activeTab === tab.key && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute inset-0 bg-gradient-to-r from-indigo-600/80 to-violet-600/80 rounded-lg"
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                  />
                )}
                <span className="relative z-10 flex items-center gap-2">
                  <tab.icon className={`w-3.5 h-3.5 ${tab.spinning ? 'animate-spin' : ''}`} />
                  {tab.label}
                </span>
              </motion.button>
            ))}
          </div>

          {/* ──── Tab Content ──── */}
          <AnimatePresence mode="wait">
            {activeTab === 'pipeline' ? (
              /* ══════ PIPELINE VIEW ══════ */
              <motion.div 
                key="pipeline"
                {...scaleIn}
                className="glass-panel rounded-2xl p-6 flex flex-col flex-1"
              >
                {/* Progress Summary Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-5 border-b border-white/[0.04]">
                  <div>
                    <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                      <Layers className="w-4 h-4 text-indigo-400" />
                      Execution Pipeline
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">Step-by-step AI processing</p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block">Progress</span>
                      <span className="text-xl font-extrabold bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">{pipelineProgress}%</span>
                    </div>
                    <ProgressRing progress={pipelineProgress} />
                  </div>
                </div>

                {/* Steps Grid */}
                <motion.div 
                  variants={containerVariants}
                  initial="hidden"
                  animate="visible"
                  className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1"
                >
                  {Object.entries(steps).map(([key, step], index) => {
                    if (key === 'lip_sync' && !enableLipSync && status === 'idle') return null;
                    const isPending = step.status === 'pending'
                    const isProcessing = step.status === 'processing'
                    const isCompleted = step.status === 'completed'
                    const isSkipped = step.status === 'skipped'
                    const isFailed = step.status === 'failed'
                    const StepIcon = STEP_ICONS[key] || Clock

                    return (
                      <motion.div 
                        key={key}
                        variants={itemVariants}
                        className={`step-card relative border rounded-xl p-4 flex gap-3.5 ${
                          isProcessing 
                            ? 'bg-indigo-500/5 border-indigo-500/20' 
                            : isCompleted || isSkipped
                              ? 'bg-emerald-500/3 border-emerald-500/10' 
                              : isFailed 
                                ? 'bg-rose-500/3 border-rose-500/10' 
                                : 'bg-white/[0.01] border-white/[0.04]'
                        } ${isSkipped ? 'opacity-50' : ''}`}
                      >
                        {/* Step Number */}
                        <span className="absolute top-3 right-3.5 text-[9px] font-bold text-slate-700 tabular-nums">
                          {String(index + 1).padStart(2, '0')}
                        </span>

                        {/* Step Icon */}
                        <div className="flex-shrink-0">
                          <motion.div 
                            animate={isProcessing ? { scale: [1, 1.05, 1] } : {}}
                            transition={{ repeat: Infinity, duration: 2 }}
                            className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                              isProcessing 
                                ? 'bg-indigo-500/15 text-indigo-400' 
                                : isCompleted || isSkipped
                                  ? 'bg-emerald-500/15 text-emerald-400' 
                                  : isFailed 
                                    ? 'bg-rose-500/15 text-rose-400' 
                                    : 'bg-white/[0.04] text-slate-600'
                            }`}
                          >
                            {isCompleted || isSkipped ? (
                              <CheckCircle2 className="w-4 h-4" />
                            ) : isFailed ? (
                              <XCircle className="w-4 h-4" />
                            ) : isProcessing ? (
                              <RefreshCw className="w-4 h-4 animate-spin" />
                            ) : (
                              <StepIcon className="w-4 h-4" />
                            )}
                          </motion.div>
                        </div>

                        {/* Step Content */}
                        <div className="flex-1 min-w-0">
                          <h4 className={`text-[11px] font-bold ${
                            isProcessing ? 'text-indigo-300' : isCompleted ? 'text-emerald-300' : isFailed ? 'text-rose-300' : 'text-slate-400'
                          }`}>{step.label}</h4>
                          
                          <p className="text-[10px] text-slate-500 truncate mt-0.5">
                            {step.message}
                          </p>

                          {/* Step progress bar */}
                          {isProcessing && (
                            <div className="w-full h-1 bg-white/[0.04] rounded-full overflow-hidden mt-2.5">
                              <motion.div 
                                className="h-full animate-shimmer rounded-full"
                                initial={{ width: 0 }}
                                animate={{ width: `${step.progress}%` }}
                                transition={{ duration: 0.5 }}
                              />
                            </div>
                          )}

                          {/* Output result */}
                          {(isCompleted || isSkipped) && step.output && (
                            <div className="mt-2 p-2 rounded-lg bg-black/20 border border-white/[0.03]">
                              <p className="text-[9px] font-bold uppercase text-slate-600 tracking-wider">Output</p>
                              <p className="text-[10px] text-slate-400 leading-normal mt-0.5 line-clamp-2 italic">
                                "{step.output}"
                              </p>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )
                  })}
                </motion.div>

                {/* ──── Live Transcript Panel ──── */}
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.3 }}
                  className="mt-5 p-4 rounded-xl bg-black/20 border border-white/[0.03] flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.15em] flex items-center gap-1.5">
                      <Flame className="w-3 h-3 text-orange-500/70" /> Live Transcripts
                    </span>
                    <span className="text-[9px] bg-indigo-500/8 px-2 py-0.5 rounded-full text-indigo-400/80 border border-indigo-500/10 font-bold">
                      Real-time
                    </span>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* English */}
                    <div className="p-3 rounded-lg bg-black/30 border border-white/[0.03] flex flex-col">
                      <span className="text-[9px] font-bold text-slate-600 uppercase tracking-widest mb-1.5">English Transcript</span>
                      <div className="flex-1 min-h-[52px] text-[11px] text-slate-400 leading-relaxed font-mono">
                        {transcript ? <span className="text-slate-300">"{transcript}"</span> : <span className="text-slate-600 italic">Awaiting speech analysis…</span>}
                      </div>
                    </div>

                    {/* Translation */}
                    <div className="p-3 rounded-lg bg-black/30 border border-white/[0.03] flex flex-col">
                      <span className="text-[9px] font-bold text-slate-600 uppercase tracking-widest mb-1.5">{targetLang} Translation</span>
                      <div className="flex-1 min-h-[52px] text-[11px] text-slate-400 leading-relaxed font-mono">
                        {translation ? <span className="text-slate-300">"{translation}"</span> : <span className="text-slate-600 italic">Awaiting translation…</span>}
                      </div>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            ) : (
              /* ══════ RESULTS VIEW ══════ */
              <motion.div 
                key="results"
                {...scaleIn}
                className="glass-panel rounded-2xl p-6 flex flex-col gap-6 flex-1"
              >
                <div>
                  <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-indigo-400" />
                    Interactive Preview
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-1 mb-5">Compare original and AI-synced output</p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Original Video */}
                    <motion.div 
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.1 }}
                      className="flex flex-col gap-2"
                    >
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.15em]">Original (English)</span>
                      <div className="video-container border border-white/[0.04] bg-black/30 aspect-video">
                        <video src={originalVideoUrl} controls className="w-full h-full object-cover relative z-[1]" />
                      </div>
                    </motion.div>

                    {/* Dubbed Video */}
                    <motion.div 
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.2 }}
                      className="flex flex-col gap-2"
                    >
                      <span className="text-[10px] font-bold text-indigo-400/80 uppercase tracking-[0.15em] flex items-center gap-1">
                        <Sparkles className="w-3 h-3 animate-pulse" /> AI Dubbed ({targetLang})
                      </span>
                      <div className="video-container border-2 border-indigo-500/30 bg-black/30 aspect-video glow-purple relative">
                        <video src={translatedVideoUrl} controls className="w-full h-full object-cover relative z-[1]" autoPlay={!lipSyncedVideoUrl} />
                        <div className="absolute top-2.5 right-2.5 z-[2] bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-bold text-[8px] px-2.5 py-1 rounded-lg uppercase tracking-widest shadow-lg shadow-indigo-500/20">
                          Dubbed
                        </div>
                      </div>
                    </motion.div>
                  </div>

                  {/* Lip-Synced Video */}
                  <AnimatePresence>
                    {lipSyncedVideoUrl && (
                      <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ delay: 0.3 }}
                        className="mt-5 flex flex-col gap-2"
                      >
                        <span className="text-[10px] font-bold text-emerald-400/80 uppercase tracking-[0.15em] flex items-center gap-1">
                          <Sparkles className="w-3 h-3 animate-pulse text-emerald-400" /> AI Lip-Synced ({targetLang})
                        </span>
                        <div className="video-container border-2 border-emerald-500/30 bg-black/30 aspect-video glow-success relative md:w-1/2 md:mx-auto">
                          <video src={lipSyncedVideoUrl} controls className="w-full h-full object-cover relative z-[1]" autoPlay />
                          <div className="absolute top-2.5 right-2.5 z-[2] bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold text-[8px] px-2.5 py-1 rounded-lg uppercase tracking-widest shadow-lg shadow-emerald-500/20">
                            Lip-Synced
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  
                  {/* Warning */}
                  <AnimatePresence>
                    {warningMsg && (
                      <motion.div 
                        {...fadeSlide}
                        className="mt-4 p-4 rounded-xl bg-amber-500/8 border border-amber-500/15 flex gap-3 text-amber-400/90 text-xs"
                      >
                        <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                        <p className="font-medium">{warningMsg}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Download Panel */}
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="p-5 rounded-xl gradient-border bg-indigo-500/5 flex flex-col sm:flex-row items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-tr from-indigo-500/20 to-violet-500/20 flex items-center justify-center border border-indigo-500/10">
                      <ShieldCheck className="w-5 h-5 text-indigo-400" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-200">Rendered Successfully!</h4>
                      <p className="text-[10px] text-slate-500 mt-0.5">H.264 MP4 with matched {targetLang} voice</p>
                    </div>
                  </div>

                  <motion.a 
                    whileHover={{ scale: 1.03, y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    href={lipSyncedVideoUrl || translatedVideoUrl}
                    download={`translated_${file?.name || 'video.mp4'}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2.5 px-6 py-3 bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-indigo-400 hover:to-violet-400 rounded-xl text-xs font-bold text-white shadow-lg shadow-indigo-500/20 transition-all select-none"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Best Video</span>
                  </motion.a>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

        </motion.section>

      </main>

      {/* ═══ API Keys Drawer Modal ═══ */}
      <AnimatePresence>
        {showKeysDrawer && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
            onClick={(e) => { if (e.target === e.currentTarget) setShowKeysDrawer(false) }}
          >
            <motion.div 
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ type: 'spring', stiffness: 350, damping: 25 }}
              className="glass-panel w-full max-w-md rounded-2xl overflow-hidden shadow-2xl border border-white/[0.06]"
            >
              
              {/* Drawer Header */}
              <div className="px-6 py-4 bg-black/30 border-b border-white/[0.04] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-indigo-500/10 flex items-center justify-center">
                    <Settings className="w-3.5 h-3.5 text-indigo-400" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-200">API Configuration</h3>
                </div>
                <motion.button 
                  whileHover={{ scale: 1.1, rotate: 90 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setShowKeysDrawer(false)}
                  className="w-7 h-7 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] text-slate-400 hover:text-slate-200 flex items-center justify-center transition-all cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </motion.button>
              </div>

              {/* Drawer Form */}
              <form onSubmit={handleSaveKeys} className="p-6 flex flex-col gap-4">
                <p className="text-[10px] text-slate-500 leading-relaxed mb-1">
                  Enter your cloud provider credentials to activate <strong className="text-slate-300">Live AI Mode</strong>. Keys stay in your browser's local storage — never uploaded.
                </p>

                {/* OpenAI Key */}
                <div>
                  <label className="text-[9px] font-bold text-slate-500 uppercase tracking-[0.15em] block mb-1.5">OpenAI API Key</label>
                  <input 
                    type="password" 
                    value={apiKeys.openai}
                    onChange={(e) => setApiKeys({ ...apiKeys, openai: e.target.value })}
                    placeholder="sk-proj-..."
                    className="w-full bg-white/[0.03] border border-white/[0.06] hover:border-white/[0.1] focus:border-indigo-500/40 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none transition-all placeholder:text-slate-600"
                  />
                </div>

                {/* ElevenLabs Key */}
                <div>
                  <label className="text-[9px] font-bold text-slate-500 uppercase tracking-[0.15em] block mb-1.5">ElevenLabs API Key</label>
                  <input 
                    type="password" 
                    value={apiKeys.elevenlabs}
                    onChange={(e) => setApiKeys({ ...apiKeys, elevenlabs: e.target.value })}
                    placeholder="eleven-key-..."
                    className="w-full bg-white/[0.03] border border-white/[0.06] hover:border-white/[0.1] focus:border-indigo-500/40 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none transition-all placeholder:text-slate-600"
                  />
                </div>

                {/* Replicate Key */}
                <div>
                  <label className="text-[9px] font-bold text-slate-500 uppercase tracking-[0.15em] block mb-1.5">Replicate Token</label>
                  <input 
                    type="password" 
                    value={apiKeys.replicate}
                    onChange={(e) => setApiKeys({ ...apiKeys, replicate: e.target.value })}
                    placeholder="r8_..."
                    className="w-full bg-white/[0.03] border border-white/[0.06] hover:border-white/[0.1] focus:border-indigo-500/40 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none transition-all placeholder:text-slate-600"
                  />
                </div>

                <div className="mt-3 flex items-center justify-end gap-3 border-t border-white/[0.04] pt-4">
                  <motion.button 
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    type="button"
                    onClick={() => setShowKeysDrawer(false)}
                    className="px-4 py-2.5 border border-white/[0.06] hover:border-white/[0.1] rounded-xl text-xs font-bold text-slate-400 transition-all cursor-pointer hover:bg-white/[0.03]"
                  >
                    Cancel
                  </motion.button>
                  <motion.button 
                    whileHover={{ scale: 1.03, y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    type="submit"
                    className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-lg shadow-indigo-500/15"
                  >
                    Save Settings
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ Footer ═══ */}
      <motion.footer 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="relative z-10 py-5 text-center text-[10px] text-slate-600 border-t border-white/[0.03] bg-black/20"
      >
        <p className="tracking-wide">© {new Date().getFullYear()} SyncVox AI — FastAPI · Whisper · GPT-4 · FFmpeg</p>
      </motion.footer>
    </div>
  )
}

export default App
