// Draws page 1 of a PDF to a PNG with the Mac's own PDF engine (Quartz) — a different renderer from the
// Chrome that wrote the PDF, so the preview shows what a print shop's software will see.
// Usage: swift marketing/scripts/render-pdf.swift <dpi> <in.pdf> <out.png>
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count == 4, let dpi = Double(args[1]) else { print("usage: render-pdf.swift <dpi> <in.pdf> <out.png>"); exit(2) }
guard let doc = CGPDFDocument(URL(fileURLWithPath: args[2]) as CFURL), let page = doc.page(at: 1) else { print("cannot open \(args[2])"); exit(1) }
let box = page.getBoxRect(.mediaBox)
let scale = dpi / 72.0
let w = Int((box.width * scale).rounded()), h = Int((box.height * scale).rounded())
guard let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
                          space: CGColorSpace(name: CGColorSpace.sRGB)!,
                          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { exit(1) }
ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
ctx.fill(CGRect(x: 0, y: 0, width: w, height: h))
ctx.interpolationQuality = .high
ctx.scaleBy(x: scale, y: scale)
ctx.translateBy(x: -box.origin.x, y: -box.origin.y)
ctx.drawPDFPage(page)
guard let img = ctx.makeImage(),
      let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: args[3]) as CFURL, UTType.png.identifier as CFString, 1, nil) else { exit(1) }
CGImageDestinationAddImage(dest, img, [kCGImagePropertyDPIWidth: dpi, kCGImagePropertyDPIHeight: dpi] as CFDictionary)
guard CGImageDestinationFinalize(dest) else { exit(1) }
print("\(args[3]): \(w) x \(h) px at \(Int(dpi)) dpi (page \(String(format: "%.3f", box.width / 72)) x \(String(format: "%.3f", box.height / 72)) in)")
