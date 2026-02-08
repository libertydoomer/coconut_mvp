'use client';

import { useChat } from '@ai-sdk/react';
import { useState, useRef, useMemo } from 'react';
import {
  Camera,
  RefreshCcw,
  Palmtree,
  Sparkles,
  Paintbrush,
  Calendar,
  Zap,
  Droplets,
  Sun,
  AlertTriangle,
  Heart,
  Utensils,
  Search,
  Code,
  Sprout,
  Info,
  X
} from 'lucide-react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';
import Image from 'next/image';

// Helper for conditional classes
function cn(...inputs: (string | undefined | null | false | { [key: string]: boolean })[]) {
  return twMerge(clsx(inputs));
}

export interface PlantData {
  is_plant?: boolean;
  common_name: string;
  scientific_name: string;
  description: string;
  toxicity: string;
  is_edible: string;
  vitality_index: number;
  care_instructions: {
    watering: string;
    light: string;
    health_advice: string;
  };
  interior_index: number;
  interior_tip: string;
  premium_upsell: {
    pitch: string;
    features: {
      smart_scheduler: string;
      light_meter: string;
      growth_tracker: string;
    }
  };
  confidence_score: number;
  status?: string;
  message?: string;
}

interface ChatMessagePart {
  type: 'text' | 'image' | 'reasoning' | 'tool-call' | 'tool-result' | 'file';
  text?: string;
  image?: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  parts?: ChatMessagePart[];
  content?: string | unknown[];
  experimental_attachments?: unknown[];
}

interface UseChatHelpers {
  messages: ChatMessage[];
  setMessages: (messages: ChatMessage[]) => void;
  sendMessage: (message: { role: 'user' | 'assistant' | 'system'; content: string | unknown[]; experimental_attachments?: unknown[] }, options?: unknown) => Promise<unknown>;
  status: string;
  error: Error | undefined;
}

// Custom Coconut Icon Component (Circle with characteristic holes)
const CoconutIcon = ({ size = 22, color = "currentColor", ...props }: { size?: number, color?: string, className?: string }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M20 12c0 4.418-3.582 8-8 8s-8-3.582-8-8 3.582-8 8-8 8 3.582 8 8Z" />
    <path d="M9.5 9v.01" />
    <path d="M12 11v.01" />
    <path d="M14.5 9v.01" />
  </svg>
);

export default function PlantIdentifier() {
  const { messages, setMessages, sendMessage, status, error } = useChat() as unknown as UseChatHelpers;


  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [showDevConsole, setShowDevConsole] = useState(false);
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<FileList | null>(null);

  const isLoading = status === 'streaming' || status === 'submitted';

  // Issue 2 Fix: Handle Streaming JSON safely using useMemo
  // Use the FIRST assistant message as the botanical analysis result
  const plantData = useMemo<PlantData | null>(() => {
    const analysisMessage = messages.find((m: ChatMessage) => m.role === 'assistant');

    if (analysisMessage) {
      // Get text from either parts or content
      let textContent = '';
      if (analysisMessage.parts) {
        textContent = analysisMessage.parts
          .filter(p => p.type === 'text' && p.text)
          .map(p => p.text)
          .join('');
      } else if (analysisMessage.content) {
        const content = analysisMessage.content;
        textContent = Array.isArray(content)
          ? content
            .filter((p: any) => p.type === 'text')
            .map((p: any) => p.text)
            .join('')
          : String(content);
      }

      if (textContent) {
        try {
          // Find the first '{' and the last '}'
          const startIdx = textContent.indexOf('{');
          const endIdx = textContent.lastIndexOf('}');

          if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
            const jsonStr = textContent.substring(startIdx, endIdx + 1);
            try {
              const parsed = JSON.parse(jsonStr) as PlantData;
              if (parsed && (parsed.common_name || parsed.status === 'error')) {
                return parsed;
              }
            } catch (innerError) {
              // Only log if not streaming to avoid spamming the console
              if (!isLoading) {
                console.error('Partial or invalid JSON in assistant message:', innerError);
              }
            }
          }
        } catch (e) {
          if (!isLoading) {
            console.error('Error extracting JSON from message:', e);
          }
        }
      }
    }
    return null;
  }, [messages, isLoading]);



  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setFiles(e.target.files);

      const reader = new FileReader();
      reader.onload = (ev) => {
        setImagePreview(ev.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUpload = async () => {
    if (!files || files.length === 0) return;

    setMessages([]);

    const attachments = await Promise.all(
      Array.from(files).map(async (file) => {
        return new Promise<{ type: 'image'; image: string }>((resolve) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve({ type: 'image', image: e.target?.result as string });
          reader.readAsDataURL(file);
        });
      })
    );

    await sendMessage({
      role: 'user',
      content: [
        { type: 'text', text: 'Проведи профессиональную ботаническую диагностику этого растения.' },
        ...attachments
      ]
    });

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const reset = () => {
    setFiles(null);
    setImagePreview(null);
    setMessages([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const isAnalyzing = isLoading && !plantData && !error;
  const isError = (plantData?.status === 'error') || (plantData?.is_plant === false) || (!!error) || (!isLoading && messages.length > 0 && !plantData);
  const showResult = !!plantData && !isError && plantData.is_plant !== false;
  const errorMessage =
    plantData?.status === 'error' || plantData?.is_plant === false ? (plantData.message || "Похоже, это не растение. Пожалуйста, сделайте фото объекта при хорошем освещении.") :
      !isLoading && messages.length > 0 && !plantData ? "Не удалось проанализировать изображение. Попробуйте другое фото." :
        (error?.message || "Произошла непредвиденная ошибка.");

  return (
    <div className="min-h-screen bg-[#F2F2F7] text-[#1C1C1E] font-sans flex flex-col selection:bg-orange-100">
      <header className="sticky top-0 z-50 bg-white/70 backdrop-blur-xl border-b border-black/[0.05] px-6 py-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-orange-700 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-orange-700/20">
            <CoconutIcon size={30} />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight leading-none text-[#1C1C1E]">Coconut</h1>
          </div>
        </div>
        <button
          onClick={() => setShowDevConsole(!showDevConsole)}
          className={cn(
            "p-2.5 rounded-2xl transition-all active:scale-95",
            showDevConsole ? "bg-[#1C1C1E] text-white" : "bg-white text-[#8E8E93] shadow-sm border border-black/[0.03] hover:bg-neutral-50"
          )}
        >
          <Code size={24} />
        </button>
      </header>

      <main className={cn(
        "flex-1 max-w-xl mx-auto w-full p-6 space-y-6 flex flex-col",
        (!showResult && !isError) ? "justify-center" : "pt-8"
      )}>

        {!showResult && !isAnalyzing && !isError && messages.length === 0 && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-6 duration-700 ease-out">
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-extrabold tracking-tight text-[#1C1C1E]">Привет, Друг!</h2>
              <p className="text-[#8E8E93] font-medium leading-relaxed">Загрузите фото растения для исследования</p>
            </div>

            <div
              className="relative aspect-[4/5] bg-white rounded-[2.5rem] overflow-hidden shadow-2xl shadow-black/[0.08] border border-white flex flex-col items-center justify-center hover:bg-[#FDFDFD] transition-all group cursor-pointer active:scale-[0.98]"
              onClick={() => fileInputRef.current?.click()}
            >
              {imagePreview ? (
                <div className="relative w-full h-full">
                  <Image src={imagePreview} alt="Предпросмотр" fill className="object-cover" unoptimized />
                  <div className="absolute inset-0 bg-black/10 group-hover:bg-black/20 transition-colors" />
                </div>
              ) : (
                <div className="flex flex-col items-center gap-6 text-[#C7C7CC] group-hover:text-orange-500 transition-all">
                  <div className="w-24 h-24 rounded-full bg-[#F2F2F7] flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                    <Camera size={56} strokeWidth={1.5} />
                  </div>
                  <p className="font-semibold text-center px-12 leading-snug">Сделайте фото или выберите из галереи</p>
                </div>
              )}

              {imagePreview && (
                <button
                  onClick={(e) => { e.stopPropagation(); reset(); }}
                  className="absolute top-6 right-6 p-3 bg-black/40 text-white rounded-full hover:bg-black/60 backdrop-blur-md z-10 transition-colors shadow-lg"
                >
                  <X size={20} />
                </button>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileSelect}
              />
            </div>

            {imagePreview && (
              <button
                onClick={handleUpload}
                disabled={isLoading}
                className="w-full py-5 bg-[#1C1C1E] text-white rounded-3xl font-bold text-lg shadow-xl shadow-black/10 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3 group"
              >
                {isLoading ? (
                  <RefreshCcw className="animate-spin" size={24} />
                ) : (
                  <>
                    Изучить
                    <Search size={24} className="group-hover:scale-110 transition-transform" />
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {isAnalyzing && (
          <div className="flex-1 flex flex-col items-center justify-center py-20 animate-in fade-in zoom-in-95 duration-1000">
            <div className="relative w-32 h-32">
              <div className="absolute inset-0 border-[6px] border-white rounded-full shadow-inner"></div>
              <div className="absolute inset-0 border-[6px] border-orange-500 rounded-full border-t-transparent animate-spin shadow-orange-500/20"></div>
              <div className="absolute inset-0 m-auto w-16 h-16 bg-white rounded-full shadow-lg flex items-center justify-center">
                <CoconutIcon className="text-orange-600 animate-pulse" size={32} />
              </div>
            </div>
            <div className="mt-8 text-center space-y-2">
              <p className="text-xl font-bold text-[#1C1C1E] animate-pulse">Давай изучим это растение...</p>
              <div className="h-5">
                <p className="text-[#8E8E93] text-sm font-medium">
                  {["Шепчемся с корнями...", "Допрашиваем хлорофилл...", "Листаем старые гербарии...", "Сверяемся со звездами..."][Math.floor(Date.now() / 2500) % 4]}
                </p>
              </div>
            </div>
          </div>
        )}

        {(showResult || isError) && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-8 duration-700 ease-out pb-10">

            {isError ? (
              <div className="bg-white rounded-[2.5rem] p-8 shadow-xl shadow-red-500/5 text-center space-y-6 border border-red-50">
                <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto text-red-600">
                  <AlertTriangle size={32} />
                </div>
                <div className="space-y-2">
                  <h3 className="text-2xl font-extrabold text-[#1C1C1E]">Ошибка диагностики</h3>
                  <p className="text-[#8E8E93] font-medium leading-relaxed">{errorMessage}</p>
                </div>
                <button
                  onClick={reset}
                  className="w-full py-4 bg-[#1C1C1E] text-white rounded-2xl font-bold shadow-lg shadow-black/5 active:scale-95 transition-all"
                >
                  Попробовать снова
                </button>
              </div>
            ) : showResult && plantData && (
              <>
                <div className="bg-white rounded-[2.53rem] overflow-hidden shadow-2xl shadow-black/[0.04] border border-black/[0.01]">
                  <div className="relative h-72">
                    {imagePreview && (
                      <Image src={imagePreview} alt="Растение" fill className="object-cover" unoptimized />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-8">
                      <div className="flex items-end justify-between gap-4">
                        <div className="space-y-1">
                          <h2 className="text-3xl font-bold text-white leading-tight tracking-tight">{plantData.common_name}</h2>
                          <p className="text-white/80 font-medium text-sm tracking-wide">{plantData.scientific_name}</p>
                        </div>
                        <button
                          onClick={() => setShowDisclaimer(true)}
                          className="p-2.5 bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-xl text-white outline-none transition-all active:scale-95"
                        >
                          <Info size={24} />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="px-3 sm:px-8 py-8 space-y-8">
                    {/* Description Paragraph */}
                    <div className="space-y-4 px-1">
                      <p className="text-neutral-600 text-base font-medium leading-[1.6]">
                        {plantData.description}
                      </p>
                    </div>

                    {/* Safety & Utility Grid */}
                    <div className="grid grid-cols-1 gap-3">
                      <div className="flex gap-4 p-4 sm:p-5 bg-orange-50/50 rounded-3xl border border-orange-100 text-sm text-orange-950 font-semibold leading-relaxed">
                        <AlertTriangle className="shrink-0 text-orange-500" size={30} />
                        <p>{plantData.toxicity}</p>
                      </div>
                      <div className="flex gap-4 p-4 sm:p-5 bg-blue-50/50 rounded-3xl border border-blue-100 text-sm text-blue-950 font-semibold leading-relaxed">
                        <Utensils className="shrink-0 text-blue-500" size={30} />
                        <p>{plantData.is_edible}</p>
                      </div>
                    </div>

                    {/* Indexes Grid */}
                    <div className="grid grid-cols-2 gap-4">
                      {/* Vitality Index */}
                      <div className="p-5 bg-[#F2F2F7]/50 rounded-[2rem] border border-white flex flex-col items-center gap-4">
                        <span className="text-[9px] font-bold text-[#8E8E93] uppercase tracking-widest">Витальность</span>
                        <div className="relative w-20 h-20 flex items-center justify-center">
                          <svg className="w-full h-full -rotate-90" viewBox="0 0 96 96">
                            <circle cx="48" cy="48" r="38" stroke="rgba(0,0,0,0.04)" strokeWidth="10" fill="transparent" />
                            <circle
                              cx="48"
                              cy="48"
                              r="38"
                              stroke="currentColor"
                              strokeWidth="10"
                              fill="transparent"
                              strokeDasharray={238.76}
                              strokeDashoffset={238.76 - (238.76 * plantData.vitality_index) / 100}
                              strokeLinecap="round"
                              className={cn(
                                "transition-all duration-[1500ms] ease-out",
                                plantData.vitality_index > 75 ? "text-[#34C759]" :
                                  plantData.vitality_index > 40 ? "text-[#FFCC00]" : "text-[#FF3B30]"
                              )}
                            />
                          </svg>
                          <span className="absolute text-xl font-bold text-neutral-900">{plantData.vitality_index}%</span>
                        </div>
                      </div>

                      {/* Interior Index */}
                      <div className="p-5 bg-white rounded-[2.5rem] shadow-sm border border-black/[0.03] flex flex-col items-center gap-4">
                        <span className="text-[9px] font-bold text-[#8E8E93] uppercase tracking-widest">Эстетика</span>
                        <div className="relative w-20 h-20 flex items-center justify-center">
                          <svg className="w-full h-full -rotate-90" viewBox="0 0 96 96">
                            <circle cx="48" cy="48" r="38" stroke="rgba(0,0,0,0.04)" strokeWidth="10" fill="transparent" />
                            <circle
                              cx="48"
                              cy="48"
                              r="38"
                              stroke="#007AFF"
                              strokeWidth="10"
                              fill="transparent"
                              strokeDasharray={238.76}
                              strokeDashoffset={238.76 - (238.76 * plantData.interior_index) / 100}
                              strokeLinecap="round"
                              className="transition-all duration-[1500ms] ease-out"
                            />
                          </svg>
                          <span className="absolute text-xl font-bold text-neutral-900">{plantData.interior_index}%</span>
                        </div>
                      </div>
                    </div>

                    {/* Basic Care Section */}
                    <div className="bg-white rounded-[2.5rem] px-4 sm:px-8 py-8 border border-black/[0.03] shadow-sm space-y-8">
                      <div className="flex items-center gap-3 text-[#34C759]">
                        <Sprout size={32} strokeWidth={2.5} />
                        <h3 className="text-sm font-bold uppercase tracking-widest">Базовый уход</h3>
                      </div>

                      <div className="space-y-6">
                        {/* Watering Item */}
                        <div className="space-y-3">
                          <div className="flex items-center gap-2 text-blue-500">
                            <Droplets size={26} strokeWidth={2.5} />
                            <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">Полив</span>
                          </div>
                          <p className="text-[15px] font-medium text-neutral-600 leading-relaxed pl-3 sm:pl-6 border-l-2 border-blue-50">
                            {plantData.care_instructions.watering}
                          </p>
                        </div>

                        {/* Light Item */}
                        <div className="space-y-3">
                          <div className="flex items-center gap-2 text-yellow-500">
                            <Sun size={26} strokeWidth={2.5} />
                            <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">Освещение</span>
                          </div>
                          <p className="text-[15px] font-medium text-neutral-600 leading-relaxed pl-3 sm:pl-6 border-l-2 border-yellow-50">
                            {plantData.care_instructions.light}
                          </p>
                        </div>
                      </div>

                      <div className="pt-8 border-t border-black/[0.03]">
                        <div className="flex items-center gap-2 mb-4">
                          <Heart size={26} className="text-red-500 fill-red-500" />
                          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-red-600">Совет по здоровью</span>
                        </div>
                        <div className="bg-red-50/30 rounded-3xl p-4 sm:p-6 border border-red-50/50">
                          <p className="text-[15px] font-semibold text-neutral-800 leading-relaxed">
                            {plantData.care_instructions.health_advice}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Interior Tip */}
                    <div className="bg-white rounded-3xl p-6 border border-black/[0.02] shadow-sm space-y-4">
                      <div className="flex items-center gap-3 text-blue-500">
                        <Paintbrush size={32} strokeWidth={2.5} />
                        <h3 className="text-sm font-bold uppercase tracking-widest">Совет по стилю</h3>
                      </div>
                      <p className="text-neutral-700 text-base font-semibold leading-relaxed">
                        {plantData.interior_tip}
                      </p>
                    </div>

                    {/* Pro Banner - Prosper Edition */}
                    <div className="bg-gradient-to-br from-[#1C1C1E] to-[#2C2C2E] rounded-[2.5rem] p-6 sm:p-8 text-white relative overflow-hidden shadow-2xl shadow-black/30 group cursor-pointer active:scale-[0.98] transition-all">
                      <div className="absolute top-0 right-0 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl" />

                      <div className="relative space-y-6">
                        <div className="flex items-center justify-between">
                          <div className="px-3 py-1 bg-white/10 rounded-full backdrop-blur-md border border-white/10">
                            <span className="text-[10px] font-black uppercase tracking-[0.15em] text-white">Coconut Pro</span>
                          </div>
                          <Zap className="text-yellow-400 fill-yellow-400" size={30} />
                        </div>

                        <div className="space-y-4">
                          <p className="text-xl font-black leading-tight tracking-tight">
                            {plantData.premium_upsell.pitch}
                          </p>

                          <div className="space-y-3">
                            <div className="flex items-center gap-4 text-xs font-bold text-white/60">
                              <Calendar size={28} className="text-[#34C759]" />
                              <span>{plantData.premium_upsell.features.smart_scheduler}</span>
                            </div>
                            <div className="flex items-center gap-4 text-xs font-bold text-white/60">
                              <Zap size={28} className="text-[#AF52DE]" />
                              <span>{plantData.premium_upsell.features.light_meter}</span>
                            </div>
                            <div className="flex items-center gap-4 text-xs font-bold text-white/60">
                              <Sparkles size={28} className="text-[#FFCC00]" />
                              <span>{plantData.premium_upsell.features.growth_tracker}</span>
                            </div>
                          </div>
                        </div>

                        <button className="w-full py-4 bg-white text-black rounded-2xl font-black text-sm shadow-xl hover:bg-neutral-100 transition-colors">
                          Получить доступ
                        </button>
                      </div>
                    </div>

                  </div>
                </div>

                <button
                  onClick={reset}
                  className="w-full py-5 text-[#8E8E93] font-bold text-sm hover:text-[#1C1C1E] transition-colors flex items-center justify-center gap-3 active:scale-95"
                >
                  <RefreshCcw size={16} strokeWidth={2.5} />
                  Проверить другое растение
                </button>
              </>
            )}
          </div>
        )}

      </main>

      {showDevConsole && (
        <div className="fixed inset-x-0 bottom-0 top-1/2 bg-[#1C1C1E] text-orange-400 p-6 font-mono text-xs overflow-auto border-t border-white/5 z-50 shadow-2xl backdrop-blur-3xl">
          <div className="flex items-center justify-between mb-6">
            <span className="font-black text-white uppercase tracking-widest text-[10px] opacity-50">Debug Console</span>
            <button onClick={() => setShowDevConsole(false)} className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-white/50 hover:text-white transition-colors">
              <X size={18} />
            </button>
          </div>

          <div className="space-y-6">
            <div className="space-y-2">
              <div className="text-white/30 text-[10px] uppercase font-black">Status</div>
              <div className="font-bold">{status}</div>
            </div>

            {plantData && (
              <div className="space-y-3">
                <div className="text-[#34C759] text-[10px] uppercase font-black">Parsed Plant Data</div>
                <pre className="whitespace-pre-wrap break-all bg-[#34C759]/10 p-5 rounded-2xl border border-[#34C759]/20 text-[#34C759] text-[11px] leading-relaxed">
                  {JSON.stringify(plantData, null, 2)}
                </pre>
              </div>
            )}

            <div className="space-y-3">
              <div className="text-white/30 text-[10px] uppercase font-black">Raw Assistant Response</div>
              <pre className="whitespace-pre-wrap break-all bg-black/40 p-5 rounded-2xl border border-white/5 text-[11px] leading-relaxed opacity-60">
                {JSON.stringify(messages.find((m: ChatMessage) => m.role === 'assistant'), null, 2) || 'No data captured'}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Disclaimer Modal */}
      {showDisclaimer && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/40 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white rounded-[2rem] p-8 max-w-sm w-full shadow-2xl space-y-6 animate-in zoom-in-95 duration-300">
            <div className="flex items-center gap-4 text-orange-600">
              <div className="w-12 h-12 bg-orange-50 rounded-2xl flex items-center justify-center">
                <Info size={24} />
              </div>
              <h3 className="text-xl font-bold">Отказ от ответственности</h3>
            </div>

            <p className="text-neutral-600 text-[15px] font-medium leading-relaxed">
              Этот отчет сформирован искусственным интеллектом в ознакомительных целях. Анализ не является официальным ботаническим или медицинским заключением. При критических поражениях растения обратитесь к опытному специалисту.
            </p>

            <button
              onClick={() => setShowDisclaimer(false)}
              className="w-full py-4 bg-[#1C1C1E] text-white rounded-2xl font-bold shadow-lg shadow-black/5 active:scale-95 transition-all"
            >
              Понятно
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
