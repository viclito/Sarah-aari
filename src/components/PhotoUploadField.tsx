"use client";

import { useId, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { uploadStudioPhoto } from "@/lib/uploadClient";

interface PhotoUploadFieldProps {
  label?: string;
  target: "submissions" | "portfolio" | "materials";
  imageUrl: string;
  onChangeUrl: (url: string, publicId?: string) => void;
  required?: boolean;
}

export function PhotoUploadField({
  label = "Photo",
  target,
  imageUrl,
  onChangeUrl,
  required = true,
}: PhotoUploadFieldProps) {
  const inputId = useId();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const res = await uploadStudioPhoto(file, target);
      onChangeUrl(res.secureUrl, res.publicId);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Could not upload photo. Paste a link below."
      );
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  const hasPreview = imageUrl.startsWith("https://") || imageUrl.startsWith("/images/");

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-ink-primary">{label}</label>

      <label
        htmlFor={inputId}
        className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand-primary/30 bg-brand-wash-soft p-4 text-center transition hover:border-brand-primary hover:bg-brand-wash"
      >
        <input
          id={inputId}
          type="file"
          accept="image/*"
          onChange={(e) => void handleFileChange(e)}
          disabled={uploading}
          className="sr-only"
        />

        {hasPreview ? (
          <img
            src={imageUrl}
            alt="Selected preview"
            className="h-32 w-full rounded-lg object-cover"
          />
        ) : null}

        <div className="flex items-center gap-2 text-xs font-bold text-brand-text">
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Uploading photo...</span>
            </>
          ) : (
            <>
              <ImagePlus className="h-4 w-4" />
              <span>{hasPreview ? "Change Photo from Device" : "Choose Photo from Device"}</span>
            </>
          )}
        </div>
        <p className="text-[11px] text-ink-muted">Tap to browse JPG, PNG, or WebP from phone or computer</p>
      </label>

      {uploadError && (
        <p className="rounded-lg bg-red-50 px-3 py-1.5 text-[11px] font-semibold text-red-700">
          {uploadError}
        </p>
      )}

      <input
        required={required}
        value={imageUrl}
        onChange={(e) => onChangeUrl(e.target.value)}
        placeholder="Or paste photo web address (https://...)"
        className="h-9 w-full rounded-xl border border-ink-primary/15 bg-white px-3 text-xs text-ink-primary outline-none focus:border-brand-primary"
      />
    </div>
  );
}
