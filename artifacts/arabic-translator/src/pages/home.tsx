import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, Image as ImageIcon, Loader2, RefreshCw, ChevronDown, ChevronUp } from "lucide-react";
import { useAnalyzeArabicImage } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ArabicSentence } from "@workspace/api-client-react";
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
      toast({
        title: "Invalid file type",
        description: "Please select an image file (PNG, JPG, WEBP).",
        variant: "destructive",
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      setImagePreview(result);
      
      const base64 = result.split(",")[1];
      setImageFile({ base64, mimeType: file.type });
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && fileInputRef.current) {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      fileInputRef.current.files = dataTransfer.files;
      const event = new Event('change', { bubbles: true });
      fileInputRef.current.dispatchEvent(event);
      handleFileChange({ target: fileInputRef.current } as any);
    }
  };

  const handleAnalyze = () => {
    if (!imageFile) return;

    analyzeMutation.mutate(
      {
        data: {
          imageBase64: imageFile.base64,
          mimeType: imageFile.mimeType,
        },
      },
      {
        onError: (err: unknown) => {
          const message =
            err instanceof Error
              ? err.message
              : "There was an error analyzing the image. Please try again.";
          toast({
            title: "Analysis Failed",
            description: message,
            variant: "destructive",
          });
        }
      }
    );
  };

  const handleReset = () => {
    setImagePreview(null);
    setImageFile(null);
    analyzeMutation.reset();
  };

  return (
    <div className="min-h-[100dvh] w-full bg-background flex flex-col items-center py-12 px-4 sm:px-6">
      <div className="max-w-4xl w-full mx-auto flex flex-col gap-8">
        
        <header className="text-center space-y-3">
          <h1 className="text-4xl font-serif font-bold text-primary tracking-tight">Arabic Translator</h1>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Upload a screenshot of Arabic text for a rich, scholarly breakdown.
          </p>
        </header>

        <AnimatePresence mode="wait">
          {!analyzeMutation.isSuccess && !analyzeMutation.isPending && (
            <motion.div
              key="upload"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="w-full flex flex-col items-center gap-6"
            >
              <Card className="w-full overflow-hidden border-2 border-dashed border-primary/20 bg-card hover:bg-card/80 transition-colors">
                <CardContent className="p-0">
                  <label
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    className="flex flex-col items-center justify-center p-12 cursor-pointer group min-h-[300px]"
                  >
                    <input
                      type="file"
                      ref={fileInputRef}
                      className="hidden"
                      accept="image/png, image/jpeg, image/webp"
                      onChange={handleFileChange}
                    />
                    
                    {imagePreview ? (
                      <div className="relative w-full max-w-md mx-auto aspect-video rounded-md overflow-hidden shadow-sm">
                        <img
                          src={imagePreview}
                          alt="Preview"
                          className="w-full h-full object-contain bg-black/5"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <p className="text-white font-medium flex items-center gap-2">
                            <Upload className="w-4 h-4" /> Replace Image
                          </p>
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
                <Button 
                  size="lg" 
                  onClick={handleAnalyze} 
                  className="w-full max-w-md text-lg h-14"
                >
                  Analyze Text
                </Button>
              )}
            </motion.div>
          )}

          {analyzeMutation.isPending && (
            <motion.div
              key="loading"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col items-center justify-center py-24 gap-6 text-primary"
            >
              <div className="relative">
                <div className="absolute inset-0 rounded-full blur-xl bg-primary/20 animate-pulse"></div>
                <Loader2 className="w-16 h-16 animate-spin relative z-10" />
              </div>
              <div className="text-center space-y-2">
                <h3 className="text-2xl font-serif font-medium">Analyzing manuscript...</h3>
                <p className="text-muted-foreground">Extracting text, translating, and parsing grammar.</p>
              </div>
            </motion.div>
          )}

          {analyzeMutation.isSuccess && analyzeMutation.data && (
            <motion.div
              key="results"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full flex flex-col gap-8"
            >
              <div className="flex justify-between items-center border-b pb-4">
                <h2 className="text-2xl font-serif text-primary">Analysis Result</h2>
                <Button variant="outline" onClick={handleReset} className="gap-2">
                  <RefreshCw className="w-4 h-4" /> Analyze Another
                </Button>
              </div>

              {/* Full Text Display */}
              <div className="bg-card rounded-xl p-8 shadow-sm border border-border">
                <p className="font-arabic text-4xl leading-[2.5] text-right text-foreground" dir="rtl">
                  {analyzeMutation.data.fullText}
                </p>
              </div>

              {/* Overall Context */}
              <div className="bg-primary/5 rounded-xl p-6 border border-primary/10">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-primary mb-3">Overall Context</h3>
                <p className="text-lg text-foreground/90 leading-relaxed font-serif">
                  {analyzeMutation.data.overallContext}
                </p>
              </div>

              {/* Sentences Breakdown */}
              <div className="space-y-6">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-primary mb-2">Sentence Breakdown</h3>
                {analyzeMutation.data.sentences.map((sentence, idx) => (
                  <SentenceCard key={idx} sentence={sentence} index={idx + 1} />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function SentenceCard({ sentence, index }: { sentence: ArabicSentence; index: number }) {
  const [isExpanded, setIsExpanded] = useState(true);

  return (
    <Card className="overflow-hidden border-border/60 shadow-sm transition-all hover:shadow-md">
      <div 
        className="p-6 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02] flex flex-col md:flex-row gap-6 md:items-center justify-between"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex-1 space-y-4">
          <p className="font-arabic text-3xl leading-[2] text-right text-foreground" dir="rtl">
            {sentence.arabic}
          </p>
          <p className="text-lg text-muted-foreground font-serif border-l-4 border-primary/30 pl-4 py-1">
            {sentence.englishTranslation}
          </p>
        </div>
        <Button variant="ghost" size="icon" className="shrink-0 self-end md:self-auto rounded-full">
          {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
        </Button>
      </div>

      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
          >
            <div className="border-t border-border/50 bg-black/[0.01] dark:bg-white/[0.01] p-6 space-y-8">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-primary/70 mb-2">Explanation</h4>
                <p className="text-foreground/80 leading-relaxed">
                  {sentence.contextualExplanation}
                </p>
              </div>

              <div className="overflow-x-auto pb-4">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border/50 text-muted-foreground">
                      <th className="py-3 px-4 font-medium">Word (Arabic)</th>
                      <th className="py-3 px-4 font-medium">Transliteration</th>
                      <th className="py-3 px-4 font-medium">English</th>
                      <th className="py-3 px-4 font-medium">Part of Speech</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sentence.words.map((word, wIdx) => (
                      <tr key={wIdx} className="border-b border-border/30 hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                        <td className="py-4 px-4 font-arabic text-xl text-right" dir="rtl">{word.arabic}</td>
                        <td className="py-4 px-4 text-foreground/80 font-mono text-xs">{word.transliteration}</td>
                        <td className="py-4 px-4 font-medium">{word.english}</td>
                        <td className="py-4 px-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
                            {word.partOfSpeech}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}
