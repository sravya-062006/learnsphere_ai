import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateRecommendations } from "@/lib/gemini";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { quizId, answers, score, totalQuestions } = await request.json();

    if (!quizId || answers === undefined || score === undefined || !totalQuestions) {
      return NextResponse.json(
        { error: "quizId, answers, score, and totalQuestions are required" },
        { status: 400 }
      );
    }

    const customApiKey = request.headers.get("x-gemini-key") || undefined;

    // Retrieve quiz details to know the document name
    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        document: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!quiz) {
      return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
    }

    // Save the attempt
    const attempt = await prisma.quizAttempt.create({
      data: {
        quizId,
        userId: session.userId,
        score: String(score),
        totalQuestions,
        answers: JSON.stringify(answers),
      },
    });

    // Score parsing (extract correct count, e.g. "3/5" or "3")
    let correctCount = 0;
    if (typeof score === "string" && score.includes("/")) {
      correctCount = parseInt(score.split("/")[0]);
    } else {
      correctCount = parseInt(score);
    }

    const percent = (correctCount / totalQuestions) * 100;

    // If score is less than 80%, trigger a personalized study recommendation!
    if (percent < 80) {
      const summaryText = `Quiz: "${quiz.title}" for Document: "${quiz.document.name}". Score: ${score} (${percent.toFixed(0)}%). Student struggled with some questions.`;
      
      const recs = await generateRecommendations(summaryText, customApiKey);

      if (recs && recs.length > 0) {
        // Create the recommendations in Prisma
        await prisma.recommendation.createMany({
          data: recs.map(r => ({
            userId: session.userId,
            topic: r.topic,
            reason: `${r.reason} (Triggered by score on quiz "${quiz.title}")`,
          }))
        });
      } else {
        // Create default fallback recommendation
        await prisma.recommendation.create({
          data: {
            userId: session.userId,
            topic: `Revise: ${quiz.document.name}`,
            reason: `Your score on "${quiz.title}" was ${score}. Review the document's key sections and chapters to build confidence.`,
          }
        });
      }
    }

    // Record study session duration (quiz taking takes effort! 10 mins)
    await prisma.studySession.create({
      data: {
        userId: session.userId,
        documentId: quiz.document.id,
        durationMinutes: 10,
      },
    });

    return NextResponse.json({
      attempt: {
        id: attempt.id,
        score: attempt.score,
        totalQuestions: attempt.totalQuestions,
        createdAt: attempt.createdAt,
      },
      triggeredRecommendation: percent < 80,
    });
  } catch (error: any) {
    console.error("Quiz attempt route error:", error);
    return NextResponse.json(
      { error: "Internal server error saving quiz attempt" },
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

    const attempts = await prisma.quizAttempt.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: "desc" },
      include: {
        quiz: {
          select: {
            title: true,
            type: true,
            document: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    const formattedAttempts = attempts.map((att) => ({
      id: att.id,
      quizTitle: att.quiz.title,
      quizType: att.quiz.type,
      documentName: att.quiz.document.name,
      score: att.score,
      totalQuestions: att.totalQuestions,
      createdAt: att.createdAt,
    }));

    return NextResponse.json({ attempts: formattedAttempts });
  } catch (error) {
    console.error("Quiz attempts fetch error:", error);
    return NextResponse.json(
      { error: "Internal server error fetching attempts" },
      { status: 500 }
    );
  }
}
