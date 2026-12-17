import Foundation

/// Recognizes a short horizontal wrist sweep in front of the chest, with no leg input.
/// Coordinates and speed use a stable upper-body reference, including close-up framing.
public struct SwingRecognizer: Sendable {
    private struct Sample: Sendable {
        let x: Double
        let y: Double
        let imageX: Double
        let time: Double
    }
    private struct Track: Sendable {
        var last: Sample?
        var origin: Sample?
        var direction = 0
        var segments = 0
        var emitted = false

        mutating func consume(_ sample: Sample) -> Bool {
            guard let previous = last else {
                last = sample; origin = sample
                return false
            }
            last = sample
            let dx = sample.x - previous.x
            let dt = sample.time - previous.time
            // A missing frame or a one-frame wrist relocation cannot prove a stroke.
            // A phone processing at 10–15 Hz can observe >0.45 shoulder widths
            // between frames during a normal fast stroke. Still require two
            // observed segments; a lone relocation followed by holding cannot fire.
            guard dt > 0, dt <= 0.25, abs(dx) <= 0.95, abs(dx) / dt <= 12,
                  abs(sample.y - previous.y) <= 0.55 else {
                self = Track(last: sample, origin: sample)
                return false
            }
            if abs(dx) < 0.015 {
                if let origin, sample.time - origin.time > 0.35 {
                    self = Track(last: sample, origin: sample)
                }
                return false
            }
            let nextDirection = dx > 0 ? 1 : -1
            if direction != nextDirection {
                origin = previous; segments = 1; emitted = false
            } else {
                segments += 1
                if let origin, sample.time - origin.time > 0.35 {
                    self.origin = previous; segments = 1
                }
            }
            direction = nextDirection
            guard !emitted, segments >= 2, let origin else { return false }
            let distance = abs(sample.x - origin.x)
            // A moving head reference with a stationary wrist is not a swing.
            let wristTravel = abs(sample.imageX - origin.imageX)
            let elapsed = sample.time - origin.time
            guard elapsed > 0, elapsed <= 0.35 + 1e-9, distance + 1e-9 >= 0.35, wristTravel + 1e-9 >= 0.20,
                  distance / elapsed + 1e-9 >= 1.0 else { return false }
            emitted = true
            return true
        }
    }

    private var left = Track()
    private var right = Track()
    private var lastTimestamp: Double?
    private var lastWidth: Double?
    private var lastSwingTime = -Double.infinity
    private var referenceTracker = UpperBodyTracker()
    public private(set) var wristVisible = false

    public init() {}
    public mutating func reset() { self = SwingRecognizer() }
    /// Break motion continuity while preserving the cooldown across occlusion.
    public mutating func invalidateTracking() {
        left = Track(); right = Track(); lastWidth = nil; wristVisible = false
    }

    public mutating func consume(_ frame: PoseFrame) -> Bool {
        guard frame.timestamp.isFinite, lastTimestamp.map({ frame.timestamp > $0 }) ?? true else { return false }
        guard let reference = referenceTracker.observe(frame) else {
            invalidateTracking(); return false
        }
        return consume(frame, reference: reference)
    }

    mutating func consume(_ frame: PoseFrame, reference: UpperBodyReference) -> Bool {
        guard frame.timestamp.isFinite else { return false }
        if let lastTimestamp, frame.timestamp <= lastTimestamp { return false }
        if let lastTimestamp, frame.timestamp - lastTimestamp > 0.25 { invalidateTracking() }
        lastTimestamp = frame.timestamp
        func visible(_ joint: Joint) -> BodyPoint? {
            guard let point = frame.points[joint], point.confidence >= 0.25,
                  point.x.isFinite, point.y.isFinite,
                  point.x > 0.01, point.x < 0.99, point.y > 0.01, point.y < 0.99 else { return nil }
            return point
        }
        let width = reference.width
        guard width > 0.08 else { invalidateTracking(); return false }
        if reference.sourceChanged { invalidateTracking() }
        if let lastWidth, abs(width - lastWidth) / lastWidth > 0.2 { invalidateTracking() }
        lastWidth = width
        let centerX = reference.centerX, centerY = reference.shoulderY
        func sample(_ joint: Joint) -> Sample? {
            guard let wrist = visible(joint) else { return nil }
            let x = (wrist.x - centerX) / width, y = (wrist.y - centerY) / width
            guard abs(x) <= 1.25, y >= -0.85, y <= 0.25 else { return nil }
            return Sample(x: x, y: y, imageX: wrist.x / width, time: frame.timestamp)
        }
        var leftSwing = false, rightSwing = false
        let leftSample = sample(.leftWrist), rightSample = sample(.rightWrist)
        wristVisible = leftSample != nil || rightSample != nil
        if let sample = leftSample { leftSwing = left.consume(sample) } else { left = Track() }
        if let sample = rightSample { rightSwing = right.consume(sample) } else { right = Track() }
        guard leftSwing || rightSwing, frame.timestamp - lastSwingTime + 1e-9 >= 0.45 else { return false }
        lastSwingTime = frame.timestamp
        return true
    }
}
