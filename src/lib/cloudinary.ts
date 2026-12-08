import { v2 as cloudinary } from "cloudinary";

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export function signCloudinaryUpload(folder: string) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary environment variables are not configured.");
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder },
    apiSecret
  );

  return {
    cloudName,
    apiKey,
    timestamp,
    folder,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
  };
}

export function optimizeMediaUrl(url: string, width = 800): string {
  if (!url) return "/images/portfolio-peacock.jpg";
  if (url.startsWith("/")) return url;

  try {
    const parsed = new URL(url);
    if (parsed.hostname === "res.cloudinary.com" && parsed.pathname.includes("/image/upload/")) {
      const marker = "/image/upload/";
      const idx = parsed.pathname.indexOf(marker);
      const before = parsed.pathname.slice(0, idx + marker.length);
      const after = parsed.pathname.slice(idx + marker.length);
      if (!after.startsWith("f_auto")) {
        parsed.pathname = `${before}f_auto,q_auto,c_limit,w_${width}/${after}`;
      }
      return parsed.toString();
    }
    return url;
  } catch {
    return "/images/portfolio-peacock.jpg";
  }
}
