import Foundation

/// A visual step cue, not a count of camera-recognised footfalls.
/// Its phase and the click track both follow active jogging time.
public struct JogRhythm {
    public static let stepsPerMinute = 180.0
    public static let secondsPerStep = 60.0 / stepsPerMinute
    public let cyclePosition: Double
    public var leftFootActive: Bool { cyclePosition < 1 }
    public var stepPhase: Double { cyclePosition.truncatingRemainder(dividingBy: 1) }

    public init(elapsed: Double) {
        let time = elapsed.isFinite ? max(0, elapsed) : 0
        cyclePosition = time.truncatingRemainder(dividingBy: Self.secondsPerStep * 2) / Self.secondsPerStep
    }

    public func audioOffset(duration: Double) -> Double {
        guard duration.isFinite, duration > 0 else { return 0 }
        return stepPhase * duration
    }
}
