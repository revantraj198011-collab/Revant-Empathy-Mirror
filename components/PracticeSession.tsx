import React, { useState, useRef, useEffect, useCallback } from 'react';
// FIX: `LiveSession` is not an exported type from `@google/genai`.
import { GoogleGenAI, Modality, Blob, LiveServerMessage } from '@google/genai';
import { Scenario } from '../types';
import { StopIcon, PlayIcon } from './icons';

interface PracticeSessionProps {
  scenario: Scenario;
  systemPrompt: string;
  onSessionEnd: (transcript: string) => void;
}

// Audio utility functions
function encode(bytes: Uint8Array) {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

function decode(base64: string) {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
}

async function decodeAudioData(
    data: Uint8Array,
    ctx: AudioContext,
    sampleRate: number,
    numChannels: number,
): Promise<AudioBuffer> {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

    for (let channel = 0; channel < numChannels; channel++) {
        const channelData = buffer.getChannelData(channel);
        for (let i = 0; i < frameCount; i++) {
            channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
        }
    }
    return buffer;
}

const PracticeSession: React.FC<PracticeSessionProps> = ({ scenario, systemPrompt, onSessionEnd }) => {
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [statusText, setStatusText] = useState('Click "Start Session" to begin.');
  const [realtimeFeedback, setRealtimeFeedback] = useState<string>('');
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const mediaStreamRef = useRef<MediaStream | null>(null);
  // FIX: The type for the session promise ref is changed to `any` because `LiveSession` is not an exported type.
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const transcriptRef = useRef<string>('');
  const currentInputTranscriptionRef = useRef<string>('');
  const currentOutputTranscriptionRef = useRef<string>('');
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  // FIX: `NodeJS.Timeout` is a Node.js-specific type. Replaced with `ReturnType<typeof setInterval>` for browser compatibility.
  const intervalsRef = useRef<ReturnType<typeof setInterval>[]>([]);

  const cleanup = useCallback(() => {
    intervalsRef.current.forEach(clearInterval);
    intervalsRef.current = [];

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
    if (sessionPromiseRef.current) {
        sessionPromiseRef.current.then(session => session.close());
        sessionPromiseRef.current = null;
    }
    if (outputAudioContextRef.current) {
        outputAudioContextRef.current.close();
        outputAudioContextRef.current = null;
    }
    audioSourcesRef.current.forEach(source => source.stop());
    audioSourcesRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);
  
  const blobToBase64 = (blob: globalThis.Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64data = (reader.result as string).split(',')[1];
            resolve(base64data);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
  };

  const startSession = async () => {
    try {
      setStatusText('Requesting permissions...');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      
      setStatusText('Connecting to AI Coach...');
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      sessionPromiseRef.current = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
            setStatusText('Connection established. You may begin speaking.');
            const inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            const source = inputAudioContext.createMediaStreamSource(stream);
            const scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
              const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
              const l = inputData.length;
              const int16 = new Int16Array(l);
              for (let i = 0; i < l; i++) {
                int16[i] = inputData[i] * 32768;
              }
              const pcmBlob: Blob = { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' };
              sessionPromiseRef.current?.then((session) => session.sendRealtimeInput({ media: pcmBlob }));
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContext.destination);

            const frameInterval = setInterval(() => {
              if (videoRef.current && canvasRef.current) {
                const ctx = canvasRef.current.getContext('2d');
                if (ctx) {
                  canvasRef.current.width = videoRef.current.videoWidth;
                  canvasRef.current.height = videoRef.current.videoHeight;
                  ctx.drawImage(videoRef.current, 0, 0, videoRef.current.videoWidth, videoRef.current.videoHeight);
                  canvasRef.current.toBlob(async (blob) => {
                    if (blob) {
                        const base64Data = await blobToBase64(blob);
                        sessionPromiseRef.current?.then((session) => {
                            session.sendRealtimeInput({ media: { data: base64Data, mimeType: 'image/jpeg' }});
                        });
                    }
                  }, 'image/jpeg', 0.8);
                }
              }
            }, 500); // 2 FPS
            intervalsRef.current.push(frameInterval);
          },
          onmessage: async (message: LiveServerMessage) => {
             if (message.serverContent?.inputTranscription) {
                currentInputTranscriptionRef.current += message.serverContent.inputTranscription.text;
             }
             
             if (message.serverContent?.outputTranscription) {
                const text = message.serverContent.outputTranscription.text;
                currentOutputTranscriptionRef.current += text;
                setRealtimeFeedback(currentOutputTranscriptionRef.current);
             }

             if (message.serverContent?.turnComplete) {
                const fullInput = currentInputTranscriptionRef.current.trim();
                const fullOutput = currentOutputTranscriptionRef.current.trim();

                if (fullInput || fullOutput) {
                    transcriptRef.current += `\nUser: ${fullInput}\nAI: ${fullOutput}\n`;
                }

                 currentInputTranscriptionRef.current = '';
                 currentOutputTranscriptionRef.current = '';
                 setRealtimeFeedback('');
             }
            
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData.data;
            if (base64Audio && outputAudioContextRef.current) {
                const audioCtx = outputAudioContextRef.current;
                nextStartTimeRef.current = Math.max(nextStartTimeRef.current, audioCtx.currentTime);
                const audioBuffer = await decodeAudioData(decode(base64Audio), audioCtx, 24000, 1);
                const source = audioCtx.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(audioCtx.destination);
                source.addEventListener('ended', () => audioSourcesRef.current.delete(source));
                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += audioBuffer.duration;
                audioSourcesRef.current.add(source);
            }
          },
          onerror: (e: ErrorEvent) => {
            setStatusText(`An error occurred: ${e.message}. Please restart.`);
            setIsSessionActive(false);
            cleanup();
          },
          onclose: () => {
            setStatusText('Session closed.');
          },
        },
        config: {
          responseModalities: [Modality.AUDIO],
          outputAudioTranscription: {},
          inputAudioTranscription: {},
          systemInstruction: systemPrompt,
        },
      });
      setIsSessionActive(true);

    } catch (error) {
      console.error('Failed to start session:', error);
      setStatusText('Could not access camera/microphone. Please check permissions.');
    }
  };

  const stopSession = () => {
    setIsSessionActive(false);

    let finalTranscript = transcriptRef.current;
    const lastInput = currentInputTranscriptionRef.current.trim();
    const lastOutput = currentOutputTranscriptionRef.current.trim();
    
    // Check if there's any final, unrecorded speech from user or AI
    if (lastInput || lastOutput) {
      const lastTurn = `User: ${lastInput}\nAI: ${lastOutput}`;
      // Add a newline separator if the transcript already has content
      if (finalTranscript) {
        finalTranscript += '\n';
      }
      finalTranscript += lastTurn;
    }
    
    cleanup();
    onSessionEnd(finalTranscript);
  };

  return (
    <div className="flex flex-col h-screen bg-bg-primary p-4 gap-4">
      <header className="flex-shrink-0 flex justify-between items-center">
        <h1 className="text-xl font-bold text-text-primary">{scenario}</h1>
        <button
          onClick={isSessionActive ? stopSession : startSession}
          className={`px-6 py-2 rounded-lg font-semibold flex items-center gap-2 transition-colors ${isSessionActive ? 'bg-accent-danger text-white hover:bg-red-700' : 'bg-brand-primary text-white hover:bg-brand-secondary'}`}
        >
          {isSessionActive ? <StopIcon /> : <PlayIcon />}
          {isSessionActive ? 'End Session' : 'Start Session'}
        </button>
      </header>
      <main className="flex-grow grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-0">
        <div className="lg:col-span-2 relative rounded-2xl overflow-hidden bg-black border border-bg-tertiary shadow-lg">
          <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover transform -scale-x-100"></video>
          <canvas ref={canvasRef} className="hidden"></canvas>
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-6">
            <p className="text-lg font-medium text-text-primary drop-shadow-md">{statusText}</p>
          </div>
        </div>
        <div className="lg:col-span-1 bg-bg-secondary rounded-2xl p-6 flex flex-col border border-bg-tertiary shadow-lg">
          <h2 className="text-lg font-semibold text-brand-secondary mb-3 flex-shrink-0">Real-time Coaching</h2>
          <div className="flex-grow bg-bg-primary rounded-lg p-4 overflow-y-auto min-h-0">
            {realtimeFeedback ? (
                <p className="text-text-secondary whitespace-pre-wrap">{realtimeFeedback}</p>
            ) : (
                <p className="text-slate-500">Waiting for feedback...</p>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default PracticeSession;