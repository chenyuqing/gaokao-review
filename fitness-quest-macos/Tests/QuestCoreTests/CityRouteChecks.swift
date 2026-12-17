import Foundation
import QuestCore

enum StandardTrainingFrames {
    static func frame(_ move: TrainingMove, time: Double, beat: Int) -> PoseFrame {
        let phase = (beat%64)/8, side = phase >= 4 ? 1 : 0
        let active = phase == 1 || phase == 2 || phase == 5 || phase == 6
        var p: [Joint:BodyPoint] = [
            .nose: .init(0.5,0.9), .neck: .init(0.5,0.8),
            .leftShoulder: .init(0.4,0.75), .rightShoulder: .init(0.6,0.75),
            .leftHip: .init(0.44,0.5), .rightHip: .init(0.56,0.5),
            .leftKnee: .init(0.44,0.3), .rightKnee: .init(0.56,0.3),
            .leftAnkle: .init(0.44,0.1), .rightAnkle: .init(0.56,0.1),
            .leftElbow: .init(0.39,0.61), .rightElbow: .init(0.61,0.61),
            .leftWrist: .init(0.38,0.4), .rightWrist: .init(0.62,0.4)]
        let e: Joint = side == 0 ? .leftElbow : .rightElbow
        let w: Joint = side == 0 ? .leftWrist : .rightWrist
        switch move {
        case .realCurl, .hammerCurl, .bandCurl:
            if active { p[w] = .init(side == 0 ? 0.43 : 0.57,0.75) }
        case .frontRaise, .lateralRaise, .bandUprightRow:
            if active {
                p[.leftElbow] = .init(0.23,0.75); p[.rightElbow] = .init(0.77,0.75)
                p[.leftWrist] = .init(0.08,0.77); p[.rightWrist] = .init(0.92,0.77)
            }
        case .punch:
            p[.leftWrist] = .init(0.43,0.75); p[.rightWrist] = .init(0.57,0.75)
            if active { p[e] = .init(side == 0 ? 0.28 : 0.72,0.70); p[w] = .init(side == 0 ? 0.14 : 0.86,0.65) }
        case .bandRowLeft, .bandRowRight:
            let side = move == .bandRowLeft ? 0 : 1
            if active { p[side == 0 ? .leftWrist : .rightWrist] = .init(side == 0 ? 0.45 : 0.55,0.70) }
        case .shoulderCircles:
            p[.leftWrist] = .init(0.41,0.75);p[.rightWrist] = .init(0.59,0.75)
            if active { p[.leftElbow] = .init(0.27,0.77);p[.rightElbow] = .init(0.73,0.77) }
        case .sideReach:
            if active {
                p[.leftShoulder] = .init(0.48,0.71);p[.rightShoulder] = .init(0.68,0.77)
                p[.leftElbow] = .init(0.46,0.84);p.removeValue(forKey:.leftWrist)
            }
        case .hamstring, .deadlift:
            if active { p[.leftShoulder] = .init(0.58,0.61);p[.rightShoulder] = .init(0.76,0.61) }
        case .heelCurl:
            if active { p[side == 0 ? .leftAnkle : .rightAnkle] = .init(side == 0 ? 0.32 : 0.68,0.35) }
        case .sideKneeLeft, .sideKneeRight:
            let side = move == .sideKneeLeft ? 0 : 1
            if active {
                p[side == 0 ? .leftKnee : .rightKnee] = .init(side == 0 ? 0.32 : 0.68,0.5)
                p[side == 0 ? .leftAnkle : .rightAnkle] = .init(side == 0 ? 0.31 : 0.69,0.30)
            }
        default: break
        }
        return PoseFrame(points:p,timestamp:time)
    }
}

enum JoggingChecks {
    static func run() -> Int {
        var failures = 0
        func check(_ ok: Bool, _ name: String) { print("\(ok ? "PASS" : "FAIL") \(name)");if !ok { failures += 1 } }
        func advance(_ e: inout GameEngine, _ seconds: Double) { for _ in 0..<Int((seconds*10).rounded()) { e.tick(0.1) } }
        let step = JogRhythm.secondsPerStep
        check(JogRhythm.stepsPerMinute == 180 && abs(step - 1.0/3) < 0.000001, "jog cue advances at 180 individual steps per minute")
        for beat in 0..<18 {
            let rhythm = JogRhythm(elapsed: (Double(beat) + 0.2) * step)
            check(rhythm.leftFootActive == (beat % 2 == 0), "jog cue alternates left and right on beat \(beat)")
            check(abs(rhythm.audioOffset(duration: step) - step * 0.2) < 0.000001, "click resumes at the visual beat phase \(beat)")
        }
        for time in [-1.0, .nan, .infinity, .greatestFiniteMagnitude] {
            let rhythm = JogRhythm(elapsed: time)
            check(rhythm.cyclePosition.isFinite && (0..<2).contains(rhythm.cyclePosition), "invalid and extreme jogging times remain bounded")
        }
        check(JogRhythm(elapsed: 1).audioOffset(duration: 0) == 0, "missing click duration cannot produce an invalid seek")
        var e = GameEngine();e.start(mode:.keyboard,intensity:.relaxed,cityID:"shanghai")
        check(e.jogIntervals == 2 && e.jogRemaining == 300 && !e.isCoinRun && e.trainingSet == nil,"Shanghai defaults to two timed five-minute intervals")
        while e.warmingUp { e.tick(0.1) }
        advance(&e,299.9);check(e.state == .playing,"Shanghai does not rest early")
        advance(&e,0.1);check(e.state == .resting && e.restRemaining == 30 && abs(e.jogTotalSeconds-300)<0.001,"five minutes gives exactly thirty seconds rest")
        let time = e.jogTotalSeconds;e.pause();advance(&e,600);check(e.jogTotalSeconds==time && e.restRemaining==30,"paused rest never consumes exercise or break time")
        e.resume();advance(&e,29.9);check(e.state == .resting,"break lasts the full thirty seconds")
        advance(&e,0.1);if e.state == .resting { e.tick(0.1) }
        check(e.state == .playing && e.jogInterval==1 && e.jogRemaining==300,"second interval begins after break")
        check(QuestProgress(e).sectionIndex==1 && QuestProgress(e).sections.count==2,"Shanghai progress uses interval count")
        advance(&e,300);check(e.state == .finished && abs(e.jogTotalSeconds-600)<0.001 && e.totalProgress==1,"last interval completes directly with no final break")
        check(e.summary?.jogPlannedIntervals==2 && e.summary?.jogActiveSeconds != nil,"jog duration and count are persisted")
        if let summary=e.summary, let data=try? JSONEncoder().encode(summary) { check((try? JSONDecoder().decode(RunSummary.self,from:data))==summary,"new jogging history round trips") }
        var one = GameEngine();one.start(mode:.keyboard,intensity:.relaxed,cityID:"shanghai",jogIntervals:1)
        while one.warmingUp {one.tick(0.1)};advance(&one,300);check(one.state == .finished,"one interval has no rest")
        var bounds=GameEngine();bounds.start(mode:.keyboard,intensity:.relaxed,cityID:"shanghai",jogIntervals:0);check(bounds.jogIntervals==1,"zero interval input clamps safely")
        bounds.start(mode:.keyboard,intensity:.relaxed,cityID:"shanghai",jogIntervals:Int.max);check(bounds.jogIntervals==24,"large interval input clamps safely")
        var camera=GameEngine();camera.start(mode:.camera,intensity:.relaxed,cityID:"shanghai")
        while camera.warmingUp {camera.tick(0.1)};camera.apply(BodyControl(poseKnown:false));advance(&camera,20)
        check(camera.jogTotalSeconds==0,"missing camera pose cannot consume jogging time")
        camera.apply(BodyControl());advance(&camera,1);camera.pause();let active=camera.jogTotalSeconds;advance(&camera,500)
        check(camera.jogTotalSeconds==active,"background pause never completes a jogging interval")
        check(JogRhythm(elapsed: camera.jogTotalSeconds).cyclePosition == JogRhythm(elapsed: active).cyclePosition, "paused exercise freezes the visual foot cue and click phase")
        camera.resume();camera.tick(10000);check(camera.jogTotalSeconds==active,"resume warmup cannot fast forward suspended time")
        let noJump = CityTrainingPlan(cityID:"newyork").sets(stage:.generator,intensity:.relaxed)
        let jump = CityTrainingPlan(cityID:"newyork").sets(stage:.generator,intensity:.relaxed,includeJumps:true)
        check(noJump.allSatisfy { ![TrainingMove.jumpingJack,.squatJump].contains($0.move) } && jump.map(\.move)==[.jumpingJack,.squatJump],"jumping is an explicit optional progression")
        return failures
    }
}
