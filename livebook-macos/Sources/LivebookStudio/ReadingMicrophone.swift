import AppKit
import AVFoundation
import LivebookCore
import WebKit

private final class Take {
    private let lock = NSLock()
    private var samples = [Float]()
    let rate: Int

    init(rate: Int) {
        self.rate = rate
        samples.reserveCapacity(rate * 30)
    }

    func append(_ buffer: AVAudioPCMBuffer) {
        guard let channel = buffer.floatChannelData?[0] else { return }
        lock.lock()
        defer { lock.unlock() }
        let count = min(Int(buffer.frameLength), rate * 30 - samples.count)
        samples.append(contentsOf: UnsafeBufferPointer(start: channel, count: count))
    }

    func finish() -> String? {
        lock.lock()
        let captured = samples
        lock.unlock()
        guard !captured.isEmpty else { return nil }
        return ReadingAudio.wav(captured, sampleRate: rate).base64EncodedString()
    }
}

@MainActor
final class ReadingMicrophone: NSObject, WKScriptMessageHandlerWithReply {
    private var engine: AVAudioEngine?
    private var take: Take?
    private var requestID = UUID()
    private var timeout: Task<Void, Never>?
    private let testing: Bool

    init(testing: Bool) {
        self.testing = testing
    }

    private func endCapture() {
        timeout?.cancel()
        timeout = nil
        engine?.stop()
        engine?.inputNode.removeTap(onBus: 0)
        engine = nil
    }

    func cancel() {
        requestID = UUID()
        endCapture()
        take = nil
    }

    func suspend() {
        if engine != nil { cancel() }
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler reply: @escaping (Any?, String?) -> Void) {
        guard let url = message.frameInfo.request.url,
              url.scheme == LocalSchemeHandler.scheme, url.host == LocalSchemeHandler.appHost,
              url.path == "/chinese/index.html", !message.frameInfo.isMainFrame,
              message.webView?.url?.host == LocalSchemeHandler.appHost,
              let action = message.body as? String else {
            reply(nil, "unavailable")
            return
        }
        switch action {
        case "cancel":
            cancel()
            reply(true, nil)
        case "stop":
            endCapture()
            let result = take?.finish()
            take = nil
            reply(result, result == nil ? "empty" : nil)
        case "start":
            cancel()
            guard !testing else { reply(nil, "test-disabled"); return }
            let id = requestID
            Task { @MainActor [self] in
                let allowed = await AVCaptureDevice.requestAccess(for: .audio)
                guard allowed else { reply(nil, "denied"); return }
                guard id == requestID, NSApp.isActive else { reply(nil, "cancelled"); return }
                let device = AVAudioEngine()
                let input = device.inputNode
                let format = input.outputFormat(forBus: 0)
                guard format.channelCount > 0, format.sampleRate > 0,
                      format.commonFormat == .pcmFormatFloat32, !format.isInterleaved else {
                    reply(nil, "unavailable")
                    return
                }
                let recording = Take(rate: Int(format.sampleRate))
                input.installTap(onBus: 0, bufferSize: 2048, format: format) { buffer, _ in
                    recording.append(buffer)
                }
                engine = device
                take = recording
                do {
                    try device.start()
                    timeout = Task { @MainActor [weak self] in
                        try? await Task.sleep(nanoseconds: 30_000_000_000)
                        guard !Task.isCancelled, self?.requestID == id else { return }
                        self?.endCapture()
                    }
                    reply(true, nil)
                } catch {
                    cancel()
                    reply(nil, "unavailable")
                }
            }
        default:
            reply(nil, "unavailable")
        }
    }
}
