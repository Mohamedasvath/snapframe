
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowLeft,
  Home,
  Download,
  Camera,
  CheckCircle2,
} from "lucide-react";

const FRAME_SRC = "/frames/meelaban.png";

// Frame opening measurements
const OPENING = {
  left: 0.212,
  top: 0.256,
  right: 0.189,
  bottom: 0.221,
  radius: 0.05,
};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();

    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error(`Unable to load image: ${src}`));

    img.src = src;
  });
}

// Create ONE final image for Preview, Download and Share
async function createFinalPhoto(photo) {
  const [photoImage, frameImage] = await Promise.all([
    loadImage(photo),
    loadImage(FRAME_SRC),
  ]);

  const width = frameImage.naturalWidth;
  const height = frameImage.naturalHeight;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Canvas is not supported");
  }

  // White background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);

  const x = width * OPENING.left;
  const y = height * OPENING.top;
  const w = width * (1 - OPENING.left - OPENING.right);
  const h = height * (1 - OPENING.top - OPENING.bottom);

  const radiusX = width * OPENING.radius;
  const radiusY = height * OPENING.radius;

  // Correct rounded-top opening path
  ctx.save();
  ctx.beginPath();

  ctx.moveTo(x + radiusX, y);
  ctx.lineTo(x + w - radiusX, y);

  ctx.bezierCurveTo(
    x + w - radiusX * 0.45,
    y,
    x + w,
    y + radiusY * 0.45,
    x + w,
    y + radiusY
  );

  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + radiusY);

  ctx.bezierCurveTo(
    x,
    y + radiusY * 0.45,
    x + radiusX * 0.45,
    y,
    x + radiusX,
    y
  );

  ctx.closePath();
  ctx.clip();

  // Draw only camera area inside the opening
  ctx.drawImage(photoImage, 0, 0, width, height);

  ctx.restore();

  // Draw frame on top of camera image
  ctx.drawImage(frameImage, 0, 0, width, height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Unable to export final photo"));
      },
      "image/png"
    );
  });
}

export default function PhotoPreview() {
  const location = useLocation();
  const navigate = useNavigate();

  const [photo] = useState(
    () =>
      location.state?.photo ||
      sessionStorage.getItem("capturedPhoto") ||
      ""
  );

  const [finalPhotoUrl, setFinalPhotoUrl] = useState("");
  const [savedToast, setSavedToast] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [photoError, setPhotoError] = useState("");

  // Generate the final image once.
  useEffect(() => {
    if (!photo) {
      navigate("/camera", { replace: true });
      return;
    }

    let objectUrl;

    createFinalPhoto(photo)
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        setFinalPhotoUrl(objectUrl);
      })
      .catch((error) => {
        console.error("Photo composition failed:", error);
        setPhotoError(
          "Unable to prepare your photo. Please try again."
        );
      });

    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photo, navigate]);

  if (!photo) return null;

  async function getFinalBlob() {
    if (finalPhotoUrl) {
      const response = await fetch(finalPhotoUrl);
      return response.blob();
    }

    return createFinalPhoto(photo);
  }

  async function triggerDownload() {
    const blob = await getFinalBlob();
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = `MeeLaban-Moment-${Date.now()}.png`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  async function handleDownload() {
    if (processing) return;

    try {
      setProcessing(true);

      await triggerDownload();

      setSavedToast(true);

      setTimeout(() => {
        navigate("/thank-you", { replace: true });
      }, 1100);
    } catch (error) {
      console.error("Download failed:", error);
      alert("Photo download failed. Please try again.");
      setProcessing(false);
    }
  }

  async function handleSocialShare(platform) {
    if (processing) return;

    try {
      setProcessing(true);

      const blob = await getFinalBlob();

      const file = new File(
        [blob],
        "MeeLaban-Photo.png",
        { type: "image/png" }
      );

      if (
        navigator.canShare &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            files: [file],
            title: "Mee Laban Photo Booth",
            text: "Capture the Moment, Keep the Memory! #MeeLaban",
          });

          navigate("/thank-you", { replace: true });
          return;
        } catch (shareError) {
          if (shareError.name === "AbortError") {
            setProcessing(false);
            return;
          }

          throw shareError;
        }
      }

      // Fallback: download the same final image
      await triggerDownload();

      setSavedToast(true);

      if (platform === "whatsapp") {
        window.open(
          `https://wa.me/?text=${encodeURIComponent(
            "Check out my Mee Laban Photo Booth memory! #MeeLaban"
          )}`,
          "_blank"
        );
      }

      setTimeout(() => {
        navigate("/thank-you", { replace: true });
      }, 1000);
    } catch (error) {
      console.error("Share failed:", error);
      alert("Unable to share photo. Please try again.");
      setProcessing(false);
    }
  }

  return (
    <main className="relative min-h-[100svh] w-full flex justify-center bg-[radial-gradient(circle_at_50%_25%,#FFFFFF_0%,#FFFDF7_60%,#EEF5FF_100%)] text-[#0B192C] overflow-hidden">

      {/* SAVED TOAST */}
      <AnimatePresence>
        {savedToast && (
          <motion.div
            initial={{ y: -40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -40, opacity: 0 }}
            className="fixed top-5 z-50 flex items-center gap-2 rounded-full bg-[#0056D6] px-5 py-2.5 text-xs font-display font-bold text-white shadow-xl"
          >
            <CheckCircle2 size={16} className="text-[#FFC700]" />
            <span>Photo Saved! Redirecting...</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative flex w-full max-w-[460px] flex-col justify-between px-5 pt-5 pb-24">

        {/* TOP NAVIGATION */}
        <header className="relative z-20 flex items-center justify-between">
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => navigate("/camera")}
            aria-label="Back to Camera"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/80 text-[#0056D6] shadow-sm hover:bg-blue-50 transition cursor-pointer"
          >
            <ArrowLeft size={22} strokeWidth={2.5} />
          </motion.button>

          <span className="font-display font-bold text-xs uppercase tracking-widest text-[#0056D6]/70">
            Mee Laban Booth
          </span>

          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => navigate("/")}
            aria-label="Go Home"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/80 text-[#0056D6] shadow-sm hover:bg-blue-50 transition cursor-pointer"
          >
            <Home size={21} strokeWidth={2.3} />
          </motion.button>
        </header>

        {/* PHOTO PREVIEW */}
        <section className="relative z-20 mx-auto mt-3 w-full max-w-[300px]">

          {/* YELLOW SPARKLES */}
          <motion.svg
            animate={{ scale: [1, 1.15, 1], rotate: [-4, 4, -4] }}
            transition={{ duration: 2.8, repeat: Infinity }}
            className="absolute -left-7 -top-4 w-9 h-9"
            viewBox="0 0 40 40"
            fill="none"
          >
            <path
              d="M32 10L16 6M30 20L10 22M32 30L16 36"
              stroke="#FFC700"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </motion.svg>

          {/* BLUE HEART */}
          <motion.svg
            animate={{ y: [0, -6, 0], rotate: [6, 12, 6] }}
            transition={{ duration: 3, repeat: Infinity }}
            className="absolute -right-7 top-3 w-12 h-12"
            viewBox="0 0 70 70"
            fill="none"
          >
            <path
              d="M35 58C35 58 10 42 10 24C10 15 17 9 25 9C30 9 34 12 35 16C36 12 40 9 45 9C53 9 60 15 60 24C60 42 35 58 35 58Z"
              stroke="#0056D6"
              strokeWidth="4.5"
              fill="white"
            />
          </motion.svg>

          {/* FINAL COMPOSITE IMAGE */}
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="w-full rounded-2xl bg-white p-2.5 shadow-[0_22px_50px_rgba(0,55,140,0.2)] border-2 border-white"
          >
            <div
              className="relative w-full overflow-hidden"
              style={{ aspectRatio: "1216 / 1293" }}
            >
              {finalPhotoUrl ? (
                <img
                  src={finalPhotoUrl}
                  alt="Your Mee Laban Snap"
                  draggable="false"
                  className="absolute inset-0 block w-full h-full object-fill"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-blue-50 text-sm font-bold text-[#0056D6]">
                  {photoError || "Preparing your photo..."}
                </div>
              )}
            </div>

            <div className="mt-2.5 flex items-center justify-between px-1.5">
              <span className="font-script font-bold text-xl text-[#0056D6]">
                Sweet Memories ✨
              </span>

              <span className="rounded-full bg-[#0056D6] px-2.5 py-0.5 font-display text-[10px] font-bold tracking-wider text-white">
                Mee LABAN
              </span>
            </div>
          </motion.div>
        </section>

        {/* HEADING AND SHARE SECTION */}
        <motion.section
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.15 }}
          className="relative z-20 mt-4 text-center"
        >
          <h1 className="font-script font-bold text-5xl text-[#0056D6] -rotate-2 leading-[0.92]">
            Your Photo
            <br />
            is Ready!
          </h1>

          <svg
            className="w-44 h-3 mx-auto mt-1"
            viewBox="0 0 220 14"
            fill="none"
          >
            <path
              d="M6 9C65 3 155 3 214 9"
              stroke="#FFC700"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>

          <p className="mt-2 text-xs sm:text-sm font-bold text-[#1E3A6D]">
            Share the fun with your friends{" "}
            <span className="text-[#0056D6]">♡</span>
          </p>

          {/* SHARE BUTTONS */}
          <div className="mt-3.5 grid grid-cols-3 gap-3 max-w-[330px] mx-auto">

            {/* INSTAGRAM */}
            <motion.button
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.94 }}
              disabled={!finalPhotoUrl || processing}
              onClick={() => handleSocialShare("instagram")}
              className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-white py-3.5 px-2 shadow-[0_10px_24px_rgba(0,55,140,0.09)] border border-blue-100/70 cursor-pointer disabled:opacity-50"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white shadow-sm">
                <svg
                  className="w-6 h-6"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                >
                  <rect x="2" y="2" width="20" height="20" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
                </svg>
              </div>

              <span className="text-[11px] font-bold text-[#0B192C]">
                Instagram
              </span>
            </motion.button>

            {/* WHATSAPP */}
            <motion.button
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.94 }}
              disabled={!finalPhotoUrl || processing}
              onClick={() => handleSocialShare("whatsapp")}
              className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-white py-3.5 px-2 shadow-[0_10px_24px_rgba(0,55,140,0.09)] border border-blue-100/70 cursor-pointer disabled:opacity-50"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#25D366] text-white shadow-sm">
                <svg
                  className="w-6 h-6"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M12.03 2C6.5 2 2.02 6.48 2.02 12c0 1.77.46 3.49 1.34 5.01L2 22l5.13-1.34A9.94 9.94 0 0 0 12.03 22c5.52 0 10-4.48 10-10s-4.48-10-10-10zm5.82 14.13c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.37-.14-.19-1.18-1.57-1.18-3 0-1.43.75-2.13 1.02-2.42.27-.29.59-.36.79-.36.2 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.83 2.02.9 2.17.07.15.12.32.02.51-.1.19-.15.32-.29.49-.15.17-.3.38-.44.51-.15.17-.13.61.13.61.29.29.76 1.25 1.63 2.03 1.12 1 2.07 1.31 2.36 1.46.29.15.46.12.63-.07.2-.19.73-.85.93-1.15.2-.29.39-.24.66-.15.27.1 1.71.81 2 .95.07.7-.17 1.38-.17 1.38z" />
                </svg>
              </div>

              <span className="text-[11px] font-bold text-[#0B192C]">
                WhatsApp
              </span>
            </motion.button>

            {/* DOWNLOAD */}
            <motion.button
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.94 }}
              disabled={!finalPhotoUrl || processing}
              onClick={handleDownload}
              className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-white py-3.5 px-2 shadow-[0_10px_24px_rgba(0,55,140,0.09)] border border-blue-100/70 cursor-pointer disabled:opacity-50"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0056D6] text-white shadow-sm">
                <Download size={22} strokeWidth={2.5} />
              </div>

              <span className="text-[11px] font-bold text-[#0B192C]">
                Download
              </span>
            </motion.button>
          </div>

          {/* RETAKE PHOTO */}
          <div className="mt-4 max-w-[330px] mx-auto">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate("/camera")}
              className="w-full py-3 rounded-full bg-white border-2 border-[#0056D6]/25 hover:border-[#0056D6] text-[#0056D6] font-display font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
            >
              <Camera size={18} />
              <span>Take Another Photo</span>
            </motion.button>
          </div>
        </motion.section>

        {/* BOTTOM DESSERT IMAGES */}
        <img
          src="/images/cup-left.png"
          alt=""
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
          className="pointer-events-none absolute bottom-2 left-2 z-20 w-24 h-auto object-contain"
        />

        <img
          src="/images/dessert-right.png"
          alt=""
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
          className="pointer-events-none absolute bottom-2 right-2 z-20 w-24 h-auto object-contain"
        />

        {/* BOTTOM MILK SPLASH */}
        <svg
          className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 w-full h-14"
          viewBox="0 0 460 60"
          preserveAspectRatio="none"
        >
          <path
            fill="#0056D6"
            d="M0,25 C120,55 260,5 460,30 L460,60 L0,60 Z"
          />

          <path
            fill="#FFFFFF"
            opacity="0.88"
            d="M0,42 C150,20 300,52 460,36 L460,60 L0,60 Z"
          />
        </svg>
      </div>
    </main>
  );
}
