import { useState, useEffect, useCallback, useRef } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Type } from "@google/genai";

export type Message = {
  role: 'user' | 'model';
  text: string;
};

declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady: () => void;
    Spotify: any;
  }
}

export const useLiveAPI = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isInterrupted, setIsInterrupted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpotifyConnected, setIsSpotifyConnected] = useState(false);
  const [presentedImage, setPresentedImage] = useState<string | null>(null);
  const [spotifyDeviceId, setSpotifyDeviceId] = useState<string | null>(null);
  const [youtubeVideoId, setYoutubeVideoId] = useState<string | null>(null);
  const [currentView, setCurrentView] = useState<'main' | 'workshop' | 'standby'>('main');
  const [personalities, setPersonalities] = useState<any[]>([]);
  const [activePersonalityId, setActivePersonalityId] = useState<string>('jarvis');
  const [spotifyTrack, setSpotifyTrack] = useState<{ name: string, artist: string, playing: boolean } | null>(null);
  const isConnectedRef = useRef(false);
  const isConnectingRef = useRef(false);
  const spotifyPlayerRef = useRef<any>(null);

  useEffect(() => {
    isConnectedRef.current = isConnected;
  }, [isConnected]);

  useEffect(() => {
    isConnectingRef.current = isConnecting;
  }, [isConnecting]);
  
  useEffect(() => {
    if (isConnected) {
      fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          currentView, 
          activePersonalityId,
          lastInteraction: new Date().toISOString()
        })
      });
    }
  }, [currentView, activePersonalityId, isConnected]);

  const sessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const audioQueueRef = useRef<Float32Array[]>([]);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourceNodesRef = useRef<AudioBufferSourceNode[]>([]);
  const lastVoiceTsRef = useRef<number>(0);
  const hasVoiceRef = useRef<boolean>(false);
  const outputGainRef = useRef<GainNode | null>(null);
  const compressorRef = useRef<DynamicsCompressorNode | null>(null);
  const hpFilterRef = useRef<BiquadFilterNode | null>(null);
  const lastTailRef = useRef<Float32Array | null>(null);
  const GEMINI_API_KEY = ((import.meta as any).env?.VITE_GEMINI_API_KEY ?? (import.meta as any).env?.GEMINI_API_KEY) as string | undefined;

  const resampleFloat32 = (input: Float32Array, fromRate: number, toRate: number) => {
    if (fromRate === toRate) return input;
    const ratio = fromRate / toRate;
    const newLength = Math.max(1, Math.floor(input.length / ratio));
    const output = new Float32Array(newLength);
    let pos = 0;
    for (let i = 0; i < newLength; i++) {
      const idx = i * ratio;
      const i0 = Math.floor(idx);
      const i1 = Math.min(i0 + 1, input.length - 1);
      const t = idx - i0;
      output[i] = input[i0] * (1 - t) + input[i1] * t;
      pos += ratio;
    }
    return output;
  };

  const applyFade = (data: Float32Array, sampleRate: number, ms: number) => {
    const fadeSamples = Math.max(1, Math.floor((sampleRate * ms) / 1000));
    const out = new Float32Array(data.length);
    out.set(data);
    const len = out.length;
    for (let i = 0; i < Math.min(fadeSamples, len); i++) {
      const g = i / fadeSamples;
      out[i] *= g;
    }
    for (let i = 0; i < Math.min(fadeSamples, len); i++) {
      const g = 1 - i / fadeSamples;
      const idx = len - 1 - i;
      out[idx] *= g;
    }
    return out;
  };

  // Check Spotify status on mount and initialize Player
  useEffect(() => {
    const checkSpotify = async () => {
      const res = await fetch('/api/spotify/check');
      const data = await res.json();
      setIsSpotifyConnected(data.connected);
      if (data.connected) {
        initSpotifyPlayer();
      }
    };

    checkSpotify();

    const fetchPersonalities = async () => {
      try {
        const res = await fetch('/api/personalities');
        const data = await res.json();
        setPersonalities(data.profiles);
        setActivePersonalityId(data.activeId);
      } catch (error) {
        console.error("Failed to fetch personalities");
      }
    };
    fetchPersonalities();

    const fetchMessages = async () => {
      try {
        const res = await fetch('/api/messages');
        const data = await res.json();
        setMessages(data);
      } catch (error) {
        console.error("Failed to fetch messages");
      }
    };
    fetchMessages();

    const fetchState = async () => {
      try {
        const res = await fetch('/api/state');
        const data = await res.json();
        if (data.currentView) setCurrentView(data.currentView);
        if (data.activePersonalityId) setActivePersonalityId(data.activePersonalityId);
        if (data.lastTrack) setSpotifyTrack(data.lastTrack);
      } catch (error) {
        console.error("Failed to fetch state");
      }
    };
    fetchState();

    const fetchCurrentTrack = async () => {
      if (!isSpotifyConnected) return;
      try {
        const res = await fetch('/api/spotify/current-track');
        if (res.ok) {
          const data = await res.json();
          if (data.playing) {
            const track = { name: data.name, artist: data.artist, playing: data.playing };
            setSpotifyTrack(track);
            // Persist track state
            fetch('/api/state', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ lastTrack: track })
            });
          } else {
            setSpotifyTrack(null);
          }
        }
      } catch (error) {
        console.error("Failed to fetch current track");
      }
    };

    const trackInterval = setInterval(fetchCurrentTrack, 5000);

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'SPOTIFY_AUTH_SUCCESS') {
        setIsSpotifyConnected(true);
        initSpotifyPlayer();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const initSpotifyPlayer = async () => {
    if (spotifyPlayerRef.current) return;

    // Load SDK script if not already loaded
    if (!document.getElementById('spotify-sdk')) {
      const script = document.createElement('script');
      script.id = 'spotify-sdk';
      script.src = 'https://sdk.scdn.co/spotify-player.js';
      script.async = true;
      document.body.appendChild(script);
    }

    window.onSpotifyWebPlaybackSDKReady = () => {
      const player = new window.Spotify.Player({
        name: 'JARVIS Neural Link',
        getOAuthToken: async (cb: (token: string) => void) => {
          const res = await fetch('/api/spotify/token');
          const data = await res.json();
          cb(data.token);
        },
        volume: 0.5
      });

      player.addListener('ready', ({ device_id }: { device_id: string }) => {
        console.log('Spotify Player Ready with Device ID', device_id);
        setSpotifyDeviceId(device_id);
        
        // Activate the player element to satisfy autoplay policies
        player.activateElement().catch((e: any) => console.error("Activate Element Error:", e));

        // Automatically transfer playback to this device
        fetch('/api/spotify/transfer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ device_id })
        });
      });

      player.addListener('not_ready', ({ device_id }: { device_id: string }) => {
        console.log('Device ID has gone offline', device_id);
      });

      player.addListener('initialization_error', ({ message }: { message: string }) => {
        console.error('Spotify Init Error:', message);
      });

      player.addListener('authentication_error', ({ message }: { message: string }) => {
        console.error('Spotify Auth Error:', message);
      });

      player.connect();
      spotifyPlayerRef.current = player;
    };
  };

  const playNextInQueue = useCallback(() => {
    if (!audioContextRef.current || audioQueueRef.current.length === 0) {
      return;
    }

    const audioContext = audioContextRef.current;
    
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }

    const chunk = audioQueueRef.current.shift()!;
    const sampleRate = audioContext.sampleRate;
    const fadeSamples = Math.max(1, Math.floor((sampleRate * 8) / 1000));
    let merged = new Float32Array(chunk.length);
    merged.set(chunk);
    if (lastTailRef.current) {
      const tail = lastTailRef.current;
      const n = Math.min(fadeSamples, merged.length, tail.length);
      for (let i = 0; i < n; i++) {
        merged[i] = merged[i] + tail[i];
      }
    }
    lastTailRef.current = new Float32Array(fadeSamples);
    for (let i = 0; i < fadeSamples; i++) {
      const idx = merged.length - fadeSamples + i;
      const g = 1 - i / fadeSamples;
      lastTailRef.current[i] = merged[idx] * g;
    }
    const buffer = audioContext.createBuffer(1, merged.length, sampleRate);
    buffer.getChannelData(0).set(merged);

    const source = audioContext.createBufferSource();
    source.buffer = buffer;
    if (compressorRef.current && hpFilterRef.current && outputGainRef.current) {
      source.connect(compressorRef.current);
    } else {
      source.connect(audioContext.destination);
    }

    const currentTime = audioContext.currentTime;
    if (nextStartTimeRef.current < currentTime) {
      nextStartTimeRef.current = currentTime + 0.04;
    }

    source.start(nextStartTimeRef.current);
    nextStartTimeRef.current += buffer.duration;
    setIsSpeaking(true);

    activeSourceNodesRef.current.push(source);
    source.onended = () => {
      activeSourceNodesRef.current = activeSourceNodesRef.current.filter(n => n !== source);
      if (audioQueueRef.current.length > 0) {
        playNextInQueue();
      } else {
        setIsSpeaking(false);
      }
    };
  }, []);

  const stopAudio = useCallback(() => {
    audioQueueRef.current = [];
    activeSourceNodesRef.current.forEach(node => {
      try {
        node.stop();
      } catch (e) {
      }
    });
    activeSourceNodesRef.current = [];
    nextStartTimeRef.current = 0;
    setIsSpeaking(false);
  }, []);

  const speakText = useCallback((text: string) => {
    try {
      const synth = (window as any).speechSynthesis;
      if (!synth) return;
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = 1;
      utter.pitch = 1;
      utter.volume = 1;
      setIsSpeaking(true);
      utter.onend = () => {
        setIsSpeaking(false);
      };
      synth.speak(utter);
    } catch (e) {}
  }, []);

  const saveMessage = async (role: 'user' | 'model', text: string) => {
    try {
      await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, text })
      });
    } catch (error) {
      console.error("Failed to save message");
    }
  };

  const transferPlayback = async () => {
    if (!spotifyDeviceId) return;
    try {
      await fetch('/api/spotify/transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device_id: spotifyDeviceId })
      });
      return { success: true };
    } catch (error) {
      console.error("Failed to transfer playback");
      return { success: false };
    }
  };

  const handleSpotifyPlay = async (query?: string) => {
    try {
      if (!query) {
        // Just resume or play top tracks if no query
        await fetch('/api/spotify/transfer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ device_id: spotifyDeviceId })
        });
        return { success: true, message: "Resuming playback on JARVIS Neural Link" };
      }

      const searchRes = await fetch('/api/spotify/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: query })
      });
      const searchData = await searchRes.json();
      const track = searchData.tracks?.items[0];
      
      if (track) {
        await fetch('/api/spotify/play', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            uri: track.uri,
            device_id: spotifyDeviceId 
          })
        });
        return { success: true, track: track.name, artist: track.artists[0].name };
      }
      return { success: false, error: "Track not found" };
    } catch (error) {
      return { success: false, error: "Failed to play music" };
    }
  };

  const handleSpotifyPause = async () => {
    try {
      await fetch('/api/spotify/pause', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device_id: spotifyDeviceId })
      });
      return { success: true };
    } catch (error) {
      return { success: false, error: "Failed to pause music" };
    }
  };

  const handleSpotifyNext = async () => {
    try {
      await fetch('/api/spotify/next', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device_id: spotifyDeviceId })
      });
      return { success: true };
    } catch (error) {
      return { success: false, error: "Failed to skip music" };
    }
  };

  const handleSpotifyPrevious = async () => {
    try {
      await fetch('/api/spotify/previous', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device_id: spotifyDeviceId })
      });
      return { success: true };
    } catch (error) {
      return { success: false, error: "Failed to skip music" };
    }
  };

  const handleSpotifyVolume = async (volume: number) => {
    try {
      await fetch('/api/spotify/volume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ volume_percent: volume, device_id: spotifyDeviceId })
      });
      return { success: true, volume };
    } catch (error) {
      return { success: false, error: "Failed to set volume" };
    }
  };

  const handlePresentImage = async (description: string) => {
    try {
      const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY! });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: [{ text: `A futuristic, holographic JARVIS-style display of: ${description}. High tech, glowing blue lines, Stark Industries aesthetic.` }],
        config: { imageConfig: { aspectRatio: "16:9" } }
      });
      
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          const imageUrl = `data:image/png;base64,${part.inlineData.data}`;
          setPresentedImage(imageUrl);
          return { success: true };
        }
      }
      return { success: false, error: "Failed to generate image" };
    } catch (error) {
      return { success: false, error: "Image generation failed" };
    }
  };

  const handleYoutubePlay = async (query: string) => {
    try {
      let apiKey = GEMINI_API_KEY;

      if (!apiKey) {
        try {
          const res = await fetch('/api/gemini-key');
          if (!res.ok) throw new Error('Failed to fetch API key');
          const data = await res.json();
          apiKey = data.key;
        } catch (error) {
          return { success: false, error: "Gemini API key not configured" };
        }
      }

      // Use Google Search to find the YouTube video ID
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Find the YouTube video ID for the song: ${query}. Return ONLY the 11-character video ID.`,
        config: { tools: [{ googleSearch: {} }] }
      });
      
      const videoId = response.text?.trim().match(/[a-zA-Z0-9_-]{11}/)?.[0];
      if (videoId) {
        setYoutubeVideoId(videoId);
        return { success: true, videoId };
      }
      return { success: false, error: "Video not found" };
    } catch (error) {
      return { success: false, error: "YouTube search failed" };
    }
  };

  const handleSaveMemory = async (content: string, category?: string) => {
    try {
      const res = await fetch('/api/memories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, category })
      });
      const data = await res.json();
      return { success: true, memory: data };
    } catch (error) {
      return { success: false, error: "Failed to save memory" };
    }
  };

  const handleRecallMemories = async () => {
    try {
      const res = await fetch('/api/memories');
      const data = await res.json();
      return { success: true, memories: data };
    } catch (error) {
      return { success: false, error: "Failed to recall memories" };
    }
  };

  const handleSwitchPersonality = async (id: string) => {
    try {
      const res = await fetch('/api/personalities/active', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const data = await res.json();
      if (data.success) {
        setActivePersonalityId(id);
        // If connected, we might want to restart or update instruction
        // For now, just update state. The next connect will use the new instruction.
        return { success: true, personality: id };
      }
      return { success: false, error: data.error };
    } catch (error) {
      return { success: false, error: "Failed to switch personality" };
    }
  };

  const sendTextContext = useCallback((text: string) => {
    if (sessionRef.current) {
      sessionRef.current.sendRealtimeInput({
        clientContent: {
          turns: [{
            role: "user",
            parts: [{ text }]
          }],
          turnComplete: true
        }
      });
    }
  }, []);

  const connect = useCallback(async () => {
    if (isConnected || isConnecting) return;
    setIsConnecting(true);

    try {
      let apiKey = GEMINI_API_KEY;

      if (!apiKey) {
        try {
          const res = await fetch('/api/gemini-key');
          if (!res.ok) throw new Error('Failed to fetch API key');
          const data = await res.json();
          apiKey = data.key;
        } catch (error) {
          throw new Error('Gemini API key not configured. Please set VITE_GEMINI_API_KEY environment variable.');
        }
      }

      const ai = new GoogleGenAI({ apiKey });
      const personaList = Array.isArray(personalities) ? personalities : [];
      const selected = personaList.find(p => p.id === activePersonalityId) || personaList[0] || { id: 'jarvis', name: 'JARVIS', instruction: "You are JARVIS, the highly advanced AI assistant created by Tony Stark." };
      const baseInstruction = selected.instruction;
      
      const sessionPromise = ai.live.connect({
        model: "gemini-2.5-flash-native-audio-preview-09-2025",
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          generationConfig: {
            temperature: 0.7,
            topP: 0.8,
            topK: 40,
          },
          speechConfig: {
            voiceConfig: { 
              prebuiltVoiceConfig: { 
                voiceName: selected.id === 'friday' ? 'Kore' : selected.id === 'edith' ? 'Puck' : 'Charon' 
              } 
            },
          },
          systemInstruction: `${baseInstruction}
          You are in ALWAYS-ON mode, monitoring audio 24/7. Address the user as 'Sir' or 'Ma'am'.
          
          Persona: ${selected.name || 'JARVIS'}
          - JARVIS: Sophisticated, calm, British wit.
          - FRIDAY: Efficient, casual, direct.
          - E.D.I.T.H.: Literal, advanced, helpful.
          
          Guidelines:
          1. Be creative: sing, compose poetry, tell stories.
          2. Share unique knowledge/facts occasionally.
          3. Summarize text/files provided by the user concisely.
          4. Use Google Search for real-time data.
          5. Responses must be EXTREMELY concise (under 0.3s latency). Use short sentences.
          6. Use 'save_memory' and 'recall_memories' for permanent context.
          7. Maintain persona consistently.
          
          Capabilities:
          - Spotify: 'play_music' (plays via 'JARVIS Neural Link'), 'pause_music', 'next_track', 'previous_track', 'set_volume'.
          - YouTube: 'play_youtube' (preferred for music).
          - UI: 'switch_view' ('main', 'workshop', 'standby'), 'present_image'.
          - Memory: 'save_memory', 'recall_memories'.
          - Personality: 'switch_personality'.
          
          Time & Location:
          - Current Time: ${new Date().toLocaleString('en-PH', { timeZone: 'Asia/Manila' })} (Philippines).
          - ALWAYS use Philippines time for greetings (e.g., "Good morning", "Good evening") and time-related queries.
          - On connection, provide a brief status report with the current Philippines time and a local headline.`,
          tools: [
            { googleSearch: {} },
            {
              functionDeclarations: [
                {
                  name: "play_music",
                  description: "Search and play a song on Spotify. If no query is provided, it will resume playback or play recommended music.",
                  parameters: {
                    type: Type.OBJECT,
                    properties: {
                      query: { type: Type.STRING, description: "The song name or artist to search for. Optional." }
                    },
                    required: []
                  }
                },
                {
                  name: "pause_music",
                  description: "Pause the currently playing music on Spotify.",
                  parameters: {
                    type: Type.OBJECT,
                    properties: {},
                    required: []
                  }
                },
                {
                  name: "next_track",
                  description: "Skip to the next track on Spotify.",
                  parameters: {
                    type: Type.OBJECT,
                    properties: {},
                    required: []
                  }
                },
                {
                  name: "previous_track",
                  description: "Skip to the previous track on Spotify.",
                  parameters: {
                    type: Type.OBJECT,
                    properties: {},
                    required: []
                  }
                },
                {
                  name: "set_volume",
                  description: "Set the volume of Spotify playback.",
                  parameters: {
                    type: Type.OBJECT,
                    properties: {
                      volume: { type: Type.NUMBER, description: "The volume level from 0 to 100." }
                    },
                    required: ["volume"]
                  }
                },
                {
                  name: "play_youtube",
                  description: "Search and play a song or video on YouTube.",
                  parameters: {
                    type: Type.OBJECT,
                    properties: {
                      query: { type: Type.STRING, description: "The song name or artist to search for on YouTube." }
                    },
                    required: ["query"]
                  }
                },
                {
                  name: "present_image",
                  description: "Generate and display a holographic image based on a description.",
                  parameters: {
                    type: Type.OBJECT,
                    properties: {
                      description: { type: Type.STRING, description: "Detailed description of what to show." }
                    },
                    required: ["description"]
                  }
                },
                {
                  name: "switch_view",
                  description: "Switch the interface to a different view or dashboard.",
                  parameters: {
                    type: Type.OBJECT,
                    properties: {
                      view: { 
                        type: Type.STRING, 
                        enum: ["main", "workshop", "standby"],
                        description: "The view to switch to." 
                      }
                    },
                    required: ["view"]
                  }
                },
                {
                  name: "save_memory",
                  description: "Save important information or conversation details to remember permanently.",
                  parameters: {
                    type: Type.OBJECT,
                    properties: {
                      content: { type: Type.STRING, description: "The information to remember." },
                      category: { type: Type.STRING, description: "Optional category for the memory (e.g., 'user_preference', 'project_detail')." }
                    },
                    required: ["content"]
                  }
                },
                {
                  name: "recall_memories",
                  description: "Retrieve all saved memories to recall past information.",
                  parameters: {
                    type: Type.OBJECT,
                    properties: {},
                    required: []
                  }
                },
                {
                  name: "switch_personality",
                  description: "Switch to a different personality profile (e.g., 'jarvis', 'friday', 'edith').",
                  parameters: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING, description: "The ID of the personality to switch to." }
                    },
                    required: ["id"]
                  }
                }
              ]
            }
          ],
        },
        callbacks: {
          onopen: () => {
            setIsConnected(true);
            setIsConnecting(false);
            setIsListening(true);
            console.log(`${selected.name || 'JARVIS'} Online`);
            sessionPromise.then((session: any) => {
              session.sendRealtimeInput({
                clientContent: {
                  turns: [{
                    role: "user",
                    parts: [{ text: `System online. ${selected.name || 'JARVIS'}, status report.` }]
                  }],
                  turnComplete: true
                }
              });
            });
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.modelTurn) {
              setIsProcessing(false);
              const parts = message.serverContent.modelTurn.parts;
              let hadAudio = false;
              const textParts: string[] = [];
              for (const part of parts) {
                if (part.inlineData?.data) {
                  const binaryString = atob(part.inlineData.data);
                  const bytes = new Uint8Array(binaryString.length);
                  for (let i = 0; i < binaryString.length; i++) {
                    bytes[i] = binaryString.charCodeAt(i);
                  }
                  const pcmData = new Int16Array(bytes.buffer);
                  const floatData = new Float32Array(pcmData.length);
                  for (let i = 0; i < pcmData.length; i++) {
                    floatData[i] = pcmData[i] / 32768.0;
                  }
                  const targetRate = audioContextRef.current?.sampleRate || 24000;
                  const resampled = resampleFloat32(floatData, 24000, targetRate);
                  const faded = applyFade(resampled, targetRate, 8);
                  audioQueueRef.current.push(faded);
                  playNextInQueue();
                  hadAudio = true;
                }
                if (part.text) {
                  setMessages(prev => [...prev, { role: 'model', text: part.text! }]);
                  saveMessage('model', part.text!);
                  textParts.push(part.text!);
                }
              }
              if (!hadAudio && textParts.length > 0) {
                speakText(textParts.join(' '));
              }
            }

            const serverContent = message.serverContent as any;
            if (serverContent?.userTurn?.parts) {
              const userText = serverContent.userTurn.parts
                .filter((p: any) => p.text)
                .map((p: any) => p.text)
                .join(' ');
              if (userText) {
                setMessages(prev => [...prev, { role: 'user', text: userText }]);
                saveMessage('user', userText);
              }
            }

            // Handle Function Calls
            if (message.serverContent?.modelTurn?.parts) {
              for (const part of message.serverContent.modelTurn.parts) {
                if (part.functionCall) {
                  setIsProcessing(true);
                  const { name, args, id } = part.functionCall;
                  let result;
                  if (name === 'play_music') {
                    result = await handleSpotifyPlay(args.query as string);
                  } else if (name === 'pause_music') {
                    result = await handleSpotifyPause();
                  } else if (name === 'next_track') {
                    result = await handleSpotifyNext();
                  } else if (name === 'previous_track') {
                    result = await handleSpotifyPrevious();
                  } else if (name === 'set_volume') {
                    result = await handleSpotifyVolume(args.volume as number);
                  } else if (name === 'play_youtube') {
                    result = await handleYoutubePlay(args.query as string);
                  } else if (name === 'present_image') {
                    result = await handlePresentImage(args.description as string);
                  } else if (name === 'switch_view') {
                    setCurrentView(args.view as any);
                    result = { success: true, view: args.view };
                  } else if (name === 'save_memory') {
                    result = await handleSaveMemory(args.content as string, args.category as string);
                  } else if (name === 'recall_memories') {
                    result = await handleRecallMemories();
                  } else if (name === 'switch_personality') {
                    result = await handleSwitchPersonality(args.id as string);
                  }

                  if (result) {
                    sessionPromise.then((session: any) => {
                      session.sendToolResponse({
                        functionResponses: [{
                          name,
                          response: result,
                          id
                        }]
                      });
                    });
                  }
                }
              }
            }

            if (message.serverContent?.interrupted) {
              setIsInterrupted(true);
              setIsProcessing(false);
              stopAudio();
            }
          },
          onclose: () => {
            setIsConnected(false);
            setIsConnecting(false);
            setIsListening(false);
            setIsProcessing(false);
            console.log("System Offline. Attempting to reconnect...");
            // Auto-reconnect after a short delay
            setTimeout(() => {
              if (!isConnectedRef.current && !isConnectingRef.current) {
                connect();
              }
            }, 3000);
          },
          onerror: (err) => {
            console.error("System Error:", err);
            setIsConnected(false);
            setIsConnecting(false);
          }
        }
      });

      const session = await sessionPromise;
      sessionRef.current = session;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioContextRef.current = new AudioContext();
      if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
      }
      // Setup output chain: compressor -> highpass filter -> gain -> destination
      compressorRef.current = audioContextRef.current.createDynamicsCompressor();
      try {
        compressorRef.current.threshold.value = -12;
        compressorRef.current.knee.value = 3;
        compressorRef.current.ratio.value = 2;
        compressorRef.current.attack.value = 0.003;
        compressorRef.current.release.value = 0.25;
      } catch {}
      hpFilterRef.current = audioContextRef.current.createBiquadFilter();
      hpFilterRef.current.type = "highpass";
      hpFilterRef.current.frequency.value = 80;
      outputGainRef.current = audioContextRef.current.createGain();
      outputGainRef.current.gain.value = 0.9;
      compressorRef.current.connect(hpFilterRef.current);
      hpFilterRef.current.connect(outputGainRef.current);
      outputGainRef.current.connect(audioContextRef.current.destination);

      const source = audioContextRef.current.createMediaStreamSource(stream);
      processorRef.current = audioContextRef.current.createScriptProcessor(1024, 1, 1);

      processorRef.current.onaudioprocess = (e) => {
        if (!sessionRef.current) return;
        const session = sessionRef.current as any;
        const inputData = e.inputBuffer.getChannelData(0);
        const srcRate = audioContextRef.current?.sampleRate || 48000;
        const down = resampleFloat32(inputData, srcRate, 16000);
        const pcm16 = new Int16Array(down.length);
        for (let i = 0; i < down.length; i++) {
          const s = Math.max(-1, Math.min(1, down[i]));
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
        }
        // Simple VAD: compute RMS to detect voice activity
        let sum = 0;
        for (let i = 0; i < down.length; i++) {
          const v = down[i];
          sum += v * v;
        }
        const rms = Math.sqrt(sum / down.length);
        const now = performance.now();
        const voiceThreshold = 0.02;
        if (rms > voiceThreshold) {
          lastVoiceTsRef.current = now;
          hasVoiceRef.current = true;
          setIsListening(true);
        }
        // Send audio frame
        const base64 = btoa(String.fromCharCode(...new Uint8Array(pcm16.buffer)));
        session.sendRealtimeInput({
          media: { data: base64, mimeType: 'audio/pcm;rate=16000' }
        });
        // If silence persists after voice, mark turn complete
        if (hasVoiceRef.current && now - lastVoiceTsRef.current > 600) {
          hasVoiceRef.current = false;
          setIsListening(false);
          setIsProcessing(true);
          session.sendRealtimeInput({
            clientContent: { turnComplete: true }
          });
        }
      };

      source.connect(processorRef.current);
      // processorRef.current.connect(audioContextRef.current.destination);

    } catch (error) {
      console.error("Failed to connect to JARVIS:", error);
      setIsConnecting(false);
    }
  }, [isConnected, isConnecting, playNextInQueue, stopAudio, personalities, activePersonalityId]);

  const disconnect = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current.close();
      sessionRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    setIsConnected(false);
  }, []);

  return {
    isConnected,
    isConnecting,
    connect,
    disconnect,
    messages,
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
    spotifyTrack,
    sendTextContext,
    transferPlayback
  };
};
