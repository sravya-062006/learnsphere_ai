import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { searchLocalChunks, chatWithDocument } from "@/lib/gemini";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { question, documentId, history = [] } = await request.json();

    if (!question) {
      return NextResponse.json({ error: "Question is required" }, { status: 400 });
    }

    const customApiKey = request.headers.get("x-gemini-key") || undefined;

    // Fetch chunks
    let dbChunks;
    if (documentId && documentId !== "all") {
      // Fetch chunks from a single document
      dbChunks = await prisma.documentChunk.findMany({
        where: {
          documentId,
          document: { userId: session.userId },
        },
        select: {
          content: true,
          pageNumber: true,
        },
      });
    } else {
      // Fetch chunks from all documents of the user
      dbChunks = await prisma.documentChunk.findMany({
        where: {
          document: { userId: session.userId },
        },
        select: {
          content: true,
          pageNumber: true,
        },
      });
    }

    if (dbChunks.length === 0) {
      return NextResponse.json(
        {
          text: "No study materials have been uploaded yet. Please upload a PDF to begin chatting!",
          citations: [],
        },
        { status: 200 }
      );
    }

    // Perform local retrieval to find most relevant context chunks
    const relevantChunks = searchLocalChunks(dbChunks, question, 4);

    // Call Gemini chat utility
    const aiResponse = await chatWithDocument(
      question,
      relevantChunks.length > 0 ? relevantChunks : dbChunks.slice(0, 2),
      history,
      customApiKey
    );

    // Log study session duration (e.g. 2 minutes per chat interaction)
    await prisma.studySession.create({
      data: {
        userId: session.userId,
        documentId: documentId !== "all" ? documentId : null,
        durationMinutes: 2,
      },
    });

    return NextResponse.json(aiResponse);
  } catch (error: any) {
    console.error("Chat API error:", error);
    return NextResponse.json(
      { error: "Internal server error during study chat" },
      { status: 500 }
    );
  }
}
