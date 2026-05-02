import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, Image as ImageIcon, Loader2, RefreshCw, ChevronDown, ChevronUp, BookOpen } from "lucide-react";
import { useAnalyzeArabicImage, useAnalyzeArabicWords } from "@workspace/api-client-react";
import type { ArabicSentence, ArabicWord } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

export default function Home() {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<{ base64: string; mimeType: string } | null>(null);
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
            Upload a screenshot of Arabic text — word-by-word translation with English & Urdu explanations.
          </p>
        </header>

        <AnimatePresence mode="wait">

          {/* Upload state */}
          {!analyzeMutation.isSuccess && !analyzeMutation.isPending && (
            <motion.div key="upload" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="flex flex-col items-center gap-6">
              <Card className="w-full overflow-hidden border-2 border-dashed border-primary/20 hover:bg-card/80 transition-colors">
                <CardContent className="p-0">
                  <label
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                    className="flex flex-col items-center justify-center p-12 cursor-pointer group min-h-[280px]"
                  >
                    <input
                      type="file"
                      ref={fileInputRef}
                      className="hidden"
                      accept="image/png, image/jpeg, image/webp"
                      onChange={handleFileChange}
                      data-testid="input-image-upload"
                    />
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

          {/* Loading state */}
          {analyzeMutation.isPending && (
            <motion.div key="loading" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center justify-center py-24 gap-6 text-primary">
              <div className="relative">
                <div className="absolute inset-0 rounded-full blur-xl bg-primary/20 animate-pulse" />
                <Loader2 className="w-16 h-16 animate-spin relative z-10" />
              </div>
              <div className="text-center space-y-2">
                <h3 className="text-2xl font-serif font-medium">Analyzing text...</h3>
                <p className="text-muted-foreground">Extracting sentences with English & Urdu translations.</p>
              </div>
            </motion.div>
          )}

          {/* Results state */}
          {analyzeMutation.isSuccess && data && (
            <motion.div key="results" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-8">

              {/* Header */}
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

              {/* Overall context — bilingual */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-primary/5 rounded-xl p-5 border border-primary/10">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-primary mb-3">Overall Context — English</h3>
                  <p className="text-base text-foreground/90 leading-relaxed font-serif">{data.overallContextEnglish}</p>
                </div>
                <div className="bg-primary/5 rounded-xl p-5 border border-primary/10">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-primary mb-3 text-right">خلاصہ — اردو</h3>
                  <p className="text-base text-foreground/90 leading-relaxed font-urdu text-right" dir="rtl">{data.overallContextUrdu}</p>
                </div>
              </div>

              {/* Sentence cards */}
              <div className="space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Sentence Breakdown — click to expand word-by-word analysis
                </h3>
                {data.sentences.map((sentence, idx) => (
                  <SentenceCard
                    key={idx}
                    sentence={sentence}
                    index={idx + 1}
                    overallContext={data.overallContextEnglish}
                  />
                ))}
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  );
}

function SentenceCard({ sentence, index, overallContext }: { sentence: ArabicSentence; index: number; overallContext: string }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [wordsLoaded, setWordsLoaded] = useState(false);
  const wordsMutation = useAnalyzeArabicWords();
  const { toast } = useToast();

  const handleToggle = () => {
    const opening = !isExpanded;
    setIsExpanded(opening);
    if (opening && !wordsLoaded && !wordsMutation.isPending && !wordsMutation.isSuccess) {
      wordsMutation.mutate(
        { data: { sentence: sentence.arabic, context: overallContext } },
        {
          onSuccess: () => setWordsLoaded(true),
          onError: () => toast({ title: "Word analysis failed", description: "Could not load word breakdown. Try again.", variant: "destructive" }),
        }
      );
    }
  };

  const words: ArabicWord[] = wordsMutation.data?.words ?? [];

  return (
    <Card className="overflow-hidden border-border/60 shadow-sm hover:shadow-md transition-all" data-testid={`card-sentence-${index}`}>

      {/* Sentence header — always visible */}
      <div className="p-6 cursor-pointer hover:bg-black/[0.02]" onClick={handleToggle} data-testid={`button-toggle-sentence-${index}`}>
        <div className="flex items-start gap-3">
          <span className="text-xs font-bold text-primary/40 mt-1 w-5 shrink-0">#{index}</span>
          <div className="flex-1 space-y-3 min-w-0">

            {/* Arabic */}
            <p className="font-arabic text-2xl leading-[2] text-right text-foreground" dir="rtl">
              {sentence.arabic}
            </p>

            {/* English & Urdu translation side by side */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="border-l-4 border-primary/30 pl-3 py-0.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-primary/50 mb-1">English</p>
                <p className="text-sm text-foreground/80 leading-relaxed font-serif">{sentence.englishTranslation}</p>
              </div>
              <div className="border-r-4 border-amber-500/40 pr-3 py-0.5 text-right">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-700/60 mb-1 dark:text-amber-400/60">اردو</p>
                <p className="text-sm text-foreground/80 leading-relaxed font-urdu" dir="rtl">{sentence.urduTranslation}</p>
              </div>
            </div>
          </div>
          <Button variant="ghost" size="icon" className="shrink-0 rounded-full mt-1">
            {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </Button>
        </div>
      </div>

      {/* Expanded content */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: "easeInOut" }}
          >
            <div className="border-t border-border/50 bg-black/[0.01] p-6 space-y-6">

              {/* Bilingual explanation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <h4 className="text-[10px] font-semibold uppercase tracking-wider text-primary/60 mb-2">Contextual Explanation</h4>
                  <p className="text-sm text-foreground/80 leading-relaxed">{sentence.englishExplanation}</p>
                </div>
                <div className="text-right">
                  <h4 className="text-[10px] font-semibold uppercase tracking-wider text-amber-700/60 dark:text-amber-400/60 mb-2">سیاق و سباق کی وضاحت</h4>
                  <p className="text-sm text-foreground/80 leading-relaxed font-urdu" dir="rtl">{sentence.urduExplanation}</p>
                </div>
              </div>

              {/* Word-by-word section */}
              <div>
                <h4 className="text-[10px] font-semibold uppercase tracking-wider text-primary/60 mb-3 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" /> Word-by-Word Breakdown
                </h4>

                {wordsMutation.isPending && (
                  <div className="flex items-center gap-2 py-3 text-muted-foreground text-sm">
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading words...
                  </div>
                )}

                {wordsMutation.isError && (
                  <Button variant="outline" size="sm" onClick={(e) => {
                    e.stopPropagation();
                    wordsMutation.mutate(
                      { data: { sentence: sentence.arabic, context: overallContext } },
                      { onSuccess: () => setWordsLoaded(true) }
                    );
                  }}>
                    Retry word analysis
                  </Button>
                )}

                {words.length > 0 && (
                  <div className="overflow-x-auto rounded-lg border border-border/40">
                    <table className="w-full text-sm border-collapse">
                      <thead>
                        <tr className="bg-primary/5 text-left text-muted-foreground">
                          <th className="py-2.5 px-4 font-medium text-right">Arabic</th>
                          <th className="py-2.5 px-4 font-medium">Transliteration</th>
                          <th className="py-2.5 px-4 font-medium">English</th>
                          <th className="py-2.5 px-4 font-medium text-right">اردو</th>
                          <th className="py-2.5 px-4 font-medium">Part of Speech</th>
                        </tr>
                      </thead>
                      <tbody>
                        {words.map((word, wIdx) => (
                          <tr
                            key={wIdx}
                            className="border-t border-border/30 hover:bg-black/[0.02] transition-colors"
                            data-testid={`row-word-${index}-${wIdx}`}
                          >
                            <td className="py-3 px-4 font-arabic text-xl text-right" dir="rtl">{word.arabic}</td>
                            <td className="py-3 px-4 text-foreground/70 font-mono text-xs">{word.transliteration}</td>
                            <td className="py-3 px-4 font-medium text-sm">{word.english}</td>
                            <td className="py-3 px-4 font-urdu text-sm text-right" dir="rtl">{word.urdu}</td>
                            <td className="py-3 px-4">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
                                {word.partOfSpeech}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}
