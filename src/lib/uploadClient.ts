export async function uploadStudioPhoto(
  file: File,
  target: "submissions" | "portfolio" | "materials"
): Promise<{ secureUrl: string; publicId: string }> {
  const signRes = await fetch("/api/cloudinary/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ target }),
  });

  if (!signRes.ok) {
    throw new Error("Direct photo upload is currently unavailable");
  }

  const signed = (await signRes.json()) as {
    apiKey: string;
    timestamp: number;
    folder: string;
    signature: string;
    uploadUrl: string;
  };

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", signed.apiKey);
  formData.append("timestamp", String(signed.timestamp));
  formData.append("signature", signed.signature);
  formData.append("folder", signed.folder);

  const uploadRes = await fetch(signed.uploadUrl, {
    method: "POST",
    body: formData,
  });

  if (!uploadRes.ok) {
    throw new Error("Could not upload photo. Please try a smaller JPG or PNG file");
  }

  const uploaded = (await uploadRes.json()) as {
    secure_url: string;
    public_id: string;
  };

  return {
    secureUrl: uploaded.secure_url,
    publicId: uploaded.public_id,
  };
}
