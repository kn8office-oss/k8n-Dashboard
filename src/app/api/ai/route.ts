import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const body = await req.json();
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) {
    return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
  }

  // Gather strictly tenant- and user-scoped context from the DB
  const [myTasks, projects, upcomingMeetings] = await Promise.all([
    prisma.task.findMany({
      where: {
        companyId: user.companyId,
        deletedAt: null,
        assignees: { some: { userId: user.id } },
      },
      select: { title: true, status: true, priority: true, dueDate: true },
      take: 15,
    }),
    prisma.project.findMany({
      where: { companyId: user.companyId, deletedAt: null },
      select: { name: true, status: true, progress: true },
      take: 10,
    }),
    prisma.meeting.findMany({
      where: { companyId: user.companyId, status: { in: ["SCHEDULED", "LIVE"] } },
      select: { title: true, startTime: true },
      take: 5,
    }),
  ]);

  const workspaceContext = {
    user: { name: user.fullName, role: user.role, company: user.company.name },
    myTasks,
    projects,
    upcomingMeetings,
  };

  const geminiKey = process.env.GEMINI_API_KEY;
  const openAiKey = process.env.OPENAI_API_KEY;

  if (geminiKey) {
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `You are OfficeFlow AI Assistant. Answer concisely using ONLY this authorized workspace data for ${user.fullName} (${user.role}):\n${JSON.stringify(
                      workspaceContext
                    )}\n\nUser Question: ${prompt}`,
                  },
                ],
              },
            ],
          }),
        }
      );
      const data = await resp.json();
      const reply =
        data?.candidates?.[0]?.content?.parts?.[0]?.text ||
        "No response generated from Gemini.";
      return NextResponse.json({ reply, provider: "gemini" });
    } catch (err) {
      console.error("Gemini error:", err);
    }
  }

  if (openAiKey) {
    try {
      const resp = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content: `You are OfficeFlow AI Assistant. Use ONLY this authorized workspace context: ${JSON.stringify(
                workspaceContext
              )}`,
            },
            { role: "user", content: prompt },
          ],
        }),
      });
      const data = await resp.json();
      const reply =
        data?.choices?.[0]?.message?.content || "No response from OpenAI.";
      return NextResponse.json({ reply, provider: "openai" });
    } catch (err) {
      console.error("OpenAI error:", err);
    }
  }

  // Honest, permission-scoped structured summary when no external AI key is configured
  const pending = myTasks.filter((t) => t.status !== "COMPLETED");
  const reply = [
    `**OfficeFlow Assistant** _(External AI API key not configured — add \`GEMINI_API_KEY\` or \`OPENAI_API_KEY\` in \`.env\` for generative responses)_`,
    ``,
    `Here is your authorized workspace snapshot for **${user.company.name}**:`,
    `- **Your Pending Tasks (${pending.length})**: ${
      pending.length > 0
        ? pending.map((t) => `${t.title} [${t.priority}]`).join(", ")
        : "All caught up!"
    }`,
    `- **Active Projects (${projects.length})**: ${projects
      .map((p) => `${p.name} (${p.progress}%)`)
      .join(", ")}`,
    `- **Upcoming Meetings (${upcomingMeetings.length})**: ${
      upcomingMeetings.length > 0
        ? upcomingMeetings.map((m) => m.title).join(", ")
        : "None scheduled"
    }`,
  ].join("\n");

  return NextResponse.json({ reply, provider: "workspace-summary", aiConfigured: false });
}

