import Foundation

/// One approachable round. The owner advances the clock only during active play and
/// calls `swing` once per gesture/button press, never once per held-input frame.
public struct PickleballDrill: Sendable {
    public enum Style: Sendable { case stationary, threeLane }
    public enum SwingResult: String, Sendable {
        case hit, early, late, wrongLane, waiting
        public var message: String {
            switch self {
            case .hit: return "接到了！准备下一球"
            case .early: return "已识别挥拍 · 早了，等圆环变黄"
            case .late: return "已识别挥拍 · 晚了，下一球早点挥"
            case .wrongLane: return "已识别挥拍 · 请先移到来球一侧"
            case .waiting: return "已识别挥拍 · 等待下一球"
            }
        }
    }
    public struct AdvanceResult: Equatable, Sendable {
        public let misses: Int
    }

    public private(set) var time = 0.0
    public private(set) var hits = 0
    public private(set) var resolved = 0
    public private(set) var streak = 0
    public private(set) var bestStreak = 0
    public private(set) var lastHit = false
    public private(set) var lanePosition = 0.0
    public private(set) var eventSerial = 0
    public private(set) var feedback = "跟随来球换道，落地后挥拍"
    public private(set) var swingSerial = 0
    public private(set) var lastSwingTime: Double?
    public private(set) var lastSwingResult: SwingResult?
    public let style: Style
    public let total = 12
    public let arrivalTime: Double
    public let restGap = 0.6
    private let lanes = [0, -1, 1, 0, 1, -1, 0, -1, 0, 1, -1, 0]
    private var hitTime: Double?

    public init(intensity: Intensity, style: Style = .threeLane) {
        self.style = style
        arrivalTime = style == .stationary ? (intensity == .relaxed ? 3.8 : 3.3) : (intensity == .relaxed ? 3.0 : 2.6)
        feedback = style == .stationary ? "站定接球，圆环变黄时横向挥手" : "跟随来球换道，落地后挥拍"
    }

    private var serveDuration: Double { arrivalTime + restGap }
    private var ballIndex: Int { min(total - 1, Int(time / serveDuration)) }
    private var serveStart: Double { Double(ballIndex) * serveDuration }
    /// Includes the final return/gap so the last successful shot remains visible.
    public var duration: Double { Double(total) * serveDuration }
    public var finished: Bool { time >= duration }
    public var progress: Double { min(1, time / duration) }
    public var ballNumber: Int { ballIndex + 1 }
    public var targetLane: Int { style == .stationary ? 0 : lanes[ballIndex] }
    public var ballProgress: Double { min(1, max(0, (time - serveStart) / arrivalTime)) }
    /// Hide the incoming ball after either a hit or a miss; the next serve waits for its slot.
    public var isBallVisible: Bool { !finished && resolved == ballIndex }
    public var isHitWindow: Bool { isBallVisible && ballProgress >= 0.62 && ballProgress < 0.97 }
    public var hitBallProgress: Double? { hitTime.map { ($0 - serveStart) / arrivalTime } }
    public var returnProgress: Double? {
        guard !finished, let hitTime else { return nil }
        return min(1, max(0, (time - hitTime) / (serveStart + serveDuration - hitTime)))
    }

    /// A pulse is evaluated now and discarded if early, late, or in the wrong lane.
    /// Changing the requested lane cannot teleport the rendered player into a hit.
    /// True is the sole hit event; `advance` reports misses separately.
    @discardableResult public mutating func swing(lane: Int) -> Bool {
        guard !finished else { return false }
        swingSerial += 1; lastSwingTime = time
        let result: SwingResult
        if !isBallVisible { result = lastHit ? .waiting : .late }
        else if ballProgress < 0.62 { result = .early }
        else if !isHitWindow { result = .late }
        else if style == .threeLane && (max(-1, min(1, lane)) != targetLane || abs(lanePosition - Double(targetLane)) >= 0.5) { result = .wrongLane }
        else { result = .hit }
        lastSwingResult = result; feedback = result.message
        guard result == .hit else { return false }
        hits += 1; resolved += 1; streak += 1
        bestStreak = max(bestStreak, streak)
        lastHit = true; eventSerial += 1; hitTime = time
        feedback = "接到了！准备下一球"
        return true
    }

    /// Simulation time is bounded after suspension, just like the other core drills.
    /// Pausing requires no special mutation: do not call advance or swing while paused.
    @discardableResult public mutating func advance(delta: Double, lane: Int) -> AdvanceResult {
        guard delta.isFinite, delta > 0, !finished else { return AdvanceResult(misses: 0) }
        let end = min(duration, time + min(delta, 0.2))
        let previousIndex = ballIndex
        let deadline = serveStart + arrivalTime * 0.97
        var misses = 0
        if resolved == previousIndex && end >= deadline {
            resolved += 1; streak = 0; lastHit = false; eventSerial += 1
            feedback = "没关系，跟随下一球"
            misses = 1
        }
        let requestedLane = style == .stationary ? 0 : max(-1, min(1, lane))
        lanePosition += (Double(requestedLane) - lanePosition) * (1 - exp(-14 * (end - time)))
        time = end
        if ballIndex != previousIndex {
            hitTime = nil
            feedback = style == .stationary ? "站定接球，圆环变黄时横向挥手" : "跟随来球换道，落地后挥拍"
        }
        if finished { hitTime = nil; feedback = "本轮完成，接到 \(hits) / \(total) 球" }
        return AdvanceResult(misses: misses)
    }
}
