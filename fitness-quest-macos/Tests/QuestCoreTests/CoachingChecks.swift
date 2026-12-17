import Foundation
import QuestCore

enum CoachingChecks {
    private enum Failure: Error { case assertion(String) }
    private static func check(_ condition: Bool, _ message: String) throws {
        if !condition { throw Failure.assertion(message) }
    }
    static func run() -> Int {
        let cases: [(String, () throws -> Void)] = [
            ("alternating demo always lowers before changing sides", alternation),
            ("live hold demo does not lower before the gate resolves", liveHold),
            ("all activities and close/full-body actions have guides", coverage),
            ("every city exercise uses mapped real sequential video", renderedCoverage),
            ("effective stretch time advances only during a hold", gateTiming),
            ("repetitions and route progress survive pause and tracking loss", repetitions),
            ("rest has no exercise cue and preserves completed segment", rest),
            ("ball and bird progress distinguishes success from resolved items", independentGames),
            ("final city progress completes all four segments", completion)
        ]
        var failed = 0
        for (name, test) in cases {
            do { try test(); print("PASS \(name)") } catch { failed += 1; print("FAIL \(name): \(error)") }
        }
        return failed
    }
    private static func alternation() throws {
        for lesson in [MotionLesson.alternateHands, .alternateKnees] {
            for tick in 0..<1200 {
                let p = lesson.pose(at: Double(tick) / 60)
                try check(p.left * p.right == 0, "Alternation must never look like both arms or knees lifting together")
                try check((0...1).contains(p.left) && (0...1).contains(p.right), "Pose values bounded")
            }
            let left = lesson.pose(at: 0.95), down = lesson.pose(at: 2.2), right = lesson.pose(at: 3.45), reset = lesson.pose(at: 4.7)
            try check(left.left == 1 && left.right == 0 && right.right == 1 && right.left == 0, "Left and right must be distinct")
            try check(down.left == 0 && down.right == 0 && reset.left == 0 && reset.right == 0, "Both reset steps must actually lower")
        }
    }
    private static func liveHold() throws {
        for time in [1.0, 3, 5, 9, 60] {
            let p = MotionLesson.bothHands.pose(at: time, live: true)
            try check(p.left == 1 && p.right == 1 && p.phase == 1, "Keep both arms up through the gate")
            try check(MotionLesson.squat.pose(at: time, live: true).bend == 1, "Hold squat through the gate")
            try check(MotionLesson.lowerHands.pose(at: time, live: true).left == 0, "Reset stays lowered")
        }
    }
    private static func coverage() throws {
        let all = Set(MotionLesson.catalog(activity:.journey,profile:.fullBody,journeyStyle:.training))
        let expected = Set(TrainingMove.allCases.filter { $0.usesStandardForm || [.squatKick,.jumpingJack,.squatJump].contains($0) }.map(\.lesson))
        try check(all == expected, "Only scheduled real exercises have training guides")
        try check(QuestActivity.journey.isAvailable && QuestActivity.flyingBird.isAvailable && !QuestActivity.pickleball.isAvailable, "Retired pickleball cannot be selected or started")
        var bird = GameEngine(); bird.start(mode: .keyboard, intensity: .relaxed, activity: .flyingBird)
        try check(MotionLesson.current(in: bird) == nil && MotionLesson.catalog(activity: .flyingBird, profile: .head).isEmpty, "Flying bird has no active demo or guide entry")
        for profile in [TrackingProfile.upperBody, .fullBody] {
            var e = GameEngine(); e.start(mode: .keyboard, intensity: .relaxed, trackingProfile: profile)
            for _ in 0..<15000 {
                if e.state == .finished { break }
                if e.state == .resting { e.continueAfterRest() }
                try check(MotionLesson.current(in:e) != nil, "Every playable challenge has a demo")
                if e.challenge == .duck { try check(MotionLesson.current(in:e) == (e.needsToStand ? (profile == .upperBody ? .lowerHands : .standUp) : (profile == .upperBody ? .bothHands : .squat)), "Profile-specific demo") }
                advance(&e)
            }
            try check(e.state == .finished, "Coverage reaches the final mixed stage")
        }
    }
    private static func journey(at stage: QuestStage) -> GameEngine {
        var e = GameEngine();e.start(mode:.keyboard,intensity:.relaxed,trackingProfile:.upperBody)
        for _ in 0..<15000 {
            if e.stage == stage { return e }
            if e.state == .resting { e.continueAfterRest() }
            advance(&e)
        }
        return e
    }
    private static func renderedCoverage() throws {
        let cities = ["istanbul", "athens", "giza", "london", "newyork"]
        let keys = TrainingMove.allCases.compactMap { $0.lesson.realVideoClip }
        let clips = Dictionary(uniqueKeysWithValues: Set(keys).map {
            ($0, CoachAnimation(source: .realVideo, filePrefix: "real-" + $0, frameCount: 72))
        })
        for profile in [TrackingProfile.upperBody, .fullBody] {
            let catalog = MotionLesson.catalog(activity: .journey, profile: profile, journeyStyle: .training)
            try check(catalog.allSatisfy { $0.realVideoClip != nil }, "Training guide preserves its recognised exercise catalogue")
            for city in cities {
                for move in CityTrainingPlan(cityID: city, profile: profile).allMoves {
                    let lesson = move.lesson
                    let animation = lesson.animation(source: .blender, realClips: clips)
                    if lesson.realVideoClip == nil {
                        try check(animation == nil, "Unavailable footage is not replaced with the old coach")
                    } else {
                        try check(animation?.source == .realVideo, "Matching real video overrides the legacy preference")
                        try check(animation!.frame(at: 0) != animation!.frame(at: 0.25), "Real demonstration advances")
                        try check(animation!.frame(at: 3) == 1, "Real demonstration wraps at its own duration")
                    }
                }
            }
        }
    }
    private static func advance(_ e: inout GameEngine) {
        var input = BodyControl(stepCompleted: true)
        switch e.challenge {
        case .exercise(let move): input.training = TrainingSignal(move:move,holding:true,completed:true)
        case .lane(let lane): input.lane = lane
        case .duck: input.ducking = !e.needsToStand && !e.warmingUp
        case .steps: break
        }
        e.apply(input); e.tick(0.1)
    }
    private static func gateTiming() throws {
        var e = journey(at: .generator)
        while e.warmingUp { e.tick(0.1) }
        let before=QuestProgress(e)
        for _ in 0..<30 {e.apply(BodyControl());e.tick(0.1)}
        try check(QuestProgress(e).total == before.total,"Wall time cannot count as a stretch")
        for _ in 0..<20 {advance(&e)}
        let p=QuestProgress(e)
        try check(p.metricValue.contains("秒") && e.trainingHold > 1,"Effective holds are explicitly labelled in seconds")
        try check(p.total > before.total && p.total < 0.75,"Partial hold advances only its own section")
    }
    private static func repetitions() throws {
        var e = journey(at: .passage)
        while e.warmingUp { e.tick(0.1) }
        for _ in 0..<2 {advance(&e)}
        try check(e.state == .playing && e.trainingRepetitions == 2, "Exercise is partially complete before pause")
        let before=QuestProgress(e)
        e.pause();for _ in 0..<30 {advance(&e)}
        try check(QuestProgress(e).total == before.total && QuestProgress(e).status.contains("暂停"),"Paused training freezes")
        e.resume();e.loseTracking();for _ in 0..<30 {e.tick(0.1)}
        try check(QuestProgress(e).total == before.total && QuestProgress(e).status.contains("入镜"),"Tracking loss preserves accumulated training")
    }
    private static func rest() throws {
        var e = journey(at: .approach)
        for _ in 0..<2000 { if e.state == .resting { break };advance(&e) }
        try check(e.state == .resting && MotionLesson.current(in:e) == nil, "Rest has no exercise demonstration")
        let p = QuestProgress(e)
        try check(p.fraction(for:0) == 1 && p.fraction(for:1) == 0 && p.total == 0.25, "Rest completes only the previous segment")
        e.pause()
        try check(MotionLesson.current(in:e) == nil && QuestProgress(e).actionLabel == nil, "Paused rest stays free of posture requirements")
    }
    private static func independentGames() throws {
        var ball = GameEngine();ball.start(mode:.keyboard,intensity:.relaxed,activity:.pickleball)
        for _ in 0..<80 { ball.tick(0.1) }
        let bp = QuestProgress(ball)
        try check(ball.pickleball.resolved > 0 && ball.pickleball.hits == 0 && bp.metricTitle == "本轮已处理", "Missed balls are not presented as hits")
        var bird = GameEngine();bird.start(mode:.keyboard,intensity:.relaxed,activity:.flyingBird,birdDifficulty:.challenge)
        bird.apply(BodyControl(flightHeight:0.05))
        for _ in 0..<1500 { if bird.state == .finished { break };bird.tick(0.1) }
        try check(bird.flight.failed && QuestProgress(bird).total < 1 && QuestProgress(bird).status == "本次飞行结束", "Failure must never display 100 percent completion")
        try check(MotionLesson.current(in:bird) == nil, "Finished games have no active demonstration")
    }
    private static func completion() throws {
        var e = journey(at:.sentinel)
        for _ in 0..<2000 { if e.state == .finished { break };advance(&e) }
        let p = QuestProgress(e)
        try check(e.state == .finished && p.percentage == 100 && (0..<4).allSatisfy { p.fraction(for:$0) == 1 }, "Completion fills all four segments")
    }
}
