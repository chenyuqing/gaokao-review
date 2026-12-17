import Foundation

public enum TrackingProfile: String, Codable, CaseIterable, Sendable {
    case upperBody, fullBody, head
    public var title: String { self == .head ? "头部 · 飞行" : self == .upperBody ? "上半身 · 近距离" : "全身 · 进阶" }
    public var recordTitle: String { self == .head ? "头部体感" : self == .upperBody ? "上半身体感" : "全身体感" }
    public var readyHint: String { self == .head ? "脸部入镜即可" : self == .upperBody ? "让双肩入镜" : "全身入镜" }
    public var framing: String { self == .head ? "手机或相机固定在面前，脸部入镜即可。头部轻轻上下移动控制高度，保持自然朝向；不用拍到肩膀、手脚。" : self == .upperBody ? "固定手机，让双肩留在小窗内。侧伸展时双手可以出画。其他动作按画面提示调整取景。" : "双肩、髋部、膝盖和脚踝都需清晰入镜。" }
    public var resetInstruction: String { self == .upperBody ? "双手自然放下" : "先自然站起" }
    public var repetitionLabel: String { self == .upperBody ? "交替抬手" : "交替抬膝" }
    public var holdLabel: String { self == .upperBody ? "双手抬起" : "完整屈膝" }
    public func instruction(_ challenge: Challenge) -> String {
        guard self == .upperBody else { return challenge.instruction }
        switch challenge {
        case .exercise(let move): return move.instruction
        case .lane(-1): return "向左轻移一点"
        case .lane(1): return "向右轻移一点"
        case .lane: return "回到中间"
        case .duck: return "两只手一起抬到肩膀旁"
        case .steps: return "左手、右手轮流抬"
        }
    }
    public func symbol(_ challenge: Challenge) -> String {
        guard self == .upperBody else { return challenge.symbol }
        switch challenge { case .duck, .steps: return "hand.raised.fill"; default: return challenge.symbol }
    }
}

public enum Joint: String, CaseIterable, Codable, Sendable {
    case nose, neck, leftShoulder, rightShoulder, leftElbow, rightElbow
    case leftWrist, rightWrist, leftHip, rightHip, leftKnee, rightKnee, leftAnkle, rightAnkle
}

public struct BodyPoint: Codable, Sendable, Equatable {
    public var x: Double
    public var y: Double
    public var confidence: Double
    public init(_ x: Double, _ y: Double, confidence: Double = 1) {
        self.x = x; self.y = y; self.confidence = confidence
    }
}

public struct PoseFrame: Codable, Sendable {
    public var points: [Joint: BodyPoint]
    public var timestamp: Double
    public var personCount: Int
    public var heads: [HeadObservation]?
    public init(points: [Joint: BodyPoint], timestamp: Double, personCount: Int = 1, heads: [HeadObservation]? = nil) {
        self.points = points; self.timestamp = timestamp; self.personCount = personCount; self.heads = heads
    }
    public var isUsable: Bool {
        let required: [Joint] = [.leftShoulder, .rightShoulder, .leftHip, .rightHip,
                                 .leftKnee, .rightKnee, .leftAnkle, .rightAnkle]
        return personCount == 1 && required.allSatisfy {
            guard let p = points[$0] else { return false }
            return p.confidence >= 0.4 && p.x > 0.025 && p.x < 0.975 && p.y > 0.025 && p.y < 0.975
        }
    }
}

public struct BodyControl: Sendable {
    public var lane = 0
    public var ducking = false
    public var squatCompleted = false
    public var stepCompleted = false
    public var swingCompleted = false
    public var poseKnown = true
    public var duckStateKnown = true
    public var training: TrainingSignal?
    public var flightHeight: Double?
    public init(lane: Int = 0, ducking: Bool = false, squatCompleted: Bool = false, stepCompleted: Bool = false,
                swingCompleted: Bool = false, training: TrainingSignal? = nil,
                flightHeight: Double? = nil, poseKnown: Bool = true, duckStateKnown: Bool = true) {
        self.lane = lane; self.ducking = ducking
        self.squatCompleted = squatCompleted; self.stepCompleted = stepCompleted
        self.swingCompleted = swingCompleted; self.poseKnown = poseKnown; self.duckStateKnown = duckStateKnown
        self.flightHeight = flightHeight; self.training = training
    }
}

public struct Calibration: Sendable {
    public var centerX: Double
    public var hipY: Double
    public var shoulderWidth: Double
    public var torsoLength: Double
    public var legLength: Double
    public var leftKneeY: Double
    public var rightKneeY: Double
}

/// The detector recognizes game inputs, not exercise form, joint health, or calories.
/// Coordinates match the mirrored preview; origin is bottom left.
public struct PoseInterpreter {
    public private(set) var profile: TrackingProfile
    public private(set) var calibration: Calibration?
    public private(set) var calibrationProgress = 0.0
    public private(set) var control = BodyControl(poseKnown: false, duckStateKnown: false)
    public private(set) var isTracking = false
    public private(set) var hint = "站到画面中，让肩膀、膝盖和脚踝完整入镜"
    public private(set) var lastTimestamp: Double?
    private var samples: [Calibration] = []
    private var calibrationStart: Double?
    private var smooth: [Joint: BodyPoint] = [:]
    private var squatArmed = false
    private var leftRaised = false
    private var rightRaised = false
    private var lastStepSide: Bool?
    private var lastStepTime = -Double.infinity
    private var pendingStepSide: Bool?
    private var trainingRecognizer = TrainingRecognizer()
    private var trainingContext = ""
    public mutating func setTraining(_ move: TrainingMove?, context: String, difficulty: RecognitionDifficulty = .hard) {
        if trainingContext != context || trainingRecognizer.move != move || trainingRecognizer.difficulty != difficulty {
            trainingContext = context; trainingRecognizer = TrainingRecognizer(move: move, difficulty: difficulty)
        }
    }
    private var swingRecognizer = SwingRecognizer()
    private var headMotion = HeadMotion()
    private let requiresLateralRoom: Bool
    private let occlusionGrace: Double
    private var lastUpperVisible: Double?
    private var upperCalibrationDuration = 0.0
    private var upperTracker = UpperBodyTracker()
    private var upperCenterX: Double?
    public var swingWristVisible: Bool { control.poseKnown && swingRecognizer.wristVisible }

    public init(profile: TrackingProfile = .fullBody, requiresLateralRoom: Bool = true, occlusionGrace: Double = 0) {
        self.profile = profile
        self.requiresLateralRoom = requiresLateralRoom
        self.occlusionGrace = occlusionGrace.isFinite ? max(0, min(0.4, occlusionGrace)) : 0
        hint = profile.framing
    }
    public mutating func reset() { self = PoseInterpreter(profile: profile, requiresLateralRoom: requiresLateralRoom, occlusionGrace: occlusionGrace) }
    public mutating func setProfile(_ value: TrackingProfile) { self = PoseInterpreter(profile: value, requiresLateralRoom: requiresLateralRoom, occlusionGrace: occlusionGrace) }

    public mutating func invalidateTracking() {
        headMotion.invalidate(); trainingRecognizer.invalidate()
        isTracking = false; control = BodyControl(poseKnown: false, duckStateKnown: false); smooth = [:]
        squatArmed = false; leftRaised = false; rightRaised = false
        lastStepSide = nil; lastStepTime = -.infinity
        pendingStepSide = nil; swingRecognizer.invalidateTracking(); trainingRecognizer.invalidate()
        lastUpperVisible = nil; upperCalibrationDuration = 0; upperCenterX = nil
        if calibration == nil { samples = []; calibrationStart = nil; calibrationProgress = 0 }
        hint = profile == .head ? "请让脸部回到画面中，小鸟会等你" : profile == .upperBody ? "请让脸部或一侧肩膀回到画面中，无需后退" : "没有看清全身，调整站位后继续"
    }

    /// Both camera clients route live frames here. Only the collection stage uses
    /// the shorter steering distance, including when no training move is active.
    public mutating func consume(_ frame: PoseFrame, for engine: GameEngine, difficulty: RecognitionDifficulty) -> BodyControl {
        let playing = engine.state == .playing
        setTraining(playing && !engine.warmingUp ? engine.activeTrainingMove : nil,
                    context: engine.trainingContext, difficulty: difficulty)
        return consume(frame, steering: playing && engine.isCoinRun ? difficulty : nil)
    }

    public mutating func consume(_ frame: PoseFrame) -> BodyControl {
        consume(frame, steering: nil)
    }

    private mutating func consume(_ frame: PoseFrame, steering: RecognitionDifficulty?) -> BodyControl {
        guard frame.timestamp.isFinite else { control = controlWithoutEvents(); return control }
        if let lastTimestamp, frame.timestamp <= lastTimestamp { control = controlWithoutEvents(); return control }
        if let lastTimestamp, frame.timestamp - lastTimestamp > 0.6 { invalidateTracking() }
        lastTimestamp = frame.timestamp
        if profile == .head {
            headMotion.consume(frame)
            isTracking = headMotion.isTracking; control = headMotion.control
            calibrationProgress = headMotion.progress; hint = headMotion.hint
            calibration = headMotion.neutral.map {
                Calibration(centerX: $0.x, hipY: $0.y, shoulderWidth: $0.width, torsoLength: $0.height,
                            legLength: 0, leftKneeY: 0, rightKneeY: 0)
            }
            return control
        }
        if trainingRecognizer.move != nil { return consumeTraining(frame) }
        if profile == .upperBody { return consumeUpper(frame, steering: steering) }
        guard frame.isUsable else {
            invalidateTracking()
            if frame.personCount > 1 { hint = "画面里请只保留一位玩家" }
            return control
        }
        isTracking = true
        for (joint, point) in frame.points {
            if let old = smooth[joint] {
                smooth[joint] = BodyPoint(old.x * 0.6 + point.x * 0.4,
                                          old.y * 0.6 + point.y * 0.4, confidence: point.confidence)
            } else { smooth[joint] = point }
        }
        // Use raw points for calibration so a drifting player cannot pass by smoothing alone.
        let p = frame.points
        let hip = (p[.leftHip]!.y + p[.rightHip]!.y) / 2
        let shoulder = (p[.leftShoulder]!.y + p[.rightShoulder]!.y) / 2
        let width = abs(p[.leftShoulder]!.x - p[.rightShoulder]!.x)
        let ankle = (p[.leftAnkle]!.y + p[.rightAnkle]!.y) / 2
        let center = (p[.leftHip]!.x + p[.rightHip]!.x) / 2
        guard width > 0.07, shoulder - hip > 0.08, hip - ankle > 0.15 else {
            invalidateTracking(); hint = "正对相机站立，向后退一点，让全身入镜"; return control
        }
        if calibration == nil {
            let sample = Calibration(centerX: center, hipY: hip, shoulderWidth: width,
                                     torsoLength: shoulder - hip, legLength: hip - ankle,
                                     leftKneeY: p[.leftKnee]!.y, rightKneeY: p[.rightKnee]!.y)
            if let first = samples.first,
               abs(first.centerX - center) > width * 0.12 || abs(first.hipY - hip) > 0.025 {
                samples = []; calibrationStart = nil
            }
            if calibrationStart == nil { calibrationStart = frame.timestamp }
            samples.append(sample)
            calibrationProgress = min(1, (frame.timestamp - calibrationStart!) / 2.5)
            hint = "自然站直，保持不动 \(Int(ceil(max(0, 2.5 - frame.timestamp + calibrationStart!)))) 秒"
            if calibrationProgress >= 1, samples.count >= 15 {
                let n = Double(samples.count)
                calibration = Calibration(
                    centerX: samples.map(\.centerX).reduce(0,+) / n,
                    hipY: samples.map(\.hipY).reduce(0,+) / n,
                    shoulderWidth: samples.map(\.shoulderWidth).reduce(0,+) / n,
                    torsoLength: samples.map(\.torsoLength).reduce(0,+) / n,
                    legLength: samples.map(\.legLength).reduce(0,+) / n,
                    leftKneeY: samples.map(\.leftKneeY).reduce(0,+) / n,
                    rightKneeY: samples.map(\.rightKneeY).reduce(0,+) / n)
                samples = []; hint = "校准完成，可以出发了"
            }
            control = BodyControl(duckStateKnown: false)
            return control
        }
        let b = calibration!
        let sx = (smooth[.leftHip]!.x + smooth[.rightHip]!.x) / 2
        let sy = (smooth[.leftHip]!.y + smooth[.rightHip]!.y) / 2
        let lane = resolveLane(offset: sx - b.centerX, baseline: b, steering: steering,
                               entry: b.shoulderWidth * 0.55, release: b.shoulderWidth * 0.30)

        let drop = (b.hipY - sy) / b.torsoLength
        var ducking = control.ducking
        var squat = false
        if drop > 0.28 { ducking = true; squatArmed = true }
        else if drop < 0.12 {
            ducking = false
            if squatArmed { squat = true; squatArmed = false }
        }
        // Subtract hip translation: bending down or moving the whole body must not count as steps.
        let hipDelta = sy - b.hipY
        let ll = (smooth[.leftKnee]!.y - b.leftKneeY - hipDelta) / b.legLength
        let rr = (smooth[.rightKnee]!.y - b.rightKneeY - hipDelta) / b.legLength
        var step = false
        if ll < 0.07 { leftRaised = false }
        if rr < 0.07 { rightRaised = false }
        if !ducking, frame.timestamp - lastStepTime > 0.28 {
            if ll > 0.17, rr < 0.12, !leftRaised, lastStepSide != true {
                step = true; leftRaised = true; lastStepSide = true
            } else if rr > 0.17, ll < 0.12, !rightRaised, lastStepSide != false {
                step = true; rightRaised = true; lastStepSide = false
            }
        }
        if step { lastStepTime = frame.timestamp }
        control = BodyControl(lane: lane, ducking: ducking, squatCompleted: squat, stepCompleted: step,
                              swingCompleted: swingRecognizer.consume(frame))
        control.training = trainingRecognizer.consume(frame)
        hint = control.training?.hint ?? (ducking ? "已识别 · 屈膝" : (step ? "已识别 · 踏步" : "全身追踪中"))
        return control
    }

    /// Presence is the same before and after the warmup. Vision can see a face
    /// without returning a body pose; missing exercise joints must not turn a
    /// visible player into a lost player or restart the recovery countdown.
    private mutating func consumeTraining(_ frame: PoseFrame) -> BodyControl {
        guard let reference = observeUpperPresence(frame) else { return control }
        // Standard moves use actual joints, not the presence anchor. A face /
        // shoulder anchor switch alone must not erase a visible arm cycle.
        if reference.sourceChanged && trainingRecognizer.move?.usesStandardForm != true { clearInputContinuity() }
        lastUpperVisible = frame.timestamp; isTracking = true
        let signal = trainingRecognizer.consume(frame)
        control = BodyControl(training: signal, duckStateKnown: false)
        hint = signal?.hint ?? "已看到你，调整取景后跟随示范"
        return control
    }

    private mutating func clearInputContinuity() {
        smooth = [:]; squatArmed = false; leftRaised = false; rightRaised = false
        pendingStepSide = nil; swingRecognizer.invalidateTracking(); trainingRecognizer.invalidate()
    }

    /// On a short detector gap retain session readiness, but supply unknown
    /// input and discard gesture continuity. Never invent a return or a rep.
    private mutating func observeUpperPresence(_ frame: PoseFrame) -> UpperBodyReference? {
        guard let reference = upperTracker.observe(frame) else {
            if frame.personCount >= 0, frame.personCount <= 1, (frame.heads?.count ?? 0) <= 1, let lastUpperVisible, occlusionGrace > 0,
               frame.timestamp - lastUpperVisible <= occlusionGrace {
                // Keep readiness across a brief missed detection, never invent a
                // pose or join wrist motion across the gap. Owners freeze play
                // while poseKnown is false and can only start on a fresh pose.
                control = BodyControl(lane: control.lane, poseKnown: false, duckStateKnown: false)
                clearInputContinuity()
                hint = "短暂遮挡，游戏会等你"
                return nil
            }
            invalidateTracking()
            if frame.personCount > 1 || (frame.heads?.count ?? 0) > 1 { hint = "画面里请只保留一位玩家" }
            else { hint = "还没看到你，让脸部或一侧肩膀入镜即可，不用往远处站" }
            return nil
        }
        return reference
    }

    private func resolveLane(offset: Double, baseline: Calibration, steering: RecognitionDifficulty?,
                             entry: Double, release: Double) -> Int {
        var enter = entry, leave = release
        if let steering {
            // Wide lenses shrink the player's apparent width. Cap travel for close
            // framing too, without increasing an already smaller edge threshold.
            let easy = steering == .easy
            let distance = baseline.shoulderWidth * (easy ? 0.08 : 0.14)
            enter = min(entry, max(0.012, min(distance, easy ? 0.025 : 0.045)))
            leave = enter * 0.60
        }
        if offset < -enter { return -1 }
        if offset > enter { return 1 }
        if abs(offset) < leave { return 0 }
        return control.lane
    }

    private mutating func consumeUpper(_ frame: PoseFrame, steering: RecognitionDifficulty?) -> BodyControl {
        func visible(_ joint: Joint) -> BodyPoint? {
            UpperBodyTracker.visible(joint, in: frame)
        }
        guard let reference = observeUpperPresence(frame) else { return control }
        let width = reference.width, center = reference.centerX, shoulderY = reference.shoulderY
        if reference.sourceChanged { clearInputContinuity() }
        let validDelta = control.poseKnown ? min(0.2, max(0, frame.timestamp - (lastUpperVisible ?? frame.timestamp))) : 0
        lastUpperVisible = frame.timestamp
        isTracking = true
        for joint in [Joint.leftShoulder,.rightShoulder,.leftWrist,.rightWrist,.leftElbow,.rightElbow] {
            guard let p = visible(joint) else { smooth.removeValue(forKey: joint); continue }
            if let old = smooth[joint] { smooth[joint] = BodyPoint(old.x*0.35+p.x*0.65, old.y*0.35+p.y*0.65, confidence:p.confidence) }
            else { smooth[joint] = p }
        }
        if calibration == nil {
            if let first = samples.first, abs(center-first.centerX) > max(width*0.25,0.035) { samples=[]; calibrationStart=nil; upperCalibrationDuration=0 }
            if calibrationStart == nil { calibrationStart = frame.timestamp }
            samples.append(Calibration(centerX:center,hipY:shoulderY,shoulderWidth:width,torsoLength:0,legLength:0,leftKneeY:0,rightKneeY:0))
            upperCalibrationDuration += validDelta
            let calibratedTime = occlusionGrace > 0 ? upperCalibrationDuration : frame.timestamp-calibrationStart!
            calibrationProgress = min(1,(calibratedTime + 1e-9)/0.8)
            hint = "已看到你，保持自然姿势片刻"
            if calibrationProgress >= 1 && samples.count >= 5 {
                let n = Double(samples.count)
                calibration = Calibration(centerX:samples.map(\.centerX).reduce(0,+)/n,hipY:shoulderY,
                    shoulderWidth:samples.map(\.shoulderWidth).reduce(0,+)/n,torsoLength:0,legLength:0,leftKneeY:0,rightKneeY:0)
                samples=[]; hint = "上半身已就绪，不用再后退"
            }
            control = BodyControl(duckStateKnown: false)
            return control
        }
        let baseline = calibration!
        let x = upperCenterX.map { $0 * 0.35 + center * 0.65 } ?? center
        upperCenterX = x
        let offset = x-baseline.centerX
        // Close framing leaves less room to move before a shoulder exits the image.
        // Keep the trigger inside that space instead of asking the player to step away.
        let room = max(0, min(baseline.centerX-baseline.shoulderWidth/2-0.01,
                              0.99-baseline.centerX-baseline.shoulderWidth/2))
        let switchDistance = max(0.008, min(baseline.shoulderWidth*0.22, room*0.6))
        let lane = resolveLane(offset: offset, baseline: baseline, steering: steering,
                               entry: switchDistance, release: switchDistance * 0.55)
        // Wrist at shoulder height is enough; elbows can also prove a raised arm.
        // Missing arms are unknown, never treated as a completed lowering gesture.
        func raised(wrist: Joint, elbow: Joint, shoulder: Joint, previous: Bool) -> Bool? {
            let sy = smooth[shoulder]?.y ?? shoulderY
            if let p = smooth[wrist] {
                if p.y > sy-width*0.10 { return true }
                if p.y < sy-width*0.26 { return false }
                return previous
            }
            if let p = smooth[elbow] {
                if p.y > sy-width*0.05 { return true }
                if p.y < sy-width*0.25 { return false }
                return previous
            }
            return nil
        }
        let l = raised(wrist:.leftWrist,elbow:.leftElbow,shoulder:.leftShoulder,previous:leftRaised)
        let r = raised(wrist:.rightWrist,elbow:.rightElbow,shoulder:.rightShoulder,previous:rightRaised)
        let wasLeft = leftRaised, wasRight = rightRaised
        var step = false, completed = false
        if let l, let r, !reference.sourceChanged {
            if l && r { squatArmed = true }
            if !l && !r && squatArmed { completed = true; squatArmed = false }
            // During a natural hand swap, smoothing can briefly see both arms
            // raised. Count the completed swap when the other arm comes down.
            // An arm returning after occlusion first establishes a new baseline.
            if control.duckStateKnown {
                if l && !r && (!wasLeft || wasRight) && lastStepSide != true { pendingStepSide = true }
                else if r && !l && (!wasRight || wasLeft) && lastStepSide != false { pendingStepSide = false }
            }
            if let pending = pendingStepSide {
                let stillRaised = pending ? (l && !r) : (r && !l)
                if !stillRaised { pendingStepSide = nil }
                else if frame.timestamp-lastStepTime > 0.3 {
                    step = true; lastStepSide = pending; pendingStepSide = nil
                }
            }
        } else { squatArmed = false; pendingStepSide = nil }
        leftRaised = l ?? leftRaised; rightRaised = r ?? rightRaised
        if step { lastStepTime = frame.timestamp }
        let duckKnown = l != nil && r != nil
        control = BodyControl(lane:lane,ducking:l == true && r == true,
                              squatCompleted:completed,stepCompleted:step,swingCompleted:swingRecognizer.consume(frame, reference: reference),
                              training:trainingRecognizer.consume(frame),duckStateKnown:duckKnown)
        hint = control.training?.hint ?? (l == nil || r == nil ? "已跟上你 · 左右轻移即可；抬手关卡再让手腕入镜" : (control.ducking ? "已识别 · 双手抬起" : step ? "已识别 · 交替抬手" : "近距离追踪中"))
        return control
    }

    private func controlWithoutEvents() -> BodyControl {
        BodyControl(lane: control.lane, ducking: control.ducking, training: control.training?.withoutEvent,
                    flightHeight: control.flightHeight, poseKnown: control.poseKnown, duckStateKnown: control.duckStateKnown)
    }
}
