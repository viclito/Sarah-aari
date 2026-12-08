import { NextResponse } from "next/server";
import { getSessionUser, hasAdminPermission } from "@/lib/auth";
import { isCloudinaryConfigured, signCloudinaryUpload } from "@/lib/cloudinary";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      { error: "Photo upload service is not configured" },
      { status: 503 }
    );
  }

  let requestedTarget = "submissions";
  try {
    const body = (await request.json()) as { target?: string };
    if (body?.target) requestedTarget = body.target;
  } catch {
    // default target
  }

  let folder = `sarah-ann-aari/submissions/${user.id}`;
  if (requestedTarget === "portfolio" && hasAdminPermission(user, "portfolio")) {
    folder = "sarah-ann-aari/portfolio";
  } else if (requestedTarget === "materials" && hasAdminPermission(user, "orders")) {
    folder = "sarah-ann-aari/materials";
  }

  const signed = signCloudinaryUpload(folder);
  return NextResponse.json(signed);
}
