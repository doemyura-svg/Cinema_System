"use client";

import Cropper, { type Area, type Point } from "react-easy-crop";
import { useEffect, useState } from "react";

type ProfileImageCropperProps = {
  file: File;
  onCancel: () => void;
  onSave: (file: File) => Promise<void>;
};

async function createCroppedImage(imageSrc: string, area: Area) {
  const image = new Image();
  image.src = imageSrc;
  await image.decode();

  const size = Math.min(512, Math.round(area.width), Math.round(area.height));
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to prepare the cropped image");

  context.drawImage(
    image,
    area.x,
    area.y,
    area.width,
    area.height,
    0,
    0,
    size,
    size,
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error("Unable to create the cropped image"));
    }, "image/jpeg", 0.9);
  });

  return new File([blob], "profile-photo.jpg", { type: "image/jpeg" });
}

export default function ProfileImageCropper({
  file,
  onCancel,
  onSave,
}: ProfileImageCropperProps) {
  const [imageSrc, setImageSrc] = useState("");
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedArea, setCroppedArea] = useState<Area | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setImageSrc(reader.result);
      else setError("Unable to read the selected image");
    };
    reader.onerror = () => setError("Unable to read the selected image");
    reader.readAsDataURL(file);
    return () => reader.abort();
  }, [file]);

  async function saveCrop() {
    if (!croppedArea) return;
    setSaving(true);
    setError("");
    try {
      const croppedFile = await createCroppedImage(imageSrc, croppedArea);
      await onSave(croppedFile);
      onCancel();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save profile photo");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="profile-crop-overlay">
      <section className="profile-crop-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-crop-title">
        <h2 id="profile-crop-title">Crop profile photo</h2>
        <p>Drag the image to position it, then adjust the zoom.</p>
        <div className="profile-crop-viewport">
          {imageSrc && (
            <Cropper
              image={imageSrc}
              crop={crop}
              zoom={zoom}
              aspect={1}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={(_, area) => setCroppedArea(area)}
            />
          )}
        </div>
        <label className="profile-crop-zoom">
          <span>Zoom</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            aria-label="Zoom profile photo"
            onChange={(event) => setZoom(Number(event.target.value))}
          />
        </label>
        {error && <p className="profile-crop-error" role="alert">{error}</p>}
        <div className="profile-crop-actions">
          <button type="button" className="profile-crop-cancel" disabled={saving} onClick={onCancel}>Cancel</button>
          <button type="button" className="profile-crop-save" disabled={saving || !croppedArea} onClick={() => void saveCrop()}>
            {saving ? "Saving..." : "Crop and save"}
          </button>
        </div>
      </section>
    </div>
  );
}
