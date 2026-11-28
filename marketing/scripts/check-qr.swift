// Reads every QR code in the given files with the Mac's own Vision framework — a different
// reader from the one that made the code — and fails unless each file holds the expected URL.
// PDFs are drawn at 300 dpi first, the way a print shop's RIP would see them.
// Usage: swift marketing/scripts/check-qr.swift <expected-url> <file.pdf|file.png> ...
import Foundation
import Vision
import CoreGraphics
import ImageIO
import PDFKit

func image(for path: String) -> CGImage? {
  let url = URL(fileURLWithPath: path)
  if path.lowercased().hasSuffix(".pdf") {
    guard let doc = CGPDFDocument(url as CFURL), let page = doc.page(at: 1) else { return nil }
    let box = page.getBoxRect(.mediaBox)
    let scale: CGFloat = 300.0 / 72.0
    let w = Int(box.width * scale), h = Int(box.height * scale)
    guard let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
                              space: CGColorSpaceCreateDeviceRGB(),
                              bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
    ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
    ctx.fill(CGRect(x: 0, y: 0, width: w, height: h))
    ctx.scaleBy(x: scale, y: scale)
    ctx.translateBy(x: -box.origin.x, y: -box.origin.y)
    ctx.drawPDFPage(page)
    return ctx.makeImage()
  }
  guard let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
  return CGImageSourceCreateImageAtIndex(src, 0, nil)
}

let args = CommandLine.arguments
guard args.count >= 3 else { print("usage: check-qr.swift <expected-url> <files...>"); exit(2) }
let expected = args[1]
var failed = false
for path in args.dropFirst(2) {
  guard let img = image(for: path) else { print("FAIL \(path): could not open"); failed = true; continue }
  let req = VNDetectBarcodesRequest()
  req.symbologies = [.qr]
  try? VNImageRequestHandler(cgImage: img, options: [:]).perform([req])
  let found = (req.results ?? []).compactMap { $0.payloadStringValue }
  if found.count == 1 && found[0] == expected {
    print("OK   \(path) (\(img.width)x\(img.height) px): \(found[0])")
  } else {
    print("FAIL \(path): found \(found)")
    failed = true
  }
}
exit(failed ? 1 : 0)
