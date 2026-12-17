import Foundation
import QuestCore

enum ClassicJourneyChecks {
    static func run() -> Int {
        var failures = 0
        func check(_ ok: Bool, _ name: String) { print("\(ok ? "PASS" : "FAIL") \(name)"); if !ok { failures += 1 } }
        func passage(_ profile: TrackingProfile) -> GameEngine {
            var e = GameEngine(); e.start(mode:.camera,intensity:.relaxed,trackingProfile:profile,journeyStyle:.classic)
            for _ in 0..<2000 { if e.state == .resting { break }; e.apply(BodyControl(lane:e.runner.nextLane)); e.tick(0.1) }
            e.continueAfterRest(); return e
        }
        for profile in [TrackingProfile.upperBody,.fullBody] {
            var e = passage(profile)
            check(e.challenge == .duck && e.activeTrainingMove == nil && e.target == 10,"\(profile) classic duck gate is reachable")
            while e.warmingUp { e.tick(0.1) }
            let before = e.successes
            while e.completed == 0 { e.apply(BodyControl(ducking:true)); e.tick(0.1) }
            check(e.successes == before+1 && e.needsToStand,"first duck succeeds and requests a visible reset")
            let completed = e.completed
            for _ in 0..<10 { e.apply(BodyControl(ducking:false,poseKnown:false,duckStateKnown:false)); e.tick(0.1) }
            check(e.completed == completed && e.needsToStand,"missing wrists/body cannot satisfy standing reset")
            while e.completed == 1 { e.apply(BodyControl(ducking:true)); e.tick(0.1) }
            check(e.successes == before+1,"holding the same duck cannot pass a second gate")
            e.apply(BodyControl(ducking:false)); check(!e.needsToStand,"visible neutral pose rearms the next duck")
            let elapsed = e.elapsed, score = e.score
            e.pause(); for _ in 0..<20 { e.apply(BodyControl(stepCompleted:true)); e.tick(0.1) }
            check(e.elapsed == elapsed && e.score == score,"classic pause freezes input and time")
            e.resume()
            for _ in 0..<18000 {
                if e.state == .finished { break }
                if e.state == .resting { e.continueAfterRest() }
                var c = BodyControl()
                switch e.challenge {
                case .lane(let lane): c.lane = lane
                case .duck: c.ducking = !e.needsToStand && !e.warmingUp
                case .steps: c.stepCompleted = !e.warmingUp
                case .exercise: break
                }
                c.squatCompleted = e.control.ducking && !c.ducking
                e.apply(c); e.tick(0.1)
            }
            check(e.state == .finished && e.generatorSteps == e.intensity.stepTarget && e.steps > 0 && QuestProgress(e).percentage == 100,"\(profile) all classic stages finish with valid targets")
        }
        return failures
    }
}
