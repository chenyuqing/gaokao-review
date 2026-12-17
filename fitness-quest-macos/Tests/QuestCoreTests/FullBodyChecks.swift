import Foundation
import QuestCore

// Hand-authored screen-space poses: standing, squatting, flying and landing.
// These are deterministic recognizer regression cases, not human accuracy tests.
enum FullBodyFrames {
    static func frame(_ move: TrainingMove, time: Double, beat: Int) -> PoseFrame {
        let phase = (beat % 64)/16
        var p: [Joint:BodyPoint] = [
            .nose:BodyPoint(0.5,0.89), .neck:BodyPoint(0.5,0.80),
            .leftShoulder:BodyPoint(0.40,0.75), .rightShoulder:BodyPoint(0.60,0.75),
            .leftHip:BodyPoint(0.44,0.50), .rightHip:BodyPoint(0.56,0.50),
            .leftKnee:BodyPoint(0.44,0.30), .rightKnee:BodyPoint(0.56,0.30),
            .leftAnkle:BodyPoint(0.44,0.10), .rightAnkle:BodyPoint(0.56,0.10),
            .leftWrist:BodyPoint(0.36,0.48), .rightWrist:BodyPoint(0.64,0.48)]
        if move == .tTwist {
            p[.leftWrist] = BodyPoint(0.12,0.75); p[.rightWrist] = BodyPoint(0.88,0.75)
            if phase == 1 || phase == 3 {
                p[.leftShoulder] = BodyPoint(0.43,0.75); p[.rightShoulder] = BodyPoint(0.57,0.75)
                p[.leftWrist] = BodyPoint(0.23,0.75); p[.rightWrist] = BodyPoint(0.77,0.75)
            }
        }
        if move == .jumpingJack && phase == 1 {
            p[.leftAnkle] = BodyPoint(0.30,0.13); p[.rightAnkle] = BodyPoint(0.70,0.13)
            p[.leftWrist] = BodyPoint(0.25,0.88); p[.rightWrist] = BodyPoint(0.75,0.88)
        }
        if (move == .squatKick || move == .squatJump) && phase == 1 {
            for joint in [Joint.nose,.neck,.leftShoulder,.rightShoulder,.leftHip,.rightHip] { p[joint]!.y -= 0.12 }
            p[.leftKnee] = BodyPoint(0.34,0.25); p[.rightKnee] = BodyPoint(0.66,0.25)
        }
        if move == .squatJump && phase == 2 {
            for joint in Array(p.keys) { p[joint]!.y += 0.07 }
        }
        if move == .squatKick && phase == 2 {
            if (beat/64)%2 == 0 {
                p[.leftKnee] = BodyPoint(0.27,0.44); p[.leftAnkle] = BodyPoint(0.12,0.40)
            } else {
                p[.rightKnee] = BodyPoint(0.73,0.44); p[.rightAnkle] = BodyPoint(0.88,0.40)
            }
        }
        return PoseFrame(points:p,timestamp:time)
    }
}
enum FullBodyChecks {
    static func run() -> Int {
        var failures = 0
        func check(_ ok: Bool, _ name: String) { print("\(ok ? "PASS" : "FAIL") \(name)"); if !ok { failures += 1 } }
        let moves: [TrainingMove] = [.squatKick,.tTwist,.jumpingJack,.squatJump]
        for move in moves {
            var r = TrainingRecognizer(move:move), n = 0
            for i in 0..<272 { if r.consume(FullBodyFrames.frame(move,time:Double(i)/10,beat:i))?.completed == true { n += 1 } }
            check(n == (move == .tTwist ? 8 : 4), "\(move) counts full return cycles (got \(n))")
            var still = TrainingRecognizer(move:move), falseEvents = 0
            for i in 0..<160 { if still.consume(FullBodyFrames.frame(move,time:Double(i)/10,beat:36))?.completed == true { falseEvents += 1 } }
            check(falseEvents == 0,"\(move) stationary pose never counts")
            var hidden = TrainingRecognizer(move:move), bridged = 0
            for i in 0..<64 {
                var f = FullBodyFrames.frame(move,time:Double(i)/10,beat:i)
                if (20..<49).contains(i) { f.points.removeValue(forKey:.leftAnkle) }
                if hidden.consume(f)?.completed == true { bridged += 1 }
            }
            check(bridged == 0,"\(move) missing foot cannot bridge a cycle")
            let time = move.lesson.renderedStepTimes[1]
            check(move.lesson.pose(at:time).time == time,"\(move) guide preserves the exercise clock")
        }
        var kick = TrainingRecognizer(move:.squatKick), repeats = 0
        for i in 0..<256 { if kick.consume(FullBodyFrames.frame(.squatKick,time:Double(i)/10,beat:i%64))?.completed == true { repeats += 1 } }
        check(repeats == 1,"side kick requires alternating sides after a counted cycle")
        var jump = TrainingRecognizer(move:.squatJump), noJump = 0
        for i in 0..<256 {
            let beat = i%64 >= 32 ? 0 : i%64
            if jump.consume(FullBodyFrames.frame(.squatJump,time:Double(i)/10,beat:beat))?.completed == true { noJump += 1 }
        }
        check(noJump == 0,"squatting without leaving floor cannot count as squat jump")
        var twist = TrainingRecognizer(move:.tTwist), headOnly = 0
        for i in 0..<160 {
            var f = FullBodyFrames.frame(.tTwist,time:Double(i)/10,beat:0)
            f.points[.nose]!.x += sin(Double(i)/10)*0.08
            if twist.consume(f)?.completed == true { headOnly += 1 }
        }
        check(headOnly == 0,"head turns alone cannot count as T twist")
        let cities = ["istanbul","athens","giza","london","newyork"]
        check(CityTrainingPlan(cityID:"newyork").sets(stage:.generator,intensity:.relaxed,includeJumps:true).map(\.move) == [.jumpingJack,.squatJump], "real jumps are available only as optional New York progression")
        for city in cities {
            var e = GameEngine(); e.start(mode:.keyboard,intensity:.relaxed,cityID:city,trackingProfile:.fullBody)
            var visited: Set<Int> = []
            for _ in 0..<16000 {
                if e.state == .finished { break }
                if e.state == .resting { e.continueAfterRest() }
                visited.insert(e.stage.rawValue)
                if e.isCoinRun { e.apply(BodyControl(lane:e.runner.nextLane)) }
                else { e.applyTrainingPreview(holding:true,repetition:true) }
                e.tick(0.1)
            }
            check(e.state == .finished && e.trainingTotalRepetitions > 0 && QuestProgress(e).percentage == 100,"\(city) full-body plan finishes and records its own actions")
            check(visited.count == 4 && (city == "istanbul" ? e.runner.time > 0 && e.summary?.coins != nil : e.runner.time == 0 && e.summary?.coins == nil),
                  "\(city) full-body route keeps collection exclusive to Istanbul")
        }
        return failures
    }
}
