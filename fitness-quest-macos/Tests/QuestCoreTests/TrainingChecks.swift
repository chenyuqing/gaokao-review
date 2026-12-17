import Foundation
import QuestCore

// Test poses use face + hands only unless the move specifically needs an elbow.
enum TrainingFrames {
    static func frame(_ move: TrainingMove, time: Double, beat: Int) -> PoseFrame {
        let phase = (beat % 32) / 8
        var p: [Joint:BodyPoint] = [.leftWrist:BodyPoint(0.40,0.44),.rightWrist:BodyPoint(0.60,0.44)]
        if move.usesStandardForm { return StandardTrainingFrames.frame(move, time: time, beat: beat) }
        switch move {
        case .squatKick, .tTwist, .jumpingJack, .squatJump: return FullBodyFrames.frame(move, time: time, beat: beat)
        case .stretchLeft: p[.leftWrist] = BodyPoint(0.40,0.57)
        case .stretchRight: p[.rightWrist] = BodyPoint(0.60,0.57)
        case .cardio:
            if phase == 1 { p[.leftWrist] = BodyPoint(0.40,0.55) }
            if phase == 3 { p[.rightWrist] = BodyPoint(0.60,0.55) }
        case .ropePull:
            let active = phase == 1 || phase == 3
            p[.leftWrist] = BodyPoint(active ? 0.36 : 0.44,0.46)
            p[.rightWrist] = BodyPoint(active ? 0.64 : 0.56,0.46)
        case .armJack:
            if phase == 1 || phase == 3 { p[.leftWrist] = BodyPoint(0.40,0.55);p[.rightWrist] = BodyPoint(0.60,0.55) }
        case .dumbbellCurl:
            // Elbows and legs may be entirely out of a close portrait camera.
            p[.leftWrist] = BodyPoint(0.40,phase == 1 ? 0.55 : 0.44)
            p[.rightWrist] = BodyPoint(0.60,phase == 3 ? 0.55 : 0.44)
        case .dumbbellPress:
            p[.leftWrist] = BodyPoint(0.40,phase == 1 ? 0.63 : 0.53)
            p[.rightWrist] = BodyPoint(0.60,phase == 3 ? 0.63 : 0.53)
        default: break
        }
        return PoseFrame(points:p,timestamp:time,heads:[HeadObservation(x:0.5,y:0.75,width:0.25,height:0.3)])
    }
}
enum TrainingChecks {
    static func run() -> Int {
        var failures=0
        func check(_ good: Bool,_ name: String) { print("\(good ? "PASS" : "FAIL") \(name)");if !good { failures += 1 } }
        let ids = CityTrainingPlan.cityOrder
        check(ids == ["istanbul", "shanghai", "athens", "giza", "london", "newyork"], "six cities retain the approved order")
        for id in ids {
            var e = GameEngine(); e.start(mode: .keyboard, intensity: .relaxed, cityID: id)
            check(e.isCoinRun == (id == "istanbul"), "\(id) collection is exclusive to Istanbul opening")
            check(e.isSlowJog == (id == "shanghai"), "\(id) jogging is exclusive to Shanghai")
            if id != "istanbul" && id != "shanghai" {
                check(e.activeTrainingMove != nil && MotionLesson.current(in: e)?.realVideoClip != nil, "\(id) begins directly with its real demonstration")
            }
            for _ in 0..<12000 {
                if e.state == .finished { break }
                if e.state == .resting { e.continueAfterRest() }
                if e.isCoinRun { e.apply(BodyControl(lane: e.runner.nextLane)) }
                else if e.isSlowJog { e.apply(BodyControl()) }
                else { e.applyTrainingPreview(holding: true, repetition: true) }
                e.tick(0.1)
            }
            check(e.state == .finished && QuestProgress(e).percentage == 100, "\(id) completes its actual city route")
            check((e.summary?.coins != nil) == (id == "istanbul"), "\(id) collection record matches its route")
            if id != "shanghai" {
                check(e.trainingTotalRepetitions > 0, "\(id) records exercise repetitions")
                check(CityTrainingPlan(cityID:id).allMoves.allSatisfy { $0.lesson.realVideoClip != nil }, "\(id) only schedules mapped real video actions")
            }
        }
        for move in TrainingMove.allCases where move.usesStandardForm {
            var recognizer = TrainingRecognizer(move: move), count = 0, holds = 0
            var interpreter = PoseInterpreter(profile: .upperBody)
            for i in 0..<180 {
                let frame = StandardTrainingFrames.frame(move, time: Double(i)*0.1, beat: i)
                let signal = recognizer.consume(frame)
                if signal?.completed == true { count += 1 }; if signal?.holding == true { holds += 1 }
                interpreter.setTraining(move, context: "standard-test")
                _ = interpreter.consume(frame)
            }
            check(move.isHold ? holds > 20 : count >= 2, "\(move) recognizes its actual range and return (\(count) reps, \(holds) holds)")
            check(interpreter.control.training?.move == move && interpreter.isTracking, "\(move) is reached through the app interpreter")
            var still = TrainingRecognizer(move: move), n = 0
            for i in 0..<100 { if still.consume(StandardTrainingFrames.frame(move,time:Double(i)*0.1,beat:12))?.completed == true { n += 1 } }
            check(n == 0, "\(move) never counts a static pose")
            var hidden = TrainingRecognizer(move: move), phantom = 0
            for i in 0..<32 {
                var f = StandardTrainingFrames.frame(move,time:Double(i)*0.1,beat:i)
                if i >= 14 && i < 26 { f.points = [:] }
                if hidden.consume(f)?.completed == true { phantom += 1 }
            }
            check(phantom == 0, "\(move) cannot count through a missing person")
        }
        failures += JoggingChecks.run()
        for move in [TrainingMove.frontRaise,.lateralRaise,.bandUprightRow] {
            var r = TrainingRecognizer(move:move), events=0
            for i in 0..<128 {
                var f = StandardTrainingFrames.frame(move,time:Double(i)*0.1,beat:i)
                f.points[.leftWrist]=nil; f.points[.rightWrist]=nil
                if r.consume(f)?.completed == true { events += 1 }
            }
            check(events>0,"\(move) uses visible elbows when wrists leave the camera")
        }
        for move in [TrainingMove.realCurl,.hammerCurl,.bandCurl] {
            var r=TrainingRecognizer(move:move),events=0
            for i in 0..<128 {
                var f=StandardTrainingFrames.frame(move,time:Double(i)*0.1,beat:i)
                f.points[.leftShoulder]=nil;f.points[.leftElbow]=nil;f.points[.leftWrist]=nil
                if r.consume(f)?.completed == true {events += 1}
            }
            check(events>0,"\(move) does not require the unrelated shoulder")
        }
        for returningActive in [true,false] {
            var r=TrainingRecognizer(move:.sideKneeLeft),events=0
            for i in 0..<32 {
                var f=StandardTrainingFrames.frame(.sideKneeLeft,time:Double(i)*0.05,beat:i)
                if (14..<(returningActive ? 16 : 24)).contains(i) { f.points[.leftKnee]=nil }
                if r.consume(f)?.completed == true {events += 1}
            }
            check(returningActive ? events==1 : events==0,"brief knee loss \(returningActive ? "reacquires active pose and fresh return" : "never substitutes a missing return")")
        }
        for move in TrainingMove.allCases where !move.requiresFullBody && !move.usesStandardForm {
            var recognizer=TrainingRecognizer(move:move), events=0, holds=0
            for i in 0..<128 {
                let signal=recognizer.consume(TrainingFrames.frame(move,time:Double(i)*0.1,beat:i))
                if signal?.completed == true { events += 1 };if signal?.holding == true {holds += 1}
            }
            check(move.isHold ? holds > 100 && events == 0 : events >= 6,"\(move.rawValue) recognizes its own close-frame motion")
            var still=TrainingRecognizer(move:move), falseEvents=0
            for i in 0..<60 { if still.consume(TrainingFrames.frame(move,time:Double(i)*0.1,beat:10))?.completed == true {falseEvents += 1} }
            check(falseEvents == 0,"\(move.rawValue) does not count a static pose")
            var occluded=TrainingRecognizer(move:move), bridged=0
            for i in 0..<32 {
                var frame=TrainingFrames.frame(move,time:Double(i)*0.1,beat:i)
                if (14..<24).contains(i) {frame.points = [:]}
                if occluded.consume(frame)?.completed == true {bridged += 1}
            }
            check(bridged == 0,"\(move.rawValue) cannot complete through invisible wrists")
        }
        var r=TrainingRecognizer(move:.ropePull)
        var duplicates=0
        for i in 0..<32 {
            let frame=TrainingFrames.frame(.ropePull,time:Double(i)*0.1,beat:i)
            _ = r.consume(frame)
            if r.consume(frame)?.completed == true { duplicates += 1 }
        }
        check(duplicates == 0,"duplicate timestamps never repeat a training event")
        for move in TrainingMove.allCases where !move.isHold && !move.requiresFullBody && !move.usesStandardForm {
            var motion = TrainingRecognizer(move: move), count = 0
            var time = 0.0
            func feed(_ beat: Int, frames: Int, hidden: Bool = false) {
                for _ in 0..<frames {
                    time += 0.1
                    var frame = TrainingFrames.frame(move, time: time, beat: beat)
                    if hidden { frame.points = [:] }
                    if motion.consume(frame)?.completed == true { count += 1 }
                }
            }
            feed(0, frames: 8); feed(10, frames: 30)
            check(count == 0, "\(move) stays uncounted until the hand returns")
            feed(16, frames: 8)
            check(count == 1, "\(move) completes once on returning")
            motion = TrainingRecognizer(move: move); count = 0
            feed(0, frames: 8); feed(10, frames: 8); feed(16, frames: 8, hidden: true)
            feed(10, frames: 8); feed(16, frames: 8)
            check(count == 0, "\(move) invisible lowering cannot rearm a repetition")
            feed(0, frames: 8); feed(10, frames: 8); feed(16, frames: 8)
            check(count == 1, "\(move) recovers with a fresh visible cycle")
        }
        var both = TrainingRecognizer(move: .cardio), simultaneous = 0
        for i in 0..<128 {
            var frame = TrainingFrames.frame(.cardio,time:Double(i)*0.1,beat:i)
            if (i % 32) / 8 == 1 { frame.points[.rightWrist] = BodyPoint(0.60,0.55) }
            if (i % 32) / 8 == 3 { frame.points[.leftWrist] = BodyPoint(0.40,0.55) }
            if both.consume(frame)?.completed == true { simultaneous += 1 }
        }
        check(simultaneous == 0, "both hands together cannot substitute for alternating hands")
        var hold = GameEngine()
        hold.start(mode:.camera,intensity:.relaxed,cityID:"istanbul",trackingProfile:.upperBody)
        for _ in 0..<2000 { if hold.state == .resting { break }; hold.apply(BodyControl(lane:hold.runner.nextLane)); hold.tick(0.1) }
        hold.continueAfterRest()
        for _ in 0..<1000 { if hold.state == .resting { break }; hold.applyTrainingPreview(repetition:true); if let m=hold.activeTrainingMove { hold.apply(BodyControl(training:TrainingSignal(move:m,completed:true))) }; hold.tick(0.1) }
        hold.continueAfterRest()
        while hold.warmingUp { hold.tick(0.1) }
        var close = hold, input = PoseInterpreter(profile:.upperBody, occlusionGrace:0.35)
        input.setTraining(.sideReach,context:"istanbul-3")
        var time = 0.0
        func tilt(_ slope: Double, _ count: Int, missing: Bool = false) {
            for _ in 0..<count {
                time += 0.125
                var f = PoseFrame(points:[.leftShoulder: .init(0.35,0.58+slope*0.15),
                                          .rightShoulder: .init(0.65,0.58-slope*0.15)], timestamp:time)
                if missing { f.points[.rightShoulder] = nil }
                close.apply(input.consume(f))
                close.tick(0.125)
            }
        }
        tilt(0,10)
        tilt(0.13,32)
        let first = close.trainingHold
        check(first >= 3 && first < 4.01, "8 fps shoulders alone advance Istanbul's third stage")
        tilt(0.14,2,missing:true)
        tilt(0,6)
        check(close.trainingHold == first, "missing shoulder and standing upright stop the clock")
        tilt(-0.14,42)
        check(close.state == .resting, "switching sides without visible arms or hips completes the eight second stretch")
        hold.apply(BodyControl(training:TrainingSignal(move:.sideReach,holding:true)))
        for _ in 0..<40 { hold.tick(0.1) }
        check(hold.trainingHold > 0 && hold.trainingHold <= 0.250001, "a stalled camera cannot keep accumulating the opening stretch")
        hold.apply(BodyControl(training:TrainingSignal(move:.sideReach,visible:false)))
        let held = hold.trainingHold
        for _ in 0..<20 { hold.tick(0.1) }
        check(hold.trainingHold == held, "an invisible stretch freezes effective hold time")
        return failures
    }
}
