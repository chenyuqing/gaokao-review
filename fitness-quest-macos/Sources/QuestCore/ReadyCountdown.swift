import Foundation

/// Starts only after a deliberate arm and continuously valid tracking.
public struct ReadyCountdown {
    public private(set) var armed = false
    public private(set) var remaining: Double = 0
    public private(set) var counting = false
    private var duration: Double = 5
    private let gracePeriod: Double
    private var missingTime = 0.0
    public init(gracePeriod: Double = 0) { self.gracePeriod = gracePeriod.isFinite ? max(0, min(0.5, gracePeriod)) : 0 }
    public var seconds: Int? { armed && counting ? Int(ceil(remaining)) : nil }
    public mutating func arm(seconds: Double = 5) {
        duration = max(1, seconds); remaining = duration; armed = true; counting = false; missingTime = 0
    }
    public mutating func cancel() { armed = false; counting = false; remaining = 0; missingTime = 0 }
    public mutating func advance(_ delta: Double, ready: Bool) -> Bool {
        guard armed else { return false }
        guard delta.isFinite, delta > 0 else { return false }
        guard ready else {
            missingTime += min(delta, 0.2)
            if !counting || missingTime > gracePeriod { remaining = duration; counting = false }
            return false
        }
        missingTime = 0
        counting = true; remaining = max(0, remaining - min(delta, 0.2))
        if remaining <= 0 { cancel(); return true }
        return false
    }
}
