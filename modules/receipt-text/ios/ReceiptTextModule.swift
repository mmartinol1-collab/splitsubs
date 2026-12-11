import ExpoModulesCore
import Vision
import ImageIO

public class ReceiptTextModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ReceiptText")

    AsyncFunction("recognize") { (uri: String) -> [String: Any] in
      guard let url = URL(string: uri), url.isFileURL,
            let source = CGImageSourceCreateWithURL(url as CFURL, nil) else {
        throw NSError(domain: "ReceiptText", code: 1, userInfo: [NSLocalizedDescriptionKey: "The receipt image must be a readable local file."])
      }
      // Decode at bounded resolution and apply EXIF orientation before recognition.
      let options: [CFString: Any] = [
        kCGImageSourceCreateThumbnailFromImageAlways: true,
        kCGImageSourceCreateThumbnailWithTransform: true,
        kCGImageSourceThumbnailMaxPixelSize: 3000
      ]
      guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else {
        throw NSError(domain: "ReceiptText", code: 2, userInfo: [NSLocalizedDescriptionKey: "The receipt image could not be decoded."])
      }
      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      request.recognitionLanguages = ["es-ES", "en-US"]
      request.usesLanguageCorrection = true
      let handler = VNImageRequestHandler(cgImage: image, orientation: .up, options: [:])
      try handler.perform([request])
      let observations = request.results ?? []
      let lines: [[String: Any]] = observations.compactMap { observation in
        guard let text = observation.topCandidates(1).first?.string else { return nil }
        let box = observation.boundingBox
        return [
          "text": text,
          "x": box.minX,
          "y": 1 - box.maxY,
          "width": box.width,
          "height": box.height
        ]
      }
      return ["text": observations.compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n"), "lines": lines]
    }
  }
}
