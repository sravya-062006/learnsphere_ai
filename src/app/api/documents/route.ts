import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parsePDF } from "@/lib/pdf";
import { generateSummary } from "@/lib/gemini";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    if (!file.name.endsWith(".pdf")) {
      return NextResponse.json(
        { error: "Only PDF files are supported" },
        { status: 400 }
      );
    }

    // Get user Gemini Key from request headers if present
    const customApiKey = request.headers.get("x-gemini-key") || undefined;

    const buffer = await file.arrayBuffer();
    const { text: fullText, chunks: parsedChunks } = await parsePDF(buffer);

    if (!fullText.trim()) {
      return NextResponse.json(
        { error: "Could not extract text from PDF" },
        { status: 420 }
      );
    }

    // Generate summaries
    const { summary, chapters } = await generateSummary(fullText, customApiKey);

    // Save document to Prisma database
    const document = await prisma.document.create({
      data: {
        name: file.name,
        fileSize: file.size,
        summary,
        chapters: JSON.stringify(chapters),
        userId: session.userId,
        chunks: {
          create: parsedChunks.map((chunk) => ({
            content: chunk.content,
            pageNumber: chunk.pageNumber,
          })),
        },
      },
      include: {
        chunks: {
          select: {
            id: true,
            pageNumber: true,
          },
        },
      },
    });

    // Create a default study session track
    await prisma.studySession.create({
      data: {
        userId: session.userId,
        documentId: document.id,
        durationMinutes: 5, // initial upload setup credit
      },
    });

    return NextResponse.json(
      {
        message: "Document uploaded and parsed successfully",
        document: {
          id: document.id,
          name: document.name,
          fileSize: document.fileSize,
          summary: document.summary,
          chapters,
          chunksCount: document.chunks.length,
          createdAt: document.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Document upload API error:", error);
    return NextResponse.json(
      { error: "Internal server error during PDF upload" },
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

    const documents = await prisma.document.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        fileSize: true,
        summary: true,
        chapters: true,
        createdAt: true,
      },
    });

    const formattedDocuments = documents.map((doc) => ({
      id: doc.id,
      name: doc.name,
      fileSize: doc.fileSize,
      summary: doc.summary,
      chapters: doc.chapters ? JSON.parse(doc.chapters) : [],
      createdAt: doc.createdAt,
    }));

    return NextResponse.json({ documents: formattedDocuments });
  } catch (error) {
    console.error("Document retrieval API error:", error);
    return NextResponse.json(
      { error: "Internal server error retrieving documents" },
      { status: 500 }
    );
  }
}
