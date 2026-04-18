/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Sun, CloudRain, Cloud, AudioLines, Info, Settings, Square, Loader2, Menu, Circle, ChevronLeft, CloudSun } from 'lucide-react';
import { GoogleGenAI } from '@google/genai';

const GalaxyAIIcon = ({ className = "text-white" }) => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    {/* Large Star */}
    <path d="M8 4 Q8 11 1 11 Q8 11 8 18 Q8 11 15 11 Q8 11 8 4 Z" fill="currentColor"/>
    {/* Medium Star (Top Right) */}
    <path d="M17 1 Q17 5 13 5 Q17 5 17 9 Q17 5 21 5 Q17 5 17 1 Z" fill="currentColor"/>
    {/* Small Star (Bottom Right) */}
    <path d="M16.5 12.5 Q16.5 15 14 15 Q16.5 15 16.5 17.5 Q16.5 15 19 15 Q16.5 15 16.5 12.5 Z" fill="currentColor"/>
  </svg>
);

const HourlyForecast = ({ time, icon, temp }: { time: string, icon: React.ReactNode, temp: string }) => (
  <div className="flex flex-col items-center gap-2">
    <span className="text-[12px] font-medium text-white/80">{time}</span>
    {icon}
    <span className="text-[16px] font-medium text-white mt-0.5">{temp}</span>
  </div>
);

const getThemeConfig = (currentHour: number) => {
  if (currentHour >= 6 && currentHour < 9) {
    return { 
      bg: 'from-[#AED6F1] via-[#5D8CA6] to-[#0F151C]',
      title: 'Good morning', 
      desc: 'Start your day with this briefing.',
      tts: '좋은 아침입니다.'
    }; 
  } else if (currentHour >= 9 && currentHour < 17) {
    return { 
      bg: 'from-[#5DADE2] via-[#346D91] to-[#0F151C]', 
      title: 'Good afternoon', 
      desc: 'Hope you are having a great day.',
      tts: '활기찬 오후입니다.'
    }; 
  } else if (currentHour >= 17 && currentHour < 21) {
    return { 
      bg: 'from-[#4A3219] to-[#0F151C]', 
      title: 'Good evening', 
      desc: 'Great job today. Time to wind down.',
      tts: '편안한 저녁입니다.'
    }; 
  } else {
    return { 
      bg: 'from-[#121223] to-[#05050A]',
      title: 'Good night', 
      desc: "Check out tomorrow's schedule.",
      tts: '오늘 하루도 수고 많으셨습니다. 내일의 일정을 미리 확인하세요.'
    }; 
  }
};

export default function App() {
  const [hour] = useState(() => new Date().getHours());
  const theme = getThemeConfig(hour);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const fetchPromiseRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    const fetchAudio = async () => {
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        const prompt = `Read the following with a friendly, clear, and reassuring AI assistant tone in Korean. Read it naturally like a smart device briefing: "${theme.tts} 브리핑을 시작하겠습니다. 오늘은 구름이 조금 끼어있으며 최고 기온은 영상 8도, 최저 기온은 영하 4도입니다. 오전 9시쯤 비가 올 수 있으니 우산을 챙기시길 바랍니다. 오늘 기온은 어제보다 낮겠습니다. 편안한 시간 보내세요!"`;
        
        const response = await ai.models.generateContent({
          model: "gemini-3.1-flash-tts-preview",
          contents: [{ parts: [{ text: prompt }] }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        });

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        
        if (base64Audio) {
          const binaryString = atob(base64Audio);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          
          const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
          audioContextRef.current = audioCtx;
          
          const int16Array = new Int16Array(bytes.buffer);
          const float32Array = new Float32Array(int16Array.length);
          for (let i = 0; i < int16Array.length; i++) {
            float32Array[i] = int16Array[i] / 32768.0;
          }
          
          const audioBuffer = audioCtx.createBuffer(1, float32Array.length, 24000);
          audioBuffer.getChannelData(0).set(float32Array);
          
          audioBufferRef.current = audioBuffer;
        }
      } catch (err) {
        console.error("Failed to pre-fetch audio", err);
      }
    };

    fetchPromiseRef.current = fetchAudio();

    return () => {
      if (audioSourceRef.current) {
        audioSourceRef.current.stop();
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, [theme.tts]);

  const handleAudioToggle = async () => {
    if (isPlaying) {
      if (audioSourceRef.current) {
        audioSourceRef.current.stop();
        audioSourceRef.current.disconnect();
      }
      setIsPlaying(false);
      return;
    }

    setIsLoading(true);
    try {
      if (fetchPromiseRef.current) {
        await fetchPromiseRef.current;
      }
      
      if (!audioBufferRef.current || !audioContextRef.current) {
        throw new Error("Audio buffer not ready");
      }

      const audioCtx = audioContextRef.current;
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      const source = audioCtx.createBufferSource();
      source.buffer = audioBufferRef.current;
      source.connect(audioCtx.destination);
      
      source.onended = () => {
        setIsPlaying(false);
      };

      audioSourceRef.current = source;
      source.start();
      setIsPlaying(true);
    } catch (err) {
      console.error("Failed to play audio", err);
      alert("Failed to play audio. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#11161F] font-sans flex flex-col items-center justify-center p-4">
      {/* Container simulating phone screen */}
      <div className={`w-full max-w-[400px] h-[800px] max-h-[85vh] bg-gradient-to-b ${theme.bg} rounded-[40px] shadow-2xl relative overflow-hidden flex flex-col border-[6px] border-[#0A0D11]`}>
        
        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto px-6 pt-12 pb-24 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          
          {/* Top Bar: Sparkle Icon + Audio Button */}
          <div className="flex justify-between items-start mb-6 px-1">
            <GalaxyAIIcon className="text-white/80" />
            <button 
              onClick={handleAudioToggle}
              disabled={isLoading}
              className="p-2 rounded-full shadow-md transition flex items-center justify-center w-10 h-10 bg-white text-black hover:bg-gray-100 active:scale-95"
            >
              {isLoading ? (
                <Loader2 className="animate-spin text-black" size={18} strokeWidth={2.5}/>
              ) : isPlaying ? (
                <Square size={14} fill="currentColor" className="text-black" />
              ) : (
                <AudioLines size={18} strokeWidth={2.5} className="text-black" />
              )}
            </button>
          </div>

          {/* Title Section */}
          <div className="mb-6 px-1">
            <h1 className="text-white text-[38px] font-semibold tracking-tight mb-2">
              {theme.title}
            </h1>
            <p className="text-white text-xl tracking-wide font-normal">
              {theme.desc}
            </p>
          </div>

          <p className="text-white/90 text-[17px] leading-snug mb-8 px-1 tracking-wide">
            Partly cloudy. Highs in the upper 40s and lows in the mid 20s.
          </p>

          {/* Weather Card */}
          <div className="bg-[#758495] rounded-[24px] p-6 text-white shadow-lg mb-10 w-full hover:bg-[#8090A1] transition-colors cursor-pointer">
            {/* Hourly Forecast Row */}
            <div className="flex justify-between items-center mb-6">
              <HourlyForecast time="8 AM" icon={<Cloud className="w-[20px] h-[20px] text-white" fill="white" strokeWidth={1} />} temp="39°" />
              <HourlyForecast time="9 AM" icon={<CloudRain className="w-[20px] h-[20px] text-white" strokeWidth={2.5} />} temp="39°" />
              <HourlyForecast time="10 AM" icon={<CloudSun className="w-[20px] h-[20px] text-[#FCD34D]" fill="#FCD34D" strokeWidth={1.5} />} temp="41°" />
              <HourlyForecast time="11 AM" icon={<CloudSun className="w-[20px] h-[20px] text-[#FCD34D]" fill="#FCD34D" strokeWidth={1.5} />} temp="42°" />
              <HourlyForecast time="12 PM" icon={<Sun className="w-[20px] h-[20px] text-[#FCD34D]" fill="#FCD34D" strokeWidth={1.5} />} temp="44°" />
              <HourlyForecast time="1 PM" icon={<Sun className="w-[20px] h-[20px] text-[#FCD34D]" fill="#FCD34D" strokeWidth={1.5} />} temp="45°" />
            </div>

            <div className="w-full h-[1px] bg-white/20 mb-5" />

            {/* Bottom Info Stacked 1 */}
            <div className="mb-5">
              <p className="text-white/70 text-[13px] font-medium mb-0.5 tracking-wide">Grab an Umbrella!</p>
              <p className="text-[15px] font-medium tracking-wide text-white">Rain possible around 9:00 AM</p>
            </div>

            {/* Bottom Info Stacked 2 */}
            <div>
              <p className="text-white/70 text-[13px] font-medium mb-0.5 tracking-wide">Today's Temperature</p>
              <p className="text-[15px] font-medium tracking-wide text-white">Today's temperatures will be lower than yesterday</p>
            </div>
          </div>

          {/* Learn How Section */}
          <div className="px-1 mb-5">
             <p className="text-[#C2DFE3] text-[17px] font-medium leading-snug tracking-wide w-[95%]">
               Learn how to make more content appear in your Now brief.
             </p>
          </div>
          
          <div className="bg-[#0C1217] rounded-[24px] p-4 text-white flex items-center gap-5 shadow-lg border border-white/5 mx-1 cursor-pointer hover:bg-[#121A22] transition-colors mb-6">
             <div className="w-[56px] h-[72px] bg-gradient-to-b from-[#1E293B] to-[#0F172A] rounded-xl flex items-center justify-center border border-white/10 shrink-0 shadow-inner">
               {/* simple phone mock */}
               <div className="w-8 h-12 border-2 border-[#384b66] rounded-md relative flex flex-col p-[3px] gap-1 bg-[#0F172A]">
                  <div className="w-full h-1.5 bg-white/20 rounded-sm"></div>
                  <div className="w-full h-3 bg-[#5B98D2]/40 rounded-sm"></div>
                  <div className="w-full h-[2px] bg-white/10 rounded-full mt-auto"></div>
                  <div className="w-1.5 h-1.5 bg-[#4A9CFF] rounded-full absolute bottom-1 right-1"></div>
               </div>
             </div>
             <p className="text-[16px] font-semibold tracking-wide flex-1 pr-2">
               Stay up to date with Now brief
             </p>
          </div>

        </div>

        {/* Floating Action Buttons */}
        <div className="absolute bottom-[72px] right-5 flex gap-3 z-10">
          <button className="w-[38px] h-[38px] bg-white/10 backdrop-blur-md rounded-full flex items-center justify-center cursor-pointer hover:bg-white/20 transition-colors border border-white/5 shadow-lg">
             <Info size={18} className="text-white/90 stroke-[2]" />
          </button>
          <button className="w-[38px] h-[38px] bg-white/10 backdrop-blur-md rounded-full flex items-center justify-center cursor-pointer hover:bg-white/20 transition-colors border border-white/5 shadow-lg">
             <Settings size={18} className="text-white/90 stroke-[2]" />
          </button>
        </div>

        {/* Android Navigation Bar */}
        <div className="absolute bottom-0 w-full bg-[#0F151C]/90 backdrop-blur-md h-14 flex items-center justify-around px-8 z-20 border-t border-white/5">
           <button className="p-3 text-white/40 hover:text-white/70 transition-colors flex items-center justify-center">
              <span className="w-4 h-4 border-l-2 border-r-2 border-current relative flex items-center justify-center hidden"></span>
              {/* Using Menu rotated 90 deg for the generic 3 lines */}
              <Menu size={20} className="rotate-90 stroke-[3]" />
           </button>
           <button className="p-3 text-white/40 hover:text-white/70 transition-colors">
              <Circle size={18} className="stroke-[3]" />
           </button>
           <button className="p-3 text-white/40 hover:text-white/70 transition-colors">
              <ChevronLeft size={22} className="stroke-[3]" />
           </button>
        </div>

      </div>
    </div>
  );
}
