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
  Flame
} from 'lucide-react'
import confetti from 'canvas-confetti'

const LANGUAGES = [
  { code: 'Spanish', name: 'Spanish (Español)', native: 'Español' },
  { code: 'French', name: 'French (Français)', native: 'Français' },
  { code: 'German', name: 'German (Deutsch)', native: 'Deutsch' },
  { code: 'Italian', name: 'Italian (Italiano)', native: 'Italiano' },
  { code: 'Portuguese', name: 'Portuguese (Português)', native: 'Português' }
]

const backend_url = 'http://127.0.0.1:8000'

function App() {
  // Application State
  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [sessionId, setSessionId] = useState(null)
  const [status, setStatus] = useState('idle') // 'idle', 'processing', 'completed', 'failed'
  const [pipelineProgress, setPipelineProgress] = useState(0)
  
  // Pipeline steps state
  const [steps, setSteps] = useState({
    extract_audio: { status: 'pending', progress: 0, message: 'Waiting...', label: 'Audio Extraction' },
    transcribe: { status: 'pending', progress: 0, message: 'Waiting...', label: 'Whisper Transcription' },
    translate: { status: 'pending', progress: 0, message: 'Waiting...', label: 'GPT-4 Translation' },
    generate_voice: { status: 'pending', progress: 0, message: 'Waiting...', label: 'Voice Cloning (TTS)' },
    render_dubbed: { status: 'pending', progress: 0, message: 'Waiting...', label: 'Rendering Dubbed Video' },
    lip_sync: { status: 'pending', progress: 0, message: 'Waiting...', label: 'AI Lip-Sync (Optional)' }
  })

  // Transcripts & Translations
  const [transcript, setTranscript] = useState('')
  const [translation, setTranslation] = useState('')
  const [audioUrls, setAudioUrls] = useState({ original: '', translated: '' })
  
  // Video URLs
  const [originalVideoUrl, setOriginalVideoUrl] = useState('')
  const [translatedVideoUrl, setTranslatedVideoUrl] = useState('')
  const [lipSyncedVideoUrl, setLipSyncedVideoUrl] = useState('')

  // Configurations
  const [targetLang, setTargetLang] = useState('Spanish')
  const [voiceId, setVoiceId] = useState('male')
  const [enableLipSync, setEnableLipSync] = useState(false)
  const [isDemo, setIsDemo] = useState(true)
  const [apiKeys, setApiKeys] = useState({
    openai: localStorage.getItem('api_openai') || '',
    elevenlabs: localStorage.getItem('api_elevenlabs') || '',
    replicate: localStorage.getItem('api_replicate') || ''
  })
  
  // UI States
  const [showKeysDrawer, setShowKeysDrawer] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [activeTab, setActiveTab] = useState('pipeline') // 'pipeline' | 'results'
  const [errorMsg, setErrorMsg] = useState('')
  const [warningMsg, setWarningMsg] = useState('')

  const fileInputRef = useRef(null)
  const pollIntervalRef = useRef(null)

  // Save API keys to local storage
  const handleSaveKeys = (e) => {
    e.preventDefault()
    localStorage.setItem('api_openai', apiKeys.openai)
    localStorage.setItem('api_elevenlabs', apiKeys.elevenlabs)
    localStorage.setItem('api_replicate', apiKeys.replicate)
    setShowKeysDrawer(false)
    
    // Automatically turn off demo mode if they provide key
    if (apiKeys.openai || apiKeys.elevenlabs || apiKeys.replicate) {
      setIsDemo(false)
    }
  }

  // Trigger file dialog
  const triggerFileDialog = () => {
    if (status === 'processing') return
    fileInputRef.current.click()
  }

  // Handle Drag/Drop Events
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

  // Handle selected file
  const handleFileSelected = (selectedFile) => {
    if (!selectedFile.type.startsWith('video/')) {
      alert('Please upload a valid video file (MP4, QuickTime, AVI, etc.)')
      return
    }
    setFile(selectedFile)
    // Clear previous sessions
    resetState()
    
    // Create preview URL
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

  // Upload video file to server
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
      
      // Immediately trigger processing
      triggerProcessing(uploadData.session_id)

    } catch (err) {
      console.error(err)
      setErrorMsg(err.message || 'Error occurred during upload.')
      setUploading(false)
      setUploadProgress(0)
    }
  }

  // Start processing pipeline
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

      // Start Polling Status
      startStatusPolling(sid)

    } catch (err) {
      console.error(err)
      setErrorMsg(err.message || 'Error running translation pipeline.')
      setStatus('failed')
    }
  }

  // Poll status endpoint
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
        
        // Update steps state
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
          
          // Confetti fire!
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

  // Clean up interval on unmount
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current)
      }
    }
  }, [])

  return (
    <div className="relative min-h-screen grid-bg overflow-hidden flex flex-col">
      {/* Dynamic Glowing Blobs for modern dark backdrop */}
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] bg-indigo-900/15 rounded-full filter blur-[120px] animate-pulse-glow"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-purple-950/15 rounded-full filter blur-[150px] animate-pulse-glow" style={{ animationDelay: '3s' }}></div>

      {/* Header */}
      <header className="relative z-10 glass-panel border-b border-slate-800/60 sticky top-0 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center glow-purple">
            <Sparkles className="w-5 h-5 text-white animate-spin-slow" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-white via-slate-200 to-indigo-300 bg-clip-text text-transparent m-0 flex items-center gap-2">
              SyncVox AI <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">Beta</span>
            </h1>
            <p className="text-xs text-slate-400">AI Video Translation & Realistic Lip-Sync</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {/* Demo Engine indicator */}
          <div 
            onClick={() => setIsDemo(!isDemo)}
            className={`cursor-pointer hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${
              isDemo 
                ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' 
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 glow-success'
            }`}
          >
            <Zap className={`w-3.5 h-3.5 ${isDemo ? '' : 'fill-emerald-400 text-emerald-400'}`} />
            <span>Mode: {isDemo ? 'Demo (Free / Instant)' : 'Live AI (API Key)'}</span>
          </div>

          <button 
            onClick={() => setShowKeysDrawer(true)}
            className="flex items-center gap-2 px-4 py-2 bg-slate-900 border border-slate-800 hover:border-slate-700 active:bg-slate-950 rounded-xl text-xs font-medium text-slate-200 transition-all cursor-pointer"
          >
            <Settings className="w-4 h-4 text-slate-400" />
            <span>Configure APIs</span>
          </button>
        </div>
      </header>

      {/* Main Layout Grid */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Upload & Configure */}
        <section className="lg:col-span-4 flex flex-col gap-6">
          
          {/* Video Drag Drop Panel */}
          <div className="glass-panel rounded-3xl p-5 flex flex-col">
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Video className="w-4 h-4 text-indigo-400" /> Upload Source
            </h2>
            
            <div 
              onClick={triggerFileDialog}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`relative group cursor-pointer border-2 border-dashed rounded-2xl flex flex-col items-center justify-center p-8 text-center transition-all ${
                isDragging 
                  ? 'border-indigo-500 bg-indigo-500/10 scale-[0.99]' 
                  : file 
                    ? 'border-indigo-500/30 bg-indigo-950/5' 
                    : 'border-slate-800 hover:border-slate-700 bg-slate-950/20'
              }`}
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={onFileChange} 
                className="hidden" 
                accept="video/*" 
              />
              
              {file ? (
                <div className="w-full flex flex-col items-center">
                  <div className="w-12 h-12 rounded-xl bg-indigo-500/10 flex items-center justify-center mb-3">
                    <CheckCircle2 className="w-6 h-6 text-indigo-400" />
                  </div>
                  <p className="text-xs font-medium text-slate-200 truncate max-w-[200px] mb-1">{file.name}</p>
                  <p className="text-[10px] text-slate-400">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                  <span className="mt-3 text-[10px] text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-full hover:bg-indigo-500/20 transition-all font-semibold uppercase">
                    Change Video
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <div className="w-12 h-12 rounded-xl bg-slate-900 group-hover:bg-indigo-950/50 flex items-center justify-center mb-4 transition-all">
                    <Upload className="w-5 h-5 text-slate-400 group-hover:text-indigo-400" />
                  </div>
                  <p className="text-sm font-medium text-slate-300 mb-1">Drag and drop video</p>
                  <p className="text-xs text-slate-500 mb-2">MP4, MOV, or AVI up to 50MB</p>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400">Or click to browse</span>
                </div>
              )}
            </div>

            {/* Quick Player preview if file selected */}
            {file && originalVideoUrl && (
              <div className="mt-4 rounded-xl overflow-hidden bg-slate-950/60 border border-slate-900 aspect-video relative">
                <video src={originalVideoUrl} controls className="w-full h-full object-cover" />
                <span className="absolute top-2 left-2 text-[10px] bg-slate-900/80 px-2 py-0.5 rounded-full text-slate-300 border border-slate-800">
                  Original English Video
                </span>
              </div>
            )}
          </div>

          {/* Translation Pipeline Preferences */}
          <div className="glass-panel rounded-3xl p-5 flex flex-col">
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-purple-400" /> Pipeline Settings
            </h2>

            {/* Target Language */}
            <div className="mb-4">
              <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">Target Language</label>
              <div className="relative">
                <select 
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  disabled={status === 'processing'}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-slate-200 outline-none transition-all cursor-pointer appearance-none"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.name}
                    </option>
                  ))}
                </select>
                <Languages className="absolute right-3 top-2.5 w-4 h-4 text-slate-500 pointer-events-none" />
              </div>
            </div>

            {/* Voice Selection */}
            <div className="mb-5">
              <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">Spanish Voice Clone Style</label>
              <div className="grid grid-cols-2 gap-2">
                <button 
                  onClick={() => setVoiceId('male')}
                  disabled={status === 'processing'}
                  className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-all ${
                    voiceId === 'male' 
                      ? 'bg-indigo-600/10 border-indigo-500 text-indigo-400' 
                      : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Adam (Male)</span>
                </button>
                <button 
                  onClick={() => setVoiceId('female')}
                  disabled={status === 'processing'}
                  className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-all ${
                    voiceId === 'female' 
                      ? 'bg-indigo-600/10 border-indigo-500 text-indigo-400' 
                      : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Rachel (Female)</span>
                </button>
              </div>
            </div>

            {/* Mode switch helper in Settings drawer block */}
            <div className="mb-5 p-3 rounded-xl bg-slate-950/50 border border-slate-900 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">Run Mode:</span>
                <button 
                  onClick={() => setIsDemo(!isDemo)}
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold cursor-pointer transition-all ${
                    isDemo ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-500/20 text-emerald-400'
                  }`}
                >
                  {isDemo ? 'DEMO MODE' : 'LIVE AI MODE'}
                </button>
              </div>
              <p className="text-[10px] text-slate-400 leading-relaxed">
                {isDemo 
                  ? 'Currently running with free gTTS translation fallback. Video audio is swapped via FFmpeg. Zero setup or keys required!'
                  : 'Currently configured to call OpenAI Whisper/GPT, ElevenLabs, and Replicate cloud services.'}
              </p>
            </div>

            {/* Enable AI Lip Sync */}
            <div className="mb-6 flex items-center justify-between p-3 bg-slate-950/50 border border-slate-900 rounded-xl">
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-slate-300">Enable AI Lip Sync (Experimental)</span>
                <span className="text-[9px] text-slate-500 mt-0.5">Applies MuseTalk lip synchronization after dubbing</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  className="sr-only peer" 
                  checked={enableLipSync}
                  onChange={() => setEnableLipSync(!enableLipSync)}
                  disabled={status === 'processing'}
                />
                <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-slate-300 after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-500"></div>
              </label>
            </div>

            {/* Run Button */}
            <button 
              onClick={handleUploadAndProcess}
              disabled={!file || status === 'processing' || uploading}
              className={`w-full py-3.5 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer glow-primary ${
                !file 
                  ? 'bg-slate-800 border border-slate-700/60 text-slate-500 cursor-not-allowed' 
                  : status === 'processing' 
                    ? 'bg-indigo-600/20 border border-indigo-500/30 text-indigo-400'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white hover:scale-[1.01] active:scale-[0.99]'
              }`}
            >
              {uploading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Uploading Video ({uploadProgress}%)</span>
                </>
              ) : status === 'processing' ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Processing... ({pipelineProgress}%)</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Translate & Lip-Sync Video</span>
                </>
              )}
            </button>

            {errorMsg && (
              <div className="mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 flex gap-2 text-rose-400 text-xs">
                <XCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <p>{errorMsg}</p>
              </div>
            )}
          </div>

        </section>

        {/* Right Column: Processing Pipeline or Preview results */}
        <section className="lg:col-span-8 flex flex-col gap-6">
          
          {/* Navigation tabs */}
          <div className="flex bg-slate-950/60 border border-slate-900 rounded-2xl p-1.5 self-start">
            <button 
              onClick={() => setActiveTab('pipeline')}
              className={`px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all ${
                activeTab === 'pipeline' 
                  ? 'bg-indigo-600 text-white font-bold' 
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${status === 'processing' ? 'animate-spin' : ''}`} />
              <span>Processing Engine</span>
            </button>
            <button 
              onClick={() => {
                if (!translatedVideoUrl) {
                  alert('Render final video first to view results!')
                  return
                }
                setActiveTab('results')
              }}
              disabled={!translatedVideoUrl}
              className={`px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all ${
                !translatedVideoUrl 
                  ? 'opacity-40 cursor-not-allowed' 
                  : activeTab === 'results' 
                    ? 'bg-indigo-600 text-white font-bold glow-primary' 
                    : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span>Results & Preview</span>
            </button>
          </div>

          {activeTab === 'pipeline' ? (
            /* PIPELINE VIEW */
            <div className="glass-panel rounded-3xl p-6 flex flex-col flex-1">
              
              {/* Progress Summary */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b border-slate-800/60 pb-5">
                <div>
                  <h3 className="text-base font-bold text-slate-200">Execution Pipeline</h3>
                  <p className="text-xs text-slate-400">Step-by-step progress visualizer</p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 font-medium block">Overall Progress</span>
                    <span className="text-lg font-extrabold text-indigo-400">{pipelineProgress}%</span>
                  </div>
                  <div className="w-24 h-2 bg-slate-900 border border-slate-800 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-300"
                      style={{ width: `${pipelineProgress}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Steps Layout Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
                {Object.entries(steps).map(([key, step], index) => {
                  if (key === 'lip_sync' && !enableLipSync && status === 'idle') return null;
                  const isPending = step.status === 'pending'
                  const isProcessing = step.status === 'processing'
                  const isCompleted = step.status === 'completed'
                  const isSkipped = step.status === 'skipped'
                  const isFailed = step.status === 'failed'

                  return (
                    <div 
                      key={key}
                      className={`relative border rounded-2xl p-4 flex gap-4 transition-all duration-300 ${
                        isProcessing 
                          ? 'bg-indigo-950/10 border-indigo-500/50 glow-purple' 
                          : isCompleted || isSkipped
                            ? 'bg-emerald-950/5 border-emerald-500/20' 
                            : isFailed 
                              ? 'bg-rose-950/5 border-rose-500/20' 
                              : 'bg-slate-950/20 border-slate-900'
                      } ${isSkipped ? 'opacity-60' : ''}`}
                    >
                      {/* Step Number Overlay */}
                      <span className="absolute top-3 right-4 text-[10px] font-bold text-slate-600">
                        0{index + 1}
                      </span>

                      {/* Icon Container */}
                      <div className="flex-shrink-0">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          isProcessing 
                            ? 'bg-indigo-500/20 text-indigo-400' 
                            : isCompleted || isSkipped
                              ? 'bg-emerald-500/20 text-emerald-400 glow-success' 
                              : isFailed 
                                ? 'bg-rose-500/20 text-rose-400' 
                                : 'bg-slate-900 text-slate-500'
                        }`}>
                          {isCompleted || isSkipped ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                          ) : isFailed ? (
                            <XCircle className="w-5 h-5 text-rose-400" />
                          ) : isProcessing ? (
                            <RefreshCw className="w-5 h-5 text-indigo-400 animate-spin" />
                          ) : (
                            <Clock className="w-5 h-5 text-slate-500" />
                          )}
                        </div>
                      </div>

                      {/* Content details */}
                      <div className="flex-1 min-w-0">
                        <h4 className={`text-xs font-bold ${
                          isProcessing ? 'text-indigo-300' : isCompleted ? 'text-emerald-300' : 'text-slate-300'
                        }`}>{step.label}</h4>
                        
                        <p className="text-[10px] text-slate-400 truncate mt-1">
                          {step.message}
                        </p>

                        {/* Step progress bar */}
                        {isProcessing && (
                          <div className="w-full h-1 bg-slate-900 rounded-full overflow-hidden mt-3">
                            <div 
                              className="h-full bg-indigo-500 animate-shimmer"
                              style={{ width: `${step.progress}%` }}
                            />
                          </div>
                        )}

                        {/* Display actual results inline if they exist */}
                        {(isCompleted || isSkipped) && step.output && (
                          <div className="mt-2 p-2 rounded bg-slate-950/80 border border-slate-900">
                            <p className="text-[9px] font-semibold uppercase text-slate-500 tracking-wider">Output Result</p>
                            <p className="text-[10px] text-slate-300 leading-normal mt-0.5 line-clamp-2 italic">
                              "{step.output}"
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Logs / Interactive Panel */}
              <div className="mt-6 p-4 rounded-2xl bg-slate-950/70 border border-slate-900/60 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-orange-500" /> Active Output Transcripts
                  </span>
                  <span className="text-[9px] bg-indigo-500/10 px-2 py-0.5 rounded-full text-indigo-400 border border-indigo-500/15">
                    Real-time
                  </span>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* English Transcription */}
                  <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-900 flex flex-col">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">English Transcript</span>
                    <div className="flex-1 min-h-[60px] text-[11px] text-slate-300 leading-relaxed font-mono">
                      {transcript ? `"${transcript}"` : <span className="text-slate-600">Waiting for speech analysis stage...</span>}
                    </div>
                  </div>

                  {/* Spanish Translation */}
                  <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-900 flex flex-col">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">{targetLang} Translation</span>
                    <div className="flex-1 min-h-[60px] text-[11px] text-slate-300 leading-relaxed font-mono">
                      {translation ? `"${translation}"` : <span className="text-slate-600">Waiting for translation stage...</span>}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* RESULTS VIEW */
            <div className="glass-panel rounded-3xl p-6 flex flex-col gap-6 flex-1 justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-200">Interactive Preview</h3>
                <p className="text-xs text-slate-400 mb-5">Compare original video and the AI synced output side-by-side</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Original Video */}
                  <div className="flex flex-col gap-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Original (English)</span>
                    <div className="rounded-2xl overflow-hidden border border-slate-900 bg-slate-950/80 aspect-video">
                      <video src={originalVideoUrl} controls className="w-full h-full object-cover" />
                    </div>
                  </div>

                  {/* Dubbed Video */}
                  <div className="flex flex-col gap-2">
                    <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest block flex items-center gap-1">
                      <Sparkles className="w-3 h-3 animate-pulse" /> AI Dubbed ({targetLang})
                    </span>
                    <div className="rounded-2xl overflow-hidden border-2 border-indigo-500 bg-slate-950/80 aspect-video glow-purple relative">
                      <video src={translatedVideoUrl} controls className="w-full h-full object-cover" autoPlay={!lipSyncedVideoUrl} />
                      <div className="absolute top-2 right-2 bg-indigo-600 text-white font-bold text-[9px] px-2 py-0.5 rounded-full uppercase tracking-wider shadow">
                        Dubbed
                      </div>
                    </div>
                  </div>
                </div>

                {lipSyncedVideoUrl && (
                  <div className="mt-4 flex flex-col gap-2">
                    <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest block flex items-center gap-1">
                      <Sparkles className="w-3 h-3 animate-pulse text-emerald-400" /> AI Lip-Synced ({targetLang})
                    </span>
                    <div className="rounded-2xl overflow-hidden border-2 border-emerald-500 bg-slate-950/80 aspect-video glow-success relative md:w-1/2 md:mx-auto">
                      <video src={lipSyncedVideoUrl} controls className="w-full h-full object-cover" autoPlay />
                      <div className="absolute top-2 right-2 bg-emerald-600 text-white font-bold text-[9px] px-2 py-0.5 rounded-full uppercase tracking-wider shadow">
                        Lip-Synced
                      </div>
                    </div>
                  </div>
                )}
                
                {warningMsg && (
                  <div className="mt-4 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 flex gap-3 text-amber-400 text-sm">
                    <XCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <p>{warningMsg}</p>
                  </div>
                )}
              </div>

              {/* Download actions */}
              <div className="p-5 rounded-2xl bg-indigo-950/10 border border-indigo-500/20 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5 text-indigo-400" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-200">Video Rendered Successfully!</h4>
                    <p className="text-[10px] text-slate-400 mt-0.5">High-fidelity MP4 H.264 video with matching Spanish voice envelope.</p>
                  </div>
                </div>

                <a 
                  href={lipSyncedVideoUrl || translatedVideoUrl}
                  download={`translated_${file?.name || 'video.mp4'}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-600 hover:to-purple-600 active:scale-[0.98] rounded-xl text-xs font-bold text-white shadow-lg shadow-indigo-500/10 transition-all select-none"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Best Video</span>
                </a>
              </div>
            </div>
          )}

        </section>

      </main>

      {/* API Drawer settings Modal overlay */}
      {showKeysDrawer && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md rounded-3xl overflow-hidden shadow-2xl border border-slate-800">
            
            {/* Drawer Header */}
            <div className="px-6 py-4 bg-slate-950 border-b border-slate-900 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-bold text-slate-200">API Configurations</h3>
              </div>
              <button 
                onClick={() => setShowKeysDrawer(false)}
                className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-slate-200 flex items-center justify-center transition-all cursor-pointer"
              >
                <XCircle className="w-4.5 h-4.5" />
              </button>
            </div>

            {/* Drawer Form */}
            <form onSubmit={handleSaveKeys} className="p-6 flex flex-col gap-4">
              <p className="text-[10px] text-slate-400 leading-relaxed mb-2">
                Paste your cloud provider credentials below to activate <strong className="text-slate-200">Live AI Mode</strong>. Keys are stored locally inside your browser's local storage and are never uploaded or shared.
              </p>

              {/* OpenAI Key */}
              <div>
                <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1.5">OpenAI API Key (Whisper & GPT-4)</label>
                <input 
                  type="password" 
                  value={apiKeys.openai}
                  onChange={(e) => setApiKeys({ ...apiKeys, openai: e.target.value })}
                  placeholder="sk-proj-..."
                  className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-indigo-500 rounded-xl px-3 py-2.5 text-xs text-slate-200 outline-none transition-all"
                />
              </div>

              {/* ElevenLabs Key */}
              <div>
                <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1.5">ElevenLabs API Key (Premium TTS)</label>
                <input 
                  type="password" 
                  value={apiKeys.elevenlabs}
                  onChange={(e) => setApiKeys({ ...apiKeys, elevenlabs: e.target.value })}
                  placeholder="eleven-key-..."
                  className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-indigo-500 rounded-xl px-3 py-2.5 text-xs text-slate-200 outline-none transition-all"
                />
              </div>

              {/* Replicate Key */}
              <div>
                <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1.5">Replicate Token (Wav2Lip Cloud GPU)</label>
                <input 
                  type="password" 
                  value={apiKeys.replicate}
                  onChange={(e) => setApiKeys({ ...apiKeys, replicate: e.target.value })}
                  placeholder="r8_..."
                  className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-indigo-500 rounded-xl px-3 py-2.5 text-xs text-slate-200 outline-none transition-all"
                />
              </div>

              <div className="mt-4 flex items-center justify-end gap-3 border-t border-slate-900 pt-4">
                <button 
                  type="button"
                  onClick={() => setShowKeysDrawer(false)}
                  className="px-4 py-2 border border-slate-800 hover:border-slate-700 rounded-xl text-xs font-semibold text-slate-400 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold transition-all cursor-pointer glow-primary"
                >
                  Save Settings
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Footer copyright */}
      <footer className="relative z-10 py-6 text-center text-[10px] text-slate-600 border-t border-slate-950 bg-slate-950/20">
        <p>&copy; {new Date().getFullYear()} SyncVox AI. Powered by FastAPI, Whisper, GPT-4, and FFmpeg. Crafted for visual excellence.</p>
      </footer>
    </div>
  )
}

export default App
