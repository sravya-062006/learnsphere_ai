import { GoogleGenerativeAI } from "@google/generative-ai";

/**
 * Interface for a quiz question
 */
export interface QuizQuestion {
  question: string;
  options?: string[]; // Only for MCQ
  correctAnswer: string; // "True"/"False" or option text or short text
  explanation: string;
}

/**
 * Simple keyword search scoring
 */
export function searchLocalChunks(
  chunks: { content: string; pageNumber: number }[],
  query: string,
  limit = 3
) {
  const queryTerms = query.toLowerCase().split(/\W+/).filter(Boolean);
  if (queryTerms.length === 0) return chunks.slice(0, limit);

  const scored = chunks.map((chunk) => {
    const text = chunk.content.toLowerCase();
    let score = 0;
    queryTerms.forEach((term) => {
      const regex = new RegExp(term, "g");
      const matches = (text.match(regex) || []).length;
      if (matches > 0) {
        score += matches * (1 + 1 / Math.sqrt(term.length));
      }
    });
    return { chunk, score };
  });

  return scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.chunk)
    .slice(0, limit);
}

/**
 * Generate a summary of the text
 */
export async function generateSummary(
  text: string,
  apiKey?: string
): Promise<{ summary: string; chapters: { title: string; content: string }[] }> {
  const finalApiKey = apiKey || process.env.GEMINI_API_KEY;

  if (!finalApiKey) {
    // Return Local Mock Summary
    const sentences = text.split(/[.!?]/).map(s => s.trim()).filter(s => s.length > 15);
    const keyPoints = sentences.slice(0, 5);
    const summary = "LearnSphere Local Summary (Offline Mode):\n\n" + 
      keyPoints.map(p => `• ${p}.`).join("\n") + 
      "\n\n*Configure a Gemini API Key in Settings to get deep AI-powered summarization and insights.*";

    const chapters = [
      { title: "Key Concepts", content: sentences.slice(0, 3).join(". ") + "." },
      { title: "Topic Overview", content: sentences.slice(3, 6).join(". ") + "." || "Overview content not available." },
      { title: "Concluding Details", content: sentences.slice(6, 9).join(". ") + "." || "Summary of conclusions." }
    ];

    return { summary, chapters };
  }

  try {
    const genAI = new GoogleGenerativeAI(finalApiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const prompt = `
      You are an elite educational assistant. Analyze the study material below and generate:
      1. A comprehensive document-level summary.
      2. A chapter-wise or key-topic-wise summary breakdown (approx 3 chapters/sections).
      
      Respond STRICTLY with a JSON object containing the fields:
      - "summary": string (a comprehensive markdown-formatted summary)
      - "chapters": array of objects, where each object has "title" (string) and "content" (string)

      Do not wrap your response in markdown code blocks. Respond with pure JSON.
      
      Study Material:
      ${text.slice(0, 40000)} // Safe token length limit for standard Flash
    `;

    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json" }
    });

    const data = JSON.parse(result.response.text());
    return {
      summary: data.summary || "Summary generation failed.",
      chapters: data.chapters || [],
    };
  } catch (error) {
    console.error("Gemini summary error, falling back to mock:", error);
    return generateSummary(text, ""); // fallback
  }
}

/**
 * Generate a quiz from document text
 */
export async function generateQuiz(
  text: string,
  type: "MCQ" | "TRUE_FALSE" | "SHORT_ANSWER",
  numQuestions: number,
  apiKey?: string
): Promise<QuizQuestion[]> {
  const finalApiKey = apiKey || process.env.GEMINI_API_KEY;

  if (!finalApiKey) {
    // Generate Mock Quiz
    const sentences = text.split(/[.!?]/).map(s => s.trim()).filter(s => s.length > 20);
    const questions: QuizQuestion[] = [];
    const count = Math.min(numQuestions, sentences.length, 5);

    for (let i = 0; i < count; i++) {
      const sentence = sentences[i];
      // Create a simple question
      const words = sentence.split(" ");
      const keyword = words.find(w => w.length > 5) || "concept";
      const cleanKeyword = keyword.replace(/[,.:;()]/g, "");

      if (type === "MCQ") {
        questions.push({
          question: `Regarding the document content, what is the significance of the passage: "${sentence.replace(cleanKeyword, "_____")}"?`,
          options: [
            cleanKeyword,
            "An unrelated theoretical framework",
            "A legacy methodology no longer in use",
            "A placeholder variable"
          ].sort(() => Math.random() - 0.5),
          correctAnswer: cleanKeyword,
          explanation: `The document explicitly states: "${sentence}".`
        });
      } else if (type === "TRUE_FALSE") {
        const isTrue = Math.random() > 0.5;
        questions.push({
          question: isTrue 
            ? `According to the text, the following is correct: "${sentence}".` 
            : `According to the text, the following is false: "${sentence.replace(cleanKeyword, "the opposite of " + cleanKeyword)}".`,
          correctAnswer: isTrue ? "True" : "False",
          explanation: `The source material notes: "${sentence}".`
        });
      } else {
        questions.push({
          question: `Complete the key conceptual phrase from the text: "${sentence.replace(cleanKeyword, "_____")}". What is the missing word?`,
          correctAnswer: cleanKeyword.toLowerCase(),
          explanation: `The missing word is "${cleanKeyword}" based on: "${sentence}".`
        });
      }
    }

    if (questions.length === 0) {
      questions.push({
        question: "Sample Question: What is the main goal of LearnSphere?",
        options: ["Personalized AI Education", "Web Hosting", "Social Media", "Video Editing"],
        correctAnswer: "Personalized AI Education",
        explanation: "LearnSphere leverages AI to personalize education and generate learning materials."
      });
    }

    return questions;
  }

  try {
    const genAI = new GoogleGenerativeAI(finalApiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const prompt = `
      You are an expert assessment generator. Create a quiz of type "${type}" with ${numQuestions} questions based on the text below.
      
      Respond with a JSON array of questions, where each object matches this TypeScript interface:
      interface QuizQuestion {
        question: string;
        options?: string[]; // ONLY include this if type is "MCQ". Must contain exactly 4 unique choices.
        correctAnswer: string; // If MCQ, must exactly match one of the choices. If TRUE_FALSE, must be "True" or "False". If SHORT_ANSWER, should be a very short, specific word or phrase (1-3 words).
        explanation: string; // Educational explanation of why the answer is correct based on the text.
      }

      Do not wrap your response in markdown code blocks. Respond with pure JSON.

      Study Material:
      ${text.slice(0, 40000)}
    `;

    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json" }
    });

    return JSON.parse(result.response.text()) as QuizQuestion[];
  } catch (error) {
    console.error("Gemini quiz generation failed, falling back to mock:", error);
    return generateQuiz(text, type, numQuestions, ""); // fallback
  }
}

/**
 * Handle conversational chat with document context (RAG)
 */
export async function chatWithDocument(
  question: string,
  contextChunks: { content: string; pageNumber: number }[],
  chatHistory: { role: "user" | "model"; content: string }[],
  apiKey?: string
): Promise<{ text: string; citations: number[] }> {
  const finalApiKey = apiKey || process.env.GEMINI_API_KEY;
  const citationPages = contextChunks.map(c => c.pageNumber);

  const contextText = contextChunks
    .map(c => `[Page ${c.pageNumber}]: ${c.content}`)
    .join("\n\n");

  if (!finalApiKey) {
    // Local keyword-based RAG explanation
    const bestChunk = contextChunks[0];
    const reply = `[Local RAG Mode - Offline]
    
Based on your uploaded document context on **Page ${bestChunk?.pageNumber || "unknown"}**:

> "${bestChunk?.content.slice(0, 300) || "No relevant context found."}..."

To answer your question: "${question}", the document references this topic directly. (Set your Gemini API Key in Settings to get full conversational reasoning and explanations).`;

    return {
      text: reply,
      citations: bestChunk ? [bestChunk.pageNumber] : [],
    };
  }

  try {
    const genAI = new GoogleGenerativeAI(finalApiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    // Format chat history
    const formattedHistory = chatHistory.map(h => ({
      role: h.role === "user" ? "user" : "model",
      parts: [{ text: h.content }]
    }));

    // System prompt instructing LLM to strictly cite context
    const systemPrompt = `
      You are an expert AI Study Assistant for LearnSphere. You help students learn from their uploaded documents.
      You are provided with relevant excerpts from the student's document below, labeled with page numbers.
      
      Strict Guidelines:
      - Answer the user's question using ONLY the provided document excerpts.
      - Keep answers educational, clear, and structured (use lists, bold text, markdown as appropriate).
      - Do not make up facts. If the information is not in the document, state that it is not covered.
      - You MUST include citations inside your response. Whenever you reference facts from a page, write [Page X] (e.g. "[Page 2]" or "according to [Page 5]").
      - Respond in markdown format.
      
      Document Context Excerpts:
      ${contextText}
    `;

    const chat = model.startChat({
      history: [
        {
          role: "user",
          parts: [{ text: systemPrompt }]
        },
        {
          role: "model",
          parts: [{ text: "Understood. I will act as a strict Study Assistant and cite information using [Page X] format based on the excerpts." }]
        },
        ...formattedHistory
      ]
    });

    const result = await chat.sendMessage(question);
    const responseText = result.response.text();

    // Extract citation page numbers mentioned in the LLM response
    const citedPages: number[] = [];
    const pageMatches = responseText.match(/\[Page\s+(\d+)\]/gi);
    if (pageMatches) {
      pageMatches.forEach(match => {
        const num = parseInt(match.match(/\d+/)![0]);
        if (!isNaN(num) && !citedPages.includes(num)) {
          citedPages.push(num);
        }
      });
    }

    // Default to the actual matched pages, or the context pages if none found but context was referenced
    const finalCitations = citedPages.length > 0 ? citedPages : citationPages.slice(0, 1);

    return {
      text: responseText,
      citations: finalCitations,
    };
  } catch (error) {
    console.error("Gemini RAG chat failed:", error);
    // fallback
    return chatWithDocument(question, contextChunks, chatHistory, "");
  }
}

/**
 * Generate revision recommendations
 */
export async function generateRecommendations(
  quizPerformanceSummary: string,
  apiKey?: string
): Promise<{ topic: string; reason: string }[]> {
  const finalApiKey = apiKey || process.env.GEMINI_API_KEY;

  if (!finalApiKey) {
    return [
      {
        topic: "Topic Focus: Key Core Concepts",
        reason: "Review based on latest quiz attempts showing room for improvement."
      },
      {
        topic: "Document Revision",
        reason: "Take another look at the document's introductory pages to strengthen foundations."
      }
    ];
  }

  try {
    const genAI = new GoogleGenerativeAI(finalApiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const prompt = `
      Analyze the student's recent quiz performance and session history summary.
      Generate 2-3 tailored topics they should revise to improve their understanding.
      
      Respond STRICTLY with a JSON array where each object has:
      - "topic": string (name of topic or section)
      - "reason": string (short encouraging reason explaining why they should revise this)

      Do not wrap response in markdown code blocks. Respond with pure JSON.

      Student performance data:
      ${quizPerformanceSummary}
    `;

    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json" }
    });

    return JSON.parse(result.response.text());
  } catch (error) {
    console.error("Gemini recommendation error, falling back:", error);
    return generateRecommendations(quizPerformanceSummary, "");
  }
}
