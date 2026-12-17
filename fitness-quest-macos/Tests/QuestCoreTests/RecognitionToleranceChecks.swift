import Foundation
import QuestCore

/// Game counting regressions, not a medical form/accuracy benchmark.
enum RecognitionToleranceChecks {
    static func run() -> Int {
        var failures = 0
        func check(_ ok: Bool, _ name: String) {
            print("\(ok ? "PASS" : "FAIL") \(name)")
            if !ok { failures += 1 }
        }
        func pose(_ move: TrainingMove, time: Double, active: Bool) -> PoseFrame {
            var f = StandardTrainingFrames.frame(move, time: time, beat: 0)
            if [.realCurl, .hammerCurl, .bandCurl].contains(move) {
                f.points[.leftElbow] = nil
                f.points[.leftWrist] = BodyPoint(0.40, active ? 0.55 : 0.42)
            } else if [.frontRaise, .lateralRaise, .bandUprightRow].contains(move) {
                f.points[.leftElbow] = BodyPoint(0.40, active ? 0.68 : 0.59)
                f.points[.leftWrist] = nil; f.points[.rightWrist] = nil
            }
            return f
        }
        for move in [TrainingMove.realCurl,.hammerCurl,.bandCurl,.frontRaise,.lateralRaise,.bandUprightRow] {
            for fps in [10.0,24,30,60] {
                var r = TrainingRecognizer(move: move), count = 0
                for i in 0..<Int(fps*3) {
                    let t = Double(i)/fps
                    if r.consume(pose(move,time:t,active:t >= 0.5 && t < 1.6))?.completed == true { count += 1 }
                }
                check(count == 1, "\(move) counts a small front-facing cycle at \(Int(fps)) Hz with a hidden wrist or elbow")
            }
            var jitter = TrainingRecognizer(move: move), count = 0
            for i in 0..<180 {
                var f = pose(move, time:Double(i)/30, active:false)
                let noise = sin(Double(i)*0.6)*0.006
                for key in [Joint.leftWrist,.leftElbow] { if var p = f.points[key] { p.y += noise; f.points[key] = p } }
                if jitter.consume(f)?.completed == true { count += 1 }
            }
            check(count == 0, "\(move) rejects small tracking jitter")
            for returnActive in [true, false] {
                var r = TrainingRecognizer(move:move), events = 0
                for i in 0..<80 {
                    let t = Double(i)/30
                    var f = pose(move,time:t,active:t >= 0.5 && t < (returnActive ? 1.6 : 1.05))
                    if (30..<35).contains(i) {
                        f.points[move == .realCurl || move == .hammerCurl || move == .bandCurl ? .leftWrist : .leftElbow] = nil
                    }
                    if r.consume(f)?.completed == true { events += 1 }
                }
                check(events == (returnActive ? 1 : 0), "\(move) brief joint loss requires reacquired active pose before visible return")
            }
            var spike = TrainingRecognizer(move:move), spikes = 0
            for i in 0..<90 {
                if spike.consume(pose(move,time:Double(i)/30,active:i == 25))?.completed == true { spikes += 1 }
            }
            check(spikes == 0, "\(move) rejects one-frame false movement")
        }
        for move in [TrainingMove.realCurl, .hammerCurl, .bandCurl, .frontRaise, .lateralRaise, .bandUprightRow, .sideKneeLeft, .shoulderCircles] {
            for lostFrames in [0, 1, 3] {
                var input = PoseInterpreter(profile: .upperBody, occlusionGrace: 0.35)
                input.setTraining(move, context: "small-range")
                var times: [Int] = []
                for i in 0..<40 {
                    let active = (6..<14).contains(i)
                    var f = StandardTrainingFrames.frame(move, time: Double(i)/20, beat: 0)
                    let joint: Joint
                    switch move {
                    case .realCurl, .hammerCurl, .bandCurl:
                        joint = .leftWrist
                        f.points[joint] = BodyPoint(0.4, active ? 0.49 : 0.42)
                    case .sideKneeLeft:
                        joint = .leftKnee
                        f.points[joint] = BodyPoint(0.44, active ? 0.40 : 0.30)
                    case .shoulderCircles:
                        joint = .leftElbow
                        f.points[.leftWrist] = BodyPoint(0.40,0.75)
                        f.points[joint] = BodyPoint(active ? 0.345 : 0.39,0.61)
                    default:
                        joint = .leftElbow
                        f.points[joint] = BodyPoint(0.4, active ? 0.64 : 0.59)
                    }
                    if (14-lostFrames..<14).contains(i) { f.points[joint] = nil }
                    if input.consume(f).training?.completed == true { times.append(i) }
                }
                check(lostFrames == 3 ? times.isEmpty : times == [15],
                      "\(move) small movement with \(lostFrames) missing samples only counts a confirmed return")
            }
        }
        for move in [TrainingMove.squatKick, .squatJump, .jumpingJack] {
            var input = PoseInterpreter(profile: .upperBody, occlusionGrace: 0.35)
            input.setTraining(move, context: "full-body")
            var times: [Int] = []
            for i in 0..<64 {
                var f = FullBodyFrames.frame(move, time: Double(i)/20, beat: i)
                if i % 13 == 6 { f.points[.leftAnkle] = nil }
                if input.consume(f).training?.completed == true { times.append(i) }
            }
            check(times.count == 1 && times[0] % 13 != 6, "\(move) short foot dropouts retain progress but do not award it")
        }
        // 8 Hz. A single missed sample takes 125 ms to reacquire.
        for missing in [[4], [6], [6,7], [3,4]] {
            var r = TrainingRecognizer(move: .sideKneeLeft), times: [Int] = []
            for i in 0..<12 {
                var f = StandardTrainingFrames.frame(.sideKneeLeft, time: Double(i)/8, beat: (3...5).contains(i) ? 10 : 0)
                if missing.contains(i) { f.points.removeValue(forKey: .leftKnee) }
                if r.consume(f)?.completed == true { times.append(i) }
            }
            check(times == (missing == [4] ? [7] : missing == [6] ? [8] : []),
                  "8 Hz knee confirms two real samples and a real return, missing \(missing)")
        }
        for variant in ["forward", "spike", "wristOnly", "lowered"] {
            var r = TrainingRecognizer(move: .punch), times: [Int] = []
            for i in 0..<12 {
                var f = StandardTrainingFrames.frame(.punch, time: Double(i)/8, beat: 0)
                if (3...5).contains(i) && (variant != "spike" || i == 4) {
                    if variant != "wristOnly" {
                        f.points[.leftElbow] = variant == "lowered" ? BodyPoint(0.4,0.60) : BodyPoint(0.41,0.73)
                    }
                    f.points[.leftWrist] = variant == "lowered" ? BodyPoint(0.4,0.46) : BodyPoint(0.33,0.77)
                }
                if r.consume(f)?.completed == true { times.append(i) }
            }
            check(times == (variant == "forward" ? [7] : []), "8 Hz punch \(variant) checks elbow and wrist together")
        }
        var changingRest = TrainingRecognizer(move: .realCurl), changingTimes: [Int] = []
        for i in 0..<70 {
            var f = StandardTrainingFrames.frame(.realCurl, time: Double(i)/30, beat: 0)
            let height = [0.40, 0.61, 0.50, 0.58, 0.50, 0.50, 0.50][i/10]
            f.points[.leftWrist] = BodyPoint(0.40, i == 55 ? 0.80 : height)
            if changingRest.consume(f)?.completed == true { changingTimes.append(i) }
        }
        check(changingTimes == [21,41], "higher resting wrist after a deep first curl does not trap the next curl or count a spike")
        // Both arms in a bilateral lift can return on slightly different frames.
        var bilateral = TrainingRecognizer(move:.frontRaise), bilateralEvents = 0
        for i in 0..<100 {
            let t = Double(i)/30
            var f = StandardTrainingFrames.frame(.frontRaise,time:t,beat:0)
            f.points[.leftElbow] = BodyPoint(0.4,t >= 0.5 && t < 1.6 ? 0.7 : 0.59)
            f.points[.rightElbow] = BodyPoint(0.6,t >= 0.5 && t < 1.7 ? 0.7 : 0.59)
            if bilateral.consume(f)?.completed == true { bilateralEvents += 1 }
        }
        check(bilateralEvents == 1, "asynchronous bilateral returns count as one lift")
        var translated = TrainingRecognizer(move:.frontRaise), translationEvents = 0
        for i in 0..<150 {
            var f = pose(.frontRaise,time:Double(i)/30,active:false)
            let offset = sin(Double(i)*0.07)*0.04
            for (j,var p) in f.points { p.x += offset;p.y += offset;f.points[j] = p }
            if translated.consume(f)?.completed == true { translationEvents += 1 }
        }
        check(translationEvents == 0, "whole-body movement never substitutes for lifting an arm")
        var interpreter = PoseInterpreter(profile:.upperBody,occlusionGrace:0.35), events = 0
        interpreter.setTraining(.frontRaise,context:"anchor-switch")
        for i in 0..<90 {
            let t = Double(i)/30
            var f = pose(.frontRaise,time:t,active:t >= 0.5 && t < 1.6)
            if i >= 28 { f.points[.rightShoulder] = nil }
            if interpreter.consume(f).training?.completed == true { events += 1 }
        }
        check(events == 1, "visible moving arm survives a presence anchor switch")
        for level in [RecognitionDifficulty.easy,.hard] {
            var r = TrainingRecognizer(move:.sideReach,difficulty:level)
            var lift = TrainingRecognizer(move:.realCurl,difficulty:level)
            var count = 0, held = 0
            for i in 0..<100 {
                let t = Double(i)/24
                let raised = (8...59).contains(i) || (75...92).contains(i)
                var f = PoseFrame(points:[.leftShoulder:.init(0.4,0.6),
                                          .rightShoulder:.init(0.6,0.6),
                                          .leftWrist:.init(0.4,raised ? 0.44 : 0.4)],timestamp:t)
                if i == 32 { f.points[.leftWrist] = nil }
                if lift.consume(f)?.completed == true { count += 1 }
                f.points[.leftWrist] = nil
                f.points[.rightShoulder]?.y += raised ? 0.017 : 0
                if r.consume(f)?.holding == true { held += 1 }
            }
            check(count == (level == .easy ? 2 : 0), "two small lifts with interrupted wrist visibility and a long pause")
            check(held == (level == .easy ? 68 : 0), "only easy accepts very slight shoulder tilt")
        }
        for move in TrainingMove.allCases where move.usesStandardForm || move.requiresFullBody {
            var r = TrainingRecognizer(move:move,difficulty:.easy)
            var events = 0
            for i in 0..<75 {
                let shift = sin(Double(i))*0.002 + (i == 33 ? 0.08 : 0)
                let f = PoseFrame(points:[.leftShoulder:.init(0.37,0.55+shift),.rightShoulder:.init(0.63,0.55)],
                                  timestamp:Double(i)/12)
                let s = r.consume(f)
                if s?.completed == true || s?.holding == true { events += 1 }
            }
            check(events == 0, "small jitter and one displaced frame do not count on easy for " + move.rawValue)
        }
        for width in [0.085,0.23,0.52] {
            var reach = TrainingRecognizer(move:.sideReach), t = 0.0
            func stretch(_ slope: Double, confidence: Double = 1, people: Int = 1) -> Bool {
                t += 0.125
                let x = 0.5+sin(t)*0.08
                let f = PoseFrame(points:[.leftShoulder:.init(x-width/2,0.6),
                                          .rightShoulder:.init(x+width/2,0.6+width*slope,confidence:confidence),
                                          .nose:.init(x+0.09,0.78),.leftWrist:.init(x,0.95)],
                                  timestamp:t,personCount:people)
                return reach.consume(f)?.holding == true
            }
            let still = (0..<32).map { stretch($0 == 10 ? 0.4 : 0.03) }
            check(!still.contains(true), "raised hand, head shift, translation and isolated shoulder spike do not count at width \(width)")
            check(!stretch(-0.14) && stretch(-0.14) && stretch(-0.075), "stable tilt tolerates small changes at width \(width)")
            check(!stretch(-0.14,confidence:0.1) && !stretch(-0.14) && stretch(-0.14), "missing shoulder requires fresh confirmation")
            check(!stretch(-0.14,people:2) && !stretch(-0.14) && stretch(-0.14), "multiple players cancel shoulder confirmation")
            t += 1
            check(!stretch(-0.14) && stretch(-0.14) && !stretch(0), "stale tilt never carries over")
        }
        for move in [TrainingMove.sideReach,.hamstring] {
            var r = TrainingRecognizer(move:move), holds = 0
            for i in 0..<120 {
                var f = StandardTrainingFrames.frame(move,time:Double(i)/30,beat:0)
                let noise = sin(Double(i)*0.3)*0.003
                for (j,var p) in f.points { p.y += noise;f.points[j] = p }
                if r.consume(f)?.holding == true { holds += 1 }
            }
            check(holds == 0, "upright body sway is not a held \(move)")
        }
        return failures
    }
}
