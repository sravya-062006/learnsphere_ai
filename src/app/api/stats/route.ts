import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.userId;

    // 1. Get total documents
    const documentCount = await prisma.document.count({
      where: { userId },
    });

    // 2. Get total study time (duration in minutes)
    const sessions = await prisma.studySession.findMany({
      where: { userId },
      select: { durationMinutes: true, createdAt: true },
    });
    const totalStudyMinutes = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);

    // 3. Get quiz performance statistics
    const attempts = await prisma.quizAttempt.findMany({
      where: { userId },
      select: { score: true, totalQuestions: true },
    });

    let quizzesCompleted = attempts.length;
    let averageScorePercent = 0;

    if (quizzesCompleted > 0) {
      let totalPercent = 0;
      attempts.forEach((a) => {
        let scoreNum = 0;
        if (a.score.includes("/")) {
          scoreNum = parseInt(a.score.split("/")[0]);
        } else {
          scoreNum = parseInt(a.score);
        }
        totalPercent += (scoreNum / a.totalQuestions) * 100;
      });
      averageScorePercent = Math.round(totalPercent / quizzesCompleted);
    }

    // 4. Get active recommendations
    const recommendations = await prisma.recommendation.findMany({
      where: { userId, isCompleted: false },
      orderBy: { createdAt: "desc" },
      take: 4,
    });

    // 5. Get recent uploads
    const recentDocuments = await prisma.document.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: {
        id: true,
        name: true,
        fileSize: true,
        createdAt: true,
      },
    });

    // 6. Group study sessions by day for charts (last 7 days)
    const last7DaysData = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return {
        dateStr: d.toLocaleDateString("en-US", { weekday: "short" }),
        dateKey: d.toISOString().split("T")[0],
        minutes: 0,
      };
    }).reverse();

    sessions.forEach((s) => {
      const sessionDateKey = s.createdAt.toISOString().split("T")[0];
      const match = last7DaysData.find((day) => day.dateKey === sessionDateKey);
      if (match) {
        match.minutes += s.durationMinutes;
      }
    });

    return NextResponse.json({
      documentCount,
      totalStudyMinutes,
      quizzesCompleted,
      averageScorePercent,
      recommendations,
      recentDocuments,
      dailyChartData: last7DaysData.map(d => ({ day: d.dateStr, minutes: d.minutes })),
    });
  } catch (error: any) {
    console.error("Dashboard stats API error:", error);
    return NextResponse.json(
      { error: "Internal server error fetching stats" },
      { status: 500 }
    );
  }
}

// Support updating recommendations (marking completed)
export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { recommendationId, isCompleted = true } = await request.json();

    if (!recommendationId) {
      return NextResponse.json({ error: "Recommendation ID is required" }, { status: 400 });
    }

    const updated = await prisma.recommendation.update({
      where: {
        id: recommendationId,
        userId: session.userId,
      },
      data: { isCompleted },
    });

    return NextResponse.json({ recommendation: updated });
  } catch (error) {
    console.error("Update recommendation error:", error);
    return NextResponse.json(
      { error: "Internal server error updating recommendation" },
      { status: 500 }
    );
  }
}
