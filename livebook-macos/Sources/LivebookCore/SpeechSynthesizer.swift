import AVFoundation
import Foundation

public enum SpeechSynthesizer {
    public static func detectLanguage(for text: String, preferred: String) -> String {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        let chineseScalars = trimmed.unicodeScalars.filter { (0x4E00...0x9FFF).contains($0.value) }.count
        let latinScalars = trimmed.unicodeScalars.filter { (0x41...0x5A).contains($0.value) || (0x61...0x7A).contains($0.value) }.count
        if chineseScalars >= 2 && chineseScalars * 2 >= latinScalars {
            return "zh-CN"
        }
        if latinScalars >= 3 && chineseScalars == 0 {
            return preferred.hasPrefix("en") ? preferred : "en-GB"
        }
        return preferred
    }

    private static func voiceName(for lang: String) -> String {
        if lang.hasPrefix("zh") {
            return "Tingting (中文（中国大陆）)"
        }
        if lang == "en-US" {
            return "Eddy (英语（美国）)"
        }
        return "Daniel (英语（英国）)"
    }

    public static func synthesizeLine(text: String, lang: String, outputURL: URL) async throws -> Double {
        let clean = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty else { return 1.5 }
        try FileManager.default.createDirectory(at: outputURL.deletingLastPathComponent(), withIntermediateDirectories: true)

        let voice = voiceName(for: lang)
        let success = try await runSay(text: clean, voice: voice, outputURL: outputURL)
        if !success {
            // Retry with default system voice without explicit localized suffix
            let fallbackVoice = lang.hasPrefix("zh") ? "Tingting" : "Daniel"
            _ = try? await runSay(text: clean, voice: fallbackVoice, outputURL: outputURL)
        }
        if FileManager.default.fileExists(atPath: outputURL.path) {
            let asset = AVURLAsset(url: outputURL)
            let duration = try await asset.load(.duration)
            let sec = CMTimeGetSeconds(duration)
            if sec.isFinite && sec > 0.2 {
                return sec
            }
        }
        return max(1.8, Double(clean.count) * (lang.hasPrefix("zh") ? 0.22 : 0.08))
    }

    private static func runSay(text: String, voice: String, outputURL: URL) async throws -> Bool {
        try await withCheckedThrowingContinuation { cont in
            let proc = Process()
            proc.executableURL = URL(fileURLWithPath: "/usr/bin/say")
            proc.arguments = [
                "-v", voice,
                "-o", outputURL.path,
                "--file-format=m4af",
                "--data-format=aac",
                text
            ]
            proc.standardOutput = Pipe()
            proc.standardError = Pipe()
            proc.terminationHandler = { p in
                cont.resume(returning: p.terminationStatus == 0)
            }
            do {
                try proc.run()
            } catch {
                cont.resume(throwing: error)
            }
        }
    }
}
