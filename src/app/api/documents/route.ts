import { NextResponse } from "next/server";
import { listDocuments, upsertDocument } from "@/lib/storage";
import { validateDocumentInput } from "@/lib/validation";

export async function GET() {
  try {
    const documents = await listDocuments();
    return NextResponse.json({ documents });
  } catch (error) {
    console.error("Failed to list documents:", error);
    return NextResponse.json({ error: "Failed to list documents" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      document?: unknown;
      incrementCounter?: boolean;
    };
    const validated = validateDocumentInput(body?.document);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    const saved = await upsertDocument(validated.data, Boolean(body.incrementCounter));
    return NextResponse.json({ document: saved }, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
    }
    console.error("Failed to save document:", error);
    return NextResponse.json({ error: "Failed to save document" }, { status: 500 });
  }
}
