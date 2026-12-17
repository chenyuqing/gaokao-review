import Foundation

/// Read-only labels and fractions. Travel time, resolved obstacles and successful
/// actions deliberately have different labels; none of these change scoring.
public struct QuestProgress {
    public let total: Double
    public let section: Double
    public let sectionIndex: Int
    public let sections: [String]
    public let metricTitle: String
    public let metricValue: String
    public let detail: String
    public let status: String
    public let actionFraction: Double?
    public let actionLabel: String?
    public var percentage: Int { Int(total * 100) }
    public init(_ engine: GameEngine) {
        total = min(1, max(0, engine.totalProgress))
        section = min(1, max(0, engine.stageProgress))
        sectionIndex = engine.isSlowJog ? engine.jogInterval : engine.isFlyingBird ? 0 : engine.isPickleball ? engine.pickleballRound : engine.stage.rawValue
        sections = engine.isFlyingBird ? ["飞向终点"] : engine.isPickleball ? ["第 1 轮", "第 2 轮", "第 3 轮"] : engine.journeySections
        switch engine.state {
        case .ready: status = "等待出发"
        case .resting: status = "休息中 · 本段完成"
        case .paused: status = engine.isRestBreak ? "休息已暂停" : "已暂停 · 进度保留"
        case .trackingLost: status = "等待入镜 · 进度保留"
        case .finished: status = engine.isFlyingBird && engine.flight.failed ? "本次飞行结束" : "全部完成"
        case .playing:
            status = engine.mode == .camera && !engine.control.poseKnown ? "等待入镜 · 进度保留" : engine.warmingUp ? "准备 · \(engine.countdown)" : "进行中"
        }
        if engine.isSlowJog {
            metricTitle = "本段剩余"
            metricValue = String(format: "%02d:%02d", engine.jogRemaining/60, engine.jogRemaining%60)
            detail = "第 \(engine.jogInterval+1) / \(engine.jogIntervals) 段 · 累计运动 \(Int(engine.jogTotalSeconds)/60) 分 \(Int(engine.jogTotalSeconds)%60) 秒"
        } else if engine.isFlyingBird {
            metricTitle = "已遇障碍"
            metricValue = "\(engine.flight.resolved) / \(engine.flight.total)"
            detail = "成功穿越 \(engine.flight.passed) 道 · 收集 \(engine.flight.foodCount) 件"
        } else if engine.isPickleball {
            metricTitle = "本轮已处理"
            metricValue = "\(engine.pickleball.resolved) / \(engine.pickleball.total) 球"
            detail = "成功回击 \(engine.pickleball.hits) 球 · 连续 \(engine.pickleball.streak) 球"
        } else if engine.isCoinRun {
            metricTitle = "跑道行程"
            metricValue = "剩余 \(max(0, Int(ceil(engine.runner.duration - engine.runner.time)))) 秒"
            detail = "已收集 \(engine.coins) 个小物 · \(engine.runner.distance) m"
        } else if let set = engine.trainingSet {
            metricTitle = set.move.isHold ? "有效保持" : "完整动作"
            metricValue = set.move.isHold ? String(format: "%.1f / %d 秒", engine.trainingHold, set.target) : "\(engine.trainingRepetitions) / \(set.target) 次"
            detail = "第 \(engine.completed + 1) / \(engine.target) 组 · \(set.move.title)"
        } else if !engine.usesTraining {
            metricTitle = engine.stage == .generator ? "交替动作" : "已遇路标"
            metricValue = "\(engine.stage == .generator ? engine.generatorSteps : engine.completed) / \(engine.target)"
            detail = "\(engine.trackingProfile.repetitionLabel) \(engine.steps) 次 · \(engine.trackingProfile.holdLabel) \(engine.squats) 次"
        } else {
            metricTitle = "本段完成"
            metricValue = "\(engine.completed) / \(engine.target) 组"
            detail = "累计 \(engine.trainingTotalRepetitions) 次 · 舒展 \(Int(engine.trainingSeconds.rounded())) 秒"
        }
        if engine.isSlowJog {
            actionFraction = nil
            actionLabel = engine.isRestBreak ? "休息30秒；下一段自动继续" : "每段5分钟 · 段间休息30秒"
        } else if let set = engine.trainingSet, !engine.isRestBreak, engine.state != .finished {
            actionFraction = engine.trainingFraction
            if engine.warmingUp { actionLabel = "准备 \(engine.countdown) 秒 · 跟着真人示范做" }
            else if engine.mode == .camera, let hint = engine.control.training?.hint { actionLabel = hint }
            else if engine.mode == .camera && engine.control.training?.visible != true { actionLabel = set.move.visibilityHint }
            else if set.move.isHold { actionLabel = engine.control.training?.holding == true ? "保持住，正在累计" : "按真人示范舒展，识别到保持后累计" }
            else { actionLabel = "还差 \(max(0,set.target-engine.trainingRepetitions)) 次 · 往返完成才计数" }
        } else if !engine.usesTraining && engine.activity == .journey && !engine.isCoinRun && !engine.isRestBreak && engine.state != .finished {
            actionFraction = engine.stage == .generator ? engine.stageProgress : engine.gateProgress
            actionLabel = engine.needsToStand ? engine.trackingProfile.resetInstruction : engine.warmingUp ? "准备 \(engine.countdown) 秒" : engine.trackingProfile.instruction(engine.challenge)
        } else { actionFraction = nil; actionLabel = nil }
    }
    public func fraction(for index: Int) -> Double { index < sectionIndex ? 1 : index == sectionIndex ? section : 0 }
}
