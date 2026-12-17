import Foundation

/// Mirror demonstrations: the figure's screen-left hand is the player's left hand.
/// This is presentation only; it never feeds synthetic actions into the recognizer.
public enum MotionLesson: String, CaseIterable, Identifiable {
    case shiftLeft, center, shiftRight, bothHands, lowerHands, alternateHands
    case squat, standUp, alternateKnees, swing, headFloat
    case stretchLeft, stretchRight, armJack, ropePull, dumbbellCurl, dumbbellPress
    case squatKick, tTwist, jumpingJack, squatJump
    case shoulderCircles, sideReach, hamstring, heelCurl, punch, sideKneeLeft, sideKneeRight, bandCurl, bandUprightRow, bandRowLeft, bandRowRight, realCurl, hammerCurl, frontRaise, lateralRaise, deadlift
    public var id: String { rawValue }
    public var title: String {
        switch self {
        case .shoulderCircles, .sideReach, .hamstring, .heelCurl, .punch, .sideKneeLeft, .sideKneeRight, .bandCurl, .bandUprightRow, .bandRowLeft, .bandRowRight, .realCurl, .hammerCurl, .frontRaise, .lateralRaise, .deadlift: return trainingMove!.title
        case .squatKick, .tTwist, .jumpingJack, .squatJump: return trainingMove!.title
        case .stretchLeft: return "左手肩前保持"
        case .stretchRight: return "右手肩前保持"
        case .armJack: return "双手抬落"
        case .ropePull: return "胸前小幅开合"
        case .dumbbellCurl: return "胸前弯举"
        case .dumbbellPress: return "脸侧轻推"
        case .shiftLeft: return "向左轻移"
        case .center: return "回到中间"
        case .shiftRight: return "向右轻移"
        case .bothHands: return "两只手一起抬起"
        case .lowerHands: return "两只手自然放下"
        case .alternateHands: return "左手、右手轮流抬"
        case .squat: return "屈膝，身体降低"
        case .standUp: return "自然站直"
        case .alternateKnees: return "左膝、右膝轮流抬"
        case .swing: return "胸前横向挥手"
        case .headFloat: return "头部轻轻上下移"
        }
    }
    public var trainingMove: TrainingMove? {
        TrainingMove.allCases.first { $0.lesson == self }
    }
    public var detail: String {
        switch self {
        case .shoulderCircles, .sideReach, .hamstring, .heelCurl, .punch, .sideKneeLeft, .sideKneeRight, .bandCurl, .bandUprightRow, .bandRowLeft, .bandRowRight, .realCurl, .hammerCurl, .frontRaise, .lateralRaise, .deadlift: return trainingMove!.detail
        case .squatKick, .tTwist, .jumpingJack, .squatJump: return trainingMove!.detail
        case .stretchLeft: return TrainingMove.stretchLeft.detail
        case .stretchRight: return TrainingMove.stretchRight.detail
        case .armJack: return TrainingMove.armJack.detail
        case .ropePull: return TrainingMove.ropePull.detail
        case .dumbbellCurl: return TrainingMove.dumbbellCurl.detail
        case .dumbbellPress: return TrainingMove.dumbbellPress.detail
        case .shiftLeft, .center, .shiftRight: return "身体和画面同方向移动一点，停在目标位置。近距离坐着也能玩。"
        case .bothHands: return "弯曲手肘，把两只手一起举到肩膀旁。保持到本次计时结束，再放下。"
        case .lowerHands: return "双手放回身体两侧，再准备下一次抬起。"
        case .alternateHands: return TrainingMove.cardio.detail
        case .squat: return "双膝稍弯，身体降低，保持到本次计时结束，再站直。不用蹲到底。"
        case .standUp: return "双腿伸直，回到自然站姿，再准备下一次屈膝。"
        case .alternateKnees: return "左膝抬起 → 脚落地 → 右膝抬起 → 脚落地，轮流重复。"
        case .swing: return "把一只手放在胸前。来球落地、圆环变黄或听到「挥拍」时，横向挥过胸前；左右手都可以。"
        case .headFloat: return "保持面向镜头，头部往上移，小鸟升高；往下移，小鸟降低。动作小一点，不用大幅仰头或低头。"
        }
    }
    public var steps: [String] {
        switch self {
        case .shoulderCircles, .sideReach, .hamstring, .heelCurl, .punch, .sideKneeLeft, .sideKneeRight, .bandCurl, .bandUprightRow, .bandRowLeft, .bandRowRight, .realCurl, .hammerCurl, .frontRaise, .lateralRaise, .deadlift: return [trainingMove!.instruction, "控制幅度", "缓慢复位", "继续下一次"]
        case .squatKick: return ["屈膝下蹲", "左侧踢腿", "再次下蹲", "右侧踢腿"]
        case .tTwist: return ["转向左侧", "回到正面", "转向右侧", "回到正面"]
        case .jumpingJack: return ["合脚站立", "跳开举手", "合脚落地", "再次打开"]
        case .squatJump: return ["屈膝下蹲", "向上起跳", "轻轻落地", "站稳复位"]
        case .stretchLeft: return ["左手抬到肩前", "轻轻保持", "收回胸前", "准备下一次"]
        case .stretchRight: return ["右手抬到肩前", "轻轻保持", "收回胸前", "准备下一次"]
        case .armJack: return ["双手胸前抬起", "肩前稍停", "收回胸前", "完成一次"]
        case .ropePull: return ["胸前靠近", "肩宽内打开", "缓慢收回", "完成一次"]
        case .dumbbellCurl: return ["左臂弯起", "左手收回胸前", "右臂弯起", "右手收回胸前"]
        case .dumbbellPress: return ["双手在肩前", "轻推到脸颊旁", "回到肩前", "完成一次"]
        case .shiftLeft: return ["向左移一点", "停在左边"]
        case .center: return ["移回中间", "保持居中"]
        case .shiftRight: return ["向右移一点", "停在右边"]
        case .bothHands: return ["两手一起抬", "保持到结束", "两手放下", "准备下一次"]
        case .lowerHands: return ["两手放下", "准备下一次"]
        case .alternateHands: return ["左手抬起", "左手放下", "右手抬起", "右手放下"]
        case .squat: return ["双膝稍弯", "保持到结束", "自然站直", "准备下一次"]
        case .standUp: return ["自然站直", "准备下一次"]
        case .alternateKnees: return ["左膝抬起", "左脚落地", "右膝抬起", "右脚落地"]
        case .swing: return ["手放胸前", "等圆环变黄", "横向挥手", "收手，等下一球"]
        case .headFloat: return ["轻轻上移", "回到自然位置", "轻轻下移", "回到自然位置"]
        }
    }
    public var showsLegs: Bool { trainingMove?.requiresFullBody == true || [.squat, .standUp, .alternateKnees, .squatKick, .tTwist, .jumpingJack, .squatJump].contains(self) }
    public static func catalog(activity: QuestActivity, profile: TrackingProfile, journeyStyle: JourneyStyle = .classic) -> [MotionLesson] {
        if activity == .flyingBird { return [] }
        if activity == .pickleball { return [] }
        if journeyStyle == .training {
            return TrainingMove.allCases.filter { ($0.usesStandardForm || [.squatKick, .jumpingJack, .squatJump].contains($0)) && (profile == .fullBody || !$0.requiresFullBody) }.map(\.lesson)
        }
        return [.stretchLeft, .stretchRight, .alternateHands, .armJack, .ropePull, .dumbbellCurl, .dumbbellPress, .shiftLeft, .center, .shiftRight] + (profile == .fullBody ? [.squatKick, .tTwist, .jumpingJack, .squatJump, .squat, .standUp, .alternateKnees] : [.bothHands, .lowerHands])
    }
    public static func current(in engine: GameEngine) -> MotionLesson? {
        guard engine.state != .ready, engine.state != .finished, !engine.isRestBreak else { return nil }
        if engine.isFlyingBird || engine.isSlowJog { return nil }
        if engine.isPickleball { return nil }
        if engine.needsToStand { return engine.trackingProfile == .upperBody ? .lowerHands : .standUp }
        switch engine.challenge {
        case .exercise(let move): return move.lesson
        case .lane(let lane): return lane < 0 ? .shiftLeft : lane > 0 ? .shiftRight : .center
        case .duck: return engine.trackingProfile == .upperBody ? .bothHands : .squat
        case .steps: return engine.trackingProfile == .upperBody ? .alternateHands : .alternateKnees
        }
    }

    public var renderedClip: String? {
        switch self {
        case .stretchLeft: return "stretch_left"
        case .stretchRight: return "stretch_right"
        case .alternateHands: return "alternate_hands"
        case .armJack: return "arm_jack"
        case .ropePull: return "rope_pull"
        case .dumbbellCurl: return "dumbbell_curl"
        case .dumbbellPress: return "dumbbell_press"
        case .squatKick: return "squat_kick"
        case .tTwist: return "t_twist"
        case .jumpingJack: return "jumping_jack"
        case .squatJump: return "squat_jump"
        default: return nil
        }
    }
    public var renderedFrameCount: Int {
        switch self {
        case .squatKick: return 192
        case .tTwist, .jumpingJack, .squatJump: return 115
        case .stretchLeft, .stretchRight, .alternateHands, .armJack, .ropePull, .dumbbellCurl, .dumbbellPress: return 120
        default: return 1
        }
    }
    public func renderedFrame(at time: Double) -> Int {
        let seconds = time.isFinite ? max(0, time) : 0
        let position = (seconds * 24).isFinite
            ? (seconds * 24).truncatingRemainder(dividingBy: Double(renderedFrameCount))
            : 0
        return Int(position) + 1
    }
    public var renderedStepTimes: [Double] {
        switch self {
        case .squatKick: return [1.2, 2.75, 5.2, 6.75]
        case .tTwist: return [0.6, 1.2, 1.8, 2.4]
        case .jumpingJack: return [0, 0.6, 1.2, 1.8]
        case .squatJump: return [0.95, 1.45, 1.9, 2.35]
        default: return steps.indices.map { Double($0)*1.25+0.95 }
        }
    }
    public func pose(at time: Double, live: Bool = false) -> LessonPose {
        let time = time.isFinite ? max(0, time) : 0
        let stepTime = time / 1.25
        let phase = Int(stepTime.truncatingRemainder(dividingBy: Double(steps.count)))
        let t = min(1, stepTime.truncatingRemainder(dividingBy: 1) / 0.7)
        let ease = t * t * (3 - 2 * t)
        var pose = LessonPose(phase: phase)
        pose.time = time
        switch self {
        case .shoulderCircles, .sideReach, .hamstring, .heelCurl, .punch, .sideKneeLeft, .sideKneeRight, .bandCurl, .bandUprightRow, .bandRowLeft, .bandRowRight, .realCurl, .hammerCurl, .frontRaise, .lateralRaise, .deadlift: break // Only real sequential video demonstrates these moves.
        case .squatKick:
            pose.phase = Int(time.truncatingRemainder(dividingBy:8)/2)
        case .tTwist:
            let cycle = time.truncatingRemainder(dividingBy:2.4)
            pose.phase = cycle < 0.9 ? 0 : cycle < 1.5 ? 1 : cycle < 2.1 ? 2 : 3
        case .jumpingJack:
            pose.phase = Int((time+0.3).truncatingRemainder(dividingBy:2.4)/0.6)
        case .squatJump:
            let cycle = time.truncatingRemainder(dividingBy:2.4)
            pose.phase = cycle < 1.15 ? 0 : cycle < 1.75 ? 1 : cycle < 2.2 ? 2 : 3
        case .stretchLeft, .stretchRight:
            let value = live ? min(1,time/0.8) : phase == 0 ? ease : phase == 1 ? 1 : phase == 2 ? 1-ease : 0
            if self == .stretchLeft { pose.leftReach = value } else { pose.rightReach = value }
            if live { pose.phase = time < 0.875 ? 0 : 1; pose.time = min(time, 0.875) }
        case .armJack: pose.open = phase == 0 ? ease : phase == 1 ? 1 : phase == 2 ? 1-ease : 0
        case .ropePull: pose.pull = phase == 1 ? ease : phase == 2 ? 1-ease : 0
        case .dumbbellPress: pose.press = phase == 1 ? ease : phase == 2 ? 1-ease : 0
        case .dumbbellCurl:
            pose.leftCurl = phase == 0 ? ease : phase == 1 ? 1-ease : 0
            pose.rightCurl = phase == 2 ? ease : phase == 3 ? 1-ease : 0
        case .alternateHands, .alternateKnees:
            pose.left = phase == 0 ? ease : phase == 1 ? 1 - ease : 0
            pose.right = phase == 2 ? ease : phase == 3 ? 1 - ease : 0
        case .bothHands, .squat:
            let lift = live ? min(1, time / 0.8) : phase == 0 ? ease : phase == 1 ? 1 : phase == 2 ? 1 - ease : 0
            if self == .bothHands { pose.left = lift; pose.right = lift } else { pose.bend = lift }
            if live { pose.phase = time < 0.8 ? 0 : 1 }
        case .lowerHands, .standUp:
            let lift = live ? max(0, 1 - time / 0.8) : phase == 0 ? 1 - ease : 0
            if self == .lowerHands { pose.left = lift; pose.right = lift } else { pose.bend = lift }
            if live { pose.phase = time < 0.8 ? 0 : 1 }
        case .shiftLeft, .shiftRight, .center:
            let direction = self == .shiftLeft ? -1.0 : 1.0
            let amount = live ? min(1, time / 0.8) : phase == 0 ? ease : 1
            pose.shift = self == .center ? 0.6 * (1 - amount) : direction * amount
            if live { pose.phase = time < 0.8 ? 0 : 1 }
        case .swing:
            pose.swing = phase == 2 ? ease : phase == 3 ? 1 - ease : 0
        case .headFloat:
            pose.head = phase == 0 ? -ease : phase == 1 ? -(1 - ease) : phase == 2 ? ease : 1 - ease
        }
        return pose
    }
}

public struct LessonPose {
    public var phase: Int
    public var time = 0.0
    public var left = 0.0
    public var right = 0.0
    public var bend = 0.0
    public var shift = 0.0
    public var swing = 0.0
    public var head = 0.0
    public var leftReach = 0.0, rightReach = 0.0, open = 0.0, pull = 0.0
    public var leftCurl = 0.0, rightCurl = 0.0, press = 0.0
}
