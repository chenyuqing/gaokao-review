import XCTest
import AVFoundation
import LivebookCore

final class ReadingAudioTests: XCTestCase {
    func testReadingWave() throws {
        let samples = (0..<16000).map { Float(sin(Double($0) * 0.08)) }
        let data = ReadingAudio.wav(samples, sampleRate: 16000)
        XCTAssertEqual(data.count, 32044)
        let player = try AVAudioPlayer(data: data)
        XCTAssertEqual(player.numberOfChannels, 1)
        XCTAssertEqual(player.duration, 1, accuracy: 0.001)
        let clipped = ReadingAudio.wav([-.infinity, .nan, 1.2, -1.2], sampleRate: 48000)
        XCTAssertEqual(Array(clipped.suffix(8)), [0,0,0,0,255,127,1,128])
    }
}
