import Foundation

/// A detected face rectangle in mirrored image coordinates, origin at bottom left.
/// This is geometric input only; no face identity or landmarks are stored.
public struct HeadObservation: Codable, Sendable, Equatable {
    public var x: Double
    public var y: Double
    public var width: Double
    public var height: Double
    public var confidence: Double
    public init(x: Double, y: Double, width: Double, height: Double, confidence: Double = 1) {
        self.x = x; self.y = y; self.width = width; self.height = height; self.confidence = confidence
    }
    public var isValid: Bool {
        [x, y, width, height, confidence].allSatisfy(\.isFinite) &&
        (0...1).contains(x) && (0...1).contains(y) && (0.001...1).contains(width) &&
        (0.001...1).contains(height) && (0...1).contains(confidence) &&
        x - width / 2 >= 0 && x + width / 2 <= 1 && y - height / 2 >= 0 && y + height / 2 <= 1
    }
}

public struct HeadMotion {
    public private(set) var neutral: HeadObservation?
    public private(set) var progress = 0.0
    public private(set) var isTracking = false
    public private(set) var control = BodyControl(poseKnown: false, duckStateKnown: false)
    public private(set) var hint = "正对镜头，让脸部入镜；无需肩膀和全身"
    private var samples: [HeadObservation] = []
    private var validDuration = 0.0
    private var lastVisible: Double?
    private var lastTimestamp: Double?
    private var smoothed = 0.5

    public init() {}
    public mutating func invalidate() {
        isTracking = false; lastVisible = nil
        control = BodyControl(poseKnown: false, duckStateKnown: false)
        if neutral == nil { samples = []; validDuration = 0; progress = 0 }
        hint = "请让脸部回到画面中，小鸟会等你"
    }
    public mutating func consume(_ frame: PoseFrame) {
        guard frame.timestamp.isFinite else { invalidate(); return }
        if let lastTimestamp, frame.timestamp <= lastTimestamp { return }
        let dt = min(0.2, frame.timestamp - (lastTimestamp ?? frame.timestamp))
        if let lastTimestamp, frame.timestamp - lastTimestamp > 0.6 { invalidate() }
        lastTimestamp = frame.timestamp
        let faces = frame.heads ?? []
        guard faces.count == 1, frame.personCount <= 1, let face = faces.first,
              face.isValid, face.confidence >= 0.4, face.width >= 0.06, face.height >= 0.08,
              face.x - face.width / 2 > 0.01, face.x + face.width / 2 < 0.99,
              face.y - face.height / 2 > 0.01, face.y + face.height / 2 < 0.99 else {
            let multiple = faces.count > 1 || frame.personCount > 1
            if !multiple, let lastVisible, frame.timestamp - lastVisible <= 0.35 {
                control = BodyControl(poseKnown: false, duckStateKnown: false)
                hint = "暂时没看清头部，小鸟已等待"
            } else { invalidate(); if multiple { hint = "画面里请只保留一位玩家" } }
            return
        }
        let previouslyVisible = control.poseKnown
        isTracking = true; lastVisible = frame.timestamp
        if neutral == nil {
            if let first = samples.first,
               abs(face.y - first.y) > first.height * 0.12 || abs(face.x - first.x) > first.width * 0.25 ||
                abs(face.height / first.height - 1) > 0.2 {
                samples = []; validDuration = 0
            }
            samples.append(face)
            if previouslyVisible { validDuration += dt }
            progress = min(1, (validDuration + 1e-9) / 0.8)
            control = BodyControl(flightHeight: 0.5, duckStateKnown: false)
            hint = "找到头部，保持自然位置片刻"
            if progress >= 1, samples.count >= 5 {
                let n = Double(samples.count)
                neutral = HeadObservation(x: samples.map(\.x).reduce(0,+)/n, y: samples.map(\.y).reduce(0,+)/n,
                    width: samples.map(\.width).reduce(0,+)/n, height: samples.map(\.height).reduce(0,+)/n)
                samples = []; hint = "头部已就绪 · 轻轻上下移动即可飞行"
            }
            return
        }
        let baseline = neutral!
        guard abs(face.height / baseline.height - 1) < 0.45 else {
            neutral = nil; invalidate(); hint = "距离变化较大，请保持新位置重新校准"; return
        }
        let delta = face.y - baseline.y
        let deadZone = baseline.height * 0.025
        let offset = max(0, abs(delta) - deadZone) * (delta >= 0 ? 1.0 : -1.0)
        // Full useful travel takes a small fraction of one face height.
        let desired = min(0.90, max(0.10, 0.5 + offset / max(0.06, baseline.height * 0.7)))
        smoothed += (desired - smoothed) * (1 - exp(-18 * max(0, dt)))
        control = BodyControl(flightHeight: smoothed, duckStateKnown: false)
        hint = abs(smoothed - 0.5) < 0.06 ? "头部居中 · 平稳飞行" : smoothed > 0.5 ? "已识别头部上移 · 上升" : "已识别头部下移 · 下降"
    }
}
