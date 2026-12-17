import Foundation
import QuestCore

enum CloseFramingChecks {
    private enum Failure: Error { case assertion(String) }
    private static func check(_ value: Bool, _ text: String) throws {
        if !value { throw Failure.assertion(text) }
    }
    private static func faceFrame(_ time: Double, shift: Double = 0, arms: Bool = false,
                                  leftUp: Bool = false, rightUp: Bool = false) -> PoseFrame {
        var points: [Joint: BodyPoint] = [:]
        if arms {
            points[.leftWrist] = BodyPoint(0.35 + shift, leftUp ? 0.65 : 0.25)
            points[.rightWrist] = BodyPoint(0.65 + shift, rightUp ? 0.65 : 0.25)
        }
        return PoseFrame(points: points, timestamp: time, personCount: arms ? 1 : 0,
                         heads: [HeadObservation(x: 0.5 + shift, y: 0.75, width: 0.25, height: 0.3)])
    }
    static func run() -> Int {
        let cases: [(String, () throws -> Void)] = [
            ("face-only readiness with no body observation", faceReadiness),
            ("either single shoulder and neck allow close play", singleAnchor),
            ("real city route requires its own exercise joints, not face-only gestures", shoulderlessJourney),
            ("pickleball swing with face or one shoulder", shoulderlessSwing),
            ("reference changes preserve lanes without false gestures", referenceChanges),
            ("brief occlusion freezes and resumes city play", occlusion),
            ("real training accepts the same face presence as preparation", standardFacePresence),
            ("real training tolerates brief detector gaps without a recovery loop", standardPresenceGrace),
            ("camera preparation to real training never loops while face stays visible", realTrainingStartLifecycle),
            ("all city exercise routes complete through camera interpretation", cameraCityRoutes),
            ("detector gaps cannot join two halves of an exercise", trainingGapSafety),
            ("empty invalid and multiple-face input never starts", invalidInput)
        ]
        var failures = 0
        for (name, body) in cases {
            do { try body(); print("PASS \(name)") }
            catch { failures += 1; print("FAIL \(name): \(error)") }
        }
        return failures
    }
    private static func faceReadiness() throws {
        var interpreter = PoseInterpreter(profile: .upperBody, occlusionGrace: 0.35)
        var countdown = ReadyCountdown(gracePeriod: 0.35)
        countdown.arm(seconds: 3)
        var starts = 0
        for i in 0..<50 {
            let input = interpreter.consume(faceFrame(Double(i) * 0.1))
            if countdown.advance(0.1, ready: interpreter.calibration != nil && input.poseKnown) { starts += 1 }
        }
        try check(starts == 1 && interpreter.isTracking, "A face alone must calibrate and start once")
        try check(!interpreter.control.duckStateKnown && !interpreter.control.stepCompleted, "Face presence does not fabricate arm input")
        for i in 50..<60 { _ = interpreter.consume(faceFrame(Double(i) * 0.1, shift: 0.13)) }
        try check(interpreter.control.lane == 1, "Face movement can steer right")
        for i in 60..<70 { _ = interpreter.consume(faceFrame(Double(i) * 0.1, shift: -0.13)) }
        try check(interpreter.control.lane == -1, "Face movement can steer left")
    }
    private static func singleAnchor() throws {
        for (joint, x, y) in [(Joint.leftShoulder, 0.325, 0.6), (.rightShoulder, 0.675, 0.6), (.neck, 0.5, 0.6), (.nose, 0.5, 0.8)] {
            var interpreter = PoseInterpreter(profile: .upperBody)
            for i in 0..<15 { _ = interpreter.consume(PoseFrame(points: [joint: BodyPoint(x, y)], timestamp: Double(i) * 0.1)) }
            try check(interpreter.calibration != nil && interpreter.control.poseKnown, "\(joint) alone must allow readiness")
            for i in 15..<25 { _ = interpreter.consume(PoseFrame(points: [joint: BodyPoint(x + 0.1, y)], timestamp: Double(i) * 0.1)) }
            try check(interpreter.control.lane == 1, "\(joint) must steer after calibration")
        }
    }
    private static func shoulderlessJourney() throws {
        var interpreter = PoseInterpreter(profile: .upperBody), engine = GameEngine()
        var time = 0.0
        for _ in 0..<15 { time += 0.1; _ = interpreter.consume(faceFrame(time, arms: true)) }
        engine.start(mode: .camera, intensity: .relaxed, cityID: "newyork", trackingProfile: .upperBody)
        for i in 0..<20000 {
            if engine.state == .finished { break }
            if engine.state == .resting { engine.continueAfterRest() }
            var shift = 0.0, left = false, right = false
            switch engine.challenge {
            case .exercise: break
            case .lane(let lane): shift = Double(lane) * 0.13
            case .duck: left = !engine.warmingUp && !engine.needsToStand; right = left
            case .steps: left = (i / 8) % 2 == 0; right = !left
            }
            time += 0.1
            interpreter.setTraining(engine.warmingUp ? nil : engine.activeTrainingMove,context:engine.trainingContext)
            let frame = engine.activeTrainingMove.map { TrainingFrames.frame($0,time:time,beat:i) } ?? faceFrame(time,shift:shift,arms:true,leftUp:left,rightUp:right)
            engine.apply(interpreter.consume(frame))
            engine.tick(0.1)
        }
        try check(engine.state == .finished && engine.trainingCounts.count == 5 && abs(engine.trainingSeconds - 16) < 0.000001,
                  "Exercise-specific frames finish all sections: state=\(engine.state), counts=\(engine.trainingCounts), stretchSeconds=\(engine.trainingSeconds)")
    }
    private static func shoulderlessSwing() throws {
        var stationaryHand = SwingRecognizer()
        for i in 0..<10 {
            var frame = faceFrame(Double(i) * 0.1, shift: min(Double(i) * 0.06, 0.25))
            frame.points[.leftWrist] = BodyPoint(0.5, 0.45)
            try check(!stationaryHand.consume(frame), "Head movement with a stationary hand cannot count as a swing")
        }
        for face in [true, false] {
            for translating in [true, false] {
                var swing = SwingRecognizer(), events = 0
                for i in 0..<12 {
                    let shift = translating ? min(Double(i) * 0.04, 0.2) : 0
                    let width = face ? 0.525 : 0.35
                    let wrist = translating ? -0.4 : min(-0.5 + Double(i) * 0.2, 0.5)
                    var frame = face ? faceFrame(Double(i) * 0.1, shift: shift) :
                        PoseFrame(points: [.leftShoulder: BodyPoint(0.325 + shift, 0.6)], timestamp: Double(i) * 0.1)
                    frame.points[.leftWrist] = BodyPoint(0.5 + shift + wrist * width, face ? 0.45 : 0.5)
                    if swing.consume(frame) { events += 1 }
                }
                try check(events == (translating ? 0 : 1), "Close-up reference must recognize a wrist sweep, never whole-body translation")
            }
        }
    }
    private static func referenceChanges() throws {
        var interpreter = PoseInterpreter(profile: .upperBody)
        for i in 0..<15 {
            var frame = faceFrame(Double(i) * 0.1, arms: true)
            frame.points[.leftShoulder] = BodyPoint(0.35, 0.6)
            frame.points[.rightShoulder] = BodyPoint(0.65, 0.6)
            _ = interpreter.consume(frame)
        }
        let switched = interpreter.consume(faceFrame(1.5, arms: true, leftUp: true, rightUp: true))
        try check(switched.poseKnown && switched.lane == 0 && !switched.stepCompleted && !switched.squatCompleted && !switched.swingCompleted,
                  "Removing shoulders must retain the player without a fabricated gesture")
        for i in 16..<25 { _ = interpreter.consume(faceFrame(Double(i) * 0.1, arms: true)) }
        try check(interpreter.control.lane == 0, "The face reference must retain the same neutral center")
    }
    private static func occlusion() throws {
        var interpreter = PoseInterpreter(profile: .upperBody, occlusionGrace: 0.35)
        for i in 0..<15 { _ = interpreter.consume(faceFrame(Double(i) * 0.1)) }
        var engine = GameEngine(); engine.start(mode: .camera, intensity: .relaxed, trackingProfile: .upperBody)
        engine.apply(interpreter.control)
        for _ in 0..<20 { engine.tick(0.1) }
        let elapsed = engine.elapsed, progress = engine.runner.time
        let missing = interpreter.consume(PoseFrame(points: [:], timestamp: 1.5, personCount: 0))
        try check(interpreter.isTracking && !missing.poseKnown, "Brief loss keeps the session but cannot reuse stale control")
        engine.apply(missing); engine.tick(0.1)
        try check(engine.elapsed == elapsed && engine.runner.time == progress, "The city must freeze while tracking is unknown")
        engine.apply(interpreter.consume(faceFrame(1.6))); engine.tick(0.1)
        try check(engine.elapsed > elapsed, "Fresh face input resumes without a second calibration")
        _ = interpreter.consume(PoseFrame(points: [:], timestamp: 2.1, personCount: 0))
        try check(!interpreter.isTracking, "Sustained loss still stops tracking")
    }
    private static func invalidInput() throws {
        let cases = [PoseFrame(points: [:], timestamp: 0, personCount: 0),
                     PoseFrame(points: [.leftShoulder: BodyPoint(.nan, 0.6)], timestamp: 0),
                     PoseFrame(points: [.leftShoulder: BodyPoint(0.3, 0.6, confidence: 0.1)], timestamp: 0),
                     PoseFrame(points: [:], timestamp: 0, personCount: 0, heads: [HeadObservation(x: 0.3, y: 0.7, width: 0.2, height: 0.2), HeadObservation(x: 0.7, y: 0.7, width: 0.2, height: 0.2)])]
        for var frame in cases {
            var interpreter = PoseInterpreter(profile: .upperBody)
            for i in 0..<20 { frame.timestamp = Double(i) * 0.1; _ = interpreter.consume(frame) }
            try check(interpreter.calibration == nil && !interpreter.control.poseKnown, "Missing, invalid or ambiguous players must not produce readiness")
        }
    }
    private static func standardFacePresence() throws {
        for move in TrainingMove.allCases {
            var interpreter = PoseInterpreter(profile: .upperBody, occlusionGrace: 0.35)
            for i in 0..<15 { _ = interpreter.consume(faceFrame(Double(i)*0.1)) }
            for i in 15..<65 {
                interpreter.setTraining(move, context: "real-set")
                let control = interpreter.consume(faceFrame(Double(i)*0.1))
                try check(interpreter.isTracking && control.poseKnown, "\(move): a visible face with zero body detections is still the same player")
                try check(control.training?.visible != true && control.training?.completed != true && control.training?.holding != true, "Face presence must not fabricate exercise joints or progress")
            }
        }
    }
    private static func standardPresenceGrace() throws {
        var interpreter = PoseInterpreter(profile: .upperBody, occlusionGrace: 0.35)
        for i in 0..<15 { _ = interpreter.consume(faceFrame(Double(i)*0.1)) }
        interpreter.setTraining(.realCurl, context: "real-set")
        _ = interpreter.consume(faceFrame(1.5, arms: true))
        let missing = interpreter.consume(PoseFrame(points: [:], timestamp: 1.6, personCount: 0))
        try check(interpreter.isTracking && !missing.poseKnown && missing.training?.completed != true, "One missed frame freezes input without declaring the player absent")
        let returned = interpreter.consume(faceFrame(1.7))
        try check(interpreter.isTracking && returned.poseKnown && returned.training?.completed != true, "Fresh face input restores presence without a countdown or false rep")
        _ = interpreter.consume(PoseFrame(points: [:], timestamp: 1.8, personCount: 0))
        _ = interpreter.consume(PoseFrame(points: [:], timestamp: 2.1, personCount: 0))
        try check(!interpreter.isTracking && !interpreter.control.poseKnown, "A genuinely absent player still stops the session")
        _ = interpreter.consume(faceFrame(2.2))
        var multiple = faceFrame(2.3); multiple.personCount = 2
        _ = interpreter.consume(multiple)
        try check(!interpreter.isTracking, "Multiple players are never hidden by the grace period")
    }
    private static func realTrainingStartLifecycle() throws {
        for city in ["athens", "giza", "london", "newyork"] {
            var interpreter = PoseInterpreter(profile: .upperBody, occlusionGrace: 0.35)
            var ready = ReadyCountdown(gracePeriod: 0.35), engine = GameEngine()
            var starts = 0, losses = 0
            ready.arm(seconds: 3)
            for i in 0..<240 {
                interpreter.setTraining(engine.warmingUp || engine.state != .playing ? nil : engine.activeTrainingMove, context: engine.trainingContext)
                let control = interpreter.consume(faceFrame(Double(i)*0.1))
                if engine.isActive {
                    if interpreter.isTracking { engine.apply(control) }
                    else { if engine.state == .playing { losses += 1 }; engine.loseTracking() }
                }
                if engine.state == .trackingLost && !ready.armed { ready.arm(seconds: 3) }
                if ready.advance(0.1, ready: interpreter.calibration != nil && interpreter.isTracking && control.poseKnown) {
                    starts += 1
                    if engine.isActive { engine.resume() }
                    else { engine.start(mode: .camera, intensity: .relaxed, cityID: city, trackingProfile: .upperBody) }
                    engine.apply(control)
                }
                engine.tick(0.1)
            }
            try check(starts == 1 && losses == 0 && engine.state == .playing && engine.lessonTime > 10, "\(city): visible player must start once and advance the demo, starts=\(starts), losses=\(losses), lessonTime=\(engine.lessonTime)")
            try check(engine.trainingTotalRepetitions == 0 && engine.trainingSeconds == 0, "Playing the demo without exercise joints never awards progress")
            let time = engine.lessonTime
            engine.pause()
            for i in 240..<260 {
                engine.apply(interpreter.consume(faceFrame(Double(i)*0.1)))
                engine.tick(0.1)
            }
            try check(engine.state == .paused && engine.lessonTime == time, "A visible face never overrides a manual pause")
        }
    }
    private static func cameraCityRoutes() throws {
        for city in CityTrainingPlan.cityOrder where city != "shanghai" {
            var interpreter = PoseInterpreter(profile: .upperBody, occlusionGrace: 0.35)
            for i in 0..<15 { _ = interpreter.consume(faceFrame(Double(i)*0.1)) }
            var engine = GameEngine(), losses = 0
            engine.start(mode: .camera, intensity: .relaxed, cityID: city, trackingProfile: .upperBody)
            var lastMove: TrainingMove?, beat = 0
            for i in 15..<12000 {
                if engine.state == .finished { break }
                if engine.activeTrainingMove != lastMove { beat = 0; lastMove = engine.activeTrainingMove }
                interpreter.setTraining(engine.warmingUp || engine.state != .playing ? nil : engine.activeTrainingMove, context: engine.trainingContext)
                let time = Double(i)*0.1
                let frame = engine.isCoinRun ? faceFrame(time, shift: Double(engine.runner.nextLane)*0.16)
                    : engine.activeTrainingMove.map { TrainingFrames.frame($0, time: time, beat: beat) } ?? faceFrame(time)
                let input = interpreter.consume(frame)
                if interpreter.isTracking { engine.apply(input) }
                else { if engine.state == .playing { losses += 1 }; engine.loseTracking() }
                engine.tick(0.1); beat += 1
            }
            try check(losses == 0 && engine.state == .finished && engine.trainingTotalRepetitions > 0, "\(city): actual interpreter route must finish without recovery, state=\(engine.state), losses=\(losses), move=\(String(describing:engine.activeTrainingMove))")
        }
    }
    private static func trainingGapSafety() throws {
        var interpreter = PoseInterpreter(profile: .upperBody, occlusionGrace: 0.35)
        interpreter.setTraining(.realCurl, context: "gap-safety")
        var events = 0
        for i in 0..<32 {
            var frame = TrainingFrames.frame(.realCurl, time: Double(i)*0.05, beat: i)
            if (16..<18).contains(i) { frame.points = [:]; frame.personCount = 0; frame.heads = [] }
            let input = interpreter.consume(frame)
            if input.training?.completed == true { events += 1 }
            try check(interpreter.isTracking, "Brief detector gaps retain the exercise session")
        }
        try check(events == 0, "A hidden return never completes an interrupted curl")
        for i in 32..<96 {
            if interpreter.consume(TrainingFrames.frame(.realCurl, time:Double(i)*0.05,beat:i)).training?.completed == true { events += 1 }
        }
        try check(events > 0, "A fresh visible cycle still counts after reacquisition")
        _ = interpreter.consume(faceFrame(6)) // Delayed frames break stale exercise continuity.
        var multiple = faceFrame(6.1); multiple.heads?.append(HeadObservation(x:0.7,y:0.7,width:0.15,height:0.2))
        _ = interpreter.consume(multiple)
        try check(!interpreter.isTracking && !interpreter.control.poseKnown, "Multiple faces immediately invalidate real training")
    }
}
