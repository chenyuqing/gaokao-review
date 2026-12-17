import Foundation

public enum CoachSource: String, CaseIterable, Codable, Identifiable {
    case blender, realVideo // blender is decode-only for legacy preferences.
    public static var allCases: [CoachSource] { [.realVideo] }
    public static func resolvedPreference(_ value: String?) -> CoachSource { .realVideo }
    public static let preferenceKey = "coachDemonstrationSource"
    public var id: String { rawValue }
    public var title: String { self == .blender ? "Blender 动画" : "真人视频" }
}

public struct CoachAnimation: Codable, Equatable {
    public let source: CoachSource
    public let filePrefix: String
    public let frameCount: Int
    public let framesPerSecond: Double
    public let groundAnchor: Double
    // Bounds across the whole loop, in units of canvas height, measured from the top.
    public struct Framing: Codable, Equatable {
        public let top, bottom, width: Double
    }
    public let framing: Framing?
    public init(source: CoachSource, filePrefix: String, frameCount: Int, framesPerSecond: Double = 24, groundAnchor: Double = 42.0/900) {
        self.source = source; self.filePrefix = filePrefix; self.frameCount = frameCount
        self.framesPerSecond = framesPerSecond; self.groundAnchor = groundAnchor
        framing = nil
    }
    /// Top-left coordinates for SpriteKit, the guide and offline layout checks.
    public func canvas(in size: CGSize, guide: Bool = false, touchControls: Bool = false) -> CGRect {
        let box = framing ?? Framing(top: 0.03, bottom: 0.93, width: 0.8)
        let portrait = size.width < size.height
        let fraction = guide ? 0.88 : portrait ? (touchControls ? 0.50 : 0.54) : 0.72
        let center = guide ? 0.5 : portrait && touchControls ? 0.465 : 0.49
        let height: CGFloat = min(size.height * fraction / max(0.1, box.bottom-box.top),
                                  size.width * 0.94 / max(0.1, box.width))
        let midY = CGFloat((box.top + box.bottom) / 2)
        let y = size.height * CGFloat(center) - height * midY
        let width: CGFloat = height * 0.8
        let origin = CGPoint(x: (size.width - width) / 2, y: y)
        return CGRect(origin: origin, size: CGSize(width: width, height: height))
    }
    public var isValid: Bool {
        frameCount > 0 && frameCount <= 1000 && framesPerSecond.isFinite && framesPerSecond > 0 && framesPerSecond <= 60
            && groundAnchor.isFinite && (0...1).contains(groundAnchor)
            && !filePrefix.isEmpty && filePrefix.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-" || $0 == "_") }
    }
    public func frame(at time: Double) -> Int {
        guard isValid, time.isFinite, time >= 0 else { return 1 }
        let duration = Double(frameCount) / framesPerSecond
        return min(frameCount, Int(time.truncatingRemainder(dividingBy: duration) * framesPerSecond) + 1)
    }
    public func filename(at time: Double) -> String { String(format: "%@-%04d", filePrefix, frame(at: time)) }
}

public struct RealCoachManifest: Codable {
    public let schemaVersion: Int
    public let clips: [String: CoachAnimation]
}

extension MotionLesson {
    public var realVideoClip: String? {
        if let clip = trainingMove?.standardClip { return clip }
        switch self {
        case .jumpingJack: return "jumping_jack"
        case .squatKick: return "squat_kick"
        case .squatJump: return "squat_jump"
        default: return nil
        }
    }
    public func animation(source: CoachSource, realClips: [String: CoachAnimation]) -> CoachAnimation? {
        guard let key = realVideoClip, let clip = realClips[key], clip.isValid,
              clip.source == .realVideo else { return nil }
        return clip
    }
}
