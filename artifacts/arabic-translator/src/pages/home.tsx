import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, Image as ImageIcon, Loader2, RefreshCw, ChevronDown, ChevronUp, BookOpen, Search, X, Volume2, Square } from "lucide-react";
import { useAnalyzeArabicImage, useAnalyzeSentenceDetail } from "@workspace/api-client-react";
import type { ArabicSentence, ArabicWord, SentenceDetail } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === query.toLowerCase() ? (
          <mark key={i} className="bg-amber-200 text-amber-900 rounded-sm px-0.5">{part}</mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

export default function Home() {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<{ base64: string; mimeType: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const analyzeMutation = useAnalyzeArabicImage();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file type", description: "Please select a PNG, JPG, or WEBP image.", variant: "destructive" });
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      setImagePreview(result);
      setImageFile({ base64: result.split(",")[1], mimeType: file.type });
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      const dt = new DataTransfer();
      dt.items.add(file);
      if (fileInputRef.current) fileInputRef.current.files = dt.files;
      handleFileChange({ target: { files: dt.files } } as React.ChangeEvent<HTMLInputElement>);
    }
  };

  const handleAnalyze = () => {
    if (!imageFile) return;
    analyzeMutation.mutate(
      { data: { imageBase64: imageFile.base64, mimeType: imageFile.mimeType } },
      {
        onError: (err: unknown) => {
          const message = err instanceof Error ? err.message : "There was an error analyzing the image. Please try again.";
          toast({ title: "Analysis Failed", description: message, variant: "destructive" });
        },
      }
    );
  };

  const handleReset = () => {
    setImagePreview(null);
    setImageFile(null);
    setSearchQuery("");
    analyzeMutation.reset();
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const data = analyzeMutation.data;

  return (
    <div className="min-h-[100dvh] w-full bg-background flex flex-col items-center py-12 px-4 sm:px-6">
      <div className="max-w-4xl w-full mx-auto flex flex-col gap-8">

        <header className="text-center space-y-2">
          <h1 className="text-4xl font-serif font-bold text-primary tracking-tight">Arabic Translator</h1>
          <p className="text-muted-foreground text-base max-w-2xl mx-auto">
            Upload a screenshot — word-by-word translation with English &amp; Urdu explanations.
          </p>
        </header>

        <AnimatePresence mode="wait">

          {/* Upload */}
          {!analyzeMutation.isSuccess && !analyzeMutation.isPending && (
            <motion.div key="upload" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="flex flex-col items-center gap-6">
              <Card className="w-full overflow-hidden border-2 border-dashed border-primary/20 hover:bg-card/80 transition-colors">
                <CardContent className="p-0">
                  <label onDragOver={(e) => e.preventDefault()} onDrop={handleDrop} className="flex flex-col items-center justify-center p-12 cursor-pointer group min-h-[280px]">
                    <input type="file" ref={fileInputRef} className="hidden" accept="image/png, image/jpeg, image/webp" onChange={handleFileChange} data-testid="input-image-upload" />
                    {imagePreview ? (
                      <div className="relative w-full max-w-md mx-auto aspect-video rounded-md overflow-hidden shadow-sm">
                        <img src={imagePreview} alt="Preview" className="w-full h-full object-contain bg-black/5" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <p className="text-white font-medium flex items-center gap-2"><Upload className="w-4 h-4" /> Replace Image</p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center text-center gap-4">
                        <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                          <ImageIcon className="w-8 h-8" />
                        </div>
                        <div>
                          <p className="text-lg font-medium text-foreground">Click to upload or drag and drop</p>
                          <p className="text-sm text-muted-foreground mt-1">PNG, JPG, or WEBP</p>
                        </div>
                      </div>
                    )}
                  </label>
                </CardContent>
              </Card>
              {imagePreview && (
                <Button size="lg" onClick={handleAnalyze} className="w-full max-w-md text-lg h-14" data-testid="button-analyze">
                  Analyze Text
                </Button>
              )}
            </motion.div>
          )}

          {/* Loading */}
          {analyzeMutation.isPending && (
            <motion.div key="loading" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center justify-center py-24 gap-6 text-primary">
              <div className="relative">
                <div className="absolute inset-0 rounded-full blur-xl bg-primary/20 animate-pulse" />
                <Loader2 className="w-16 h-16 animate-spin relative z-10" />
              </div>
              <div className="text-center space-y-2">
                <h3 className="text-2xl font-serif font-medium">Reading the text...</h3>
                <p className="text-muted-foreground">Extracting sentences and translations.</p>
              </div>
            </motion.div>
          )}

          {/* Results */}
          {analyzeMutation.isSuccess && data && (
            <motion.div key="results" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-8">

              <div className="flex justify-between items-center border-b pb-4">
                <h2 className="text-2xl font-serif text-primary">Analysis Result</h2>
                <Button variant="outline" onClick={handleReset} className="gap-2" data-testid="button-analyze-another">
                  <RefreshCw className="w-4 h-4" /> Analyze Another
                </Button>
              </div>

              {/* Full Arabic text */}
              <div className="bg-card rounded-xl p-8 shadow-sm border border-border">
                <p className="font-arabic text-3xl leading-[2.5] text-right text-foreground" dir="rtl">
                  {data.fullText}
                </p>
              </div>

              {/* Bilingual overall context */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-primary/5 rounded-xl p-5 border border-primary/10">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-primary mb-3">Overall Context — English</h3>
                  <p className="text-base text-foreground/90 leading-relaxed font-serif">{data.overallContextEnglish}</p>
                </div>
                <div className="bg-primary/5 rounded-xl p-5 border border-primary/10 text-right">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-primary mb-3">خلاصہ — اردو</h3>
                  <p className="text-base text-foreground/90 leading-relaxed font-urdu" dir="rtl">{data.overallContextUrdu}</p>
                </div>
              </div>

              {/* Sentence cards */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary shrink-0">
                    Sentences — expand for Urdu, explanations &amp; word breakdown
                  </p>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {data.sentences.length} sentence{data.sentences.length !== 1 ? "s" : ""}
                  </span>
                </div>

                {/* Search box */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search in Arabic or English…"
                    className="pl-9 pr-9 h-10 text-sm"
                    data-testid="input-search"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      aria-label="Clear search"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Filtered results */}
                {(() => {
                  const q = searchQuery.trim().toLowerCase();
                  const filtered = q
                    ? data.sentences.filter(
                        (s) =>
                          s.arabic.toLowerCase().includes(q) ||
                          s.englishTranslation.toLowerCase().includes(q)
                      )
                    : data.sentences;

                  if (filtered.length === 0) {
                    return (
                      <div className="text-center py-12 text-muted-foreground space-y-2">
                        <Search className="w-8 h-8 mx-auto opacity-30" />
                        <p className="text-sm">No sentences match <span className="font-medium text-foreground">"{searchQuery}"</span></p>
                        <button onClick={() => setSearchQuery("")} className="text-xs text-primary hover:underline">Clear search</button>
                      </div>
                    );
                  }

                  return (
                    <>
                      {q && (
                        <p className="text-xs text-muted-foreground">
                          {filtered.length} of {data.sentences.length} sentences match
                        </p>
                      )}
                      {filtered.map((sentence, filteredIdx) => {
                        const originalIdx = data.sentences.indexOf(sentence);
                        return (
                          <SentenceCard
                            key={originalIdx}
                            sentence={sentence}
                            index={originalIdx + 1}
                            overallContext={data.overallContextEnglish}
                            searchQuery={searchQuery}
                          />
                        );
                      })}
                    </>
                  );
                })()}
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  );
}

function SpeakButton({ text, lang = "ar" }: { text: string; lang?: string }) {
  const [speaking, setSpeaking] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!("speechSynthesis" in window)) return;

    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.85;

    const voices = window.speechSynthesis.getVoices();
    const arabicVoice = voices.find((v) => v.lang.startsWith("ar"));
    if (arabicVoice) utterance.voice = arabicVoice;

    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={handleClick}
      className={`shrink-0 rounded-full transition-colors ${speaking ? "text-primary bg-primary/10 hover:bg-primary/20" : "text-muted-foreground hover:text-primary"}`}
      title={speaking ? "Stop" : "Listen in Arabic"}
      data-testid="button-speak"
    >
      {speaking ? (
        <Square className="w-3.5 h-3.5 fill-current" />
      ) : (
        <Volume2 className="w-4 h-4" />
      )}
    </Button>
  );
}

function SentenceCard({ sentence, index, overallContext, searchQuery = "" }: { sentence: ArabicSentence; index: number; overallContext: string; searchQuery?: string }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const detailMutation = useAnalyzeSentenceDetail();
  const { toast } = useToast();

  const handleToggle = () => {
    const opening = !isExpanded;
    setIsExpanded(opening);
    if (opening && !detailMutation.isPending && !detailMutation.isSuccess) {
      detailMutation.mutate(
        { data: { sentence: sentence.arabic, context: overallContext } },
        {
          onError: () => toast({ title: "Failed to load details", description: "Could not load Urdu translation and word breakdown. Try again.", variant: "destructive" }),
        }
      );
    }
  };

  const detail: SentenceDetail | undefined = detailMutation.data;
  const words: ArabicWord[] = detail?.words ?? [];

  return (
    <Card className="overflow-hidden border-border/60 shadow-sm hover:shadow-md transition-all" data-testid={`card-sentence-${index}`}>

      {/* Always-visible sentence header */}
      <div className="p-5 cursor-pointer hover:bg-black/[0.02]" onClick={handleToggle} data-testid={`button-toggle-sentence-${index}`}>
        <div className="flex items-start gap-3">
          <span className="text-xs font-bold text-primary/30 mt-1 w-5 shrink-0 tabular-nums">#{index}</span>
          <div className="flex-1 min-w-0 space-y-2">
            <p className="font-arabic text-2xl leading-[2] text-right text-foreground" dir="rtl"><Highlight text={sentence.arabic} query={searchQuery} /></p>
            <p className="text-sm text-muted-foreground font-serif border-l-4 border-primary/25 pl-3 py-0.5 leading-relaxed">
              <Highlight text={sentence.englishTranslation} query={searchQuery} />
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0 mt-1">
            <SpeakButton text={sentence.arabic} />
            <Button variant="ghost" size="icon" className="rounded-full text-muted-foreground">
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </div>

      {/* Expanded detail */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: "easeInOut" }}>
            <div className="border-t border-border/50 bg-black/[0.01] p-5 space-y-6">

              {/* Loading */}
              {detailMutation.isPending && (
                <div className="flex items-center gap-2 py-2 text-muted-foreground text-sm">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading Urdu translation &amp; word analysis...
                </div>
              )}

              {/* Error */}
              {detailMutation.isError && (
                <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); detailMutation.mutate({ data: { sentence: sentence.arabic, context: overallContext } }); }}>
                  Retry
                </Button>
              )}

              {detail && (
                <>
                  {/* Urdu translation */}
                  <div className="border-r-4 border-amber-500/40 pr-3 text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-700/60 mb-1">اردو ترجمہ</p>
                    <p className="text-base font-urdu text-foreground/85 leading-relaxed" dir="rtl">{detail.urduTranslation}</p>
                  </div>

                  {/* Bilingual explanations */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <h4 className="text-[10px] font-semibold uppercase tracking-wider text-primary/50 mb-1.5">Contextual Explanation</h4>
                      <p className="text-sm text-foreground/80 leading-relaxed">{detail.englishExplanation}</p>
                    </div>
                    <div className="text-right">
                      <h4 className="text-[10px] font-semibold uppercase tracking-wider text-amber-700/50 mb-1.5">سیاق و سباق کی وضاحت</h4>
                      <p className="text-sm font-urdu text-foreground/80 leading-relaxed" dir="rtl">{detail.urduExplanation}</p>
                    </div>
                  </div>

                  {/* Word table */}
                  {words.length > 0 && (
                    <div>
                      <h4 className="text-[10px] font-semibold uppercase tracking-wider text-primary/50 mb-2 flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5" /> Word-by-Word Breakdown
                      </h4>
                      <div className="overflow-x-auto rounded-lg border border-border/40">
                        <table className="w-full text-sm border-collapse">
                          <thead>
                            <tr className="bg-primary/5 text-muted-foreground text-xs">
                              <th className="py-2.5 px-3 font-medium text-right">Arabic</th>
                              <th className="py-2.5 px-3 font-medium text-right">Root جذر</th>
                              <th className="py-2.5 px-3 font-medium">Transliteration</th>
                              <th className="py-2.5 px-3 font-medium">English</th>
                              <th className="py-2.5 px-3 font-medium text-right">اردو</th>
                              <th className="py-2.5 px-3 font-medium">Type</th>
                            </tr>
                          </thead>
                          <tbody>
                            {words.map((word, wIdx) => (
                              <tr key={wIdx} className="border-t border-border/30 hover:bg-black/[0.02]" data-testid={`row-word-${index}-${wIdx}`}>
                                <td className="py-3 px-3 font-arabic text-xl text-right" dir="rtl">{word.arabic}</td>
                                <td className="py-3 px-3 text-right" dir="rtl">
                                  {word.root ? (
                                    <div className="flex flex-col items-end gap-1">
                                      {word.rootForm && (
                                        <span className="font-arabic text-lg text-amber-800 leading-tight">{word.rootForm}</span>
                                      )}
                                      <span className="font-arabic text-xs text-amber-600/70 tracking-wide">{word.root}</span>
                                    </div>
                                  ) : (
                                    <span className="text-muted-foreground/40 text-xs">—</span>
                                  )}
                                </td>
                                <td className="py-3 px-3 text-foreground/60 font-mono text-xs">{word.transliteration}</td>
                                <td className="py-3 px-3 font-medium text-sm">{word.english}</td>
                                <td className="py-3 px-3 font-urdu text-sm text-right" dir="rtl">{word.urdu}</td>
                                <td className="py-3 px-3">
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">{word.partOfSpeech}</span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}
