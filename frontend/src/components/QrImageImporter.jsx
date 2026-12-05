import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import "./QrImageImporter.css";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 2000;

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Impossible de lire cette image."));
    image.src = url;
  });
}

export default function QrImageImporter({ onCodeRead }) {
  const [previewUrl, setPreviewUrl] = useState("");
  const [decodedValue, setDecodedValue] = useState("");
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);
  const inputRef = useRef(null);
  const previewRef = useRef("");

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    []
  );

  const selectImage = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = "";
    setPreviewUrl("");
    setDecodedValue("");
    setError("");

    if (!file.type.startsWith("image/")) {
      setError("Sélectionnez un fichier image.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError("L’image ne doit pas dépasser 10 Mo.");
      return;
    }

    const url = URL.createObjectURL(file);
    previewRef.current = url;
    setPreviewUrl(url);
    setProcessing(true);

    try {
      const image = await loadImage(url);
      const scale = Math.min(
        1,
        MAX_IMAGE_DIMENSION / Math.max(image.naturalWidth, image.naturalHeight)
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("La lecture de l’image n’est pas disponible.");

      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const { data, width, height } = context.getImageData(
        0,
        0,
        canvas.width,
        canvas.height
      );
      const result = jsQR(data, width, height, {
        inversionAttempts: "attemptBoth",
      });

      if (!result) {
        setError("Aucun QR code lisible n’a été trouvé dans cette image.");
        return;
      }

      setDecodedValue(result.data);
      onCodeRead(result.data);
    } catch (readError) {
      setError(readError.message || "Impossible de lire cette image.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="qr-image-importer">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={selectImage}
        hidden
      />
      <button
        type="button"
        className="qr-image-importer__button"
        onClick={() => inputRef.current?.click()}
        disabled={processing}
      >
        {processing ? "Lecture de l’image…" : "Importer une image"}
      </button>
      <p className="qr-image-importer__hint">
        PNG, JPEG ou WebP · l’image reste sur votre appareil
      </p>
      {previewUrl && (
        <img className="qr-image-importer__preview" src={previewUrl} alt="Aperçu de l’image importée" />
      )}
      {decodedValue && (
        <p className="qr-image-importer__result" role="status">
          QR code lu : <code>{decodedValue.slice(0, 160)}</code>
          {decodedValue.length > 160 ? "…" : ""}
        </p>
      )}
      {error && (
        <p className="qr-image-importer__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
