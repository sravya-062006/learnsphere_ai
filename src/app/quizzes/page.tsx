"use client";

import React, { useState, useEffect, Suspense } from "react";
import NavigationShell from "@/components/NavigationShell";
import { useApp } from "@/context/AppContext";
import { useSearchParams } from "next/navigation";
import {
  Award,
  BookOpen,
  HelpCircle,
  Loader2,
  CheckCircle,
  XCircle,
  ArrowRight,
  RotateCcw,
  BookOpenCheck,
} from "lucide-react";

interface Document {
  id: string;
  name: string;
  createdAt: string;
}

interface QuizQuestion {
  question: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
}

interface Quiz {
  id: string;
  title: string;
  type: string;
  questions: QuizQuestion[];
}

export default function QuizzesPage() {
  return (
    <Suspense fallback={
      <NavigationShell>
        <div className="flex-1 flex justify-center items-center py-20">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
            <p className="text-sm font-semibold text-zinc-550">Loading quiz environment...</p>
          </div>
        </div>
      </NavigationShell>
    }>
      <QuizzesContent />
    </Suspense>
  );
}

function QuizzesContent() {
  const { apiKey } = useApp();
  const searchParams = useSearchParams();
  const docParam = searchParams.get("doc");

  // Base Data States
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);

  // Configuration States
  const [selectedDocId, setSelectedDocId] = useState("");
  const [quizType, setQuizType] = useState<"MCQ" | "TRUE_FALSE" | "SHORT_ANSWER">("MCQ");
  const [numQuestions, setNumQuestions] = useState(5);
  const [generating, setGenerating] = useState(false);

  // Active Quiz States
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState("");
  const [shortAnswerInput, setShortAnswerInput] = useState("");
  const [answerSubmitted, setAnswerSubmitted] = useState(false);
  const [isAnswerCorrect, setIsAnswerCorrect] = useState(false);
  
  // Quiz Record Logs
  const [quizLogs, setQuizLogs] = useState<{
    question: string;
    studentAnswer: string;
    correctAnswer: string;
    isCorrect: boolean;
    explanation: string;
  }[]>([]);

  // End Score States
  const [quizFinished, setQuizFinished] = useState(false);
  const [savingAttempt, setSavingAttempt] = useState(false);
  const [finalScoreText, setFinalScoreText] = useState("");

  // Load documents
  useEffect(() => {
    const loadDocs = async () => {
      try {
        const res = await fetch("/api/documents");
        if (res.ok) {
          const data = await res.json();
          setDocuments(data.documents);
          if (data.documents.length > 0) {
            // Pick default doc (param first, then index 0)
            const matched = data.documents.find((d: any) => d.id === docParam);
            setSelectedDocId(matched ? matched.id : data.documents[0].id);
          }
        }
      } catch (err) {
        console.error("Error loading documents for quizzes:", err);
      } finally {
        setLoadingDocs(false);
      }
    };
    loadDocs();
  }, [docParam]);

  // Handle Quiz Generation
  const handleGenerateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDocId || generating) return;

    setGenerating(true);
    try {
      const res = await fetch("/api/quizzes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey ? { "x-gemini-key": apiKey } : {}),
        },
        body: JSON.stringify({
          documentId: selectedDocId,
          type: quizType,
          numQuestions,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Quiz generation failed");
      }

      setActiveQuiz(data.quiz);
      // Reset quiz session states
      setCurrentQuestionIndex(0);
      setSelectedAnswer("");
      setShortAnswerInput("");
      setAnswerSubmitted(false);
      setQuizLogs([]);
      setQuizFinished(false);
    } catch (err) {
      console.error("Quiz creation error:", err);
      alert("Failed to generate quiz. Make sure the document contains readable text content.");
    } finally {
      setGenerating(false);
    }
  };

  // Submit Active Question Answer
  const handleSubmitAnswer = () => {
    if (!activeQuiz || answerSubmitted) return;

    const question = activeQuiz.questions[currentQuestionIndex];
    let studentAns = quizType === "SHORT_ANSWER" ? shortAnswerInput.trim() : selectedAnswer;
    
    if (!studentAns) {
      alert("Please select or type an answer to submit!");
      return;
    }

    let correct = false;
    if (quizType === "SHORT_ANSWER") {
      correct = studentAns.toLowerCase() === question.correctAnswer.toLowerCase();
    } else {
      correct = studentAns === question.correctAnswer;
    }

    setIsAnswerCorrect(correct);
    setAnswerSubmitted(true);

    // Record Log details
    setQuizLogs((prev) => [
      ...prev,
      {
        question: question.question,
        studentAnswer: studentAns,
        correctAnswer: question.correctAnswer,
        isCorrect: correct,
        explanation: question.explanation,
      },
    ]);
  };

  // Next Question or Finish Quiz
  const handleNextQuestion = async () => {
    if (!activeQuiz) return;

    if (currentQuestionIndex < activeQuiz.questions.length - 1) {
      // Go to next
      setCurrentQuestionIndex((prev) => prev + 1);
      setSelectedAnswer("");
      setShortAnswerInput("");
      setAnswerSubmitted(false);
    } else {
      // Finish and submit quiz attempt
      setQuizFinished(true);
      await saveQuizAttempt();
    }
  };

  // Save Quiz Attempt to database
  const saveQuizAttempt = async () => {
    if (!activeQuiz) return;
    setSavingAttempt(true);

    const correctCount = quizLogs.filter((l) => l.isCorrect).length;
    const totalCount = activeQuiz.questions.length;
    const scoreStr = `${correctCount}/${totalCount}`;
    setFinalScoreText(scoreStr);

    try {
      await fetch("/api/quizzes/attempt", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey ? { "x-gemini-key": apiKey } : {}),
        },
        body: JSON.stringify({
          quizId: activeQuiz.id,
          answers: quizLogs,
          score: scoreStr,
          totalQuestions: totalCount,
        }),
      });
    } catch (err) {
      console.error("Error saving quiz attempt:", err);
    } finally {
      setSavingAttempt(false);
    }
  };

  // Restart / Reset Creator
  const handleResetCreator = () => {
    setActiveQuiz(null);
    setQuizFinished(false);
    setQuizLogs([]);
  };

  // Calculations for current progress bar
  const activeQuestionsCount = activeQuiz?.questions.length || 0;
  const progressPercent = activeQuiz
    ? ((currentQuestionIndex + (answerSubmitted ? 1 : 0)) / activeQuestionsCount) * 100
    : 0;

  return (
    <NavigationShell>
      <div className="space-y-8 animate-fade-in max-w-3xl mx-auto w-full">
        {/* Header */}
        <div className="border-b border-zinc-900 pb-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-black bg-gradient-to-r from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
              Quiz Generator
            </h1>
            <p className="text-sm text-zinc-500 font-medium mt-1">
              Generate custom assessments to test retention and receive revision plans.
            </p>
          </div>
          {activeQuiz && (
            <button
              onClick={handleResetCreator}
              className="px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-xs font-bold text-zinc-400 hover:text-zinc-200 transition-all flex items-center gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Quiz
            </button>
          )}
        </div>

        {/* Phase 1: Quiz Creator Configuration */}
        {!activeQuiz && (
          <div className="glass-panel p-6 md:p-8 rounded-3xl border border-zinc-800/80">
            <h3 className="font-extrabold text-base text-zinc-200 mb-6 flex items-center gap-2">
              <Award className="h-5 w-5 text-indigo-400" />
              Scaffold Custom Quiz
            </h3>

            {loadingDocs ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
              </div>
            ) : documents.length === 0 ? (
              <div className="text-center py-10 rounded-2xl bg-zinc-900/10 border border-zinc-900 border-dashed text-sm font-semibold text-zinc-500">
                Please upload a study PDF inside the Dashboard to generate quizzes.
              </div>
            ) : (
              <form onSubmit={handleGenerateQuiz} className="space-y-6">
                {/* Select Document */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider pl-1">
                    Select Study Material
                  </label>
                  <select
                    value={selectedDocId}
                    onChange={(e) => setSelectedDocId(e.target.value)}
                    className="w-full px-4 py-3.5 rounded-2xl bg-zinc-900/60 border border-zinc-800 text-zinc-200 font-semibold focus:outline-none focus:border-indigo-500/80 text-xs"
                  >
                    {documents.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Select Quiz Type */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider pl-1">
                    Quiz Assessment Type
                  </label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {[
                      { id: "MCQ", label: "Multiple Choice (MCQ)", desc: "4 options with 1 answer" },
                      { id: "TRUE_FALSE", label: "True / False", desc: "Select correct correctness" },
                      { id: "SHORT_ANSWER", label: "Short Answer", desc: "Type fill-in keyword responses" },
                    ].map((type) => (
                      <button
                        key={type.id}
                        type="button"
                        onClick={() => setQuizType(type.id as any)}
                        className={`text-left px-4 py-3.5 rounded-2xl border transition-all ${
                          quizType === type.id
                            ? "bg-indigo-600/10 text-indigo-400 border-indigo-500/30"
                            : "bg-zinc-900/20 text-zinc-500 border-zinc-900 hover:border-zinc-800"
                        }`}
                      >
                        <p className="text-xs font-bold">{type.label}</p>
                        <p className="text-[10px] text-zinc-500 font-medium mt-0.5">{type.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Select Questions Number */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider pl-1">
                    Number of Questions
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {[3, 5, 8].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setNumQuestions(num)}
                        className={`py-3.5 rounded-2xl border transition-all text-xs font-bold text-center ${
                          numQuestions === num
                            ? "bg-indigo-600/10 text-indigo-400 border-indigo-500/30"
                            : "bg-zinc-900/20 text-zinc-500 border-zinc-900 hover:border-zinc-800"
                        }`}
                      >
                        {num} Questions
                      </button>
                    ))}
                  </div>
                </div>

                {/* Submit button */}
                <button
                  type="submit"
                  disabled={generating}
                  className="w-full flex items-center justify-center gap-2 py-4 mt-8 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/50 text-white font-extrabold text-sm transition-all shadow-lg shadow-indigo-600/20 active:scale-98"
                >
                  {generating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Analyzing Material & Crafting Quiz...
                    </>
                  ) : (
                    <>
                      Generate Custom Quiz
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        )}

        {/* Phase 2: Active Quiz Session */}
        {activeQuiz && !quizFinished && (
          <div className="space-y-6">
            {/* Progress and indicators */}
            <div className="glass-panel px-6 py-4.5 rounded-3xl border border-zinc-800/80 flex flex-col gap-2">
              <div className="flex justify-between items-center text-xs font-bold text-zinc-500">
                <span>{activeQuiz.title}</span>
                <span className="text-indigo-400">
                  Question {currentQuestionIndex + 1} of {activeQuestionsCount}
                </span>
              </div>
              {/* Progress bar container */}
              <div className="w-full bg-zinc-900 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-indigo-600 h-full transition-all duration-300 rounded-full"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Question card panel */}
            <div className="glass-panel p-6 md:p-8 rounded-3xl border border-zinc-800/80 space-y-6 relative">
              {/* Question text */}
              <div className="space-y-2">
                <span className="text-[10px] font-extrabold text-indigo-400 uppercase tracking-wider">
                  Question excerpt
                </span>
                <h3 className="text-lg font-extrabold text-zinc-100 leading-snug">
                  {activeQuiz.questions[currentQuestionIndex].question}
                </h3>
              </div>

              {/* Answers Input options based on type */}
              <div className="space-y-3 pt-2">
                {quizType === "MCQ" && activeQuiz.questions[currentQuestionIndex].options && (
                  <div className="grid grid-cols-1 gap-3 font-semibold text-xs text-left">
                    {activeQuiz.questions[currentQuestionIndex].options!.map((opt, oIdx) => {
                      const isSelected = selectedAnswer === opt;
                      const isCorrect = opt === activeQuiz.questions[currentQuestionIndex].correctAnswer;
                      
                      let btnClass = "bg-zinc-900/30 text-zinc-400 border-zinc-900 hover:border-zinc-800";
                      if (isSelected && !answerSubmitted) {
                        btnClass = "bg-indigo-600/10 text-indigo-400 border-indigo-500/50";
                      } else if (answerSubmitted) {
                        if (isCorrect) {
                          btnClass = "bg-teal-500/10 text-teal-400 border-teal-500/40 shadow-inner";
                        } else if (isSelected) {
                          btnClass = "bg-red-500/10 text-red-400 border-red-500/40 shadow-inner";
                        }
                      }

                      return (
                        <button
                          key={oIdx}
                          onClick={() => !answerSubmitted && setSelectedAnswer(opt)}
                          disabled={answerSubmitted}
                          className={`w-full p-4 rounded-2xl border transition-all text-left flex justify-between items-center ${btnClass}`}
                        >
                          <span>{opt}</span>
                          {answerSubmitted && isCorrect && <CheckCircle className="h-4.5 w-4.5 text-teal-400 shrink-0" />}
                          {answerSubmitted && isSelected && !isCorrect && <XCircle className="h-4.5 w-4.5 text-red-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                {quizType === "TRUE_FALSE" && (
                  <div className="grid grid-cols-2 gap-4 font-extrabold text-xs">
                    {["True", "False"].map((opt) => {
                      const isSelected = selectedAnswer === opt;
                      const isCorrect = opt === activeQuiz.questions[currentQuestionIndex].correctAnswer;
                      
                      let btnClass = "bg-zinc-900/30 text-zinc-400 border-zinc-900 hover:border-zinc-800";
                      if (isSelected && !answerSubmitted) {
                        btnClass = "bg-indigo-600/10 text-indigo-400 border-indigo-500/50";
                      } else if (answerSubmitted) {
                        if (isCorrect) {
                          btnClass = "bg-teal-500/10 text-teal-400 border-teal-500/40";
                        } else if (isSelected) {
                          btnClass = "bg-red-500/10 text-red-400 border-red-500/40";
                        }
                      }

                      return (
                        <button
                          key={opt}
                          onClick={() => !answerSubmitted && setSelectedAnswer(opt)}
                          disabled={answerSubmitted}
                          className={`py-4 rounded-2xl border transition-all text-center ${btnClass}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}

                {quizType === "SHORT_ANSWER" && (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={shortAnswerInput}
                      onChange={(e) => setShortAnswerInput(e.target.value)}
                      placeholder="Type your answer here..."
                      className="w-full px-4 py-3.5 rounded-2xl bg-zinc-900/60 border border-zinc-800 text-zinc-100 placeholder-zinc-650 focus:outline-none focus:border-indigo-500/80 font-semibold text-xs"
                      disabled={answerSubmitted}
                    />
                    
                    {answerSubmitted && (
                      <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-900 text-xs font-semibold space-y-1">
                        <p className="text-zinc-500">Correct Answer:</p>
                        <p className="text-teal-400 font-extrabold text-sm">
                          {activeQuiz.questions[currentQuestionIndex].correctAnswer}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Submit / Next Button */}
              <div className="pt-4 border-t border-zinc-900 flex justify-end gap-3 shrink-0">
                {!answerSubmitted ? (
                  <button
                    onClick={handleSubmitAnswer}
                    className="px-6 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs transition-all shadow-md active:scale-98"
                  >
                    Submit Answer
                  </button>
                ) : (
                  <button
                    onClick={handleNextQuestion}
                    className="px-6 py-3.5 rounded-2xl bg-zinc-950 hover:bg-zinc-900 border border-zinc-850 text-white font-extrabold text-xs transition-all flex items-center gap-1.5 active:scale-98"
                  >
                    {currentQuestionIndex < activeQuestionsCount - 1 ? (
                      <>
                        Next Question
                        <ArrowRight className="h-4 w-4 text-indigo-400" />
                      </>
                    ) : (
                      <>
                        View Results
                        <BookOpenCheck className="h-4 w-4 text-purple-400" />
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Explanations sub-panel */}
              {answerSubmitted && (
                <div className="mt-6 p-4.5 rounded-2xl bg-indigo-600/5 border border-indigo-500/10 text-xs font-medium leading-relaxed animate-fade-in space-y-1">
                  <div className="flex items-center gap-2 font-bold mb-1">
                    {isAnswerCorrect ? (
                      <span className="text-teal-400 flex items-center gap-1">
                        <CheckCircle className="h-4 w-4" /> Correct Answer!
                      </span>
                    ) : (
                      <span className="text-red-400 flex items-center gap-1">
                        <XCircle className="h-4 w-4" /> Incorrect
                      </span>
                    )}
                  </div>
                  <p className="text-zinc-450">
                    {activeQuiz.questions[currentQuestionIndex].explanation}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Phase 3: Scoreboard Screen */}
        {quizFinished && activeQuiz && (
          <div className="space-y-8 animate-fade-in">
            {/* Completion Header details */}
            <div className="glass-panel p-6 md:p-8 rounded-3xl border border-zinc-800/80 text-center flex flex-col items-center justify-center space-y-4">
              <div className="relative w-24 h-24 flex items-center justify-center">
                {/* Circular glowing ring mockup */}
                <div className="absolute inset-0 rounded-full border-4 border-indigo-600/10" />
                <div className="absolute inset-0 rounded-full border-4 border-t-indigo-500 border-r-indigo-500 animate-spin-slow" />
                <span className="text-3xl font-black text-white">{finalScoreText}</span>
              </div>

              <div>
                <h3 className="text-xl font-extrabold text-zinc-100">Assessment Complete</h3>
                <p className="text-xs text-zinc-500 font-medium leading-relaxed max-w-sm mt-1 mx-auto">
                  Your results have been recorded in the database. Revision suggestions have been updated in your dashboard.
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={handleResetCreator}
                  className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-xs text-white transition-all shadow-md active:scale-98"
                >
                  Take Another Quiz
                </button>
              </div>
            </div>

            {/* Review Cards list */}
            <div className="space-y-4">
              <h3 className="font-extrabold text-base text-zinc-200 pl-1 flex items-center gap-2">
                <BookOpenCheck className="h-5 w-5 text-indigo-400" />
                Review Quiz Answers
              </h3>

              <div className="space-y-4 font-medium text-xs leading-normal">
                {quizLogs.map((log, idx) => (
                  <div
                    key={idx}
                    className="glass-panel p-5 rounded-2xl border border-zinc-800/80 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <h4 className="font-bold text-zinc-200">
                        {idx + 1}. {log.question}
                      </h4>
                      <span className="shrink-0 mt-0.5">
                        {log.isCorrect ? (
                          <span className="text-teal-400 flex items-center gap-1 font-bold">
                            <CheckCircle className="h-4 w-4" /> Correct
                          </span>
                        ) : (
                          <span className="text-red-400 flex items-center gap-1 font-bold">
                            <XCircle className="h-4 w-4" /> Incorrect
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-zinc-950/40 p-3.5 rounded-xl border border-zinc-900">
                      <div>
                        <p className="text-zinc-500 font-bold uppercase tracking-wider text-[10px]">
                          Your Answer
                        </p>
                        <p className={`mt-0.5 font-bold ${log.isCorrect ? "text-teal-400" : "text-red-400"}`}>
                          {log.studentAnswer}
                        </p>
                      </div>
                      <div>
                        <p className="text-zinc-500 font-bold uppercase tracking-wider text-[10px]">
                          Correct Answer
                        </p>
                        <p className="text-zinc-350 mt-0.5 font-bold">{log.correctAnswer}</p>
                      </div>
                    </div>

                    <div className="p-3 bg-indigo-500/2/80 rounded-xl border border-indigo-500/5 text-zinc-450 leading-relaxed font-semibold">
                      {log.explanation}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </NavigationShell>
  );
}
