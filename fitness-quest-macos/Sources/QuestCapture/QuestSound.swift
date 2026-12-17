import AVFoundation
import QuestCore

/// Local short game tones, shared by the native apps.
@MainActor
public final class QuestSound {
    public static let shared = QuestSound()
    private var players: [Int: AVAudioPlayer] = [:]
    private init() {}
    public func play(stage: QuestStage) {
        let key = stage.rawValue
        if players[key] == nil {
            players[key] = try? AVAudioPlayer(data: Self.tone(frequency: [1047.0, 740, 880, 990][key]))
            players[key]?.volume = 0.18
            players[key]?.prepareToPlay()
        }
        players[key]?.currentTime = 0
        players[key]?.play()
    }
    public func collision() {
        if players[4] == nil {
            players[4] = try? AVAudioPlayer(data: Self.tone(frequency: 165))
            players[4]?.volume = 0.24; players[4]?.prepareToPlay()
        }
        players[4]?.currentTime = 0; players[4]?.play()
    }
    private static func tone(frequency: Double) -> Data {
        let rate = 22050, samples = 2646
        var result = Data()
        func ascii(_ value: String) { result.append(contentsOf: value.utf8) }
        func u32(_ value: UInt32) { var v = value.littleEndian; withUnsafeBytes(of: &v) { result.append(contentsOf: $0) } }
        func u16(_ value: UInt16) { var v = value.littleEndian; withUnsafeBytes(of: &v) { result.append(contentsOf: $0) } }
        ascii("RIFF"); u32(UInt32(36 + samples * 2)); ascii("WAVEfmt "); u32(16); u16(1); u16(1)
        u32(UInt32(rate)); u32(UInt32(rate * 2)); u16(2); u16(16); ascii("data"); u32(UInt32(samples * 2))
        for i in 0..<samples {
            let t = Double(i) / Double(rate)
            let envelope = min(1, t * 200) * pow(1 - Double(i) / Double(samples), 2)
            let wave = sin(t * frequency * 2 * .pi) + sin(t * frequency * 4 * .pi) * 0.22
            u16(UInt16(bitPattern: Int16(wave * envelope * 12000)))
        }
        return result
    }
}
