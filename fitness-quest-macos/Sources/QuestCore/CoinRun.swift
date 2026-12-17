import Foundation

public struct RunnerCoin: Identifiable, Equatable, Sendable {
    public let id: Int
    public let lane: Int
    public let arrival: Double
    /// Perspective depth: 0 at the horizon, 1 at the player's pickup line.
    public let progress: Double
}

/// Shared source of truth for simulation and drawing. A coin is resolved exactly once.
public struct CoinRun: Sendable {
    public private(set) var time = 0.0
    public private(set) var collected = 0
    public private(set) var resolved = 0
    public private(set) var streak = 0
    public private(set) var bestStreak = 0
    public private(set) var lanePosition = 0.0
    public private(set) var lastPickupLane = 0
    public let total: Int
    public let travelTime = 3.5
    private let spacing: Double
    private let groupSize: Int
    private let groupGap = 1.25
    private let lanes = [0, -1, 0, 1, 0, -1, 0, 1, 0, 1, 0, -1]
    public init(intensity: Intensity = .relaxed) {
        total = intensity == .relaxed ? 90 : 120
        groupSize = intensity == .relaxed ? 5 : 6
        spacing = intensity == .relaxed ? 0.42 : 0.34
    }
    public var missed: Int { resolved - collected }
    public var finished: Bool { resolved == total }
    public var duration: Double { arrival(total - 1) }
    public var progress: Double { min(1, time / duration) }
    public var distance: Int { Int(time * 6) }
    public var remainingDistance: Int { max(0, Int(ceil((duration-time)*6))) }
    public var nextLane: Int { lane(min(resolved,total-1)) }
    private func lane(_ id: Int) -> Int { lanes[(id/groupSize) % lanes.count] }
    public func arrival(_ id: Int) -> Double {
        travelTime + Double(id/groupSize) * (Double(groupSize-1)*spacing+groupGap) + Double(id%groupSize)*spacing
    }
    public var visibleCoins: [RunnerCoin] {
        guard resolved < total else { return [] }
        var result: [RunnerCoin] = []
        for id in resolved..<total {
            let arrival = arrival(id)
            let depth = 1-(arrival-time)/travelTime
            if depth < 0 { break }
            result.append(RunnerCoin(id:id,lane:lane(id),arrival:arrival,progress:depth))
        }
        return result
    }
    /// Called only while playing. Lane interpolation matches the rendered character.
    @discardableResult public mutating func advance(_ delta: Double, lane target: Int) -> Int {
        guard delta.isFinite, delta > 0, !finished else { return 0 }
        let dt = min(delta,0.2)
        // Small steps make collection independent of 30/60 Hz drawing and avoid tunnelling.
        let slices = max(1,Int(ceil(dt/(1.0/120))))
        let step = dt/Double(slices)
        let before = collected
        for _ in 0..<slices {
            lanePosition += (Double(max(-1,min(1,target)))-lanePosition)*(1-exp(-14*step))
            time = min(duration,time+step)
            while resolved < total && arrival(resolved) <= time+0.000001 {
                let destination = lane(resolved)
                if abs(lanePosition-Double(destination)) < 0.4 {
                    collected += 1; streak += 1; bestStreak = max(bestStreak,streak); lastPickupLane = destination
                } else { streak = 0 }
                resolved += 1
            }
        }
        return collected-before
    }
}
