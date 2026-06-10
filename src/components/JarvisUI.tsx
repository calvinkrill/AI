import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, MicOff, Power, Shield, Activity, Cpu, Terminal, Music, Image as ImageIcon, X, Youtube, Dog, Database, Upload } from 'lucide-react';
import { useLiveAPI } from '../hooks/useLiveAPI';
import YouTube from 'react-youtube';
import { WorkshopDashboard } from './WorkshopDashboard';

export const JarvisUI: React.FC = () => {
  const { 
    isConnected, 
    isConnecting, 
    connect, 
    disconnect, 
    isSpeaking, 
    isSpotifyConnected, 
    presentedImage, 
    setPresentedImage,
    spotifyDeviceId,
    youtubeVideoId,
    setYoutubeVideoId,
    currentView,
    setCurrentView,
    isProcessing,
    isListening,
    personalities,
    activePersonalityId,
    handleSwitchPersonality,
    messages,
    spotifyTrack,
    sendTextContext,
    transferPlayback
  } = useLiveAPI();
  const [bootSequence, setBootSequence] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [pastedText, setPastedText] = useState("");
  const [phTime, setPhTime] = useState(new Date().toLocaleTimeString('en-PH', { hour12: false, timeZone: 'Asia/Manila' }));
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setPhTime(new Date().toLocaleTimeString('en-PH', { hour12: false, timeZone: 'Asia/Manila' }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const sequence = [
      "Initializing Core Systems...",
      "Loading Neural Networks...",
      "Establishing Secure Link...",
      "JARVIS Online. Welcome back, Sir."
    ];

    if (bootSequence < sequence.length) {
      const timer = setTimeout(() => {
        setLogs(prev => [...prev, sequence[bootSequence]]);
        setBootSequence(prev => prev + 1);
      }, 800);
      return () => clearTimeout(timer);
    } else if (bootSequence === sequence.length && !isConnected && !isConnecting) {
      // Auto-connect after boot sequence
      connect();
    }
  }, [bootSequence, isConnected, isConnecting, connect]);

  const handleToggle = () => {
    if (isConnected) {
      disconnect();
    } else {
      connect();
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      sendTextContext(`User uploaded a file named "${file.name}". Content: \n\n${content}\n\nPlease summarize this file for me.`);
      setLogs(prev => [`[SYSTEM] File uploaded: ${file.name}`, ...prev]);
    };
    reader.readAsText(file);
  };

  const handlePasteSubmit = () => {
    if (!pastedText.trim()) return;
    sendTextContext(`User pasted the following text: \n\n${pastedText}\n\nPlease summarize or analyze this for me.`);
    setLogs(prev => [`[SYSTEM] Text context received`, ...prev]);
    setPastedText("");
  };

  const handleSpotifyConnect = async () => {
    try {
      const res = await fetch('/api/auth/spotify/url');
      const { url } = await res.json();
      window.open(url, 'spotify_auth', 'width=600,height=800');
    } catch (error) {
      console.error("Failed to get Spotify URL");
    }
  };

  return (
    <div className="min-h-screen bg-jarvis-dark flex flex-col items-center justify-center p-4 md:p-6 relative overflow-x-hidden">
      {/* Background Grid */}
      <div className="absolute inset-0 opacity-15 pointer-events-none"
           style={{ backgroundImage: 'radial-gradient(var(--color-jarvis-blue) 1px, transparent 1px)', backgroundSize: '40px 40px' }} />

      {/* Primary Ambient Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-jarvis-blue/8 blur-[120px] rounded-full pointer-events-none" />

      {/* Secondary Ambient Glow - Enhanced */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-jarvis-blue/5 blur-[150px] rounded-full pointer-events-none" />

      {/* Tertiary Subtle Glow */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[700px] h-[500px] bg-jarvis-blue/6 blur-[140px] rounded-full pointer-events-none" />

      {/* Holographic Projector Overlay */}
      <AnimatePresence>
        {presentedImage && (
          <motion.div
            initial={{ opacity: 0, backdropFilter: "blur(0px)" }}
            animate={{ opacity: 1, backdropFilter: "blur(10px)" }}
            exit={{ opacity: 0, backdropFilter: "blur(0px)" }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8 bg-black/40"
          >
            <motion.div 
              initial={{ rotateX: 20, scale: 0.8, y: 100, opacity: 0 }}
              animate={{ 
                rotateX: [20, 15, 20], 
                scale: 1, 
                y: 0, 
                opacity: 1,
                filter: ["hue-rotate(0deg)", "hue-rotate(10deg)", "hue-rotate(0deg)"]
              }}
              transition={{ 
                rotateX: { duration: 4, repeat: Infinity, ease: "easeInOut" },
                scale: { duration: 0.5 },
                y: { duration: 0.5 },
                opacity: { duration: 0.3 }
              }}
              className="relative max-w-5xl w-full aspect-video glass-panel overflow-hidden border-2 border-jarvis-blue/50 shadow-[0_0_100px_rgba(255,60,60,0.3)] perspective-1000"
              style={{ transformStyle: 'preserve-3d' }}
            >
              <motion.img 
                animate={{ 
                  opacity: [0.7, 0.9, 0.7, 0.8, 0.7],
                  scale: [1, 1.01, 1]
                }}
                transition={{ duration: 2, repeat: Infinity }}
                src={presentedImage} 
                alt="Holographic Presentation" 
                className="w-full h-full object-cover mix-blend-screen"
                referrerPolicy="no-referrer"
              />
              
              {/* Holographic Grid Overlay */}
              <div className="absolute inset-0 pointer-events-none opacity-30"
                   style={{ backgroundImage: 'linear-gradient(var(--color-jarvis-blue) 1px, transparent 1px), linear-gradient(90deg, var(--color-jarvis-blue) 1px, transparent 1px)', backgroundSize: '20px 20px', boxShadow: 'inset 0 0 60px rgba(255,60,60,0.15)' }} />
              
              {/* Scanline Effect */}
              <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.1)_50%),linear-gradient(90deg,rgba(255,0,0,0.03),rgba(0,255,0,0.01),rgba(0,0,255,0.03))] bg-[length:100%_4px,3px_100%]" />
              
              {/* Flicker Overlay */}
              <motion.div 
                animate={{ opacity: [0, 0.05, 0, 0.1, 0] }}
                transition={{ duration: 0.2, repeat: Infinity, repeatDelay: 3 }}
                className="absolute inset-0 bg-white pointer-events-none"
              />

              <button 
                onClick={() => setPresentedImage(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors z-20"
              >
                <X size={24} />
              </button>
              
              <div className="absolute bottom-4 left-6 flex items-center gap-3 z-20">
                <div className="w-2 h-2 rounded-full bg-jarvis-blue animate-ping" />
                <ImageIcon className="text-jarvis-blue" size={20} />
                <span className="font-display text-xs tracking-widest text-jarvis-blue uppercase">Holographic Projection: 3D Render Active</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* YouTube Player Overlay */}
      <AnimatePresence>
        {youtubeVideoId && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 50 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 50 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8 bg-black/60 backdrop-blur-md"
          >
            <div className="relative max-w-5xl w-full aspect-video glass-panel overflow-hidden border-2 border-red-500/50 shadow-[0_0_100px_rgba(255,0,0,0.2)]">
              <YouTube 
                videoId={youtubeVideoId} 
                className="w-full h-full"
                opts={{
                  width: '100%',
                  height: '100%',
                  playerVars: {
                    autoplay: 1,
                    controls: 1,
                  },
                }}
              />
              
              <button 
                onClick={() => setYoutubeVideoId(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors z-10"
              >
                <X size={24} />
              </button>
              
              <div className="absolute bottom-4 left-6 flex items-center gap-3 pointer-events-none">
                <Youtube className="text-red-500" size={20} />
                <span className="font-display text-xs tracking-widest text-red-500 uppercase">YouTube Neural Stream Active</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Interface */}
      <AnimatePresence mode="wait">
        {currentView === 'main' && (
          <motion.div 
            key="main"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="w-full max-w-6xl grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-6 z-10 px-4 md:px-0 justify-items-center"
          >
            
            

        {/* Center Column: Core Reactor */}
        <div className="md:col-span-6 md:col-start-4 flex flex-col items-center justify-center space-y-6 md:space-y-8 order-1 md:order-2 py-4 md:py-0">
          <div className="relative group scale-75 md:scale-100">
            {/* Outer Decorative Rings */}
            <div className="absolute inset-[-40px] rounded-full border border-jarvis-blue/5 pointer-events-none" />
            <div className="absolute inset-[-20px] rounded-full border border-jarvis-blue/10 border-dashed pointer-events-none" />

            {/* Main Rings */}
            <motion.div 
              animate={{ 
                scale: isSpeaking ? [1, 1.05, 1] : isConnected ? [1, 1.02, 1] : 1
              }}
              transition={{ 
                scale: { duration: isSpeaking ? 0.5 : 3, repeat: Infinity, ease: "easeInOut" }
              }}
              className="w-48 h-48 md:w-64 md:h-64 rounded-full border-2 border-dashed border-jarvis-blue/20 flex items-center justify-center"
            >
              <div className="w-36 h-36 md:w-48 md:h-48 rounded-full border border-jarvis-blue/40 flex items-center justify-center">
                {/* Talking Waveform Rings */}
                <AnimatePresence>
                  {isSpeaking && (
                    <>
                      {[...Array(3)].map((_, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: [0, 0.5, 0], scale: [0.8, 1.5, 2] }}
                          exit={{ opacity: 0 }}
                          transition={{ 
                            duration: 1.5, 
                            repeat: Infinity, 
                            delay: i * 0.5,
                            ease: "easeOut"
                          }}
                          className="absolute inset-0 rounded-full border border-jarvis-blue/30"
                        />
                      ))}
                    </>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>

            {/* Core */}
            <motion.button
              onClick={handleToggle}
              whileHover={{ scale: 1.05, rotateX: 6, rotateY: -6 }}
              whileTap={{ scale: 0.95 }}
              animate={{
                boxShadow: isSpeaking
                  ? "0 0 100px rgba(255, 60, 60, 1), inset 0 0 40px rgba(255, 60, 60, 0.35)"
                  : isConnected
                    ? "0 0 80px rgba(255, 60, 60, 0.6), inset 0 0 30px rgba(255, 60, 60, 0.25)"
                    : "0 0 30px rgba(255, 255, 255, 0.15), inset 0 0 15px rgba(255, 255, 255, 0.08)"
              }}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 md:w-40 md:h-40 rounded-full bg-black border-2 border-jarvis-blue/40 flex items-center justify-center group cursor-pointer overflow-hidden z-20"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={isConnected ? "active" : "inactive"}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ 
                    opacity: 1, 
                    scale: isSpeaking ? [1, 1.05, 1] : 1, 
                    filter: isConnected ? "brightness(1.2) contrast(1.1)" : "brightness(0.6) grayscale(0.5)"
                  }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ 
                    opacity: { duration: 0.3 },
                    scale: { duration: 0.5, repeat: isSpeaking ? Infinity : 0, ease: "easeInOut" },
                  }}
                  className="relative w-full h-full p-2"
                >
                  {/* Boot Flash */}
                  {isConnected && (
                    <motion.div
                      initial={{ opacity: 1, scale: 0.5 }}
                      animate={{ opacity: 0, scale: 2 }}
                      transition={{ duration: 0.8, ease: "easeOut" }}
                      className="absolute inset-0 bg-white rounded-full z-40 pointer-events-none"
                    />
                  )}
                  
                  <img 
                    src="/jarvis-logo.svg" 
                    alt="JARVIS Core" 
                    className="w-full h-full object-contain mix-blend-screen"
                    referrerPolicy="no-referrer"
                  />
                  
                  {/* Internal Glow - Enhanced */}
                  {isConnected && (
                    <motion.div
                      animate={{ opacity: [0.3, 0.7, 0.3] }}
                      transition={{ duration: 2, repeat: Infinity }}
                      className="absolute inset-0 bg-jarvis-blue/40 rounded-full blur-2xl pointer-events-none"
                    />
                  )}

                  {/* Mouth Waveform Overlay */}
                  <AnimatePresence>
                    {isSpeaking && (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.5 }}
                        className="absolute inset-0 flex items-center justify-center pointer-events-none z-30"
                      >
                        <div className="flex items-center gap-1 h-10">
                          {[...Array(12)].map((_, i) => (
                            <motion.div
                              key={`mouth-${i}`}
                              animate={{ height: [6, 28, 10, 36, 6][i % 5], opacity: [0.4, 1, 0.4] }}
                              transition={{ duration: 0.35, repeat: Infinity, ease: "easeInOut", delay: i * 0.04 }}
                              className="w-1.5 bg-jarvis-blue rounded-full shadow-[0_0_10px_rgba(255,60,60,0.8)]"
                            />
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              </AnimatePresence>
              
              <motion.div 
                className="absolute inset-0 pointer-events-none"
                animate={{ rotate: 360 }}
                transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
              >
                <div 
                  className="absolute inset-0 rounded-full"
                  style={{
                    background: "conic-gradient(from 0deg, rgba(255,60,60,0.22) 0%, transparent 60%, rgba(255,60,60,0.22) 100%)",
                    WebkitMaskImage: "radial-gradient(circle at center, transparent 48%, black 52%)",
                    maskImage: "radial-gradient(circle at center, transparent 48%, black 52%)",
                    opacity: 0.8
                  }}
                />
              </motion.div>
              
              <motion.div 
                className="absolute inset-0 pointer-events-none"
                animate={{ rotate: 360 }}
                transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
              >
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[130%] w-2 h-2 rounded-full bg-jarvis-blue shadow-[0_0_10px_rgba(255,60,60,0.8)]" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 translate-y-[130%] w-2 h-2 rounded-full bg-jarvis-blue/80 shadow-[0_0_10px_rgba(255,60,60,0.6)]" />
                <div className="absolute top-1/2 left-1/2 -translate-y-1/2 -translate-x-[130%] w-2 h-2 rounded-full bg-jarvis-blue/60 shadow-[0_0_10px_rgba(255,60,60,0.5)]" />
                <div className="absolute top-1/2 left-1/2 -translate-y-1/2 translate-x-[130%] w-2 h-2 rounded-full bg-jarvis-blue/60 shadow-[0_0_10px_rgba(255,60,60,0.5)]" />
              </motion.div>
              
              <div className="absolute inset-0 pointer-events-none">
                {[...Array(12)].map((_, i) => (
                  <motion.div
                    key={`beam-${i}`}
                    className="absolute top-1/2 left-1/2 w-0.5 bg-jarvis-blue/40 rounded-sm origin-bottom"
                    style={{ transform: `rotate(${i * 30}deg) translateY(-90px)` }}
                    animate={{ height: isSpeaking ? [10, 30, 14, 36, 12][i % 5] : [8, 20, 12, 24, 10][i % 5], opacity: isSpeaking ? [0.6, 1, 0.6] : [0.3, 0.7, 0.3] }}
                    transition={{ duration: isSpeaking ? 0.6 : 1.8, repeat: Infinity, ease: "easeInOut", delay: i * 0.05 }}
                  />
                ))}
              </div>
              
              <div className="absolute inset-0 pointer-events-none">
                {[...Array(20)].map((_, i) => (
                  <motion.div
                    key={`particle-${i}`}
                    className="absolute w-1 h-1 rounded-full bg-jarvis-blue/40"
                    style={{ left: `${10 + (i * 4.5) % 90}%`, top: `${20 + (i * 3.7) % 60}%` }}
                    animate={{ opacity: [0, 0.8, 0], y: [-6, 6, -6] }}
                    transition={{ duration: 3 + (i % 5) * 0.4, repeat: Infinity, ease: "easeInOut", delay: (i % 10) * 0.1 }}
                  />
                ))}
              </div>
              
              <div className="absolute inset-0 pointer-events-none">
                {[...Array(24)].map((_, i) => (
                  <motion.div
                    key={`tick-${i}`}
                    className="absolute top-1/2 left-1/2 w-1 bg-jarvis-blue/50 rounded-sm origin-bottom"
                    style={{ transform: `rotate(${i * 15}deg) translateY(-78px)`, height: 6 }}
                    animate={{ scaleY: isSpeaking ? [1, 1.8, 1] : [1, 1.3, 1], opacity: isSpeaking ? [0.5, 1, 0.5] : [0.3, 0.8, 0.3] }}
                    transition={{ duration: isSpeaking ? 0.7 : 1.6, repeat: Infinity, ease: "easeInOut", delay: i * 0.03 }}
                  />
                ))}
              </div>
              
              <motion.div
                className="absolute inset-0 rounded-full border border-jarvis-blue/50 pointer-events-none"
                animate={{ scale: [0.95, 1.05, 0.95], opacity: [0.6, 1, 0.6] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                style={{ boxShadow: "0 0 50px rgba(255,60,60,0.45), inset 0 0 30px rgba(255,60,60,0.2)" }}
              />
              
              <motion.div 
                className="absolute inset-0 pointer-events-none"
                animate={{ rotate: 360 }}
                transition={{ duration: 16, repeat: Infinity, ease: "linear" }}
              >
                <div 
                  className="absolute inset-0 rounded-full"
                  style={{
                    background: "conic-gradient(from 0deg, transparent 0%, rgba(255,60,60,0.35) 8%, transparent 18%)",
                    WebkitMaskImage: "radial-gradient(circle at center, transparent 45%, black 55%)",
                    maskImage: "radial-gradient(circle at center, transparent 45%, black 55%)"
                  }}
                />
              </motion.div>

              <div className="absolute inset-0 pointer-events-none">
                {[...Array(48)].map((_, i) => (
                  <motion.div
                    key={`micro-${i}`}
                    className="absolute top-1/2 left-1/2 w-0.5 bg-jarvis-blue/30 rounded-sm origin-bottom"
                    style={{ transform: `rotate(${i * 7.5}deg) translateY(-70px)`, height: 3 }}
                    animate={{ opacity: isSpeaking ? [0.4, 0.9, 0.4] : [0.2, 0.6, 0.2] }}
                    transition={{ duration: isSpeaking ? 0.8 : 1.6, repeat: Infinity, ease: "easeInOut", delay: i * 0.02 }}
                  />
                ))}
              </div>

              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-1/2 left-0 right-0 h-px bg-jarvis-blue/20" />
                <div className="absolute left-1/2 top-0 bottom-0 w-px bg-jarvis-blue/20" />
              </div>

              {/* Scanline overlay on the core */}
              <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(transparent_50%,rgba(0,0,0,0.2)_50%)] bg-[length:100%_4px] opacity-20" />
              
              {/* Initialization Scanning Animation */}
              {isConnecting && (
                <motion.div 
                  initial={{ top: "-100%" }}
                  animate={{ top: "200%" }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-x-0 h-1 bg-jarvis-blue/50 shadow-[0_0_15px_rgba(255,60,60,0.8)] z-30 pointer-events-none"
                />
              )}
              
              {/* Power Indicator if disconnected */}
              {!isConnected && !isConnecting && (
                <div className="absolute inset-0 flex items-center justify-center">
                   <Power className="text-white/20" size={24} />
                </div>
              )}
              
              {isConnecting && (
                <div className="absolute inset-0 flex items-center justify-center">
                   <div className="w-full h-full border-4 border-t-jarvis-blue border-transparent rounded-full animate-spin opacity-40" />
                </div>
              )}
            </motion.button>
          </div>

          <div className="text-center space-y-4">
            <div className="flex items-center justify-center gap-6">
              <StatusIndicator label="Listening" active={isListening && !isSpeaking && !isProcessing} />
              <StatusIndicator label="Processing" active={isProcessing} />
              <StatusIndicator label="Speaking" active={isSpeaking} />
            </div>
            <div className="space-y-2">
              <h1 className="font-display text-xl md:text-2xl tracking-[0.2em] uppercase">
                <span className="metallic-red-text animate-metallic-shimmer">JARVIS</span>
              </h1>
              <p className="text-white/40 font-mono text-[10px] uppercase tracking-widest">
                Speak to me sir if you need help
              </p>
            </div>
          </div>
        </div>

        {/* Right Column removed to focus on core talking wave */}
      </motion.div>
    )}

        {currentView === 'workshop' && (
          <motion.div
            key="workshop"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full max-w-7xl h-[80vh] md:h-[80vh] z-10 px-4 md:px-0"
          >
            <WorkshopDashboard />
          </motion.div>
        )}

        {currentView === 'standby' && (
          <motion.div
            key="standby"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center justify-center space-y-6 md:space-y-8 z-10 px-4"
          >
            <motion.div
              animate={{ 
                x: [-50, 50, -50],
                scaleX: [1, 1, -1, -1, 1]
              }}
              transition={{ 
                x: { duration: 4, repeat: Infinity, ease: "linear" },
                scaleX: { duration: 4, repeat: Infinity, times: [0, 0.45, 0.5, 0.95, 1] }
              }}
              className="text-jarvis-blue"
            >
              <div className="md:hidden">
                <Dog size={80} strokeWidth={1} />
              </div>
              <div className="hidden md:block">
                <Dog size={120} strokeWidth={1} />
              </div>
            </motion.div>
            <div className="text-jarvis-blue/40 font-display tracking-[0.5em] text-sm uppercase animate-pulse">
              System Standby
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Bar */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="fixed bottom-4 md:bottom-8 w-full max-w-4xl px-4 md:px-6 flex flex-col md:flex-row justify-between items-center gap-2 md:gap-0 text-[8px] md:text-[10px] font-mono text-white/20 uppercase tracking-[0.3em]"
      >
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Cpu size={12} />
            <span>CALVIN 2026</span>
          </div>
          <span className="hidden md:inline">|</span>
          <span>PROJECT X</span>
        </div>
        <div className="text-center md:text-right">
          <motion.span
            className="bg-clip-text text-transparent uppercase tracking-[0.3em]"
            style={{
              backgroundImage:
                "linear-gradient(135deg, #5a0a0a 0%, #c51616 25%, #ff5a5a 50%, #c51616 75%, #5a0a0a 100%), radial-gradient(circle at 30% 30%, rgba(255,255,255,0.25) 0%, transparent 50%)",
              backgroundSize: "200% 200%",
              textShadow: "0 0 8px rgba(255,60,60,0.35)",
            }}
            animate={{
              backgroundPosition: ["0% 0%", "100% 100%", "0% 0%"],
              filter: ["brightness(1)", "brightness(1.2)", "brightness(1)"],
            }}
            transition={{
              duration: 6,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            JARVIS AI VERSION 1
          </motion.span>
        </div>
      </motion.div>
    </div>
  );
};

const StatusIndicator = ({ label, active }: { label: string; active: boolean }) => (
  <div className="flex flex-col items-center gap-1 md:gap-1.5">
    <div className="relative">
      <div className={`w-1 md:w-1.5 h-1 md:h-1.5 rounded-full transition-all duration-300 ${active ? 'bg-jarvis-blue shadow-[0_0_8px_rgba(0,242,255,0.8)]' : 'bg-white/10'}`} />
      {active && (
        <motion.div 
          initial={{ scale: 1, opacity: 0.5 }}
          animate={{ scale: 2.5, opacity: 0 }}
          transition={{ duration: 1.5, repeat: Infinity }}
          className="absolute inset-0 rounded-full bg-jarvis-blue/30"
        />
      )}
    </div>
    <span className={`text-[7px] md:text-[8px] font-mono uppercase tracking-widest transition-colors duration-300 ${active ? 'text-jarvis-blue' : 'text-white/20'}`}>
      {label}
    </span>
  </div>
);

const StatusItem = ({ label, value, active }: { label: string; value?: string; active: boolean }) => (
  <div className="flex items-center justify-between">
    <div className="flex flex-col">
      <span className="text-[9px] md:text-[10px] font-mono text-white/40 uppercase leading-none mb-1">{label}</span>
      {value && <span className="text-[10px] md:text-xs font-display text-jarvis-blue uppercase tracking-wider">{value}</span>}
    </div>
    <div className={`w-1.5 md:w-2 h-1.5 md:h-2 rounded-full ${active ? 'bg-jarvis-blue shadow-[0_0_10px_rgba(0,242,255,0.8)]' : 'bg-white/10'}`} />
  </div>
);
