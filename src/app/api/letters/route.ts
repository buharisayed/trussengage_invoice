import { NextResponse } from "next/server";
import { listLetters, upsertLetter } from "@/lib/storage";
import { validateLetterInput } from "@/lib/validation";

export async function GET() {
  try {
    const letters = await listLetters();
    return NextResponse.json({ letters });
  } catch (error) {
    console.error("Failed to list letters:", error);
    return NextResponse.json({ error: "Failed to list letters" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      letter?: unknown;
      incrementCounter?: boolean;
    };
    const validated = validateLetterInput(body?.letter);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    const saved = await upsertLetter(validated.data, Boolean(body.incrementCounter));
    return NextResponse.json({ letter: saved }, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
    }
    console.error("Failed to save letter:", error);
    return NextResponse.json({ error: "Failed to save letter" }, { status: 500 });
  }
}
