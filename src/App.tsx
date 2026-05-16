/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BookOpen, 
  BrainCircuit, 
  ChevronRight, 
  ChevronLeft, 
  Download, 
  FileText, 
  MessageCircle, 
  Mic, 
  PenTool, 
  CheckCircle2,
  Sparkles,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  HelpCircle,
  User,
  Bot,
  Send,
  Volume2
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { cn } from './lib/utils';
import { tutorAction, challengeStudent, generateVerificationQuestions, explainConcept, generateInquiryQuestions, generateFramingQuestions, generateArchitecturalQuestions, getArchitecturalHelp, reviewArchitecturalAnswer, generateDraftBlueprint, conductMasteryInteraction, generateImprovementSuggestions } from './lib/gemini';

type Step = 'assignment' | 'framing' | 'understand' | 'planning' | 'writing' | 'review' | 'defend' | 'verify' | 'export';

interface BlueprintSection {
  title: string;
  suggestedWordCount: string;
  focus: string;
  guidance: string;
}

interface ChatMessage {
  role: 'user' | 'ai';
  content: string;
}

interface VerificationQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface ArchitecturalQuestion {
  category: string;
  question: string;
  rationale: string;
  hint: string;
}

export default function App() {
  const [step, setStep] = useState<Step>('assignment');
  const [level, setLevel] = useState('Bachelor');
  const [format, setFormat] = useState('Report');
  const [wordCount, setWordCount] = useState('2500');
  const [referenceStyle, setReferenceStyle] = useState('Harvard');
  const [assignment, setAssignment] = useState('Create a complete design thinking project report for the challenge you selected, showing how you moved from problem framing to solution concept and implementation thinking. Required sections: Executive summary, Problem space and stakeholders, Empathy research and insights, Define (problem statement, point of view, and How might we question), Ideation and concept selection, Prototype and testing plan, Implementation roadmap and value case, and Reflection.');
  const [sessionHistory, setSessionHistory] = useState<ChatMessage[]>([]);
  const [understandContext, setUnderstandContext] = useState('');
  const [knowledgeGaps, setKnowledgeGaps] = useState('');
  const [answerDraft, setAnswerDraft] = useState('');
  const [blueprintSections, setBlueprintSections] = useState<BlueprintSection[]>([]);
  const [sectionDrafts, setSectionDrafts] = useState<string[]>([]);
  const [verbalSummary, setVerbalSummary] = useState('');
  const [masteryMessages, setMasteryMessages] = useState<ChatMessage[]>([]);
  const [masteryInput, setMasteryInput] = useState('');
  const [defenseChallenge, setDefenseChallenge] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [quizScore, setQuizScore] = useState(0);
  const [improvementSuggestions, setImprovementSuggestions] = useState('');
  
  // Verification State
  const [verificationQuestions, setVerificationQuestions] = useState<VerificationQuestion[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [verificationExplanation, setVerificationExplanation] = useState('');
  const [verificationError, setVerificationError] = useState(false);
  const [isAnswering, setIsAnswering] = useState(false);
  const [archHelp, setArchHelp] = useState('');
  const [isArchHelpLoading, setIsArchHelpLoading] = useState(false);
  const [archReview, setArchReview] = useState('');
  const [isArchReviewLoading, setIsArchReviewLoading] = useState(false);
  const [draftBlueprint, setDraftBlueprint] = useState<BlueprintSection[] | null>(null);
  const [isBlueprintLoading, setIsBlueprintLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswerChecked, setIsAnswerChecked] = useState(false);

  const handleArchHelp = async () => {
    if (isArchHelpLoading) return;
    setIsArchHelpLoading(true);
    setArchReview(''); // Clear review if asking for help
    const currentQ = archQuestions[currentArchIndex];
    const context = `Level: ${level}, Format: ${format}, Word Count: ${wordCount}, Ref Style: ${referenceStyle}. Assignment: ${assignment}`;
    try {
      const help = await getArchitecturalHelp(currentQ.question, currentQ.category, context);
      setArchHelp(help);
    } catch (error) {
      console.error(error);
    } finally {
      setIsArchHelpLoading(false);
    }
  };

  const handleArchReview = async () => {
    if (isArchReviewLoading || !archAnswers[currentArchIndex]?.trim()) return;
    setIsArchReviewLoading(true);
    setArchHelp(''); // Clear help if asking for review
    const currentQ = archQuestions[currentArchIndex];
    const currentA = archAnswers[currentArchIndex];
    const context = `Level: ${level}, Format: ${format}, Word Count: ${wordCount}, Ref Style: ${referenceStyle}. Assignment: ${assignment}`;
    try {
      const review = await reviewArchitecturalAnswer(currentQ.question, currentQ.category, context, currentA);
      setArchReview(review);
    } catch (error) {
      console.error(error);
    } finally {
      setIsArchReviewLoading(false);
    }
  };

  const handleGenerateBlueprint = async () => {
    setIsBlueprintLoading(true);
    const context = `Level: ${level}, Format: ${format}, Word Count: ${wordCount}, Ref Style: ${referenceStyle}. Assignment: ${assignment}`;
    const answers = archQuestions.map((q, i) => ({
      category: q.category,
      question: q.question,
      answer: archAnswers[i]
    }));
    try {
      const blueprint = await generateDraftBlueprint(context, answers);
      setDraftBlueprint(blueprint);
      setSectionDrafts(new Array(blueprint.length).fill(''));
    } catch (error) {
      console.error(error);
    } finally {
      setIsBlueprintLoading(false);
    }
  };

  // Architectural Planning State (Step 3)
  const [archQuestions, setArchQuestions] = useState<ArchitecturalQuestion[]>([]);
  const [archAnswers, setArchAnswers] = useState<string[]>([]);
  const [currentArchIndex, setCurrentArchIndex] = useState(0);

  // Project Framing State (Step 2)
  const [framingQuestions, setFramingQuestions] = useState<ArchitecturalQuestion[]>([]);
  const [framingAnswers, setFramingAnswers] = useState<string[]>([]);
  const [currentFramingIndex, setCurrentFramingIndex] = useState(0);

  // Auto-scroll for chat
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [sessionHistory]);

  const handleAiChat = async (prompt: string, currentStepLabel: string, context: string) => {
    if (!prompt.trim()) return;
    
    const newUserMsg: ChatMessage = { role: 'user', content: prompt };
    setSessionHistory(prev => [...prev, newUserMsg]);
    setIsAiLoading(true);

    try {
      const response = await tutorAction(prompt, context, currentStepLabel);
      setSessionHistory(prev => [...prev, { role: 'ai', content: response }]);
    } catch (error) {
      console.error(error);
      setSessionHistory(prev => [...prev, { role: 'ai', content: "I encountered an error. Please try again." }]);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleFinishDraft = async () => {
    const finalFullDraft = sectionDrafts.join('\n\n');
    setAnswerDraft(finalFullDraft);
    setIsAiLoading(true);
    setStep('review');
    const context = `Level: ${level}, Format: ${format}, Word Count: ${wordCount}, Ref Style: ${referenceStyle}. Assignment: ${assignment}`;
    try {
      const suggestions = await generateImprovementSuggestions(context, finalFullDraft);
      setImprovementSuggestions(suggestions);
    } catch (error) {
      console.error(error);
    } finally {
      setIsAiLoading(false);
    }
  };

  const startDefense = async (finalDraft: string) => {
    setIsAiLoading(true);
    setStep('defend');
    setMasteryMessages([]);
    const context = `Level: ${level}, Format: ${format}, Word Count: ${wordCount}, Ref Style: ${referenceStyle}. Assignment: ${assignment}`;
    try {
      const initialMessage = await conductMasteryInteraction(finalDraft, [], context);
      setMasteryMessages([{ role: 'ai', content: initialMessage }]);
    } catch (error) {
      console.error(error);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleMasteryChat = async () => {
    if (!masteryInput.trim() || isAiLoading) return;
    
    const userMsg: ChatMessage = { role: 'user', content: masteryInput };
    setMasteryMessages(prev => [...prev, userMsg]);
    setMasteryInput('');
    setIsAiLoading(true);

    const context = `Level: ${level}, Format: ${format}, Word Count: ${wordCount}, Ref Style: ${referenceStyle}. Assignment: ${assignment}`;
    try {
      const updatedHistory = [...masteryMessages, userMsg];
      const response = await conductMasteryInteraction(answerDraft, updatedHistory, context);
      setMasteryMessages(prev => [...prev, { role: 'ai', content: response }]);
    } catch (error) {
      console.error(error);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleStartFraming = async () => {
    if (isAiLoading) return;
    setStep('framing');
    setIsAiLoading(true);
    setLoadError(null);
    setCurrentFramingIndex(0);
    setFramingAnswers([]);
    const context = `Level: ${level}, Format: ${format}, Word Count: ${wordCount}, Ref Style: ${referenceStyle}. Assignment: ${assignment}`;
    try {
      const questions = await generateFramingQuestions(context);
      if (questions && questions.length > 0) {
        setFramingQuestions(questions);
        setFramingAnswers(new Array(questions.length).fill(''));
      } else {
        setLoadError("I had trouble generating the framing questions. Let's try again.");
      }
    } catch (error) {
      console.error(error);
      setLoadError("Something went wrong while framing the project.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleStartUnderstand = async () => {
    setIsAiLoading(true);
    setLoadError(null);
    setStep('understand');
    setCurrentQuestionIndex(0);
    setVerificationQuestions([]);
    setVerificationExplanation('');
    setVerificationError(false);
    setSelectedOption(null);
    setIsAnswerChecked(false);
    // Include framing answers in context for better inquiry
    const framingSummary = framingQuestions.map((q, i) => `${q.category}: ${framingAnswers[i]}`).join('\n');
    const context = `Level: ${level}, Format: ${format}, Word Count: ${wordCount}, Ref Style: ${referenceStyle}.\nAssignment: ${assignment}\n\nProject Scope:\n${framingSummary}`;
    try {
      const questions = await generateInquiryQuestions(context);
      if (questions && questions.length > 0) {
        setVerificationQuestions(questions);
      } else {
        setLoadError("I'm having a little trouble distilling the main tasks for this assignment. Could you check your prompt or try again?");
      }
    } catch (error) {
      console.error(error);
      setLoadError("Something went wrong on my end while analyzing the assignment. Let's try that again!");
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleStartPlanning = async () => {
    setIsAiLoading(true);
    setLoadError(null);
    setStep('planning');
    setCurrentArchIndex(0);
    const framingSummary = framingQuestions.map((q, i) => `${q.category}: ${framingAnswers[i]}`).join('\n');
    const context = `Level: ${level}, Format: ${format}, Word Count: ${wordCount}, Ref Style: ${referenceStyle}.\nAssignment: ${assignment}\n\nProject Scope:\n${framingSummary}`;
    try {
      const qs = await generateArchitecturalQuestions(context);
      if (qs && qs.length > 0) {
        setArchQuestions(qs);
        setArchAnswers(new Array(qs.length).fill(''));
        setArchHelp('');
        setArchReview('');
        setDraftBlueprint(null);
      } else {
        setLoadError("I had some trouble setting up the planning questions for you. Shall we try again?");
      }
    } catch (error) {
      console.error(error);
      setLoadError("Something went wrong while preparing the thinking prompts. Let's try again in a moment!");
    } finally {
      setIsAiLoading(false);
    }
  };

  const startVerification = async () => {
    setIsAiLoading(true);
    setLoadError(null);
    setStep('verify');
    setCurrentQuestionIndex(0);
    setQuizScore(0);
    setVerificationQuestions([]);
    setVerificationExplanation('');
    setVerificationError(false);
    setSelectedOption(null);
    setIsAnswerChecked(false);
    const context = `Level: ${level}, Format: ${format}, Word Count: ${wordCount}, Ref Style: ${referenceStyle}. Assignment: ${assignment}`;
    try {
      const questions = await generateVerificationQuestions(context, answerDraft);
      if (questions && questions.length > 0) {
        setVerificationQuestions(questions);
      } else {
        setLoadError("I couldn't generate the final quiz questions. Would you like to try again?");
      }
    } catch (error) {
      console.error(error);
      setLoadError("Something went wrong while preparing your final quiz. Let's try one more time!");
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleExplanation = async () => {
    const q = verificationQuestions[currentQuestionIndex];
    setIsAiLoading(true);
    try {
      const explanation = await explainConcept(q.question, q.options[q.correctIndex], assignment);
      setVerificationExplanation(explanation);
    } catch (error) {
      console.error(error);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleExport = async () => {
    setStep('export');
  };

  const downloadSubmission = () => {
    const content = `
# Assignment Submission: Mastery Certified

## Student Data
- Level: ${level}
- Format: ${format}
- Word Count: ${wordCount}
- Reference Style: ${referenceStyle}
- Mastery Score: ${quizScore}/${verificationQuestions.length}

## The Assignment
${assignment}

## The Answer
${answerDraft}

---
## Intellectual Defense Summary
${masteryMessages.filter(m => m.role === 'ai').map(m => m.content).join('\n\n')}
    `;
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'submission.md';
    a.click();
  };

  const renderProgress = () => {
    const steps: { key: Step; icon: any; label: string; sub: string }[] = [
      { key: 'assignment', icon: FileText, label: '01. Assignment', sub: 'Project setup' },
      { key: 'understand', icon: CheckCircle2, label: '02. Assignment inquiry', sub: 'Verify focus' },
      { key: 'planning', icon: BrainCircuit, label: '03. Thinking first', sub: 'Strategic logic' },
      { key: 'writing', icon: PenTool, label: '04. Supported writing', sub: 'Guided drafting' },
      { key: 'review', icon: FileText, label: '05. Draft Review', sub: 'Polish' },
      { key: 'defend', icon: Mic, label: '06. Understanding check', sub: 'Dialogue' },
      { key: 'verify', icon: Sparkles, label: '07. Final Quiz', sub: 'Quiz' },
      { key: 'export', icon: Download, label: 'Result', sub: 'Mastery Certified' },
    ];

    const currentStepIndex = steps.findIndex(x => x.key === step);

    return (
      <div className="flex flex-col gap-3 mb-8">
        <div className="flex items-center justify-between px-2">
          {steps.map((s, index) => {
            const isActive = step === s.key;
            const isCompleted = currentStepIndex > index;
            const isAccessible = index <= currentStepIndex || (index === currentStepIndex + 1 && (
              (step === 'assignment' && assignment.trim()) ||
              (step === 'understand' && currentQuestionIndex === verificationQuestions.length && verificationQuestions.length > 0) ||
              (step === 'planning' && archAnswers.every(a => a.trim().length > 10)) ||
              (step === 'writing' && sectionDrafts.some(d => d.trim().length > 20)) ||
              (step === 'defend' && verbalSummary.trim()) ||
              (step === 'verify' && currentQuestionIndex === verificationQuestions.length && verificationQuestions.length > 0)
            ));

            return (
              <React.Fragment key={s.key}>
                <button 
                  onClick={() => isAccessible && setStep(s.key)}
                  disabled={!isAccessible}
                  className={cn(
                    "flex flex-col items-center gap-2 group flex-1 transition-all",
                    isAccessible ? "cursor-pointer" : "cursor-not-allowed opacity-40"
                  )}
                >
                  <div className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300",
                    isActive ? "bg-natural-accent text-white shadow-lg ring-4 ring-natural-accent/10 scale-110" : 
                    isCompleted ? "bg-natural-accent/20 text-natural-accent hover:bg-natural-accent/30" : "bg-natural-sidebar text-natural-muted"
                  )}>
                    <s.icon className="w-5 h-5" />
                  </div>
                  <div className="text-center">
                    <p className={cn(
                      "text-[10px] uppercase tracking-widest font-bold",
                      isActive ? "text-natural-text" : "text-natural-muted"
                    )}>{s.label}</p>
                    <p className="text-[8px] text-natural-muted/60 hidden md:block">{s.sub}</p>
                  </div>
                </button>
                {index < steps.length - 1 && (
                  <div className={cn(
                    "w-8 h-[1px] mb-8 transition-colors duration-500",
                    isCompleted ? "bg-natural-accent/40" : "bg-natural-border"
                  )} />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-natural-bg text-natural-text font-sans flex flex-col md:flex-row">
      {/* Sidebar - Adaptation of the sidebar from design */}
      <aside className="w-full md:w-72 bg-natural-sidebar border-r border-natural-border flex flex-col shrink-0">
        <div className="p-8">
          <h1 className="text-xl font-serif font-semibold text-natural-text tracking-tight flex items-center gap-2">
            <div className="w-6 h-6 bg-natural-accent rounded flex items-center justify-center shrink-0">
              <BrainCircuit className="text-white w-4 h-4" />
            </div>
            SocraticStudy
          </h1>
          <p className="text-[10px] uppercase tracking-widest text-natural-muted mt-1">Learning Companion</p>
        </div>
        
        <nav className="flex-1 px-4 space-y-2 overflow-y-auto">
          {/* Active Step Indicator Cards in Sidebar */}
          <div className="space-y-3">
            <button 
              onClick={() => assignment.length > 0 && setStep('assignment')}
              className={cn(
                "w-full text-left p-4 rounded-2xl border transition-all duration-300",
                step === 'assignment' ? "bg-white text-natural-text shadow-sm border-natural-border/50" : "bg-transparent border-transparent opacity-60 hover:opacity-100 cursor-pointer"
              )}
            >
              <p className="text-xs font-bold uppercase tracking-widest mb-1">01. Assignment</p>
              <p className="text-[10px] text-natural-muted line-clamp-1">{assignment || "Awaiting source..."}</p>
            </button>
            <button 
              onClick={() => framingQuestions.length > 0 && setStep('framing')}
              className={cn(
                "w-full text-left p-4 rounded-2xl border transition-all duration-300",
                step === 'framing' ? "bg-natural-accent text-white shadow-md border-transparent" : "bg-transparent border-transparent opacity-60 hover:opacity-100 cursor-pointer"
              )}
            >
              <p className="text-xs font-bold uppercase tracking-widest mb-1">02. Project Framing</p>
              <p className={cn("text-[10px]", step === 'framing' ? "text-white/80" : "text-natural-muted")}>Problem & Scope</p>
            </button>
            <button 
              onClick={() => verificationQuestions.length > 0 && setStep('understand')}
              className={cn(
                "w-full text-left p-4 rounded-2xl border transition-all duration-300",
                step === 'understand' ? "bg-natural-accent text-white shadow-md border-transparent" : "bg-transparent border-transparent opacity-60 hover:opacity-100 cursor-pointer"
              )}
            >
              <p className="text-xs font-bold uppercase tracking-widest mb-1">03. Assignment inquiry</p>
              <p className={cn("text-[10px]", step === 'understand' ? "text-white/80" : "text-natural-muted")}>Strategic verification</p>
            </button>
            <button 
              onClick={() => archQuestions.length > 0 && setStep('planning')}
              className={cn(
                "w-full text-left p-4 rounded-2xl border transition-all duration-300",
                step === 'planning' ? "bg-natural-dark text-white shadow-md border-transparent" : "bg-transparent border-transparent opacity-60 hover:opacity-100 cursor-pointer"
              )}
            >
              <p className="text-xs font-bold uppercase tracking-widest mb-1">04. Thinking first</p>
              <p className={cn("text-[10px]", step === 'planning' ? "text-white/80" : "text-natural-muted")}>Logical framework</p>
            </button>
            <button 
              onClick={() => sectionDrafts.some(d => d.length > 0) && setStep('writing')}
              className={cn(
                "w-full text-left p-4 rounded-2xl border transition-all duration-300",
                step === 'writing' ? "bg-natural-accent text-white shadow-md border-transparent" : "bg-transparent border-transparent opacity-60 hover:opacity-100 cursor-pointer"
              )}
            >
              <p className="text-xs font-bold uppercase tracking-widest mb-1">05. Supported writing</p>
              <p className={cn("text-[10px]", step === 'writing' ? "text-white/80" : "text-natural-muted")}>Coached drafting</p>
            </button>
            <button 
              onClick={() => sectionDrafts.some(d => d.length > 0) && setStep('review')}
              className={cn(
                "w-full text-left p-4 rounded-2xl border transition-all duration-300",
                step === 'review' ? "bg-natural-accent text-white shadow-md border-transparent" : "bg-transparent border-transparent opacity-60 hover:opacity-100 cursor-pointer"
              )}
            >
              <p className="text-xs font-bold uppercase tracking-widest mb-1">06. Draft Review</p>
              <p className={cn("text-[10px]", step === 'review' ? "text-white/80" : "text-natural-muted")}>Polishing suggestions</p>
            </button>
            <button 
              onClick={() => verbalSummary.length > 0 && setStep('defend')}
              className={cn(
                "w-full text-left p-4 rounded-2xl border transition-all duration-300",
                ['defend', 'verify', 'export'].includes(step) ? "bg-natural-text text-white shadow-md border-transparent" : "bg-transparent border-transparent opacity-60 hover:opacity-100 cursor-pointer"
              )}
            >
              <p className="text-xs font-bold uppercase tracking-widest mb-1">07. Understanding check</p>
              <p className={cn("text-[10px]", ['defend', 'verify', 'export'].includes(step) ? "text-white/80" : "text-natural-muted")}>Final certification</p>
            </button>
          </div>
        </nav>

        <div className="p-6">
          <div className="bg-natural-bg/50 rounded-2xl p-4 border border-natural-border shadow-sm">
            <p className="text-[10px] uppercase font-bold text-natural-muted mb-2 tracking-wider">Engagement Depth</p>
            <div className="w-full bg-natural-border h-1.5 rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${(sessionHistory.length * 5) % 100 + 10}%` }}
                className="bg-natural-accent h-full shadow-[0_0_8px_rgba(138,154,91,0.5)]"
              />
            </div>
            <p className="text-[10px] mt-2 text-natural-muted font-medium italic">Scaffolding active...</p>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-20 bg-white border-b border-natural-border flex items-center justify-between px-6 md:px-10 shrink-0 sticky top-0 z-40">
          <div>
            <h2 className="text-lg font-serif font-medium text-natural-text">
              {step === 'assignment' && "01. Assignment Setup"}
              {step === 'understand' && "02. Assignment Inquiry Phase"}
              {step === 'planning' && "03. Thinking First: Strategic Framework"}
              {step === 'writing' && "04. Supported Writing Mode"}
              {step === 'review' && "05. Draft Review & Polish"}
              {step === 'defend' && "06. Understanding Check: Mastery Dialogue"}
              {step === 'verify' && "07. Understanding Check: Final Quiz"}
              {step === 'export' && "Mastery Certified Result"}
            </h2>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-natural-accent animate-pulse" />
              <p className="text-xs text-natural-muted tracking-tight">Active Socratic Dialogue enabled</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
             <div className="hidden sm:flex flex-col items-end">
                <span className="text-[10px] font-bold text-natural-muted uppercase tracking-widest leading-none">Powered by</span>
                <span className="text-xs font-serif font-bold text-natural-text">Gemini Intelligence</span>
             </div>
          </div>
        </header>

        <main className="flex-1 p-6 md:p-10 overflow-y-auto">
          <AnimatePresence mode="wait">
            {/* STEP 1: ASSIGNMENT INPUT (Specialized for Design Thinking) */}
            {step === 'assignment' && (
              <motion.div 
                key="assignment"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="max-w-4xl mx-auto space-y-10"
              >
                <div className="bg-white border border-natural-border p-12 rounded-[3.5rem] shadow-2xl space-y-10 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-natural-accent/5 rounded-full blur-3xl -mr-32 -mt-32" />
                  
                  <div className="space-y-6 relative">
                    <div className="inline-flex items-center gap-2 px-4 py-2 bg-natural-sidebar rounded-full border border-natural-border text-[10px] font-bold uppercase tracking-widest text-natural-accent">
                      <Sparkles className="w-3 h-3" />
                      Specialized Module: Design Thinking
                    </div>
                    
                    <h2 className="text-5xl font-serif leading-tight text-natural-text">
                      Design Thinking <br/><span className="text-natural-accent/60 italic">Project Report.</span>
                    </h2>
                    
                    <div className="prose prose-natural text-natural-muted leading-relaxed max-w-2xl">
                      <p className="text-lg">This platform is pre-configured to guide you through your complete design thinking journey—from problem framing to solution implementation thinking.</p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-6 border-y border-natural-border/30">
                      <div className="space-y-1">
                        <p className="text-[10px] uppercase font-bold tracking-widest text-natural-muted">Target</p>
                        <p className="text-sm font-serif text-natural-text">2500 Words</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[10px] uppercase font-bold tracking-widest text-natural-muted">Style</p>
                        <p className="text-sm font-serif text-natural-text">Harvard</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[10px] uppercase font-bold tracking-widest text-natural-muted">Reference</p>
                        <p className="text-sm font-serif text-natural-text">Course Concepts</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[10px] uppercase font-bold tracking-widest text-natural-muted">Format</p>
                        <p className="text-sm font-serif text-natural-text">Project PDF</p>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-natural-muted flex items-center gap-2">
                        Assignment Brief
                      </p>
                      <textarea
                        value={assignment}
                        onChange={(e) => setAssignment(e.target.value)}
                        className="w-full h-32 p-5 bg-natural-sidebar/20 border border-natural-border rounded-2xl focus:ring-2 focus:ring-natural-accent outline-none transition-all text-sm leading-relaxed text-natural-text resize-none"
                        placeholder="Project details..."
                      />
                    </div>

                    <div className="space-y-4">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-natural-muted flex items-center gap-2">
                        Required Sections to Master
                      </p>
                      <div className="flex flex-wrap gap-2 text-[11px] text-natural-muted capitalize">
                        {['Executive Summary', 'Problem Space', 'Empathy Insights', 'Problem Definition', 'Concept Selection', 'Prototype Plan', 'Value Case', 'Reflection'].map((s, i) => (
                          <span key={i} className="px-3 py-1 bg-natural-bg border border-natural-border rounded-full">{s}</span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-6 pt-4 relative">
                    <button
                      onClick={handleStartFraming}
                      className="w-full sm:w-auto bg-natural-accent text-white px-12 py-5 rounded-full font-bold shadow-xl hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-3 text-lg"
                    >
                      Process Assignment
                      <ArrowRight className="w-5 h-5" />
                    </button>
                    <p className="text-xs text-natural-muted max-w-[200px] leading-relaxed italic">
                      "I'll help you dissect the project requirements and ensure your reasoning is visible."
                    </p>
                  </div>
                </div>
              </motion.div>
            )}

            {/* STEP 2: PROJECT FRAMING */}
            {step === 'framing' && (
              <motion.div 
                key="framing"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="max-w-3xl mx-auto space-y-10"
              >
                <div className="text-center space-y-4">
                  <h2 className="text-4xl font-serif text-natural-text">Project Framing.</h2>
                  <p className="text-natural-muted text-lg">Let's define the "who," "what," and "why" before we go deeper.</p>
                </div>

                {isAiLoading && framingQuestions.length === 0 ? (
                  <div className="flex flex-col items-center gap-4 py-20">
                    <RefreshCw className="w-8 h-8 animate-spin text-natural-accent" />
                    <p className="text-sm font-medium text-natural-muted">Setting up your project framing prompts...</p>
                  </div>
                ) : loadError ? (
                  <div className="bg-white border border-natural-border p-12 rounded-[3rem] shadow-xl text-center space-y-6">
                    <p className="text-natural-text font-medium">{loadError}</p>
                    <button 
                      onClick={handleStartFraming}
                      className="px-8 py-3 bg-natural-accent text-white rounded-full text-sm font-bold shadow-lg"
                    >
                      Try again
                    </button>
                  </div>
                ) : (
                  <div className="bg-white border border-natural-border p-12 rounded-[3rem] shadow-xl space-y-10">
                    <div className="space-y-6">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-bold uppercase tracking-[0.4em] text-natural-muted">
                          Question {currentFramingIndex + 1} of {framingQuestions.length}
                        </span>
                        <div className="px-3 py-1 bg-natural-sidebar rounded-full text-[10px] font-bold text-natural-accent uppercase tracking-widest">
                          {framingQuestions[currentFramingIndex]?.category}
                        </div>
                      </div>

                      <h3 className="text-2xl font-serif leading-relaxed text-natural-text">
                        {framingQuestions[currentFramingIndex]?.question}
                      </h3>

                      <div className="space-y-3">
                        <div className="bg-natural-accent/5 p-4 rounded-xl border border-natural-accent/20 text-[13px] text-natural-text leading-relaxed italic">
                          "{framingQuestions[currentFramingIndex]?.rationale}"
                        </div>
                        <div className="bg-natural-bg p-4 rounded-xl border border-natural-border/50 text-[13px] text-natural-muted leading-relaxed flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-natural-accent/60 flex-shrink-0" />
                          <span>Tip: {framingQuestions[currentFramingIndex]?.hint}</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <textarea
                        value={framingAnswers[currentFramingIndex] || ''}
                        onChange={(e) => {
                          const newAnswers = [...framingAnswers];
                          newAnswers[currentFramingIndex] = e.target.value;
                          setFramingAnswers(newAnswers);
                        }}
                        placeholder="Define your thoughts here..."
                        className="w-full h-40 p-6 bg-natural-bg border border-natural-border rounded-2xl focus:border-natural-accent outline-none transition-all text-sm leading-relaxed"
                      />

                      <div className="flex items-center justify-between">
                        <button
                          disabled={currentFramingIndex === 0}
                          onClick={() => setCurrentFramingIndex(prev => prev - 1)}
                          className="text-natural-muted hover:text-natural-text transition-colors disabled:opacity-0"
                        >
                          <ChevronLeft className="w-6 h-6" />
                        </button>
                        
                        <button
                          onClick={() => {
                            if (currentFramingIndex + 1 < framingQuestions.length) {
                              setCurrentFramingIndex(prev => prev + 1);
                            } else {
                              handleStartUnderstand();
                            }
                          }}
                          disabled={!framingAnswers[currentFramingIndex]?.trim()}
                          className="bg-natural-text text-white px-10 py-4 rounded-full font-bold shadow-lg hover:bg-black transition-all flex items-center gap-2 disabled:opacity-30"
                        >
                          {currentFramingIndex + 1 < framingQuestions.length ? "Next Step" : "Define Goals"}
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* STEP 3: UNDERSTAND (Refactored to Questions) */}
            {step === 'understand' && (
              <motion.div 
                key="understand"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="max-w-3xl mx-auto space-y-10"
              >
                <div className="text-center space-y-4">
                  <h2 className="text-4xl font-serif text-natural-text">Quick Check-in.</h2>
                  <p className="text-natural-muted text-lg">Let's make sure we're on the same page about what needs to be done!</p>
                </div>

                {isAiLoading && verificationQuestions.length === 0 ? (
                  <div className="flex flex-col items-center gap-4 py-20">
                    <RefreshCw className="w-8 h-8 animate-spin text-natural-accent" />
                    <p className="text-sm font-medium text-natural-muted">Checking things out and getting ready...</p>
                  </div>
                ) : loadError ? (
                  <div className="bg-white border border-natural-border p-12 rounded-[3rem] shadow-xl text-center space-y-6">
                    <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto">
                       <AlertCircle className="w-8 h-8 text-red-500" />
                    </div>
                    <p className="text-natural-text font-medium">{loadError}</p>
                    <div className="flex flex-wrap justify-center gap-4">
                      <button 
                        onClick={() => setStep('assignment')}
                        className="px-8 py-3 bg-natural-sidebar text-natural-text rounded-full text-sm font-bold border border-natural-border hover:bg-natural-border/30 transition-all"
                      >
                        Check my prompt
                      </button>
                      <button 
                        onClick={handleStartUnderstand}
                        className="px-8 py-3 bg-natural-accent text-white rounded-full text-sm font-bold hover:scale-105 transition-all shadow-lg"
                      >
                        Try again
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-8">
                    {verificationQuestions.length > 0 && currentQuestionIndex < verificationQuestions.length ? (
                      <div className="bg-white border border-natural-border p-10 rounded-[3rem] shadow-xl space-y-8">
                        <div className="flex justify-between items-center mb-4">
                          <span className="text-[10px] font-bold uppercase tracking-[0.4em] text-natural-muted">
                            Requirement Check {currentQuestionIndex + 1} of {verificationQuestions.length}
                          </span>
                          <div className="flex gap-1">
                            {verificationQuestions.map((_, i) => (
                              <div key={i} className={cn("w-6 h-1 rounded-full bg-natural-sidebar", i <= currentQuestionIndex && "bg-natural-accent")} />
                            ))}
                          </div>
                        </div>
                        
                        <h3 className="text-xl font-serif leading-relaxed text-natural-text">
                          {verificationQuestions[currentQuestionIndex].question}
                        </h3>

                        <div className="grid grid-cols-1 gap-4">
                          {verificationQuestions[currentQuestionIndex].options.map((opt, idx) => {
                            const isCorrect = idx === verificationQuestions[currentQuestionIndex].correctIndex;
                            const isSelected = selectedOption === idx;
                            
                            return (
                              <button
                                key={idx}
                                disabled={isAnswerChecked && isAiLoading}
                                onClick={() => {
                                  if (isAnswerChecked && isCorrect) return; 
                                  setSelectedOption(idx);
                                  setVerificationError(false);
                                  setIsAnswerChecked(false);
                                }}
                                className={cn(
                                  "text-left p-6 rounded-3xl border transition-all duration-300 flex items-start gap-4 group relative",
                                  !isAnswerChecked && isSelected 
                                    ? "border-natural-accent bg-natural-accent/5 ring-1 ring-natural-accent" 
                                    : "border-natural-border hover:border-natural-accent/50 hover:bg-natural-bg/50",
                                  isAnswerChecked && isSelected && !isCorrect && "border-red-300 bg-red-50",
                                  isAnswerChecked && isCorrect && "border-green-300 bg-green-50 shadow-sm"
                                )}
                              >
                                <div className={cn(
                                  "w-6 h-6 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-colors",
                                  !isAnswerChecked && isSelected ? "border-natural-accent text-natural-accent" : "border-natural-border text-transparent",
                                  isAnswerChecked && isCorrect ? "border-green-500 bg-green-500 text-white" : "",
                                  isAnswerChecked && isSelected && !isCorrect ? "border-red-500 bg-red-500 text-white" : ""
                                )}>
                                  {isAnswerChecked && isCorrect && <CheckCircle2 className="w-4 h-4" />}
                                  {isAnswerChecked && isSelected && !isCorrect && <AlertCircle className="w-4 h-4" />}
                                  {!isAnswerChecked && isSelected && <div className="w-2 h-2 rounded-full bg-current" />}
                                </div>
                                <span className={cn(
                                  "text-sm leading-relaxed",
                                  isSelected || (isAnswerChecked && isCorrect) ? "font-medium text-natural-text" : "text-natural-muted"
                                )}>
                                  {opt}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {verificationError && (
                          <div className="bg-red-50/50 border border-red-100 p-8 rounded-[2rem] text-sm animate-in fade-in slide-in-from-top-2 flex gap-4">
                            <div className="w-10 h-10 bg-red-100 rounded-2xl flex items-center justify-center flex-shrink-0">
                               <AlertCircle className="w-5 h-5 text-red-500" />
                            </div>
                            <div className="space-y-1">
                              <h4 className="text-red-800 font-bold">Not quite right</h4>
                              <p className="text-red-900/70 italic leading-relaxed">
                                {verificationQuestions[currentQuestionIndex].explanation}
                              </p>
                            </div>
                          </div>
                        )}

                        <div className="pt-8 border-t border-natural-border/50 flex flex-col gap-6">
                          <div className="flex items-center justify-between gap-4">
                            <button 
                              onClick={handleExplanation}
                              disabled={isAiLoading || isAnswerChecked}
                              className="text-[11px] font-bold uppercase tracking-widest text-natural-accent border border-natural-accent/20 px-8 py-4 rounded-full hover:bg-natural-accent/5 transition-all flex items-center gap-2 disabled:opacity-30"
                            >
                              {isAiLoading && verificationExplanation === '' ? (
                                <RefreshCw className="w-3 h-3 animate-spin" />
                              ) : <Sparkles className="w-3 h-3" />}
                              I need a hint
                            </button>

                            {!isAnswerChecked ? (
                              <button
                                onClick={() => {
                                  if (selectedOption === null) return;
                                  setIsAnswerChecked(true);
                                  if (selectedOption !== verificationQuestions[currentQuestionIndex].correctIndex) {
                                    setVerificationError(true);
                                  }
                                }}
                                disabled={selectedOption === null}
                                className="bg-natural-text text-white px-10 py-4 rounded-full font-bold shadow-lg hover:scale-105 active:scale-95 transition-all text-sm disabled:opacity-30"
                              >
                                Check Answer
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  if (currentQuestionIndex + 1 < verificationQuestions.length) {
                                    setCurrentQuestionIndex(prev => prev + 1);
                                    setVerificationExplanation('');
                                    setVerificationError(false);
                                    setSelectedOption(null);
                                    setIsAnswerChecked(false);
                                  } else {
                                    if (step === 'understand') handleStartPlanning();
                                    else handleExport();
                                  }
                                }}
                                className="bg-natural-accent text-white px-10 py-4 rounded-full font-bold shadow-lg hover:scale-105 active:scale-95 transition-all text-sm flex items-center gap-2"
                              >
                                {currentQuestionIndex + 1 < verificationQuestions.length ? "Next Question" : "Continue"}
                                <ArrowRight className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                          
                          {verificationExplanation && (
                            <div className="bg-natural-sidebar/30 p-8 rounded-[2rem] border border-natural-border border-dashed text-sm italic prose prose-sm !text-natural-muted leading-relaxed">
                              <ReactMarkdown>{verificationExplanation}</ReactMarkdown>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </motion.div>
            )}

            {/* STEP 3: LOGIC CONSTRUCTION (Architectural Questions) */}
            {step === 'planning' && (
              <motion.div 
                key="planning"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="max-w-4xl mx-auto space-y-10 py-10"
              >
                <div className="text-center space-y-4">
                  <h2 className="text-4xl font-serif text-natural-text">Mapping Out Ideas.</h2>
                  <p className="text-natural-muted text-lg">Let's think through the main parts of your response before we start the draft.</p>
                </div>

                {isAiLoading && archQuestions.length === 0 ? (
                  <div className="flex flex-col items-center gap-4 py-20">
                    <RefreshCw className="w-8 h-8 animate-spin text-natural-accent" />
                    <p className="text-sm font-medium text-natural-muted">Getting some thinking prompts ready...</p>
                  </div>
                ) : loadError ? (
                  <div className="bg-white border border-natural-border p-12 rounded-[3rem] shadow-xl text-center space-y-6">
                    <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto">
                       <AlertCircle className="w-8 h-8 text-red-500" />
                    </div>
                    <p className="text-natural-text font-medium">{loadError}</p>
                    <div className="flex flex-wrap justify-center gap-4">
                      <button 
                        onClick={() => setStep('understand')}
                        className="px-8 py-3 bg-natural-sidebar text-natural-text rounded-full text-sm font-bold border border-natural-border hover:bg-natural-border/30 transition-all"
                      >
                        Back to inquiry
                      </button>
                      <button 
                        onClick={handleStartPlanning}
                        className="px-8 py-3 bg-natural-accent text-white rounded-full text-sm font-bold hover:scale-105 transition-all shadow-lg"
                      >
                        Try again
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Navigation Sidebar */}
                    <div className="lg:col-span-4 space-y-3">
                      {archQuestions.map((q, idx) => (
                        <button
                          key={idx}
                          onClick={() => {
                            setCurrentArchIndex(idx);
                            setArchHelp('');
                            setArchReview('');
                            setDraftBlueprint(null); // Clear blueprint to allow editing
                          }}
                          className={cn(
                            "w-full text-left p-6 rounded-2xl border transition-all duration-300 relative group",
                            currentArchIndex === idx 
                              ? "bg-white border-natural-accent shadow-lg shadow-natural-accent/5 ring-1 ring-natural-accent" 
                              : "bg-natural-sidebar/20 border-transparent opacity-60 hover:opacity-100"
                          )}
                        >
                          <div className="flex items-center justify-between mb-2">
                             <p className="text-[10px] font-bold uppercase tracking-widest text-natural-muted">{q.category}</p>
                             {archAnswers[idx]?.trim() && <CheckCircle2 className="w-3 h-3 text-natural-accent" />}
                          </div>
                          <p className={cn("text-xs leading-relaxed", currentArchIndex === idx ? "text-natural-text font-medium" : "text-natural-muted line-clamp-2")}>
                            {q.question}
                          </p>
                        </button>
                      ))}
                    </div>

                    {/* Active Question Area */}
                    <div className="lg:col-span-8 flex flex-col bg-white border border-natural-border rounded-[3rem] shadow-xl overflow-hidden min-h-[600px] max-h-[800px]">
                      {archQuestions[currentArchIndex] && (
                        <div className="flex-1 flex flex-col min-h-0">
                          {/* Header Area (Static) */}
                          <div className="p-10 pb-6 space-y-4 border-b border-natural-border/30">
                            <span className="text-[10px] font-bold uppercase tracking-[0.4em] text-natural-accent">Dimension {currentArchIndex + 1}: {archQuestions[currentArchIndex].category}</span>
                            <h3 className="text-2xl font-serif leading-relaxed text-natural-text">
                              {archQuestions[currentArchIndex].question}
                            </h3>
                            <div className="space-y-3">
                              {archQuestions[currentArchIndex].rationale && (
                                <div className="bg-natural-accent/5 p-4 rounded-xl border border-natural-accent/20 text-[13px] text-natural-text leading-relaxed">
                                  <div className="flex items-start gap-2">
                                    <HelpCircle className="w-4 h-4 text-natural-accent mt-0.5 flex-shrink-0" />
                                    <div>
                                      <p className="font-bold mb-1 border-b border-natural-accent/10 pb-1 w-fit">Why think about this?</p>
                                      <p className="opacity-80 line-clamp-3 hover:line-clamp-none transition-all">{archQuestions[currentArchIndex].rationale}</p>
                                    </div>
                                  </div>
                                </div>
                              )}
                              <div className="bg-natural-bg p-4 rounded-xl border border-natural-border/50 text-[13px] text-natural-muted italic leading-relaxed flex items-center gap-2">
                                <Sparkles className="w-4 h-4 text-natural-accent/60 flex-shrink-0" />
                                <span>Tip: {archQuestions[currentArchIndex].hint}</span>
                              </div>
                            </div>
                          </div>

                          {/* Main Content Area */}
                          <div className="flex-1 overflow-y-auto p-10 space-y-8 scrollbar-hide">
                            {!draftBlueprint ? (
                              <div className="space-y-4">
                                <textarea
                                  value={archAnswers[currentArchIndex]}
                                  onChange={(e) => {
                                    const newAnswers = [...archAnswers];
                                    newAnswers[currentArchIndex] = e.target.value;
                                    setArchAnswers(newAnswers);
                                  }}
                                  placeholder="Articulate your strategy here..."
                                  className="w-full min-h-[200px] p-6 bg-natural-sidebar/10 rounded-2xl outline-none focus:ring-2 focus:ring-natural-accent/20 text-[15px] leading-relaxed resize-none text-natural-text"
                                />

                                <div className="flex items-center gap-4">
                                  <button 
                                    onClick={handleArchHelp}
                                    disabled={isArchHelpLoading || isArchReviewLoading}
                                    className="text-[11px] font-bold uppercase tracking-widest text-natural-accent border border-natural-accent/20 px-6 py-3 rounded-full hover:bg-natural-accent/5 transition-all w-fit flex items-center gap-2 disabled:opacity-30"
                                  >
                                    {isArchHelpLoading ? (
                                      <RefreshCw className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Sparkles className="w-3 h-3" />
                                    )}
                                    Give me a hint
                                  </button>

                                  <button 
                                    onClick={handleArchReview}
                                    disabled={isArchReviewLoading || isArchHelpLoading || !archAnswers[currentArchIndex]?.trim()}
                                    className="text-[11px] font-bold uppercase tracking-widest text-natural-text border border-natural-text/20 px-6 py-3 rounded-full hover:bg-natural-sidebar/20 transition-all w-fit flex items-center gap-2 disabled:opacity-30"
                                  >
                                    {isArchReviewLoading ? (
                                      <RefreshCw className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <ShieldCheck className="w-3 h-3" />
                                    )}
                                    Check my thinking
                                  </button>
                                </div>
                                
                                {archHelp && (
                                  <div className="bg-natural-sidebar/30 p-6 rounded-2xl border border-natural-border border-dashed text-sm italic prose prose-sm !text-natural-muted">
                                    <ReactMarkdown>{archHelp}</ReactMarkdown>
                                  </div>
                                )}

                                {archReview && (
                                  <div className="bg-natural-accent/5 p-6 rounded-2xl border border-natural-accent/20 text-sm prose prose-sm !text-natural-text">
                                    <div className="flex items-center gap-2 mb-3">
                                      <AlertCircle className="w-4 h-4 text-natural-accent" />
                                      <span className="text-[10px] font-bold uppercase tracking-widest">Logic Assessment</span>
                                    </div>
                                    <ReactMarkdown>{archReview}</ReactMarkdown>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <motion.div 
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="space-y-6"
                              >
                                <div className="flex items-center gap-3 text-natural-accent mb-6">
                                  <FileText className="w-6 h-6" />
                                  <h4 className="text-xl font-serif">Strategy Blueprint Generated</h4>
                                </div>
                                <div className="prose prose-natural text-natural-text max-w-none bg-natural-sidebar/5 p-8 rounded-[2rem] border border-natural-border/30">
                                  <div className="space-y-6">
                                    {draftBlueprint.map((s, i) => (
                                      <div key={i} className="border-b border-natural-border/20 pb-4 last:border-0">
                                        <h5 className="font-bold text-natural-accent">{s.title}</h5>
                                        <p className="text-xs text-natural-muted italic mb-2">Target: {s.suggestedWordCount} words</p>
                                        <p className="text-sm">{s.focus}</p>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </div>

                          {/* Footer Area (Static) */}
                          <div className="p-8 border-t border-natural-border/50 bg-white/50 backdrop-blur-sm">
                            <div className="flex gap-4">
                              <button
                                onClick={() => setStep('understand')}
                                className="text-sm font-medium text-natural-muted hover:text-natural-text transition-colors flex items-center gap-2"
                              >
                                <ChevronLeft className="w-4 h-4" />
                                Back to Verification
                              </button>
                              <button
                                onClick={() => setCurrentArchIndex(prev => Math.max(0, prev - 1))}
                                disabled={currentArchIndex === 0}
                                className="text-sm font-medium text-natural-muted hover:text-natural-text disabled:opacity-30 transition-colors flex items-center gap-2"
                              >
                                Previous Dim.
                              </button>
                            </div>
                            
                            {currentArchIndex < archQuestions.length - 1 ? (
                              <button
                                onClick={() => setCurrentArchIndex(prev => prev + 1)}
                                className="bg-natural-text text-white px-8 py-3 rounded-full font-bold shadow-lg hover:scale-105 transition-all text-sm flex items-center gap-2"
                              >
                                Next Dimension
                                <ArrowRight className="w-4 h-4" />
                              </button>
                            ) : (
                              <div className="flex gap-4">
                                {!draftBlueprint ? (
                                  <button
                                    onClick={handleGenerateBlueprint}
                                    disabled={isBlueprintLoading || archAnswers.some(a => !a.trim())}
                                    className="bg-natural-accent text-white px-8 py-3 rounded-full font-bold shadow-lg hover:scale-105 transition-all text-sm flex items-center gap-2 disabled:opacity-30"
                                  >
                                    {isBlueprintLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                                    Build my draft map
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => {
                                      const fullDraftSummary = archQuestions.map((q, i) => `### ${q.category}\n${archAnswers[i]}`).join('\n\n');
                                      setAnswerDraft(fullDraftSummary); // Maintain as summary
                                      setBlueprintSections(draftBlueprint);
                                      setStep('writing');
                                    }}
                                    className="bg-natural-accent text-white px-8 py-3 rounded-full font-bold shadow-lg hover:scale-105 transition-all text-sm flex items-center gap-2"
                                  >
                                    Let's start writing
                                    <ArrowRight className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* STEP 4: STRUCTURED DRAFTING */}
            {step === 'writing' && (
              <motion.div 
                key="writing"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="max-w-4xl mx-auto space-y-10"
              >
                <div className="text-center space-y-4">
                  <h2 className="text-4xl font-serif text-natural-text">Getting it Down.</h2>
                  <p className="text-natural-muted text-lg">Now it's time to write! Use the map we built to guide your draft.</p>
                </div>

                <div className="space-y-12 pb-20">
                  {blueprintSections.map((section, idx) => (
                    <div key={idx} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start" id={`section-${idx}`}>
                      {/* Guidance Column */}
                      <div className="lg:col-span-4 space-y-4 sticky top-28">
                        <div className="bg-natural-sidebar/30 p-6 rounded-[2rem] border border-natural-border shadow-sm">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-natural-accent mb-2 block">
                            Section {idx + 1}: {section.title}
                          </span>
                          <div className="space-y-3">
                            <div className="flex items-center gap-2 text-natural-text font-medium text-xs">
                              <FileText className="w-3.5 h-3.5" />
                              Target: {section.suggestedWordCount} words
                            </div>
                            <p className="text-xs font-bold text-natural-text">Focus:</p>
                            <p className="text-xs text-natural-muted leading-relaxed">{section.focus}</p>
                            <div className="pt-2 border-t border-natural-border/50">
                              <p className="text-[10px] uppercase font-bold text-natural-accent/60 mb-1">Coach's Guidance</p>
                              <p className="text-[11px] text-natural-muted italic leading-relaxed">{section.guidance}</p>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Input Column */}
                      <div className="lg:col-span-8">
                        <div className="relative group">
                          <div className="absolute -inset-0.5 bg-natural-accent/5 rounded-[2.5rem] blur-sm opacity-0 group-focus-within:opacity-100 transition duration-500"></div>
                          <textarea
                            value={sectionDrafts[idx]}
                            onChange={(e) => {
                              const newDrafts = [...sectionDrafts];
                              newDrafts[idx] = e.target.value;
                              setSectionDrafts(newDrafts);
                            }}
                            placeholder={`Write your ${section.title.toLowerCase()} here...`}
                            className="relative w-full min-h-[300px] p-10 bg-white border border-natural-border rounded-[2.5rem] focus:ring-2 focus:ring-natural-accent/20 outline-none transition-all text-lg leading-relaxed shadow-sm resize-none text-natural-text"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Floating Action Bar */}
                <div className="fixed bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-white/80 backdrop-blur-md px-8 py-4 rounded-full border border-natural-border shadow-2xl z-50">
                  <button
                    onClick={() => {
                      setStep('planning');
                      setDraftBlueprint(null); // Return to editing
                    }}
                    className="text-sm font-medium text-natural-muted hover:text-natural-text px-4 transition-colors"
                  >
                    Back to Plan
                  </button>
                  <div className="w-px h-6 bg-natural-border mx-2" />
                  <button
                    onClick={handleFinishDraft}
                    disabled={sectionDrafts.some(d => d.trim().length < 20)}
                    className="bg-natural-accent text-white px-8 py-3 rounded-full font-bold shadow-lg hover:scale-105 transition-all text-sm flex items-center gap-2 disabled:opacity-30 disabled:hover:scale-100"
                  >
                    I'm done—let's wrap up
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* STEP 5: DRAFT REVIEW */}
            {step === 'review' && (
              <motion.div 
                key="review"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="max-w-5xl mx-auto space-y-10"
              >
                <div className="text-center space-y-4">
                  <h2 className="text-4xl font-serif text-natural-text">Review & Refine.</h2>
                  <p className="text-natural-muted text-lg">Here is your full draft. I've put some thoughts together on how you might polish it.</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  {/* Draft View */}
                  <div className="lg:col-span-8 space-y-6">
                    <div className="bg-white border border-natural-border p-10 rounded-[3rem] shadow-xl">
                      <div className="flex items-center justify-between mb-8 pb-4 border-b border-natural-border/30">
                        <div className="flex items-center gap-3">
                          <FileText className="w-5 h-5 text-natural-accent" />
                          <h3 className="text-xl font-serif">Full Draft Submission</h3>
                        </div>
                        <span className="text-[10px] font-bold text-natural-muted uppercase tracking-widest">{answerDraft.split(/\s+/).length} Words</span>
                      </div>
                      <div className="prose prose-natural text-natural-text max-w-none leading-relaxed">
                        <ReactMarkdown>{answerDraft}</ReactMarkdown>
                      </div>
                    </div>
                  </div>

                  {/* Suggestions View */}
                  <div className="lg:col-span-4 space-y-6 sticky top-28">
                    <div className="bg-natural-sidebar p-8 rounded-[2.5rem] border border-natural-border shadow-sm space-y-6">
                      <div className="flex items-center gap-3 text-natural-accent">
                        <Sparkles className="w-5 h-5" />
                        <h4 className="text-sm font-bold uppercase tracking-widest">Improvement Tips</h4>
                      </div>
                      
                      {isAiLoading ? (
                        <div className="flex flex-col items-center gap-4 py-10 text-natural-muted">
                          <RefreshCw className="w-6 h-6 animate-spin" />
                          <p className="text-xs font-medium">Refining suggestions...</p>
                        </div>
                      ) : (
                        <div className="text-sm text-natural-muted leading-relaxed prose prose-sm !text-natural-muted prose-headings:text-natural-text prose-strong:text-natural-text">
                          <ReactMarkdown>{improvementSuggestions}</ReactMarkdown>
                        </div>
                      )}

                      <div className="pt-6 border-t border-natural-border/30 space-y-3">
                        <button
                          onClick={() => setStep('writing')}
                          className="w-full flex items-center justify-center gap-2 py-3 border border-natural-accent/30 text-natural-accent rounded-full text-xs font-bold uppercase tracking-widest hover:bg-natural-accent/5 transition-all"
                        >
                          <PenTool className="w-3 h-3" />
                          Wait, let me revise
                        </button>
                        <button
                          onClick={() => startDefense(answerDraft)}
                          className="w-full flex items-center justify-center gap-2 py-3 bg-natural-accent text-white rounded-full text-xs font-bold uppercase tracking-widest hover:scale-105 transition-all shadow-lg"
                        >
                          Looks good, proceed
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* STEP 6: MASTERY DIALOGUE */}
            {step === 'defend' && (
              <motion.div 
                key="defend"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="max-w-4xl mx-auto space-y-8 py-10"
              >
                <div className="text-center space-y-4">
                  <h2 className="text-4xl font-serif text-natural-text">Let's Chat About Your Work.</h2>
                  <p className="text-natural-muted font-light max-w-xl mx-auto">Tell me a bit more about your thinking. It's just a quick chat to help you reflect on what you've built.</p>
                </div>
                
                <div className="bg-white border border-natural-border rounded-[3rem] shadow-2xl overflow-hidden flex flex-col h-[700px]">
                  {/* Mastery Chat Window */}
                  <div className="flex-1 overflow-y-auto p-10 space-y-8 scrollbar-hide bg-natural-bg/10">
                    {masteryMessages.map((msg, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={cn(
                          "flex gap-4 max-w-[85%]",
                          msg.role === 'user' ? "ml-auto flex-row-reverse" : ""
                        )}
                      >
                        <div className={cn(
                          "w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-sm",
                          msg.role === 'ai' ? "bg-natural-text text-white" : "bg-natural-accent text-white"
                        )}>
                          {msg.role === 'ai' ? <Bot className="w-5 h-5" /> : <User className="w-5 h-5" />}
                        </div>
                        <div className={cn(
                          "p-6 rounded-[2rem] text-sm leading-relaxed shadow-sm",
                          msg.role === 'ai' 
                            ? "bg-white border border-natural-border text-natural-text rounded-tl-none" 
                            : "bg-natural-accent text-white rounded-tr-none"
                        )}>
                          <ReactMarkdown>{msg.content}</ReactMarkdown>
                        </div>
                      </motion.div>
                    ))}
                    {isAiLoading && (
                      <div className="flex gap-4 max-w-[85%]">
                        <div className="w-10 h-10 rounded-2xl bg-natural-text text-white flex items-center justify-center shrink-0">
                          <Bot className="w-5 h-5" />
                        </div>
                        <div className="bg-white border border-natural-border p-6 rounded-[2rem] rounded-tl-none shadow-sm flex gap-1 items-center">
                          <span className="w-1.5 h-1.5 bg-natural-muted rounded-full animate-bounce [animation-delay:-0.3s]" />
                          <span className="w-1.5 h-1.5 bg-natural-muted rounded-full animate-bounce [animation-delay:-0.15s]" />
                          <span className="w-1.5 h-1.5 bg-natural-muted rounded-full animate-bounce" />
                        </div>
                      </div>
                    )}
                    <div ref={scrollRef} />
                  </div>

                  {/* Chat Input */}
                  <div className="p-8 border-t border-natural-border bg-white flex flex-col gap-4">
                    <div className="flex gap-4">
                      <div className="relative flex-1">
                        <textarea
                          value={masteryInput}
                          onChange={(e) => setMasteryInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              handleMasteryChat();
                            }
                          }}
                          placeholder="Address the question or articulate your reasoning..."
                          className="w-full bg-natural-bg/20 border border-natural-border rounded-3xl py-4 px-6 pr-14 text-sm outline-none focus:ring-2 focus:ring-natural-accent/20 transition-all resize-none h-20"
                        />
                        <button
                          onClick={handleMasteryChat}
                          disabled={!masteryInput.trim() || isAiLoading}
                          className="absolute right-4 bottom-4 p-2 bg-natural-accent text-white rounded-2xl shadow-lg hover:scale-105 active:scale-95 transition-all disabled:opacity-30"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    
                    <div className="flex justify-between items-center px-2">
                       <button className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-natural-accent hover:opacity-80 transition-all">
                        <Volume2 className="w-4 h-4" />
                        Enable Voice Mode
                      </button>

                      <div className="flex gap-4 items-center">
                        <span className="text-[10px] text-natural-muted font-bold uppercase tracking-widest">
                          {masteryMessages.filter(m => m.role === 'user').length} / 3 Exchanges Minimum
                        </span>
                        <button
                          onClick={startVerification}
                          disabled={masteryMessages.filter(m => m.role === 'user').length < 2 || isAiLoading}
                          className="bg-natural-text text-white px-8 py-3 rounded-full font-bold shadow-lg hover:scale-105 transition-all text-xs flex items-center gap-2 disabled:opacity-30 disabled:hover:scale-100"
                        >
                          Conclude Defense
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-center">
                  <button 
                    onClick={() => setStep('writing')}
                    className="flex items-center gap-2 text-natural-muted text-sm hover:text-natural-text transition-all"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Back to writing
                  </button>
                </div>
              </motion.div>
            )}

            {/* STEP 5.5: VERIFY */}
            {step === 'verify' && (
              <motion.div 
                key="verify"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="max-w-3xl mx-auto space-y-10 py-10"
              >
                <div className="text-center space-y-4">
                  <h2 className="text-4xl font-serif text-natural-text">Final Review.</h2>
                  <p className="text-natural-muted">Let's do a quick final check-in to wrap things up!</p>
                </div>

                {isAiLoading && verificationQuestions.length === 0 ? (
                  <div className="flex flex-col items-center gap-4 py-20">
                    <RefreshCw className="w-8 h-8 animate-spin text-natural-accent" />
                    <p className="text-sm font-medium text-natural-muted">Generating customized assessment...</p>
                  </div>
                ) : loadError ? (
                  <div className="bg-white border border-natural-border p-12 rounded-[3rem] shadow-xl text-center space-y-6">
                    <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto">
                       <AlertCircle className="w-8 h-8 text-red-500" />
                    </div>
                    <p className="text-natural-text font-medium">{loadError}</p>
                    <div className="flex flex-wrap justify-center gap-4">
                      <button 
                        onClick={() => setStep('defend')}
                        className="px-8 py-3 bg-natural-sidebar text-natural-text rounded-full text-sm font-bold border border-natural-border hover:bg-natural-border/30 transition-all"
                      >
                        Back to dialogue
                      </button>
                      <button 
                        onClick={startVerification}
                        className="px-8 py-3 bg-natural-accent text-white rounded-full text-sm font-bold hover:scale-105 transition-all shadow-lg"
                      >
                        Try again
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-8">
                    {verificationQuestions.length > 0 && currentQuestionIndex < verificationQuestions.length ? (
                      <div className="bg-white border border-natural-border p-10 rounded-[3rem] shadow-xl space-y-8 animate-in fade-in zoom-in-95 duration-500">
                        <div className="flex justify-between items-center mb-4">
                          <span className="text-[10px] font-bold uppercase tracking-[0.4em] text-natural-muted">
                            Final Review {currentQuestionIndex + 1} of {verificationQuestions.length}
                          </span>
                          <div className="flex gap-1">
                            {verificationQuestions.map((_, i) => (
                              <div key={i} className={cn("w-6 h-1 rounded-full bg-natural-sidebar", i <= currentQuestionIndex && "bg-natural-accent transition-colors duration-500")} />
                            ))}
                          </div>
                        </div>
                        
                        <h3 className="text-xl font-serif leading-relaxed text-natural-text">
                          {verificationQuestions[currentQuestionIndex].question}
                        </h3>

                        <div className="grid grid-cols-1 gap-4">
                          {verificationQuestions[currentQuestionIndex].options.map((opt, idx) => {
                            const isCorrect = idx === verificationQuestions[currentQuestionIndex].correctIndex;
                            const isSelected = selectedOption === idx;
                            
                            return (
                              <button
                                key={idx}
                                disabled={isAnswerChecked && isAiLoading}
                                onClick={() => {
                                  if (isAnswerChecked && isCorrect) return; 
                                  setSelectedOption(idx);
                                  setVerificationError(false);
                                  setIsAnswerChecked(false);
                                }}
                                className={cn(
                                  "text-left p-6 rounded-3xl border transition-all duration-300 flex items-start gap-4 group relative",
                                  !isAnswerChecked && isSelected 
                                    ? "border-natural-accent bg-natural-accent/5 ring-1 ring-natural-accent" 
                                    : "border-natural-border hover:border-natural-accent/50 hover:bg-natural-bg/50",
                                  isAnswerChecked && isSelected && !isCorrect && "border-red-300 bg-red-50",
                                  isAnswerChecked && isCorrect && "border-green-300 bg-green-50 shadow-sm"
                                )}
                              >
                                <div className={cn(
                                  "w-6 h-6 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-colors",
                                  !isAnswerChecked && isSelected ? "border-natural-accent text-natural-accent" : "border-natural-border text-transparent",
                                  isAnswerChecked && isCorrect ? "border-green-500 bg-green-500 text-white" : "",
                                  isAnswerChecked && isSelected && !isCorrect ? "border-red-500 bg-red-500 text-white" : ""
                                )}>
                                  {isAnswerChecked && isCorrect && <CheckCircle2 className="w-4 h-4" />}
                                  {isAnswerChecked && isSelected && !isCorrect && <AlertCircle className="w-4 h-4" />}
                                  {!isAnswerChecked && isSelected && <div className="w-2 h-2 rounded-full bg-current" />}
                                </div>
                                <span className={cn(
                                  "text-sm leading-relaxed",
                                  isSelected || (isAnswerChecked && isCorrect) ? "font-medium text-natural-text" : "text-natural-muted"
                                )}>
                                  {opt}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {verificationError && (
                          <div className="bg-red-50/50 border border-red-100 p-8 rounded-[2rem] text-sm animate-in fade-in slide-in-from-top-2 flex gap-4">
                            <div className="w-10 h-10 bg-red-100 rounded-2xl flex items-center justify-center flex-shrink-0">
                               <AlertCircle className="w-5 h-5 text-red-500" />
                            </div>
                            <div className="space-y-1">
                              <h4 className="text-red-800 font-bold">Concept Check</h4>
                              <p className="text-red-900/70 italic leading-relaxed">
                                {verificationQuestions[currentQuestionIndex].explanation}
                              </p>
                            </div>
                          </div>
                        )}

                        <div className="pt-8 border-t border-natural-border/50 flex flex-col gap-6">
                          <div className="flex items-center justify-between gap-4">
                            <button 
                              onClick={handleExplanation}
                              disabled={isAiLoading || isAnswerChecked}
                              className="text-[11px] font-bold uppercase tracking-widest text-natural-accent border border-natural-accent/20 px-8 py-4 rounded-full hover:bg-natural-accent/5 transition-all flex items-center gap-2 disabled:opacity-30"
                            >
                              {isAiLoading && verificationExplanation === '' ? (
                                <RefreshCw className="w-3 h-3 animate-spin" />
                              ) : <Sparkles className="w-3 h-3" />}
                              Help me understand
                            </button>

                            {!isAnswerChecked ? (
                              <button
                                onClick={() => {
                                  if (selectedOption === null) return;
                                  const isCorrect = selectedOption === verificationQuestions[currentQuestionIndex].correctIndex;
                                  setIsAnswerChecked(true);
                                  if (isCorrect) {
                                    setQuizScore(prev => prev + 1);
                                    setVerificationError(false);
                                  } else {
                                    setVerificationError(true);
                                  }
                                }}
                                disabled={selectedOption === null}
                                className="bg-natural-text text-white px-10 py-4 rounded-full font-bold shadow-lg hover:scale-105 active:scale-95 transition-all text-sm disabled:opacity-30"
                              >
                                Check Answer
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  if (currentQuestionIndex + 1 < verificationQuestions.length) {
                                    setCurrentQuestionIndex(prev => prev + 1);
                                    setVerificationExplanation('');
                                    setVerificationError(false);
                                    setSelectedOption(null);
                                    setIsAnswerChecked(false);
                                  } else {
                                    handleExport();
                                  }
                                }}
                                className="bg-natural-accent text-white px-10 py-4 rounded-full font-bold shadow-lg hover:scale-105 active:scale-95 transition-all text-sm flex items-center gap-2"
                              >
                                {currentQuestionIndex + 1 < verificationQuestions.length ? "Next Question" : "Complete Review"}
                                <ArrowRight className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                          
                          {verificationExplanation && (
                            <div className="bg-natural-sidebar/30 p-8 rounded-[2rem] border border-natural-border border-dashed text-sm italic prose prose-sm !text-natural-muted leading-relaxed">
                              <ReactMarkdown>{verificationExplanation}</ReactMarkdown>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-white border border-natural-border p-20 rounded-[3rem] shadow-xl text-center space-y-6">
                        <div className="w-20 h-20 bg-natural-sidebar rounded-3xl flex items-center justify-center mx-auto animate-pulse">
                           <RefreshCw className="w-10 h-10 text-natural-accent animate-spin" />
                        </div>
                        <p className="text-natural-muted font-medium italic">Wrapping up your mastery assessment...</p>
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            )}

              {step === 'export' && (
              <motion.div 
                key="export"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="max-w-3xl mx-auto space-y-12 py-10"
              >
                <div className="text-center space-y-6">
                  <div className="w-24 h-24 bg-natural-accent rounded-full flex items-center justify-center mx-auto border-8 border-white shadow-2xl shadow-natural-accent/10">
                    <ShieldCheck className="w-12 h-12 text-white" />
                  </div>
                  <h2 className="text-6xl font-serif font-light text-natural-text italic leading-tight">Mastery Certified.</h2>
                  <p className="text-natural-muted text-xl font-light">Your conceptual engagement has been validated.</p>
                </div>

                <div className="bg-white border border-natural-border p-12 rounded-[4rem] shadow-[0_32px_64px_-16px_rgba(217,211,200,0.4)] text-left space-y-10 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-10 opacity-[0.03] group-hover:opacity-[0.08] transition-opacity pointer-events-none">
                    <BrainCircuit className="w-64 h-64" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    <div className="space-y-2">
                      <p className="text-[10px] font-bold uppercase tracking-[0.4em] text-natural-muted">Mastery Score</p>
                      <h4 className="text-5xl font-serif text-natural-accent">{Math.round((quizScore / verificationQuestions.length) * 100)}%</h4>
                    </div>
                    <div className="space-y-2">
                        <p className="text-[10px] font-bold uppercase tracking-[0.4em] text-natural-muted">Dialogue Depth</p>
                        <h4 className="text-5xl font-serif text-natural-text">{masteryMessages.length}+</h4>
                    </div>
                    <div className="space-y-2">
                        <p className="text-[10px] font-bold uppercase tracking-[0.4em] text-natural-muted">Draft Structure</p>
                        <h4 className="text-5xl font-serif text-natural-text">{blueprintSections.length}</h4>
                    </div>
                  </div>

                  <div className="pt-10 border-t border-natural-sidebar space-y-6">
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "px-4 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest",
                        quizScore >= (verificationQuestions.length * 0.8) ? "bg-natural-accent text-white" : "bg-natural-sidebar text-natural-muted"
                      )}>
                        {quizScore >= (verificationQuestions.length * 0.8) ? "Distinction Achieved" : "Successful Completion"}
                      </div>
                    </div>
                    <p className="text-natural-muted leading-relaxed italic">
                      "The student has demonstrated a high level of critical engagement, transitioning from mere completion to deep conceptual mastery of the drafted content."
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-6 pt-10">
                  <button 
                    onClick={downloadSubmission}
                    className="w-full sm:w-auto flex items-center justify-center gap-4 bg-natural-text text-white px-12 py-6 rounded-full font-bold hover:bg-natural-text transition-all shadow-2xl shadow-natural-text/30"
                  >
                    <Download className="w-6 h-6" />
                    Download Certification Package
                  </button>
                  <button 
                    onClick={() => window.location.reload()}
                    className="w-full sm:w-auto flex items-center justify-center gap-4 bg-white border border-natural-border text-natural-muted px-12 py-6 rounded-full font-bold hover:bg-natural-sidebar transition-all"
                  >
                    Start New Session
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <footer className="px-10 py-6 border-t border-natural-border bg-natural-sidebar/10 flex items-center justify-between shrink-0">
          <div className="flex gap-4 text-[9px] font-bold uppercase tracking-widest text-natural-muted">
             <span>Status: Mastery Achieved</span>
             <span className="opacity-30">|</span>
             <span>Inquiry Mode: Socratic</span>
          </div>
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-natural-muted/40">
            SocraticStudy • Thinking-First Pedagogical Interface
          </p>
        </footer>
      </div>
    </div>
  );
}
