import ExpoModulesCore
import Vision

/// Reads text from a picture on the phone. Nothing is sent anywhere.
public class TextReaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TextReader")

    AsyncFunction("read") { (uri: URL) throws -> String in
      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      request.automaticallyDetectsLanguage = true
      try VNImageRequestHandler(url: uri).perform([request])
      return (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
    }
  }
}
