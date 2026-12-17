import Foundation

public enum RecognitionDifficulty: String, Sendable {
    case easy, hard
    public static let preferenceKey = "recognitionDifficulty"
}

public struct TrainingRecognizer {
    public let difficulty: RecognitionDifficulty
    private var relaxedMotion = RelaxedMotion()
    public private(set) var move: TrainingMove?
    private var tracker = UpperBodyTracker()
    private var lastTime: Double?
    private var frameInterval = 0.0
    private var states = [Int: Int]()
    private var began = [Int: Double]()
    private var activeAt = [Int: Double]()
    private var phaseSince = [Int: Double]()
    private var lastCompletion: Double?
    private var briefOcclusion = [Int: (since: Double, frames: Int)]()
    private var fullMissingSince: Double?
    private var origins: [Int: [Double]] = [:]
    private var confirmedPeaks: [Int: Double] = [:]
    private var previousValues: [Int: Double] = [:]
    private var originSince: [Int: Double] = [:]
    private var lastSide: Int?
    private var reachDirection = 0
    private var fullReference: (hip: Double, floor: Double, width: Double, span: Double)?
    private var referenceSince: Double?
    private var fullPhase = 0
    private var fullBegan = 0.0
    private var kickSide: Int?
    public init(move: TrainingMove? = nil, difficulty: RecognitionDifficulty = .hard) {
        self.move = move
        self.difficulty = difficulty
    }
    public mutating func invalidate() {
        origins = [:]; originSince = [:]; confirmedPeaks = [:]; previousValues = [:]
        states = [:]; began = [:]; activeAt = [:]; briefOcclusion = [:]; phaseSince = [:]
        lastCompletion = nil; lastTime = nil; lastSide = nil
        reachDirection = 0
        relaxedMotion = RelaxedMotion()
        fullReference = nil; referenceSince = nil; fullPhase = 0; kickSide = nil; fullMissingSince = nil
    }
    public mutating func consume(_ frame: PoseFrame) -> TrainingSignal? {
        guard let move else { return nil }
        var result = TrainingSignal(move: move, visible: false)
        guard frame.timestamp.isFinite else { invalidate(); return result }
        if let lastTime, frame.timestamp <= lastTime { return result }
        if let lastTime, frame.timestamp - lastTime > 0.4 { invalidate() }
        frameInterval = lastTime.map { frame.timestamp - $0 } ?? 0
        lastTime = frame.timestamp
        if difficulty == .easy && move != .sideReach && (move.usesStandardForm || move.requiresFullBody) {
            return relaxedMotion.consume(frame, move: move)
        }
        if move.usesStandardForm { return consumeStandard(frame, move: move) }
        if move.requiresFullBody { return consumeFull(frame, move: move) }
        guard let ref = tracker.observe(frame) else { invalidate(); return result }
        if ref.sourceChanged { invalidate(); lastTime = frame.timestamp }
        func p(_ joint: Joint) -> BodyPoint? { UpperBodyTracker.visible(joint, in: frame) }
        let width = max(0.12, ref.width), sy = ref.shoulderY, cx = ref.centerX
        let wrists = [p(.leftWrist), p(.rightWrist)]
        let delta = min(0.085, max(0.025, width * 0.14))
        func inFrame(_ wrist: BodyPoint) -> Bool {
            wrist.x > 0.04 && wrist.x < 0.96 && wrist.y > 0.04 && wrist.y < 0.94
                && abs(wrist.x-cx) < min(0.43, max(0.14, width*0.65))
        }
        result.hint = move.visibilityHint
        if move.isHold {
            let side = move == .stretchLeft ? 0 : 1
            guard let wrist = wrists[side], inFrame(wrist) else { return result }
            result.visible = true
            // Bent elbow, hand in front of the shoulder. No sideways reach.
            result.holding = wrist.y-sy > -width*0.14 && wrist.y-sy < width*0.45
            result.hint = result.holding ? "已识别 · 保持即可，放下可休息" : "弯着手肘，把手抬到肩前"
            return result
        }
        if move == .ropePull || move == .armJack {
            guard let l = wrists[0], let r = wrists[1], inFrame(l), inFrame(r) else {
                clearCycle(2); return result
            }
            result.visible = true
            let values: [Double], starting: Bool, travel: Double
            if move == .ropePull {
                values = [abs(l.x-r.x)]
                starting = values[0] < width*0.70 && abs(l.y-sy) < width*0.50 && abs(r.y-sy) < width*0.50
                travel = min(0.14, max(0.05, width*0.25))
                // Both hands stay at chest height throughout the pull.
                guard abs(l.y-sy) < width*0.55, abs(r.y-sy) < width*0.55 else {
                    clearCycle(2); result.hint = "双手回到胸前，再小幅拉开"; return result
                }
            } else {
                values = [l.y-sy, r.y-sy]
                starting = values.allSatisfy { $0 > -width*0.50 && $0 < width*0.08 }
                travel = delta
            }
            result.completed = compactCycle(key: 2, values: values, starting: starting, travel: travel, time: frame.timestamp)
            result.hint = compactHint(key: 2, move: move)
            if result.completed { result.hint = "完成 1 次 · 继续" }
            return result
        }
        if move == .cardio, let l = wrists[0], let r = wrists[1],
           let lo = origins[0]?.first, let ro = origins[1]?.first,
           originSince[0] == nil, originSince[1] == nil,
           l.y-sy-lo >= delta, r.y-sy-ro >= delta {
            clearCycle(0); clearCycle(1)
            result.visible = true; result.hint = "一次抬一只手，先回到胸前"; return result
        }
        for side in 0..<2 {
            guard let wrist = wrists[side], inFrame(wrist) else { clearCycle(side); continue }
            result.visible = true
            let y = wrist.y-sy
            let starting = y > -width*0.50 && y < width*(move == .dumbbellPress ? 0.20 : 0.0)
            let completed = compactCycle(key: side, values: [y], starting: starting, travel: delta, time: frame.timestamp)
            if completed && (move != .cardio || lastSide != side) {
                result.completed = true; lastSide = side
            }
            // Prefer the side actually moving, or the next alternating side.
            if result.hint == move.visibilityHint || states[side] == 2 || (move == .cardio && lastSide != side) {
                result.hint = compactHint(key: side, move: move)
            }
        }
        if result.completed { result.hint = move == .cardio ? "完成 1 次 · 换另一只手" : "完成 1 次 · 继续" }
        return result
    }

    /// The easy setting rewards a small excursion, then waits for a partial
    /// return. Missing samples never count as motion or as a return.
    private struct RelaxedMotion {
        var origins = [Joint: BodyPoint]()
        var pending = Set<Joint>()
        var active: Joint?
        var lastCount = -Double.infinity
        var low = Double.infinity
        var peak = 0.0
        var missingSince: Double?
        mutating func consume(_ frame: PoseFrame, move: TrainingMove) -> TrainingSignal {
            var out = TrainingSignal(move: move, visible: false, hint: "让肩膀入镜，跟着示范轻轻动")
            func p(_ j: Joint) -> BodyPoint? { UpperBodyTracker.visible(j, in: frame) }
            let l = p(.leftShoulder), r = p(.rightShoulder)
            guard frame.personCount == 1, l != nil || r != nil else { self = Self(); return out }
            out.visible = true
            let width = l.flatMap { a in r.map { hypot(a.x-$0.x,a.y-$0.y) } } ?? 0.2
            let travel = min(0.045,max(0.015,width*0.12))
            let cooldown: Double
            switch move {
            case .punch,.heelCurl,.shoulderCircles: cooldown = 0.65
            case .squatKick,.squatJump,.deadlift,.sideKneeLeft,.sideKneeRight: cooldown = 1.45
            default: cooldown = 1.05
            }
            var joints: [Joint] = [.leftShoulder,.rightShoulder]
            switch move {
            case .hamstring,.deadlift: joints += [.leftHip,.rightHip]
            case .sideKneeLeft,.sideKneeRight,.heelCurl,.squatJump,.squatKick:
                joints += [.leftKnee,.rightKnee,.leftAnkle,.rightAnkle]
            default: joints += [.leftElbow,.rightElbow,.leftWrist,.rightWrist]
            }
            var motion = [Joint:Double]()
            for j in joints {
                guard let current = p(j) else { continue }
                let base = origins[j] ?? current
                origins[j] = base
                let dx = current.x-base.x, dy = current.y-base.y
                motion[j] = move.isHold ? -dy/travel : hypot(dx,dy)/travel
            }
            let moved = Set(motion.filter { $0.value >= 1 }.keys)
            if let j = active {
                if let d = motion[j] {
                    missingSince = nil
                    peak = max(peak,d)
                    if d < peak*0.68 { low = min(low,d) }
                    if d < 0.7 || (!move.isHold && low.isFinite && d > low+0.85) {
                        active = nil
                    }
                    out.holding = move.isHold && d >= 0.65
                } else {
                    if missingSince == nil { missingSince = frame.timestamp }
                    if frame.timestamp - (missingSince ?? frame.timestamp) > 0.3 {
                        self = Self()
                        return out
                    }
                }
            } else if frame.timestamp-lastCount >= cooldown,
                      let j = joints.filter({ pending.contains($0) && moved.contains($0) })
                        .max(by: { motion[$0,default:0] < motion[$1,default:0] }) {
                active = j
                peak = motion[j] ?? 1
                low = .infinity
                out.holding = move.isHold
                out.completed = !move.isHold
                if out.completed { lastCount = frame.timestamp }
            }
            pending = moved
            if move.isHold { out.hint = out.holding ? "已识别 · 轻轻保持" : "上身轻轻前倾并保持" }
            else if frame.timestamp-lastCount < 0.45 { out.hint = "完成 1 次 · 继续" }
            else { out.hint = active == nil ? move.instruction : "轻轻收回，再来一次" }
            return out
        }
    }

    /// Uses fresh, move-specific joints. Vertical travel is relative to the body,
    /// so a front-facing arm does not need a side-view anatomical angle.
    private mutating func consumeStandard(_ frame: PoseFrame, move: TrainingMove) -> TrainingSignal {
        var out = TrainingSignal(move: move, visible: false, hint: move.visibilityHint)
        func p(_ j: Joint) -> BodyPoint? { UpperBodyTracker.visible(j, in: frame) }
        let ls = p(.leftShoulder), rs = p(.rightShoulder)
        guard frame.personCount == 1, ls != nil || rs != nil else { invalidate(); return out }
        let lh = p(.leftHip), rh = p(.rightHip)
        let visibleShoulders = [ls,rs].compactMap { $0 }
        let sy = visibleShoulders.map(\.y).reduce(0,+)/Double(visibleShoulders.count)
        let cx = visibleShoulders.map(\.x).reduce(0,+)/Double(visibleShoulders.count)
        let measuredTorso = zip([ls,rs],[lh,rh]).compactMap { s,h in s.flatMap { s in h.map { abs(s.y-$0.y) } } }.max()
        let width = max(0.09, ls.flatMap { l in rs.map { hypot(l.x-$0.x,l.y-$0.y) } } ?? (measuredTorso ?? 0.25)*0.7)
        let visibleHips = [lh,rh].compactMap { $0 }
        let hy = visibleHips.isEmpty ? sy-width*1.25 : visibleHips.map(\.y).reduce(0,+)/Double(visibleHips.count)
        // Portrait video magnifies horizontal distances in normalized coordinates.
        // Use shoulder-to-hip height for vertical travel when it is available.
        let torso = max(0.10, width*0.55, sy-hy)
        let shoulders = [ls, rs], elbows = [p(.leftElbow), p(.rightElbow)], wrists = [p(.leftWrist), p(.rightWrist)]
        var completedSide: Int?
        func distance(_ a: BodyPoint, _ b: BodyPoint) -> Double { hypot(a.x-b.x, a.y-b.y) }
        func angle(_ a: BodyPoint, _ b: BodyPoint, _ c: BodyPoint) -> Double {
            let u = (a.x-b.x, a.y-b.y), v = (c.x-b.x, c.y-b.y)
            return acos(max(-1,min(1,(u.0*v.0+u.1*v.1)/max(0.0001,hypot(u.0,u.1)*hypot(v.0,v.1)))))*180/Double.pi
        }
        switch move {
        case .realCurl, .hammerCurl, .bandCurl:
            for side in 0..<2 {
                guard let s = shoulders[side], let w = wrists[side] else { missingCycle(side, at: frame.timestamp); continue }
                out.visible = true
                // A visible wrist moving relative to its shoulder proves the
                // curl even when the elbow is hidden by clothing or a dumbbell.
                out.completed = rangeCycle(key: side, value: (w.y-s.y)/torso,
                    starting: w.y < s.y-torso*0.20, travel: 0.20, time: frame.timestamp) || out.completed
            }
        case .frontRaise, .lateralRaise, .bandUprightRow:
            for side in 0..<2 {
                guard let s = shoulders[side], let e = elbows[side] else { missingCycle(side, at: frame.timestamp); continue }
                out.visible = true
                // No sideways separation requirement: a front raise can project
                // directly below the shoulder. Offscreen wrists are unnecessary.
                out.completed = rangeCycle(key: side, value: (e.y-s.y)/torso,
                    starting: e.y < s.y-torso*0.14, travel: 0.135, time: frame.timestamp) || out.completed
            }
        case .punch:
            for side in 0..<2 {
                guard let s = shoulders[side], let e = elbows[side], let w = wrists[side] else { missingCycle(side, at: frame.timestamp); continue }
                out.visible = true
                let bend = angle(s,e,w)
                // Small forward punches project poorly in 2D; accept a partial
                // extension while retaining separate rest and extension gates.
                // When a punch points into the camera the projected upper arm
                // can nearly vanish. Require both the elbow and fist at shoulder level.
                let projected = frameInterval >= 0.075 && distance(s,e) < torso*0.24 && abs(w.y-s.y) < torso*0.20
                    && distance(w,s) > torso*0.20 && (bend > 95 || distance(s,e) < torso*0.13)
                let extended = bend > 120 && (w.y > hy+torso*0.25 ||
                    (bend > 145 && w.y > hy+torso*0.10 && abs(w.x-s.x) > torso*0.4))
                let ok = cycle(key: side, neutral: bend < 115 && !projected, active: extended || projected, time: frame.timestamp)
                if ok && acceptsSide(side, at: frame.timestamp) { out.completed = true; completedSide = side }
            }
        case .bandRowLeft, .bandRowRight:
            let side = move == .bandRowLeft ? 0 : 1
            guard let s = shoulders[side], let e = elbows[side], let w = wrists[side] else { missingCycle(side, at: frame.timestamp); return out }
            out.visible = true
            let bend = angle(s,e,w)
            out.completed = cycle(key: side, neutral: bend > 125, active: bend < 119, time: frame.timestamp)
        case .shoulderCircles:
            for side in 0..<2 {
                guard let s = shoulders[side], let e = elbows[side] else { missingCycle(side, at: frame.timestamp); continue }
                if let w = wrists[side], distance(w,s) > torso*1.35 { clearCycle(side); origins[side] = nil; continue }
                out.visible = true
                let v = [e.x-s.x,e.y-s.y]
                if origins[side] == nil { origins[side] = v }
                let origin = origins[side]!
                let displacement = hypot(v[0]-origin[0],v[1]-origin[1])/torso
                out.completed = cycle(key: side, neutral: displacement < 0.115,
                    active: displacement > 0.14, time: frame.timestamp) || out.completed
            }
        case .sideReach:
            guard let ls, let rs, hypot(ls.x-rs.x,ls.y-rs.y) >= 0.015 else {
                reachDirection = 0
                return out
            }
            out.visible = true
            let raised = (0..<2).contains { side in
                guard let s = shoulders[side] else { return false }
                return elbows[side].map { $0.y > s.y-torso*0.30 } == true || wrists[side].map { $0.y > s.y } == true
            }
            let hipShift = (lh.flatMap { l in rh.map { cx-(l.x+$0.x)/2 } } ?? 0)/torso
            // A lateral bend lowers the shoulder on the leaning side. Use the
            // measured span even for a small subject in a portrait frame.
            let span = hypot(ls.x-rs.x,ls.y-rs.y)
            let tilt = (ls.y-rs.y) * (rs.x >= ls.x ? 1 : -1) / span
            let direction = tilt >= 0 ? 1 : -1
            let headShift = p(.nose).map { ($0.x-cx)/span } ?? 0
            let supported = headShift*Double(direction) > 0.10 || hipShift*Double(direction) > 0.08
            let easy = difficulty == .easy
            let limit = reachDirection == direction ? (easy ? 0.045 : 0.065)
                : (easy ? 0.076 : (supported ? 0.08 : 0.105))
            let fullReach = raised && abs(hipShift) > 0.06 && (abs(tilt) > 0.035 || abs(hipShift) > 0.10)
            let candidate = fullReach || abs(tilt) >= limit
            // Require consecutive fresh observations. Never bridge a missing shoulder.
            let side = fullReach && abs(tilt) < 0.035 ? (hipShift > 0 ? 1 : -1) : direction
            out.holding = candidate && reachDirection == side
            reachDirection = candidate ? side : 0
        case .hamstring, .deadlift:
            let knees = [p(.leftKnee),p(.rightKnee)], hips = [lh,rh]
            guard let side = (0..<2).first(where: { shoulders[$0] != nil && hips[$0] != nil && knees[$0] != nil }),
                  let s = shoulders[side], let h = hips[side], let k = knees[side] else { missingCycle(2, at: frame.timestamp); return out }
            out.visible = true
            let hinge = angle(s,h,k)
            let height = max(0.05, sy-hy)/width
            if origins[12] == nil || (states[2] != 2 && height > (origins[12]?.first ?? 0)) { origins[12] = [height] }
            let standing = origins[12]!.first!
            let compression = (standing-height)/max(0.3, standing)
            // In a front view the projected hip angle can stay straight while
            // the torso visibly folds. A fresh standing reference covers that.
            let folded = (hinge < 152 && hinge > 65) || compression > 0.14
            if move == .hamstring { out.holding = folded }
            else { out.completed = cycle(key: 2, neutral: hinge > 155 && compression < 0.10, active: folded, time: frame.timestamp) }
        case .heelCurl, .sideKneeLeft, .sideKneeRight:
            let hips = [lh,rh], knees = [p(.leftKnee),p(.rightKnee)], ankles = [p(.leftAnkle),p(.rightAnkle)]
            for side in 0..<2 {
                if move == .sideKneeLeft && side != 0 || move == .sideKneeRight && side != 1 { continue }
                guard let h = hips[side], let k = knees[side] else { missingCycle(side, at: frame.timestamp); continue }
                if move == .heelCurl && ankles[side] == nil { missingCycle(side, at: frame.timestamp); continue }
                out.visible = true
                let neutral = h.y-k.y > torso*0.54 && (move != .heelCurl || ankles[side].map { angle(h,k,$0)>135 } == true)
                let active = move == .heelCurl ? ankles[side].map { angle(h,k,$0)<126 && $0.y>k.y-torso*0.53 } == true : h.y-k.y < torso*0.49
                let ok = cycle(key: side, neutral: neutral, active: active, time: frame.timestamp)
                if ok && (move != .heelCurl || acceptsSide(side, at: frame.timestamp)) { out.completed = true; completedSide = side }
            }
        default: break
        }
        // Two arms returning a few frames apart are one movement, rather than
        // two repetitions of the same bilateral lift.
        if out.completed {
            let cooldown = move == .punch || move == .heelCurl ? 0.20 : 0.28
            if let lastCompletion, frame.timestamp-lastCompletion < cooldown { out.completed = false }
            else {
                lastCompletion = frame.timestamp
                if let completedSide { lastSide = completedSide }
            }
        }
        if out.visible {
            if out.completed || lastCompletion.map({ frame.timestamp-$0 < 0.7 }) == true { out.hint = "完成 1 次 · 继续" }
            else if move == .sideReach { out.hint = out.holding ? "正在计时 · 轻轻保持，换边继续" : "双手可出画 · 上身向一侧轻倾并保持" }
            else if move.isHold { out.hint = out.holding ? "已识别 · 轻轻保持" : move.instruction }
            else { out.hint = standardHint(move) }
        }
        return out
    }

    // A missed opposite limb should not lock out the visible side indefinitely.
    private func acceptsSide(_ side: Int, at time: Double) -> Bool {
        lastSide != side || lastCompletion.map { time - $0 >= 1.2 } == true
    }

    /// Absence never advances a phase. A short gap can interrupt the ascent
    /// or descent; a longer one requires a fresh observation of the active pose.
    private mutating func missingCycle(_ key: Int, at time: Double) {
        previousValues[key] = nil
        let gap = briefOcclusion[key] ?? (since: time, frames: 0)
        briefOcclusion[key] = (gap.since, gap.frames+1)
        if time-gap.since > 0.30 { clearCycle(key) }
    }

    private mutating func rangeCycle(key: Int, value: Double, starting: Bool, travel: Double, time: Double) -> Bool {
        if origins[key] == nil {
            guard starting else { return false }
            origins[key] = [value]
        }
        if states[key] != 2, starting, value < origins[key]![0] { origins[key] = [value] }
        let offset = value-origins[key]![0]
        // Two consecutive samples establish the peak. Allow a higher rest
        // position after a real descent, even if the first rep started lower.
        if let previous = previousValues[key], min(previous, value) >= origins[key]![0]+travel {
            confirmedPeaks[key] = max(confirmedPeaks[key] ?? -.infinity, min(previous, value))
        }
        previousValues[key] = value
        let returning = states[key] == 2
        let descended = returning && starting && (confirmedPeaks[key] ?? value)-value >= travel*0.9
        let done = cycle(key: key, neutral: offset <= travel*0.60 || descended, active: offset >= travel, time: time)
        if returning && states[key] != 2 {
            origins[key] = starting ? [value] : nil
            confirmedPeaks[key] = nil
        }
        return done
    }

    private func standardHint(_ move: TrainingMove) -> String {
        let returning = states.values.contains(2)
        switch move {
        case .shoulderCircles: return returning ? "已看到绕动 · 双肘绕回起点" : "双肘轻轻绕一圈，回到起点计次"
        case .punch: return returning ? "已出拳 · 收回胸前计次" : "左右交替出拳，收回胸前计次"
        case .heelCurl: return returning ? "已后踢 · 落脚站稳计次" : "左右交替后踢，落脚后计次"
        case .sideKneeLeft, .sideKneeRight: return returning ? "已抬膝 · 放下站稳计次" : "抬膝再放下，小幅度也可以"
        case .bandRowLeft, .bandRowRight: return returning ? "已拉回 · 缓慢伸回计次" : "手向腰侧拉回，再伸回计次"
        case .deadlift: return returning ? "已俯身 · 缓慢站直计次" : "先站直，再轻轻屈髋俯身"
        default:
            if origins.isEmpty { return "手臂自然放低，再跟着示范抬起" }
            return returning ? "已抬起 · 缓慢放回计次" : "已就绪 · 舒适幅度抬起再放回"
        }
    }

    private mutating func clearCycle(_ key: Int) {
        confirmedPeaks[key] = nil; previousValues[key] = nil
        briefOcclusion[key] = nil; phaseSince[key] = nil
        states[key] = nil; began[key] = nil; activeAt[key] = nil
        // A missing frame cannot count as a return. Keep only a settled origin;
        // an interrupted initial calibration must start again.
        if originSince[key] != nil { origins[key] = nil; originSince[key] = nil }
    }
    private mutating func compactCycle(key: Int, values: [Double], starting: Bool, travel: Double, time: Double) -> Bool {
        if origins[key] == nil {
            guard starting else { return false }
            origins[key] = values; originSince[key] = time
        }
        if originSince[key] == nil, states[key] != 2, starting,
           zip(values, origins[key]!).allSatisfy({ $0-$1 < -travel*0.6 }) {
            // The first visible frame may arrive halfway through a demo. Learn
            // the lower resting position once it becomes visible; never trap
            // the player above an accidental high starting pose.
            clearCycle(key); origins[key] = values; originSince[key] = time
        }
        if let since = originSince[key] {
            guard starting else { origins[key] = nil; originSince[key] = nil; return false }
            if zip(values, origins[key]!).contains(where: { abs($0-$1) > travel*0.35 }) {
                origins[key] = values; originSince[key] = time; return false
            }
            guard time-since >= 0.20 else { return false }
            originSince[key] = nil
        }
        let offsets = zip(values, origins[key]!).map { $0-$1 }
        let neutral = offsets.allSatisfy { abs($0) <= travel*0.40 }
        let active = offsets.allSatisfy { $0 >= travel }
        return cycle(key: key, neutral: neutral, active: active, time: time)
    }
    private func compactHint(key: Int, move: TrainingMove) -> String {
        if origins[key] == nil || originSince[key] != nil {
            return move == .ropePull ? "双手在胸前靠近，停一下就绪" : move == .dumbbellPress ? "手放肩前，停一下就绪" : "手放胸前，停一下就绪"
        }
        if states[key] == 2 { return move == .ropePull ? "已拉开 · 双手收回胸前" : "已抬起 · 回到刚才的位置" }
        if move == .ropePull { return "已就绪 · 小幅拉开，不超过肩宽" }
        if move == .cardio, let lastSide { return lastSide == 0 ? "换右手，小幅抬起再收回" : "换左手，小幅抬起再收回" }
        return move == .dumbbellPress ? "已就绪 · 轻推到脸颊旁" : "已就绪 · 小幅抬手再收回"
    }
    private mutating func missingFullPose(at time: Double) {
        if fullMissingSince == nil { fullMissingSince = time }
        if time - (fullMissingSince ?? time) > 0.18 { invalidate() }
        phaseSince = [:]
    }

    private mutating func consumeFull(_ frame: PoseFrame, move: TrainingMove) -> TrainingSignal {
        var result = TrainingSignal(move: move, visible: false, hint: move.visibilityHint)
        func point(_ joint: Joint) -> BodyPoint? { UpperBodyTracker.visible(joint, in: frame) }
        guard frame.personCount == 1 else { invalidate(); return result }
        guard let ls = point(.leftShoulder), let rs = point(.rightShoulder),
              let lh = point(.leftHip), let rh = point(.rightHip),
              let lk = point(.leftKnee), let rk = point(.rightKnee),
              let la = point(.leftAnkle), let ra = point(.rightAnkle) else {
            missingFullPose(at: frame.timestamp); return result
        }
        let lw = point(.leftWrist), rw = point(.rightWrist)
        let le = point(.leftElbow), re = point(.rightElbow)
        if (move == .tTwist && (lw == nil || rw == nil)) ||
           (move == .jumpingJack && ((lw == nil && le == nil) || (rw == nil && re == nil))) {
            missingFullPose(at: frame.timestamp); return result
        }
        if let lost = fullMissingSince, frame.timestamp - lost > 0.18 {
            invalidate(); lastTime = frame.timestamp
        }
        fullMissingSince = nil
        result.visible = true
        result.hint = move.instruction
        let width = max(0.08, abs(rs.x-ls.x)), hip = (lh.y+rh.y)/2, floor = min(la.y,ra.y)
        let shoulderY = (ls.y+rs.y)/2
        let handSpan = abs((rw?.x ?? rs.x)-(lw?.x ?? ls.x))
        func kneeAngle(_ h: BodyPoint, _ k: BodyPoint, _ a: BodyPoint) -> Double {
            let u = (h.x-k.x,h.y-k.y), v = (a.x-k.x,a.y-k.y)
            let d = hypot(u.0,u.1)*hypot(v.0,v.1)
            return d > 0.0001 ? acos(max(-1,min(1,(u.0*v.0+u.1*v.1)/d)))*180 / .pi : 0
        }
        let minimumAngle = move == .squatJump ? 150.0 : 140.0
        let extended = kneeAngle(lh,lk,la) > minimumAngle && kneeAngle(rh,rk,ra) > minimumAngle
        let armsLevel = lw.map { abs($0.y-shoulderY) < width*0.4 } == true && rw.map { abs($0.y-shoulderY) < width*0.4 } == true
        guard let ref = fullReference else {
            let ready = extended && abs(la.y-ra.y) < width*(move == .squatJump ? 0.15 : 0.24) && (move != .tTwist || (armsLevel && handSpan > width*2 && width > abs(rh.x-lh.x)*1.35))
            if ready {
                if referenceSince == nil { referenceSince = frame.timestamp }
                if frame.timestamp-(referenceSince ?? frame.timestamp) >= (move == .tTwist || move == .squatJump ? 0.5 : 0.10) {
                    fullReference = (hip,floor,width,handSpan)
                    if move == .squatKick || move == .squatJump {
                        fullPhase = 1; fullBegan = frame.timestamp
                    }
                }
            } else { referenceSince = nil }
            result.visible = false
            result.hint = move.visibilityHint
            return result
        }
        // A camera move / large change of distance invalidates the whole repetition.
        guard width/ref.width > 0.45, width/ref.width < 1.65,
              abs(floor-ref.floor) < ref.width*0.9 else { invalidate(); return result }
        let drop = (ref.hip-hip)/ref.width
        let down = drop > 0.22 && hip > floor+ref.width*0.45
        let onFloor = abs(la.y-ref.floor) < ref.width*0.25 && abs(ra.y-ref.floor) < ref.width*0.25
        let neutral = extended && abs(drop) < 0.19 && onFloor
        if fullPhase != 0 && frame.timestamp-fullBegan > 12 { fullPhase = 0; kickSide = nil }
        switch move {
        case .jumpingJack:
            func raised(_ w: BodyPoint?, _ e: BodyPoint?) -> Bool {
                w.map { $0.y > shoulderY+ref.width*0.12 } ?? e.map { $0.y > shoulderY-ref.width*0.10 } ?? false
            }
            func lowered(_ w: BodyPoint?, _ e: BodyPoint?) -> Bool {
                w.map { $0.y < shoulderY-ref.width*0.25 } ?? e.map { $0.y < shoulderY-ref.width*0.25 } ?? false
            }
            let open = abs(la.x-ra.x)/ref.width > 1.28 && raised(lw,le) && raised(rw,re)
            let closed = neutral && abs(la.x-ra.x)/ref.width < 1.15 && lowered(lw,le) && lowered(rw,re)
            result.completed = cycle(key: 10, neutral: closed, active: open, time: frame.timestamp)
            result.hint = states[10] == 2 ? "已打开 · 合脚放下手臂" : "双脚分开，同时抬起双臂"
        case .tTwist:
            let centered = armsLevel && handSpan > ref.span*0.93 && width > ref.width*0.92
            let turned = armsLevel && handSpan < ref.span*0.80 && width < ref.width*0.85
            result.completed = cycle(key: 11, neutral: centered, active: turned, time: frame.timestamp)
        case .squatKick, .squatJump:
            switch fullPhase {
            case 0:
                if neutral { fullPhase = 1; fullBegan = frame.timestamp }
            case 1:
                if down { fullPhase = 2; fullBegan = frame.timestamp }
            case 2:
                if move == .squatJump {
                    let airborne = la.y-ref.floor > ref.width*0.22 && ra.y-ref.floor > ref.width*0.22 && hip-ref.hip > ref.width*0.10
                    if airborne { fullPhase = 3; fullBegan = frame.timestamp }
                } else {
                    let left = la.y-ra.y > ref.width*0.32 && abs(la.x-lh.x) > ref.width*0.50 && abs(ra.y-ref.floor) < ref.width*0.25
                    let right = ra.y-la.y > ref.width*0.32 && abs(ra.x-rh.x) > ref.width*0.50 && abs(la.y-ref.floor) < ref.width*0.25
                    if left || right { kickSide = left ? 0 : 1; fullPhase = 3; fullBegan = frame.timestamp }
                }
            default:
                if neutral && frame.timestamp-fullBegan >= 0.12 {
                    result.completed = move == .squatJump || lastSide != kickSide
                    if result.completed && move == .squatKick { lastSide = kickSide }
                    fullPhase = 1; fullBegan = frame.timestamp; kickSide = nil
                }
            }
            switch fullPhase {
            case 1: result.hint = "已就绪 · 轻轻下蹲"
            case 2: result.hint = move == .squatJump ? "已下蹲 · 起跳后轻轻落地" : "已下蹲 · 站起后向一侧踢腿"
            case 3: result.hint = "双脚落地，站稳计次"
            default: break
            }
        default: break
        }
        if result.completed { result.hint = "完成 1 次 · 继续" }
        return result
    }
    private mutating func cycle(key: Int, neutral: Bool, active: Bool, time: Double) -> Bool {
        if let lost = briefOcclusion.removeValue(forKey: key) {
            let gap = time - lost.since
            // One dropped sample at 8 Hz spans 125 ms. Keep evidence from
            // both sides of that gap, but never confirm a phase on a missing frame.
            let isolated = lost.frames == 1 && gap <= 0.16 && time-(phaseSince[key] ?? time) <= 0.32
            if !isolated { phaseSince[key] = nil }
            if gap > 0.30 || (!isolated && gap > 0.09 && states[key] == 2 && !active) { clearCycle(key) }
        }
        let standard = move?.usesStandardForm == true
        let stable = standard ? 0.025 : 0.0
        switch states[key] ?? 0 {
        case 0:
            if neutral { states[key] = 1; began[key] = time }
        case 1:
            guard active, time-(began[key] ?? time) >= (standard ? 0.055 : 0.12) else { phaseSince[key] = nil; return false }
            if phaseSince[key] == nil { phaseSince[key] = time }
            if time-(phaseSince[key] ?? time) >= stable {
                states[key] = 2; activeAt[key] = time; phaseSince[key] = nil
            }
        default:
            guard neutral else { phaseSince[key] = nil; return false }
            if phaseSince[key] == nil { phaseSince[key] = time }
            // Low frame rates may capture only one frame at the bottom of
            // a circle. The outward phase still requires two observations.
            let quickReturn = move == .shoulderCircles && frameInterval >= 0.075 && time-(activeAt[key] ?? time) >= 0.15
            if quickReturn || time-(phaseSince[key] ?? time) >= stable {
                let valid = time-(activeAt[key] ?? time) >= (standard ? 0.055 : 0.12) && time-(began[key] ?? time) >= (move == .shoulderCircles ? 0.44 : standard ? 0.26 : 0.45)
                states[key] = 1; began[key] = time; activeAt[key] = nil; phaseSince[key] = nil
                return valid
            }
        }
        return false
    }
}
