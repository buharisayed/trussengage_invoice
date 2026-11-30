import { NextResponse } from "next/server";
import {
  deleteClientById,
  getSettingsAndClients,
  updateSettings,
  upsertClient,
} from "@/lib/storage";
import { isValidId, validateClientInput, validateSettingsInput } from "@/lib/validation";

export async function GET() {
  try {
    const data = await getSettingsAndClients();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Failed to load settings:", error);
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as { settings?: unknown };
    const validated = validateSettingsInput(body?.settings);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    const saved = await updateSettings(validated.data);
    return NextResponse.json({ settings: saved });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
    }
    console.error("Failed to update settings:", error);
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { client?: unknown };
    const validated = validateClientInput(body?.client);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    const clients = await upsertClient(validated.data);
    return NextResponse.json({ clients, client: validated.data }, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
    }
    console.error("Failed to save client:", error);
    return NextResponse.json({ error: "Failed to save client" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    if (!isValidId(clientId)) {
      return NextResponse.json({ error: "Valid clientId is required" }, { status: 400 });
    }
    const clients = await deleteClientById(clientId);
    return NextResponse.json({ clients });
  } catch (error) {
    console.error("Failed to delete client:", error);
    return NextResponse.json({ error: "Failed to delete client" }, { status: 500 });
  }
}
