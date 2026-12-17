import Foundation

/// Display-only data. A receiver cannot send controls or write exercise history.
public struct CastInfo: Codable, Sendable {
    public var title: String
    public var instruction: String
    public var hint: String
    public var status: String
    public var metric: String
    public var progress: Double
    public var cameraJPEG: Data?
    public init(title: String, instruction: String, hint: String, status: String, metric: String, progress: Double, cameraJPEG: Data? = nil) {
        self.title = title; self.instruction = instruction; self.hint = hint; self.status = status
        self.metric = metric; self.progress = progress; self.cameraJPEG = cameraJPEG
    }
    public var isValid: Bool {
        [title, instruction, hint, status, metric].allSatisfy { $0.utf8.count <= 1024 }
            && progress.isFinite && (0...1).contains(progress) && (cameraJPEG?.count ?? 0) < 120_000
    }
}
