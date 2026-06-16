import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateQuiz } from "@/lib/gemini";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { documentId, type, numQuestions = 5 } = await request.json();

    if (!documentId) {
      return NextResponse.json({ error: "Document ID is required" }, { status: 400 });
    }

    if (!type || !["MCQ", "TRUE_FALSE", "SHORT_ANSWER"].includes(type)) {
      return NextResponse.json({ error: "Invalid quiz type" }, { status: 400 });
    }

    const customApiKey = request.headers.get("x-gemini-key") || undefined;

    // Load document and its chunks
    const document = await prisma.document.findFirst({
      where: {
        id: documentId,
        userId: session.userId,
      },
      include: {
        chunks: {
          orderBy: { pageNumber: "asc" },
        },
      },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    // Merge chunk contents (limit to first 30k chars for safety and performance)
    const textContent = document.chunks
      .map((c) => c.content)
      .join("\n")
      .slice(0, 30000);

    const questions = await generateQuiz(
      textContent,
      type as any,
      numQuestions,
      customApiKey
    );

    // Create the Quiz record
    const quiz = await prisma.quiz.create({
      data: {
        documentId,
        title: `${type} Assessment - ${document.name}`,
        type,
        questions: JSON.stringify(questions),
      },
    });

    // Record study session duration (quiz generation takes studying effort! 5 mins)
    await prisma.studySession.create({
      data: {
        userId: session.userId,
        documentId,
        durationMinutes: 5,
      },
    });

    return NextResponse.json({
      quiz: {
        id: quiz.id,
        title: quiz.title,
        type: quiz.type,
        questions,
        createdAt: quiz.createdAt,
      },
    });
  } catch (error: any) {
    console.error("Quiz generation route error:", error);
    return NextResponse.json(
      { error: "Internal server error generating quiz" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const quizzes = await prisma.quiz.findMany({
      where: {
        document: { userId: session.userId },
      },
      orderBy: { createdAt: "desc" },
      include: {
        document: {
          select: {
            name: true,
          },
        },
      },
    });

    const formattedQuizzes = quizzes.map((q) => ({
      id: q.id,
      title: q.title,
      type: q.type,
      documentName: q.document.name,
      questions: JSON.parse(q.questions),
      createdAt: q.createdAt,
    }));

    return NextResponse.json({ quizzes: formattedQuizzes });
  } catch (error) {
    console.error("Quiz retrieval route error:", error);
    return NextResponse.json(
      { error: "Internal server error retrieving quizzes" },
      { status: 500 }
    );
  }
}
