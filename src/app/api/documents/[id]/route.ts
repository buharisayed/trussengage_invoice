import { NextResponse } from "next/server";
import {
  deleteDocumentById,
  getDocumentById,
  updateDocumentStatus,
  upsertDocument,
} from "@/lib/storage";
import { isValidId, isValidStatus, validateDocumentInput } from "@/lib/validation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!isValidId(id)) {
      return NextResponse.json({ error: "Invalid document ID" }, { status: 400 });
    }
    const document = await getDocumentById(id);
    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }
    return NextResponse.json({ document });
  } catch (error) {
    console.error("Failed to get document:", error);
    return NextResponse.json({ error: "Failed to get document" }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!isValidId(id)) {
      return NextResponse.json({ error: "Invalid document ID" }, { status: 400 });
    }
    const body = (await request.json()) as { document?: unknown };
    const validated = validateDocumentInput(body?.document, id);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    const saved = await upsertDocument(validated.data, false);
    return NextResponse.json({ document: saved });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
    }
    console.error("Failed to update document:", error);
    return NextResponse.json({ error: "Failed to update document" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!isValidId(id)) {
      return NextResponse.json({ error: "Invalid document ID" }, { status: 400 });
    }
    const body = (await request.json()) as { status?: unknown };
    if (!isValidStatus(body?.status)) {
      return NextResponse.json({ error: "Invalid document status" }, { status: 400 });
    }
    const updated = await updateDocumentStatus(id, body.status);
    if (!updated) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }
    return NextResponse.json({ document: updated });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
    }
    console.error("Failed to patch document status:", error);
    return NextResponse.json({ error: "Failed to update status" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!isValidId(id)) {
      return NextResponse.json({ error: "Invalid document ID" }, { status: 400 });
    }
    const deleted = await deleteDocumentById(id);
    if (!deleted) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Failed to delete document:", error);
    return NextResponse.json({ error: "Failed to delete document" }, { status: 500 });
  }
}
