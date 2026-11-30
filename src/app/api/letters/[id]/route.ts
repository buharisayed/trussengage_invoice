import { NextResponse } from "next/server";
import {
  deleteLetterById,
  getLetterById,
  updateLetterStatus,
  upsertLetter,
} from "@/lib/storage";
import {
  isValidId,
  isValidLetterStatus,
  validateLetterInput,
} from "@/lib/validation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!isValidId(id)) {
      return NextResponse.json({ error: "Invalid letter ID" }, { status: 400 });
    }
    const letter = await getLetterById(id);
    if (!letter) {
      return NextResponse.json({ error: "Letter not found" }, { status: 404 });
    }
    return NextResponse.json({ letter });
  } catch (error) {
    console.error("Failed to get letter:", error);
    return NextResponse.json({ error: "Failed to get letter" }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!isValidId(id)) {
      return NextResponse.json({ error: "Invalid letter ID" }, { status: 400 });
    }
    const body = (await request.json()) as { letter?: unknown };
    const validated = validateLetterInput(body?.letter, id);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    const saved = await upsertLetter(validated.data, false);
    return NextResponse.json({ letter: saved });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
    }
    console.error("Failed to update letter:", error);
    return NextResponse.json({ error: "Failed to update letter" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!isValidId(id)) {
      return NextResponse.json({ error: "Invalid letter ID" }, { status: 400 });
    }
    const body = (await request.json()) as { status?: unknown };
    if (!isValidLetterStatus(body?.status)) {
      return NextResponse.json({ error: "Invalid letter status" }, { status: 400 });
    }
    const updated = await updateLetterStatus(id, body.status);
    if (!updated) {
      return NextResponse.json({ error: "Letter not found" }, { status: 404 });
    }
    return NextResponse.json({ letter: updated });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
    }
    console.error("Failed to patch letter status:", error);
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
      return NextResponse.json({ error: "Invalid letter ID" }, { status: 400 });
    }
    const deleted = await deleteLetterById(id);
    if (!deleted) {
      return NextResponse.json({ error: "Letter not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Failed to delete letter:", error);
    return NextResponse.json({ error: "Failed to delete letter" }, { status: 500 });
  }
}
