import Foundation

public struct BirdFlight: Sendable {
    public enum Outcome: String, Sendable { case passed, bumped }
    public struct Gate: Identifiable, Sendable { public let id: Int; public let centerY: Double; public let crossingTime: Double }
    public struct Food: Identifiable, Sendable { public let id: Int; public let kind: BirdFood; public let centerY: Double; public let crossingTime: Double }
    public private(set) var time = 0.0
    public private(set) var height = 0.5
    public private(set) var velocity = 0.0
    public private(set) var passed = 0
    public private(set) var resolved = 0
    public private(set) var streak = 0
    public private(set) var bestStreak = 0
    public private(set) var lastOutcome: Outcome?
    public private(set) var eventTime: Double?
    public private(set) var collisionTime: Double?
    public private(set) var outcomes: [Int: Outcome] = [:]
    public private(set) var collected: Set<Int> = []
    public private(set) var foodScore = 0
    public private(set) var lastFood: BirdFood?
    public private(set) var pickupX = 0.0
    public private(set) var pickupY = 0.0
    public private(set) var foodTime: Double?
    public private(set) var lostLives = 0
    public private(set) var viewportAspect = 1.95
    public let level: BirdLevel
    public let difficulty: BirdDifficulty
    public let avatar: BirdAvatar
    public let collection: BirdCollection
    public let gates: [Gate]
    public let foods: [Food]
    public let gapHeight: Double
    public let speed: Double
    public let birdX = 0.27
    public let birdHalfHeight = 0.06
    public var birdHalfWidth: Double { birdHalfHeight / viewportAspect }
    public let foodRadius = 0.034
    public let gateWidth = 0.095
    public let spacing: Double
    public init(intensity: Intensity = .relaxed, level: BirdLevel = .istanbul,
                difficulty: BirdDifficulty? = nil, avatar: BirdAvatar = .cockatiel, collection: BirdCollection = .mixed) {
        let d = difficulty ?? (intensity == .relaxed ? .practice : .standard)
        self.level = level; self.difficulty = d; self.avatar = avatar; self.collection = collection
        spacing = d.spacing; gapHeight = d.baseGap - Double(level.index)*0.01
        speed = (0.145 + Double(level.index)*0.007) * (d == .challenge ? 1.75 : d == .practice ? 0.92 : 1)
        let interval = spacing
        let route = level.centers.enumerated().map { index, y -> Double in
            guard d == .challenge, index > 0, index < level.centers.count - 1 else { return y }
            let amplitude = 0.12 + abs(y - 0.5) * 0.3
            return 0.5 + (index % 2 == 0 ? -amplitude : amplitude)
        }
        gates = route.enumerated().map { Gate(id:$0.offset,centerY:$0.element,crossingTime:4.5+Double($0.offset)*interval) }
        var items: [Food] = []
        let pool = collection.foods
        for (index, y) in route.enumerated() {
            let crossing = 4.5 + Double(index) * interval
            for offset in 0..<3 {
                let isReward = offset == 2 && (index + 1) % 3 == 0
                let poolIndex = (index * 2 + offset + level.index) % pool.count
                let kind = isReward ? collection.reward(index) : pool[poolIndex]
                let time = crossing + Double(offset - 1) * 0.65
                items.append(Food(id: index * 3 + offset, kind: kind, centerY: y, crossingTime: time))
            }
        }
        foods = items
    }
    public mutating func setViewportAspect(_ aspect: Double) {
        guard aspect.isFinite, aspect > 0 else { return }; viewportAspect = max(0.35,min(1.95,aspect))
    }
    public var mouthOpening: Double {
        guard !failed else { return 0 }
        let anticipation = visibleFoods.map { food -> Double in
            let dx = (foodX(food) - birdX) * viewportAspect
            let dy = abs(foodY(food) - height)
            guard dx >= -foodRadius, dx < 0.27, dy < 0.14 else { return 0 }
            let closeness = min(1, max(0, (0.27 - dx) / 0.16))
            return closeness * min(1, max(0, (0.14 - dy) / 0.065))
        }.max() ?? 0
        let age = foodTime.map { time - $0 } ?? 10
        let chew = age < 0.45 ? (0.35 + 0.65 * abs(cos(age * .pi * 5))) * (1 - age / 0.45) : 0
        return max(anticipation, chew)
    }
    public var total: Int { gates.count }
    public var foodCount: Int { collected.count }
    public var envelopeCount: Int { foods.filter { $0.kind == .envelope && collected.contains($0.id) }.count }
    public var livesRemaining: Int? { difficulty.lives.map { max(0,$0-lostLives) } }
    public var failed: Bool { livesRemaining == 0 }
    public var duration: Double { (gates.last?.crossingTime ?? 0) + max(overlapTime,0.65) + 0.75 }
    public var finished: Bool { failed || time >= duration }
    public var completedLevel: Bool { !failed && time >= duration }
    public var stars: Int { guard completedLevel else { return 0 }; let ratio = Double(passed)/Double(total); return ratio >= 0.999 ? 3 : ratio >= 0.8 ? 2 : ratio >= 0.6 ? 1 : 0 }
    public var progress: Double { min(1,time/duration) }
    private var overlapTime: Double { (gateWidth/2+birdHalfWidth)/speed }
    public func x(at crossingTime: Double) -> Double { birdX+(crossingTime-time)*speed }
    public func x(of gate: Gate) -> Double { x(at:gate.crossingTime) }
    public var visibleGates: [Gate] { gates.filter { x(of:$0) > -gateWidth && x(of:$0)<1.15 } }
    /// Collectible motion shares the game clock and exact position with pickup checks.
    private func foodPhase(_ food: Food) -> Double { Double(food.id) * 1.83 + Double(BirdFood.allCases.firstIndex(of: food.kind) ?? 0) * 0.47 }
    public func foodX(_ food: Food) -> Double {
        x(at: food.crossingTime) + sin(time * 2.4 + foodPhase(food)) * foodRadius * 0.16 / viewportAspect
    }
    public func foodY(_ food: Food) -> Double {
        centerY(of: gates[food.id / 3]) + sin(time * 3.1 + foodPhase(food)) * foodRadius * 0.38
    }
    public func foodTilt(_ food: Food) -> Double { sin(time * 2.7 + foodPhase(food)) * 0.16 }
    public func foodScale(_ food: Food) -> Double { 1 + sin(time * 3.8 + foodPhase(food)) * 0.06 }
    private func foodPickupRadius(_ food: Food) -> Double {
        let tilt = foodTilt(food)
        return foodRadius * foodScale(food) * (abs(cos(tilt)) + abs(sin(tilt)))
    }
    public var visibleFoods: [Food] { foods.filter { !collected.contains($0.id) && x(at:$0.crossingTime) > -0.1 && x(at:$0.crossingTime)<1.1 } }
    public func centerY(of gate: Gate) -> Double {
        guard difficulty == .challenge, gate.id >= 2 else { return gate.centerY }
        let amplitude = 0.018 + Double(level.index) * 0.004
        return gate.centerY + sin(time * 1.7 + Double(gate.id) * 0.83) * amplitude
    }
    public var nextHeight: Double { nextGate.map { centerY(of: $0) } ?? 0.5 }
    public var nextGate: Gate? { gates.first { time < $0.crossingTime+overlapTime && outcomes[$0.id] == nil } }
    public var lifeLabel: String { livesRemaining.map { "生命 \($0) / \(difficulty.lives!)" } ?? "不限生命" }
    public var instruction: String {
        guard let nextGate else { return "保持平稳，飞向终点" }
        let diff = centerY(of: nextGate)-height
        return abs(diff)<0.075 ? "保持高度，穿过空隙" : diff>0 ? "头部轻轻上移" : "头部轻轻下移"
    }
    public mutating func advance(_ delta: Double, targetHeight: Double?) {
        guard delta.isFinite, delta>0, !finished, let targetHeight, targetHeight.isFinite else { return }
        let target = min(0.9,max(0.1,targetHeight))
        var remaining = min(0.2,delta,duration-time)
        while remaining>1e-9 && !failed {
            let dt = min(1/120.0,remaining), previous = height
            height += (target-height)*(1-exp(-12*dt)); velocity = (height-previous)/dt
            time = min(duration,time+dt); remaining -= dt
            for gate in gates where outcomes[gate.id] == nil {
                let start = gate.crossingTime-overlapTime, end = gate.crossingTime+overlapTime
                let center = centerY(of: gate)
                if time>=start && time<=end+dt &&
                    (min(previous,height)-birdHalfHeight < center-gapHeight/2 || max(previous,height)+birdHalfHeight > center+gapHeight/2) {
                    resolve(gate,outcome:.bumped)
                }
                if !failed && time>=end && outcomes[gate.id] == nil { resolve(gate,outcome:.passed) }
            }
            if failed { break }
            for food in foods where !collected.contains(food.id) {
                let dx = abs(foodX(food)-birdX)*viewportAspect
                let radius = foodPickupRadius(food)
                if dx <= birdHalfHeight+radius && abs(foodY(food)-height)<=birdHalfHeight+radius {
                    pickupX = foodX(food); pickupY = foodY(food)
                    collected.insert(food.id); foodScore += food.kind.points; lastFood = food.kind; foodTime = time
                }
            }
        }
        if duration-time<1e-8 { time = duration }
    }
    private mutating func resolve(_ gate: Gate, outcome: Outcome) {
        outcomes[gate.id] = outcome; resolved += 1; lastOutcome = outcome; eventTime = time
        if outcome == .passed { passed += 1; streak += 1; bestStreak = max(bestStreak,streak) }
        else { streak = 0; lostLives += 1; collisionTime = time }
    }
}
