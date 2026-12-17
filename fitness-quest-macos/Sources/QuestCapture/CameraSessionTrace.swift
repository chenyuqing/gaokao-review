import Foundation
import QuestCore

/// Bounded, state-only diagnostics: no images, landmarks or face geometry.
public struct CameraSessionTrace {
    private var phase = ""
    private var lastOutput = -Double.infinity
    private var count = 0
    public init() {}
    public mutating func record(_ frame: PoseFrame, interpreter: PoseInterpreter, engine: GameEngine) {
        guard engine.mode == .camera, engine.isActive, count < 120 else { return }
        let key = "\(engine.state)-\(engine.warmingUp)-\(engine.activeTrainingMove?.rawValue ?? "none")-\(interpreter.isTracking)-\(interpreter.control.poseKnown)"
        let now = ProcessInfo.processInfo.systemUptime
        guard now-lastOutput >= 0.5, key != phase || now-lastOutput >= 5 else { return }
        phase = key; lastOutput = now; count += 1
        print("[CameraSession] state=\(engine.state) warmup=\(engine.warmingUp) move=\(engine.activeTrainingMove?.rawValue ?? "none") present=\(interpreter.isTracking) fresh=\(interpreter.control.poseKnown) bodies=\(frame.personCount) faces=\(frame.heads?.count ?? 0) exerciseVisible=\(interpreter.control.training?.visible == true) lessonTime=\(String(format: "%.2f",engine.lessonTime)) hint=\(interpreter.hint)")
    }
}
