import Foundation

public enum QuestActivity: String, Codable, CaseIterable, Sendable {
    case journey, pickleball, flyingBird
    // Keep the retired raw value decodable for existing activity records.
    public var isAvailable: Bool { self != .pickleball }
    public var title: String { self == .flyingBird ? "Flying Bird 飞鸟" : self == .pickleball ? "匹克球练习" : "城市旅程" }
}

public enum InputMode: String, Codable, CaseIterable { case camera, keyboard }
public enum Intensity: String, Codable, CaseIterable {
    case relaxed, standard
    public var title: String { self == .relaxed ? "轻松探索" : "标准冒险" }
    public var gateCount: Int { self == .relaxed ? 10 : 15 }
    public var stepTarget: Int { self == .relaxed ? 32 : 56 }
    public var gateDuration: Double { self == .relaxed ? 4.5 : 3.6 }
}
public enum RunState: String { case ready, playing, resting, paused, trackingLost, finished }
public enum Challenge: Equatable {
    case lane(Int), duck, steps, exercise(TrainingMove)
    public var instruction: String {
        switch self {
        case .exercise(let move): return move.instruction
        case .lane(-1): return "向左侧移"
        case .lane(1): return "向右侧移"
        case .lane: return "回到中间"
        case .duck: return "屈膝通过"
        case .steps: return "交替抬膝，继续前行"
        }
    }
    public var symbol: String {
        switch self { case .exercise: return "figure.strengthtraining.functional"; case .lane(-1): return "arrow.left"; case .lane(1): return "arrow.right"
        case .lane: return "arrow.down.to.line"; case .duck: return "figure.flexibility"; case .steps: return "figure.walk" }
    }
}
public enum QuestStage: Int, CaseIterable {
    case approach, passage, generator, sentinel
    public var title: String { ["小物街道", "穿过拱廊", "沿途前行", "地标巡游"][rawValue] }
    public var subtitle: String { ["身体左右移动换道，收集前方小物", "提示到来时屈膝，通过后自然站起", "交替抬起左右膝，让旅程向前推进", "跟随路标，将三个动作连成一段旅程"][rawValue] }
    public var symbol: String { ["arrow.left.and.right", "figure.flexibility", "bolt.fill", "sparkles"][rawValue] }
}

public struct RunSummary: Codable, Identifiable, Equatable {
    public var id: UUID
    public var date: Date
    public var cityID: String?
    public var mode: InputMode
    public var score: Int
    public var successes: Int
    public var attempts: Int
    public var steps: Int
    public var squats: Int
    public var seconds: Double
    public var bestCombo: Int
    public var trackingProfile: TrackingProfile?
    public var coins: Int?
    public var activity: QuestActivity?
    public var returns: Int?
    public var flightGates: Int?
    public var birdLevel: BirdLevel?
    public var birdDifficulty: BirdDifficulty?
    public var birdAvatar: BirdAvatar?
    public var birdCollection: BirdCollection?
    public var flightFoodCount: Int?
    public var flightFoodScore: Int?
    public var flightStars: Int?
    public var flightCompleted: Bool?
    public var trainingCounts: [String: Int]?
    public var trainingSeconds: Double?
    public var trainingEquipment: TrainingEquipment?
    public var jogPlannedIntervals: Int?
    public var jogActiveSeconds: Double?
    public var journeyStyle: JourneyStyle?
    public init(id: UUID = UUID(), date: Date = Date(), cityID: String = "istanbul", mode: InputMode, score: Int, successes: Int,
                attempts: Int, steps: Int, squats: Int, seconds: Double, bestCombo: Int, trackingProfile: TrackingProfile? = nil, coins: Int? = nil, activity: QuestActivity? = nil, returns: Int? = nil, flightGates: Int? = nil,
                birdLevel: BirdLevel? = nil, birdDifficulty: BirdDifficulty? = nil,
                birdAvatar: BirdAvatar? = nil, birdCollection: BirdCollection? = nil,
                flightFoodCount: Int? = nil, flightFoodScore: Int? = nil,
                flightStars: Int? = nil, flightCompleted: Bool? = nil,
                trainingCounts: [String: Int]? = nil, trainingSeconds: Double? = nil, trainingEquipment: TrainingEquipment? = nil, journeyStyle: JourneyStyle? = nil, jogPlannedIntervals: Int? = nil, jogActiveSeconds: Double? = nil) {
        self.id = id; self.date = date; self.cityID = cityID; self.mode = mode; self.score = score
        self.successes = successes; self.attempts = attempts; self.steps = steps
        self.squats = squats; self.seconds = seconds; self.bestCombo = bestCombo; self.trackingProfile = trackingProfile; self.coins = coins; self.activity = activity; self.returns = returns
        self.flightGates = flightGates; self.birdLevel = birdLevel; self.birdDifficulty = birdDifficulty
        self.birdAvatar = birdAvatar; self.birdCollection = birdCollection
        self.flightFoodCount = flightFoodCount; self.flightFoodScore = flightFoodScore
        self.flightStars = flightStars; self.flightCompleted = flightCompleted
        self.trainingCounts = trainingCounts; self.trainingSeconds = trainingSeconds; self.trainingEquipment = trainingEquipment; self.journeyStyle = journeyStyle
        self.jogPlannedIntervals = jogPlannedIntervals; self.jogActiveSeconds = jogActiveSeconds
    }
}

/// A deterministic, clock-driven game model. Capture/AI never owns the game clock.
public struct GameEngine {
    public private(set) var runner = CoinRun()
    public private(set) var activity = QuestActivity.journey
    public var isPickleball: Bool { activity == .pickleball }
    public var isFlyingBird: Bool { activity == .flyingBird }
    public private(set) var flight = BirdFlight()
    public private(set) var pickleball = PickleballDrill(intensity: .relaxed)
    public private(set) var pickleballRound = 0
    public private(set) var pickleballHits = 0
    public var isCoinRun: Bool { activity == .journey && cityID == "istanbul" && stage == .approach }
    public var isSlowJog: Bool { activity == .journey && cityID == "shanghai" }
    public private(set) var jogIntervals = 2
    public private(set) var jogInterval = 0
    public private(set) var jogSeconds = 0.0
    public private(set) var jogTotalSeconds = 0.0
    public private(set) var includeJumps = false
    public var jogRemaining: Int { max(0, Int(ceil(300-jogSeconds))) }
    public var jogLabel: String { "第 \(jogInterval+1)/\(jogIntervals) 段 · \(jogRemaining/60):\(String(format: "%02d", jogRemaining%60))" }
    public var coins: Int { runner.collected }
    public private(set) var state = RunState.ready
    public private(set) var stage = QuestStage.approach
    public private(set) var intensity = Intensity.relaxed
    public private(set) var mode = InputMode.keyboard
    public private(set) var trackingProfile = TrackingProfile.fullBody
    public private(set) var cityID = "istanbul"
    public private(set) var runID = UUID()
    public private(set) var control = BodyControl()
    public private(set) var challenge = Challenge.lane(-1)
    public private(set) var gateProgress = 0.0
    public private(set) var completed = 0
    public private(set) var score = 0
    public private(set) var combo = 0
    public private(set) var bestCombo = 0
    public private(set) var successes = 0
    public private(set) var attempts = 0
    public private(set) var steps = 0
    public private(set) var squats = 0
    public private(set) var generatorSteps = 0
    public private(set) var gateSteps = 0
    public private(set) var elapsed = 0.0
    public private(set) var restRemaining = 12.0
    public private(set) var feedback = "准备好，去发现一座城市"
    public private(set) var eventSerial = 0
    public private(set) var lastSuccess = false
    private var previousState = RunState.playing
    private var trackingAvailable = true
    private var gateTime = 0.0
    private var warmupTime = 1.5
    private var matchedTime = 0.0
    private var needsStand = false
    private var stoodSinceLastDuck = true
    public private(set) var journeyStyle = JourneyStyle.training
    public var usesTraining: Bool { activity == .journey && journeyStyle == .training && !isSlowJog }
    public var journeySections: [String] { isSlowJog ? (0..<jogIntervals).map { "第 \($0+1) 段 · 5分钟" } : trainingPlan.sections }
    public private(set) var trainingEquipment = TrainingEquipment.bodyweight
    public private(set) var trainingRepetitions = 0
    public private(set) var trainingHold = 0.0
    public private(set) var trainingCounts: [String: Int] = [:]
    public private(set) var trainingSeconds = 0.0
    public private(set) var lessonTime = 0.0
    private var trainingInputAge = 0.0
    public var trainingPlan: CityTrainingPlan { CityTrainingPlan(cityID: cityID, profile: trackingProfile) }
    public var trainingSets: [TrainingSet] { usesTraining && !isCoinRun ? trainingPlan.sets(stage: stage, intensity: intensity, includeJumps: includeJumps) : [] }
    public var trainingSet: TrainingSet? {
        guard usesTraining, !isCoinRun, completed < trainingSets.count else { return nil }
        return trainingSets[completed]
    }
    public var activeTrainingMove: TrainingMove? { trainingSet?.move }
    public var trainingContext: String { "\(runID)-\(stage.rawValue)-\(completed)-\(state)-\(warmingUp)" }
    public var trainingFraction: Double {
        guard let set = trainingSet else { return 0 }
        return min(1, (set.move.isHold ? trainingHold : Double(trainingRepetitions)) / Double(set.target))
    }
    public var trainingTotalRepetitions: Int { trainingCounts.values.reduce(0,+) }
    public mutating func applyTrainingPreview(holding: Bool = false, repetition: Bool = false) {
        guard mode == .keyboard, let move = activeTrainingMove else { return }
        apply(BodyControl(training: TrainingSignal(move: move, holding: holding, completed: repetition)))
    }
    public init() {}
    public var target: Int {
        if isSlowJog { return jogIntervals }; if isFlyingBird { return flight.total }; if isPickleball { return pickleball.total }
        if isCoinRun { return runner.total }
        if usesTraining { return trainingSets.count }
        return stage == .generator ? intensity.stepTarget : intensity.gateCount
    }
    public var stageProgress: Double {
        if isSlowJog { return min(1, jogSeconds/300) }; if isFlyingBird { return flight.progress }; if isPickleball { return pickleball.progress }
        if isCoinRun { return runner.progress }
        if usesTraining { return (Double(completed)+trainingFraction)/Double(max(1,target)) }
        return stage == .generator ? min(1,Double(generatorSteps)/Double(target)) : min(1,(Double(completed)+gateProgress)/Double(target))
    }
    public var totalProgress: Double { isSlowJog ? min(1, jogTotalSeconds/Double(jogIntervals*300)) : isFlyingBird ? flight.progress : isPickleball ? (Double(pickleballRound) + stageProgress) / 3 : (Double(stage.rawValue) + stageProgress) / 4 }
    public var isActive: Bool { [.playing, .resting, .paused, .trackingLost].contains(state) }
    /// Rest is deliberately independent of camera visibility, including a manually paused break.
    public var isRestBreak: Bool { state == .resting || (state == .paused && previousState == .resting) }
    public var gateRepetitionTarget: Int { trackingProfile == .upperBody ? 3 : 4 }
    public var warmingUp: Bool { warmupTime > 0 }
    public var countdown: Int { Int(ceil(warmupTime)) }
    public var needsToStand: Bool { !usesTraining && needsStand && !stoodSinceLastDuck }

    public mutating func start(mode: InputMode, intensity: Intensity, cityID: String = "istanbul", trackingProfile: TrackingProfile = .fullBody, activity: QuestActivity = .journey, pickleballStyle: PickleballDrill.Style = .threeLane,
                               birdLevel: BirdLevel = .istanbul, birdDifficulty: BirdDifficulty? = nil,
                               birdAvatar: BirdAvatar = .cockatiel, birdCollection: BirdCollection = .mixed, trainingEquipment: TrainingEquipment = .bodyweight, journeyStyle: JourneyStyle = .training, jogIntervals: Int = 2, includeJumps: Bool = false) {
        self = GameEngine(); self.trackingProfile = activity == .flyingBird ? .head : trackingProfile; self.mode = mode; self.intensity = intensity; self.cityID = cityID
        self.trainingEquipment = trainingEquipment; self.journeyStyle = journeyStyle
        self.jogIntervals = max(1, min(24, jogIntervals)); self.includeJumps = includeJumps
        runner = CoinRun(intensity: intensity)
        self.activity = activity; pickleball = PickleballDrill(intensity: intensity, style: pickleballStyle)
        flight = BirdFlight(intensity: intensity, level: birdLevel, difficulty: birdDifficulty, avatar: birdAvatar, collection: birdCollection)
        if activity == .flyingBird { self.cityID = birdLevel.rawValue }
        if activity == .flyingBird { control = BodyControl(flightHeight: mode == .keyboard ? 0.5 : nil, poseKnown: mode == .keyboard) }
        state = .playing; chooseChallenge()
    }
    public mutating func setBirdViewport(width: Double, height: Double, compact: Bool) {
        flight.setViewportAspect(BirdViewport(width: width, height: height, compact: compact).aspect)
    }
    public mutating func apply(_ input: BodyControl) {
        trackingAvailable = input.poseKnown
        guard state == .playing else { control.poseKnown = input.poseKnown; return }
        control = input
        trainingInputAge = 0
        if isFlyingBird { return }
        if isPickleball {
            guard input.poseKnown else { return }
            if warmupTime <= 0, input.swingCompleted, pickleball.swing(lane: input.lane) {
                pickleballHits += 1; successes += 1; attempts += 1; completed = pickleball.resolved
                combo = pickleball.streak; bestCombo = max(bestCombo, combo)
                let points = 100 + min(combo, 10) * 10
                score += points; eventSerial += 1; lastSuccess = true
                feedback = "回球成功！+\(points)"
            } else if warmupTime <= 0, input.swingCompleted {
                feedback = pickleball.feedback
            }
            return
        }
        if isSlowJog { if input.poseKnown && input.stepCompleted { steps += 1 }; return }
        // Lane collection uses the control above, without logging exercise gestures.
        if isCoinRun { return }
        if let set = trainingSet {
            guard !warmingUp, input.poseKnown, let signal = input.training,
                  signal.move == set.move, signal.visible else { return }
            if !set.move.isHold, signal.completed {
                trainingRepetitions += 1; trainingCounts[set.move.rawValue, default: 0] += 1
                if [.cardio, .heelCurl, .sideKneeLeft, .sideKneeRight].contains(set.move) { steps += 1 }
                if stage == .generator { generatorSteps += 1 }
                score += 25; lastSuccess = true; eventSerial += 1
                feedback = "\(set.move.title) \(trainingRepetitions) / \(set.target) 次"
                if trainingRepetitions >= set.target { finishTrainingSet() }
            }
            return
        }
        guard input.poseKnown else { return }
        if input.duckStateKnown && !input.ducking { stoodSinceLastDuck = true }
        if input.squatCompleted { squats += 1 }
        if input.stepCompleted {
            steps += 1
            if stage == .sentinel, challenge == .steps, warmupTime <= 0 { gateSteps += 1 }
            if stage == .generator, warmupTime <= 0 {
                generatorSteps += 1; score += 25; eventSerial += 1; lastSuccess = true
                feedback = "前行 \(generatorSteps) / \(target)"
                if generatorSteps >= target { endStage() }
            }
        }
    }
    public mutating func tick(_ delta: Double) {
        guard delta > 0, delta.isFinite else { return }
        let dt = min(delta, 0.2) // A suspended process must never fast-forward a hazard.
        if state == .resting {
            restRemaining = max(0, restRemaining - dt)
            if restRemaining <= 0 { continueAfterRest() }
            return
        }
        guard state == .playing else { return }
        if mode == .camera && !control.poseKnown { return }
        if isFlyingBird && (!control.poseKnown || control.flightHeight == nil || control.flightHeight?.isFinite != true) { return }
        elapsed += dt
        if warmupTime > 0 { warmupTime = max(0, warmupTime - dt); return }
        if isSlowJog {
            let gain = min(dt, 300-jogSeconds)
            jogSeconds += gain; jogTotalSeconds += gain; trainingSeconds += gain
            if jogSeconds >= 300-0.000001 {
                jogSeconds = 300; attempts += 1; successes += 1; score += 300; eventSerial += 1; lastSuccess = true
                if jogInterval+1 >= jogIntervals { state = .finished; feedback = "上海超慢跑完成 · \(jogIntervals*5) 分钟" }
                else { state = .resting; restRemaining = 30; feedback = "本段完成，休息30秒" }
            }
            return
        }
        if isFlyingBird {
            let before = flight.resolved, oldFoodScore = flight.foodScore, oldFoodCount = flight.foodCount
            let oldBumps = flight.lostLives
            flight.advance(dt, targetHeight: control.flightHeight)
            completed = flight.resolved
            let foodGain = flight.foodScore - oldFoodScore
            if foodGain > 0 {
                score += foodGain; eventSerial += flight.foodCount - oldFoodCount; lastSuccess = true
                feedback = "收集\(flight.lastFood?.title ?? "小物") +\(foodGain)"
            }
            if flight.resolved != before {
                attempts = flight.resolved; successes = flight.passed
                combo = flight.streak; bestCombo = flight.bestStreak
                eventSerial += flight.resolved - before; lastSuccess = flight.lastOutcome == .passed
                if lastSuccess { let points = 100 + min(combo, 10) * 10; score += points; feedback = "穿过了！+\(points)" }
                else { feedback = flight.difficulty == .practice ? "撞到柱子 · 练习不限生命 · 连击清零" : "撞到柱子 · 生命 −1 · \(flight.lifeLabel)" }
            }
            if flight.lostLives > oldBumps { lastSuccess = false }
            if flight.finished {
                state = .finished
                feedback = flight.failed ? "生命用完了，再试一次" : "抵达\(flight.level.city) · 收集 \(flight.foodCount) 件小物"
            }
            return
        }
        if isPickleball {
            let result = pickleball.advance(delta: dt, lane: control.lane)
            completed = pickleball.resolved; challenge = .lane(pickleball.targetLane)
            if result.misses > 0 {
                attempts += result.misses; combo = 0; lastSuccess = false; eventSerial += result.misses
                feedback = pickleball.feedback
            }
            if pickleball.finished { endStage() }
            return
        }
        if isCoinRun {
            let beforeResolved = runner.resolved, beforeCoins = runner.collected
            runner.advance(dt, lane:control.lane)
            let gains = runner.collected-beforeCoins
            if runner.resolved != beforeResolved {
                attempts += runner.resolved-beforeResolved; successes += gains; completed = runner.resolved
                combo = runner.streak; bestCombo = max(bestCombo,combo)
                if gains > 0 {
                    score += gains*10; eventSerial += gains; lastSuccess = true
                    feedback = "小物 +\(gains) · 已收集 \(coins) 枚"
                } else { lastSuccess = false; feedback = "跟随前方小物，换到对应跑道" }
            }
            challenge = .lane(runner.nextLane)
            if runner.finished { endStage() }
            return
        }
        if let set = trainingSet {
            lessonTime += dt
            if set.move.isHold, let signal = control.training, signal.move == set.move, signal.visible, signal.holding {
                let observed = mode == .camera ? min(dt, max(0, 0.25-trainingInputAge)) : dt
                let remaining = max(0, Double(set.target)-trainingHold)
                let gain = remaining <= observed + 0.000001 ? remaining : observed
                trainingHold += gain; trainingSeconds += gain
                if trainingHold + 0.000001 >= Double(set.target) { finishTrainingSet() }
            }
            trainingInputAge += dt
            return
        }
        if stage == .generator { return }
        gateTime += dt
        gateProgress = min(1, gateTime / intensity.gateDuration)
        let matched: Bool
        switch challenge {
        case .exercise: matched = false
        case .lane(let lane): matched = control.lane == lane && control.duckStateKnown && !control.ducking
        case .duck: matched = control.duckStateKnown && control.ducking && (!needsStand || stoodSinceLastDuck)
        case .steps: matched = gateSteps >= gateRepetitionTarget
        }
        matchedTime = matched ? matchedTime + dt : 0
        if gateProgress >= 1 {
            let won = challenge == .steps ? gateSteps >= gateRepetitionTarget : matchedTime >= 0.25
            attempts += 1; completed += 1; eventSerial += 1; lastSuccess = won
            if won {
                successes += 1; combo += 1; bestCombo = max(bestCombo, combo)
                score += 100 + min(combo, 10) * 10
                feedback = combo >= 3 ? "漂亮！\(combo) 连击" : "通过！+\(100 + min(combo,10)*10)"
            } else { combo = 0; feedback = "没关系，准备下一个" }
            if case .duck = challenge { needsStand = true; stoodSinceLastDuck = false }
            if completed >= target { endStage() }
            else { gateTime = 0; gateProgress = 0; matchedTime = 0; warmupTime = 1.2; chooseChallenge() }
        }
    }
    public mutating func pause() {
        if state == .trackingLost { state = .paused; return }
        guard state == .playing || state == .resting else { return }
        previousState = state; state = .paused
    }
    public mutating func loseTracking() {
        trackingAvailable = false
        guard state == .playing else { return }
        previousState = state; state = .trackingLost
        control = BodyControl(poseKnown: false, duckStateKnown: false); matchedTime = 0
    }
    public mutating func resume() {
        guard state == .paused || state == .trackingLost else { return }
        state = previousState
        // Start the current obstacle again, allowing time to return from the keyboard.
        if state == .playing {
            if activity == .journey && !isCoinRun { gateTime = 0; gateProgress = 0; matchedTime = 0; gateSteps = 0 }
            warmupTime = 2.5; control.training = nil
        }
    }
    public mutating func continueAfterRest() {
        guard state == .resting else { return }
        if isSlowJog {
            guard jogInterval+1 < jogIntervals else { return }
            jogInterval += 1; jogSeconds = 0; warmupTime = 0; state = .playing
            feedback = "跟随节拍轻轻跑 · " + jogLabel
            if mode == .camera && !trackingAvailable { loseTracking() }
            return
        }
        if isPickleball {
            guard pickleballRound < 2 else { return }
            pickleballRound += 1; pickleball = PickleballDrill(intensity: intensity, style: pickleball.style)
        } else {
            guard let next = QuestStage(rawValue: stage.rawValue + 1) else { return }
            stage = next
        }
        combo = 0; completed = 0; gateTime = 0; gateProgress = 0
        matchedTime = 0; needsStand = false; stoodSinceLastDuck = true
        warmupTime = 2.5; state = .playing; chooseChallenge()
        control = BodyControl()
        if mode == .camera && !trackingAvailable { loseTracking() }
    }
    public var summary: RunSummary? {
        guard state == .finished else { return nil }
        return RunSummary(id: runID, cityID: cityID, mode: mode, score: score, successes: successes, attempts: attempts,
                          steps: steps, squats: squats, seconds: elapsed, bestCombo: bestCombo, trackingProfile: trackingProfile, coins: activity == .journey && cityID == "istanbul" ? coins : nil, activity: activity, returns: isPickleball ? pickleballHits : nil, flightGates: isFlyingBird ? flight.passed : nil,
                          birdLevel: isFlyingBird ? flight.level : nil, birdDifficulty: isFlyingBird ? flight.difficulty : nil,
                          birdAvatar: isFlyingBird ? flight.avatar : nil, birdCollection: isFlyingBird ? flight.collection : nil,
                          flightFoodCount: isFlyingBird ? flight.foodCount : nil, flightFoodScore: isFlyingBird ? flight.foodScore : nil,
                          flightStars: isFlyingBird ? flight.stars : nil, flightCompleted: isFlyingBird ? flight.completedLevel : nil,
                          trainingCounts: activity == .journey ? trainingCounts : nil, trainingSeconds: activity == .journey ? trainingSeconds : nil, trainingEquipment: activity == .journey ? trainingEquipment : nil, journeyStyle: activity == .journey ? journeyStyle : nil, jogPlannedIntervals: isSlowJog ? jogIntervals : nil, jogActiveSeconds: isSlowJog ? jogTotalSeconds : nil)
    }
    private mutating func finishTrainingSet() {
        completed += 1; successes += 1; attempts += 1; combo += 1
        bestCombo = max(bestCombo, combo); score += 100; eventSerial += 1; lastSuccess = true
        feedback = "这一组完成，放松一下"
        trainingRepetitions = 0; trainingHold = 0; lessonTime = 0; control.training = nil
        if completed >= target { endStage() }
        else { warmupTime = 3; chooseChallenge() }
    }
    private mutating func endStage() {
        if isPickleball {
            if pickleballRound == 2 { state = .finished; feedback = "练习完成，共回击 \(pickleballHits) 球" }
            else { state = .resting; restRemaining = 20; feedback = "本轮完成，放松手臂" }
            return
        }
        if stage == .sentinel { state = .finished; feedback = "这座城市，留下了你的足迹" }
        else { state = .resting; restRemaining = 20; feedback = "区域完成，歇一会儿" }
    }
    private mutating func chooseChallenge() {
        gateSteps = 0; lessonTime = 0
        if isSlowJog { challenge = .steps; feedback = "跟随节拍轻轻跑 · " + jogLabel; return }
        if let set = trainingSet { challenge = .exercise(set.move); feedback = set.move.instruction; return }
        if isFlyingBird { feedback = "头部轻轻上下移动，带小鸟穿过空隙"; return }
        if isPickleball { challenge = .lane(pickleball.targetLane); feedback = pickleball.feedback; return }
        switch stage {
        case .approach: challenge = .lane(runner.nextLane); feedback = "左右换道，收集沿途小物"
        case .passage: challenge = .duck; feedback = trackingProfile.instruction(.duck)
        case .generator: challenge = .steps; feedback = trackingProfile.instruction(.steps)
        case .sentinel:
            let sequence: [Challenge] = [.lane(1), .duck, .lane(-1), .steps, .lane(0), .lane(1), .duck, .steps]
            challenge = sequence[completed % sequence.count]
        }
    }
}

public struct BirdBest: Codable, Equatable {
    public var score = 0
    public var stars = 0
    public var completions = 0
}
public struct QuestArchive: Codable {
    public var runs: [RunSummary] = []
    public private(set) var birdBests: [String: BirdBest] = [:]
    private func birdKey(_ level: BirdLevel, _ difficulty: BirdDifficulty, _ mode: InputMode) -> String {
        "\(level.rawValue)/\(difficulty.rawValue)/\(mode.rawValue)"
    }
    public func birdBest(level: BirdLevel, difficulty: BirdDifficulty, mode: InputMode) -> BirdBest {
        birdBests[birdKey(level, difficulty, mode)] ?? BirdBest()
    }
    private mutating func recordBird(_ run: RunSummary) {
        guard run.activity == .flyingBird, let level = run.birdLevel, let difficulty = run.birdDifficulty else { return }
        let key = birdKey(level, difficulty, run.mode)
        var best = birdBests[key] ?? BirdBest()
        best.score = max(best.score, run.score); best.stars = max(best.stars, run.flightStars ?? 0)
        if run.flightCompleted == true { best.completions += 1 }
        birdBests[key] = best
    }
    public init() {}
    private enum CodingKeys: String, CodingKey { case runs, birdBests }
    public init(from decoder: Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        runs = try values.decode([RunSummary].self, forKey: .runs)
        birdBests = try values.decodeIfPresent([String: BirdBest].self, forKey: .birdBests) ?? [:]
        if !values.contains(.birdBests) { for run in runs { recordBird(run) } }
    }
    public func isUnlocked(_ cityID: String, order: [String]) -> Bool {
        // All listed cities remain playable, including when reading older archives.
        order.contains(cityID)
    }
    public mutating func append(_ run: RunSummary) {
        guard !runs.contains(where: { $0.id == run.id }) else { return }
        recordBird(run)
        runs.insert(run, at: 0); runs = Array(runs.prefix(100))
    }
    public var exerciseRuns: [RunSummary] { runs.filter { $0.mode == .camera } }
    public var bestScore: Int { exerciseRuns.map(\.score).max() ?? 0 }
}
