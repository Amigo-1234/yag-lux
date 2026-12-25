import Foundation
import Vision
import CoreImage
import AppKit
let a = CommandLine.arguments
let url = URL(fileURLWithPath: a[1]); let out = a[2]
let ci = CIImage(contentsOf: url)!
let h = VNImageRequestHandler(ciImage: ci)
let r = VNGenerateForegroundInstanceMaskRequest()
try h.perform([r])
guard let o = r.results?.first else { print("none", a[1]); exit(0) }
let ctx = CIContext()
print(url.lastPathComponent, "instances", o.allInstances.count)
for i in o.allInstances {
  let b = try o.generateMaskedImage(ofInstances: IndexSet(integer: i), from: h, croppedToInstancesExtent: false)
  let im = CIImage(cvPixelBuffer: b)
  try ctx.writePNGRepresentation(of: im, to: URL(fileURLWithPath: "\(out)-\(i).png"), format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
}
