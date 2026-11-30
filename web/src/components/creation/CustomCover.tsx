"use client";
import { useEffect, useRef, useState } from "react";

export function CustomCover({ value, change, disabled, onError }: { value?: Blob; change: (value?: Blob) => void; disabled: boolean; onError: (message: string) => void }) {
  const preview = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const node = preview.current;
    if (!value || !node) return;
    const url = URL.createObjectURL(value);
    node.style.backgroundImage = `url(${url})`;
    return () => {
      node.style.backgroundImage = "";
      URL.revokeObjectURL(url);
    };
  }, [value]);
  async function choose(file: File) {
    setLoading(true);
    try {
      if (!file.type.startsWith("image/") || file.size > 10485760) throw new Error("Choisissez une image de 10 Mo maximum.");
      const image = await createImageBitmap(file);
      try {
        const scale = Math.min(1, 960 / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(16, Math.round(image.width * scale));
        canvas.height = Math.max(16, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Couverture indisponible.");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
        if (!blob || blob.size > 4194304) throw new Error("Choisissez une image plus légère.");
        change(blob);
      } finally { image.close(); }
    } catch (error) {
      onError(error instanceof Error ? error.message : "Impossible d’ouvrir la couverture.");
    } finally { setLoading(false); }
  }
  return <div className="creation-frame-tools">
    <label>Image de couverture personnalisée<input type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled || loading} onChange={(event) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) void choose(file);
    }} /></label>
    {loading && <small role="status">Préparation de la couverture…</small>}
    {value && <button type="button" disabled={disabled} onClick={() => change(undefined)}>Utiliser une image de la vidéo</button>}
    {value && <div ref={preview} role="img" aria-label="Aperçu de la couverture" className="custom-cover-preview" />}
  </div>;
}
