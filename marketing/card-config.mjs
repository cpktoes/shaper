// The one place to change what the card's QR code opens.
//
// QR_URL is encoded exactly as written. To give a shop its own code later, change it here
// (or set QR_URL when running the scripts) and rebuild — e.g.
//   QR_URL="https://www.shaperassistant.com/?shop=foam-ez" npm run qr
// Read marketing/README.md first: the site's visitor counter ignores everything after a "?",
// so a "?shop=" tag will not show up per shop in Vercel Analytics on its own.
export const QR_URL = process.env.QR_URL ?? "https://www.shaperassistant.com";

// Error correction "M" recovers about 15% damage (a scuff or a fingerprint on the acrylic)
// while keeping the code small enough for big, easy-to-scan squares.
export const QR_ERROR_CORRECTION = "M";

// Quiet zone, in modules (the QR standard asks for at least 4).
export const QR_QUIET_MODULES = 4;

// The back's small QR code. It encodes the same address with error correction "L" (about 7%
// recovery), which lets this address fit in 25 x 25 squares instead of 29 x 29, so each square
// prints bigger at the same small size. The front keeps "M" — it is the one people scan most.
export const QR_SMALL_ERROR_CORRECTION = "L";

// The counter display: the same two sides, enlarged for a bigger acrylic holder, built beside the 4 x 6
// handouts every time. Trim size in inches (portrait); 1/8" of bleed is added on every side. Set
// DISPLAY_SIZE="8.5x11" (for example) to try another holder size without editing this file.
const [displayW, displayH] = (process.env.DISPLAY_SIZE ?? "5x7").split("x").map(Number);
export const DISPLAY = { w: displayW, h: displayH };
