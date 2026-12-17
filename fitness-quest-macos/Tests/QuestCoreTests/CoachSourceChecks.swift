import Foundation
import QuestCore

enum CoachSourceChecks {
    static func run() -> Int {
        var failures = 0
        func check(_ ok: Bool, _ name: String) {
            if ok { print("PASS \(name)") } else { failures += 1; print("FAIL \(name)") }
        }
        let clip = CoachAnimation(source: .realVideo, filePrefix: "real-jumping_jack", frameCount: 22)
        let clips = ["jumping_jack": clip]
        check(MotionLesson.jumpingJack.animation(source: .realVideo, realClips: clips) == clip, "matching real exercise selected")
        check(MotionLesson.jumpingJack.animation(source: .blender, realClips: clips) == clip, "old Blender preference uses the matching real clip")
        check(CoachSource.allCases == [.realVideo] && CoachSource.resolvedPreference("blender") == .realVideo, "retired source cannot be selected again")
        check(MotionLesson.stretchLeft.animation(source: .realVideo, realClips: clips) == nil, "unmatched exercise requires text guidance, not unrelated footage")
        check(MotionLesson.tTwist.realVideoClip == nil, "floor rotation never substitutes for standing twist")
        let bad = CoachAnimation(source: .realVideo, filePrefix: "../invalid", frameCount: 22)
        check(!bad.isValid && MotionLesson.jumpingJack.animation(source: .realVideo, realClips: ["jumping_jack":bad]) == nil, "invalid resource prefix is rejected")
        check(clip.frame(at: 0) == 1 && clip.frame(at: 21.0/24) == 22 && clip.frame(at: 22.0/24) == 1, "real cycle advances and wraps at its own length")
        for time in [-1.0, .nan, .infinity, .greatestFiniteMagnitude] {
            check((1...22).contains(clip.frame(at: time)), "extreme playback time is bounded")
        }
        let ids = RealWorkout.all.map(\.id)
        check(ids.count == 15 && Set(ids).count == ids.count, "15 distinct real workout entries")
        check(RealWorkoutGroup.allCases.allSatisfy { group in RealWorkout.all.contains { $0.group == group } }, "every workout group has videos")
        check(MotionLesson.dumbbellCurl.realVideoClip == nil && MotionLesson.dumbbellPress.realVideoClip == nil, "full range dumbbell footage is not mapped to close-camera gestures")
        let wrongSource = CoachAnimation(source: .blender, filePrefix: "rain-old", frameCount: 24)
        check(MotionLesson.jumpingJack.animation(source: .realVideo, realClips: ["jumping_jack":wrongSource]) == nil, "manifest cannot reactivate retired footage")
        var clock = FollowAlongClock(duration: 30)
        clock.tick(at: 50)
        check(clock.remaining == 30 && !clock.running, "preview does not consume workout duration")
        clock.start(at: 100); clock.tick(at: 102.25); clock.pause(at: 103)
        check(clock.elapsed == 3 && clock.remaining == 27 && !clock.running, "pause records the final foreground interval")
        clock.tick(at: 10000)
        check(clock.elapsed == 3, "background and paused time never count")
        clock.start(at: 10000); clock.tick(at: 10002)
        check(clock.elapsed == 5 && clock.running, "resume preserves progress without counting the gap")
        clock.tick(at: .nan); clock.tick(at: 9999)
        check(clock.elapsed == 5, "invalid and backwards clock values cannot alter progress")
        clock.tick(at: 10100); clock.start(at: 10200)
        check(clock.complete && clock.remaining == 0 && !clock.running && clock.elapsed == 30, "completion clamps and requires reset before replay")
        clock.reset(duration: 60)
        check(clock.elapsed == 0 && clock.remaining == 60 && !clock.running, "switching exercise or duration resets paused progress")
        clock.start(at: 20000); clock.pause(at: 20000.125); clock.start(at: 30000); clock.tick(at: 30000.125)
        check(clock.elapsed == 0.25, "short active intervals survive a long background gap")
        let face = HeadObservation(x: 0.5, y: 0.75, width: 0.2, height: 0.2)
        let wrists: [Joint:BodyPoint] = [.leftWrist:BodyPoint(0.35,0.55), .rightWrist:BodyPoint(0.65,0.55)]
        let fused = CloseHandFusion.merge(body: [:], hands: wrists, people: 1, faces: [face])
        check(fused[.leftWrist]?.x == 0.35 && fused[.rightWrist]?.x == 0.65, "fresh hand observations supplement cropped wrists")
        check(CloseHandFusion.merge(body: [:], hands: [:], people: 1, faces: [face]).isEmpty, "hand fusion does not retain stale wrists")
        check(CloseHandFusion.merge(body: [:], hands: wrists, people: 2, faces: [face]).isEmpty, "second person disables hand fallback")
        check(CloseHandFusion.merge(body: [:], hands: wrists, people: 1, faces: [face, face]).isEmpty, "second face disables hand fallback")
        check(CloseHandFusion.merge(body: [.leftWrist:BodyPoint(0.45,0.5)], hands: wrists, people: 1, faces: [face])[.leftWrist]?.x == 0.45, "confident body wrist is preserved")
        let invalidHands: [Joint:BodyPoint] = [.leftWrist:BodyPoint(.nan,0.4), .rightWrist:BodyPoint(0.99,0.4)]
        check(CloseHandFusion.merge(body: [:], hands: invalidHands, people: 1, faces: [face]).isEmpty, "invalid or cropped hands cannot count as fresh observations")
        return failures
    }
}
